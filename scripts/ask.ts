const question = process.argv.slice(2).join(" ").trim();

if (!question) {
  console.error('Usage: npm run ask -- "Which jackets were returned last week?"');
  process.exit(1);
}

const url = process.env.CHAT_API_URL ?? "http://localhost:3000/api/chat";

async function main() {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: question }),
  });

  const payload = (await response.json()) as {
    reply?: string;
    model?: string;
    toolCalls?: Array<{ name: string; arguments: Record<string, unknown> }>;
    error?: string;
  };

  if (!response.ok) {
    console.error(`Error (${response.status}): ${payload.error ?? "Request failed"}`);
    process.exit(1);
  }

  console.log(`\nModel: ${payload.model ?? "unknown"}`);
  if (payload.toolCalls && payload.toolCalls.length > 0) {
    console.log("Tools called:");
    for (const call of payload.toolCalls) {
      console.log(`  - ${call.name}(${JSON.stringify(call.arguments)})`);
    }
  }
  console.log(`\n${payload.reply ?? ""}\n`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : "Failed to call /api/chat");
  process.exit(1);
});
