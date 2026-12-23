// Strata /status parsing for the power-cost panel (samples from a live server, 2026-12-23).
// Usage: node --experimental-strip-types --no-warnings power-cost-strata.test.mjs SRC
const { parseStrataStatus, readStrata } = await import(process.argv[2])
let fails = 0
const eq = (got, want, name) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log("FAIL", name, JSON.stringify(got)) }
}
const idle = { busy: false, tps: null, generated: 0, promptTokens: null }
eq(parseStrataStatus({ busy: true, phase: "thinking", prompt_tokens: 51955, generated: 338, elapsed_s: 3.2, tokens_per_s: 153.9, tokens_per_s_mean: 153.9 }),
  { busy: true, tps: 153.9, generated: 338, promptTokens: 51955 }, "generating")
eq(parseStrataStatus({ busy: false, phase: "thinking", prompt_tokens: 53690, generated: 16 }), idle, "finished request keeps old counters")
eq(parseStrataStatus({ busy: true, phase: "reading the prompt", prompt_tokens: 40000, generated: 0, elapsed_s: 2 }),
  { busy: true, tps: null, generated: 0, promptTokens: 40000 }, "reading the prompt has no rate")
eq(parseStrataStatus({ busy: true, prompt_tokens: 10, generated: 5, tokens_per_s: 0, tokens_per_s_mean: 90 }).tps, 90, "mean as fallback")
eq(parseStrataStatus({ error: { message: "not found" } }), idle, "error object")
eq(parseStrataStatus(null), idle, "null")
globalThis.fetch = async () => { throw new Error("refused") }
eq(await readStrata(1), idle, "server down")
console.log(fails ? `FAILED ${fails}` : "OK 7")
process.exit(fails ? 1 : 0)
