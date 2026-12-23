import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_REFERENCE_DATE, resolveRelativeRange } from "@/lib/dates";
import { METRIC_TOOLS, executeMetricTool } from "@/lib/tools";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "openrouter/free";
const MAX_TOOL_ROUNDS = 3;

interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
}

interface ToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

interface OpenRouterResponse {
  model?: string;
  choices?: Array<{
    message?: {
      role?: "assistant";
      content?: string | null;
      tool_calls?: ToolCall[];
    };
  }>;
  error?: { message?: string; code?: number; metadata?: Record<string, unknown> };
}

function buildSystemPrompt(): string {
  const lastWeek = resolveRelativeRange("last_week", DEFAULT_REFERENCE_DATE);
  const thisMonth = resolveRelativeRange("this_month", DEFAULT_REFERENCE_DATE);
  const lastMonth = resolveRelativeRange("last_month", DEFAULT_REFERENCE_DATE);

  return [
    "You are a concise, accurate analytics assistant for a clothing store merchant.",
    "Always call the provided metric tools to answer numeric questions. Never invent or guess numbers.",
    "All store order history spans 2025-05-06 to 2025-10-27.",
    `Today's fixed reference date is ${DEFAULT_REFERENCE_DATE} (Monday).`,
    "Date rules (weeks start Monday, end Sunday, inclusive YYYY-MM-DD):",
    `- "last week" = ${lastWeek.start} to ${lastWeek.end}`,
    `- "this month" = ${thisMonth.start} to ${thisMonth.end}`,
    `- "last month" = ${lastMonth.start} to ${lastMonth.end}`,
    "When citing money, use the exact numbers returned by the tool.",
    "If a question asks about something the 5 metric tools cannot answer directly (like exact unique repeat customer rate across all buyers), state that clearly and share the closest supported metric (e.g., repeatCustomerOrders from ordersByDay).",
  ].join("\n");
}

async function callOpenRouter(
  apiKey: string,
  model: string,
  messages: ChatMessage[]
): Promise<OpenRouterResponse> {
  const response = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://github.com/Omkarop0808/store-metrics",
      "X-Title": "store-metrics",
    },
    body: JSON.stringify({
      model,
      ...(model !== DEFAULT_MODEL ? { models: [model, DEFAULT_MODEL] } : {}),
      messages,
      tools: METRIC_TOOLS,
    }),
  });

  const payload = (await response.json()) as OpenRouterResponse;
  if (!response.ok) {
    const detail = payload.error?.metadata?.raw ?? payload.error?.metadata?.provider_name;
    throw new Error(
      [
        payload.error?.message ?? `OpenRouter request failed with status ${response.status}`,
        detail ? `(${String(detail)})` : "",
      ]
        .filter(Boolean)
        .join(" ")
    );
  }
  return payload;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim() ?? "";
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "OPENROUTER_API_KEY is not set. Add your OpenRouter key to .env.local and restart the dev server.",
      },
      { status: 500 }
    );
  }

  let body: { message?: unknown; messages?: unknown };
  try {
    body = (await request.json()) as { message?: unknown; messages?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const incomingMessages: ChatMessage[] = Array.isArray(body.messages)
    ? body.messages
        .filter(
          (m): m is { role: "user" | "assistant"; content: string } =>
            typeof m === "object" &&
            m !== null &&
            (m as { role?: unknown }).role !== undefined &&
            typeof (m as { content?: unknown }).content === "string" &&
            ((m as { role: unknown }).role === "user" ||
              (m as { role: unknown }).role === "assistant")
        )
        .map((m) => ({ role: m.role, content: m.content }))
    : typeof body.message === "string" && body.message.trim().length > 0
      ? [{ role: "user", content: body.message.trim() }]
      : [];

  if (incomingMessages.length === 0) {
    return NextResponse.json(
      { error: 'Provide a non-empty "message" string or "messages" array.' },
      { status: 400 }
    );
  }

  const model = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL;
  const conversation: ChatMessage[] = [
    { role: "system", content: buildSystemPrompt() },
    ...incomingMessages,
  ];
  const executedToolCalls: Array<{
    name: string;
    arguments: Record<string, unknown>;
    result: unknown;
  }> = [];

  try {
    let finalModel = model;

    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const completion = await callOpenRouter(apiKey, model, conversation);
      finalModel = completion.model ?? finalModel;

      const assistantMsg = completion.choices?.[0]?.message;
      if (!assistantMsg) {
        return NextResponse.json(
          { error: "OpenRouter returned no message choice." },
          { status: 502 }
        );
      }

      const toolCalls = assistantMsg.tool_calls ?? [];
      if (toolCalls.length === 0) {
        return NextResponse.json({
          reply: assistantMsg.content ?? "",
          model: finalModel,
          toolCalls: executedToolCalls,
        });
      }

      conversation.push({
        role: "assistant",
        content: assistantMsg.content ?? null,
        tool_calls: toolCalls,
      });

      for (const call of toolCalls) {
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = JSON.parse(call.function.arguments || "{}") as Record<
            string,
            unknown
          >;
        } catch {
          parsedArgs = {};
        }

        let result: unknown;
        try {
          result = executeMetricTool(call.function.name, parsedArgs);
        } catch (err) {
          result = {
            error: err instanceof Error ? err.message : "Tool execution failed",
          };
        }

        executedToolCalls.push({
          name: call.function.name,
          arguments: parsedArgs,
          result,
        });

        conversation.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify(result),
        });
      }
    }

    return NextResponse.json({
      reply: "Reached maximum tool-calling rounds without a final response.",
      model: finalModel,
      toolCalls: executedToolCalls,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Chat request failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
