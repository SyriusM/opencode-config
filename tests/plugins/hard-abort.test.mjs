// tool-input-fix: after STOP_ABORT (8) STOPs in one session the turn is interrupted once via ctx.session.interrupt.
// Usage: node --experimental-strip-types hard-abort.test.mjs SRC
const mod = await import(process.argv[2])
const hooks = {}
const interrupts = []
const ctx = {
  tool: { hook: async (name, fn) => { hooks[name] = fn } },
  session: { hook: async () => {}, interrupt: async (a) => { interrupts.push(a.sessionID) } },
}
await mod.default.setup(ctx)
let fails = 0
const check = (cond, msg) => { if (!cond) { fails++; console.log("FAIL " + msg) } }
const run = async (sid, n) => {
  for (let i = 0; i < n; i++) {
    const ev = { tool: "execute", sessionID: sid, input: { code: "echo ok" } }
    hooks["execute.before"](ev)
    hooks["execute.after"]({ tool: "execute", sessionID: sid, input: ev.input, status: "error", error: "SyntaxError: Unexpected identifier 'ok'" })
  }
  await new Promise((r) => setTimeout(r, 20))
}
await run("ses_a", 9) // 2 real fails + 7 STOPs
check(interrupts.length === 0, "no interrupt before 8 STOPs, got " + interrupts.length)
await run("ses_a", 1) // 8th STOP
check(interrupts.length === 1 && interrupts[0] === "ses_a", "interrupt at 8th STOP, got " + JSON.stringify(interrupts))
await run("ses_a", 5)
check(interrupts.length === 1, "interrupt only once per session, got " + interrupts.length)
await run("ses_b", 3)
check(interrupts.length === 1, "other session unaffected")
console.log(fails ? `hard-abort: ${fails} FAILED` : "hard-abort: OK")
process.exit(fails ? 1 : 0)
