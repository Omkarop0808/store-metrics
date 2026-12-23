import { resolveRelativeRange } from "../lib/dates";
import { getAllMetrics } from "../lib/metrics";

const args = process.argv.slice(2);
const defaultRange = resolveRelativeRange("last_week");
const start = args[0] ?? defaultRange.start;
const end = args[1] ?? defaultRange.end;

const results = getAllMetrics(start, end);
console.log(`\n=== Store Metrics (${start} to ${end}) ===\n`);
console.log(JSON.stringify(results, null, 2));
