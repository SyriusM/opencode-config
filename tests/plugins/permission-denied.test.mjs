// tool-input-fix: permission denials get their note in the request (execute.after is not called for them).
// Usage: node --experimental-strip-types permission-denied.test.mjs SRC
import { resolve } from "node:path"

const mod = await import(resolve(process.argv[2]))
const { notePermissionDenials } = mod
let fails = 0, checks = 0
const check = (cond, msg) => { checks++; console.log((cond ? "ok   " : "FAIL ") + msg); if (!cond) fails++ }

// 1. pure function
const msgs = [
  { role: "user", content: "copy it to /etc" },
  { role: "tool", tool_call_id: "a", content: "Permission denied: shell" },
  { role: "tool", tool_call_id: "b", content: "cp: cannot create regular file '/etc/x': Permission denied" },
  { role: "tool", tool_call_id: "c", content: [{ type: "text", text: "Permission denied: shell" }] },
  { role: "assistant", content: "Permission denied: shell" },
]
const r = notePermissionDenials(msgs)
check(r.n === 2 && r.last === "shell", `two denials counted (got ${r.n})`)
check(msgs[1].content.includes("HINT: this is a denial") && msgs[1].content.includes("(shell)"), "first denial -> HINT")
check(!msgs[2].content.includes("HINT") && !msgs[2].content.includes("STOP"), "command output with 'Permission denied' untouched")
check(msgs[3].content[0].text.includes("STOP: permission denied already 2×"), "second denial (content array) -> STOP")
check(msgs[4].content === "Permission denied: shell", "assistant message untouched")

// same input twice -> same text (prompt cache stays valid)
const a = [{ role: "tool", content: "Permission denied: skill" }, { role: "tool", content: "Permission denied: skill" }]
const b = structuredClone(a)
notePermissionDenials(a); notePermissionDenials(b)
check(JSON.stringify(a) === JSON.stringify(b), "deterministic notes")
check(notePermissionDenials([{ role: "tool", content: "ok" }]).n === 0, "no denial -> nothing")

// live form seen 2026-12-07 (plan agent, opencode 2.x): JSON with permission.rejected
const live = [{ role: "tool", content: '{"error":{"type":"permission.rejected","message":"Permission denied: shell"},"content":[]}' },
  { role: "tool", content: 'grep output: {"error":{"type":"permission.rejected","message":"Permission denied: shell"}}' }]
const rl = notePermissionDenials(live)
check(rl.n === 1 && rl.last === "shell" && live[0].content.includes("HINT: this is a denial"), "JSON permission.rejected -> HINT")
check(!live[1].content.includes("HINT"), "JSON inside other output untouched")

// 2. the hook itself rewrites the request
let hook
await mod.default.setup({
  tool: { hook: async () => {} },
  session: { hook: async (name, cb) => { if (name === "http.request") hook = cb } },
})
check(typeof hook === "function", "http.request hook registered")
const body = { model: "m", messages: [{ role: "tool", tool_call_id: "x", content: "Permission denied: shell" }] }
const ev = { sessionID: "s1", request: new Request("http://127.0.0.1:1/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) }
await hook(ev)
const sent = JSON.parse(await ev.request.text())
check(sent.messages[0].content.includes("HINT: this is a denial"), "hook put the HINT into the request")
const ev2 = { sessionID: "s1", request: new Request("http://127.0.0.1:1/v1/chat/completions", { method: "POST", body: JSON.stringify({ messages: [{ role: "tool", content: "fine" }] }) }) }
const before = ev2.request
await hook(ev2)
check(ev2.request === before, "request without denial left as is")

console.log(fails ? `FAILED: ${fails} of ${checks}` : `ALL OK: ${checks} checks`)
process.exit(fails ? 1 : 0)
