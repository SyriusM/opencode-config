// syntax-check: a broken Python/Bash/JSON file gets its error in the tool result, a good one gets nothing.
// Usage: node --experimental-strip-types syntax-check.test.mjs SRC
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { join, resolve } from "node:path"

const mod = await import(resolve(process.argv[2]))
let fails = 0
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); if (!cond) fails++ }
let hook
await mod.default.setup({ tool: { hook: (_n, f) => { hook = f } } })
const dir = join(homedir(), "tmp-opencode", "syn"); mkdirSync(join(dir, ".vscode"), { recursive: true })
const save = (name, text, extra = {}) => {
  const path = join(dir, name); writeFileSync(path, text)
  const ev = { tool: "write", sessionID: "s1", input: { path }, result: { content: [{ type: "text", text: "saved" }] }, ...extra }
  hook(ev); return ev.result.content[0].text
}
const quiet = (name, text, msg, extra) => { const o = save(name, text, extra); check(o === "saved", `${msg} -> silent (${o.slice(5, 90).trim()})`) }

// broken files
let o = save("a.py", "def f(:\n    return 1\n")
check(o.includes("not valid Python") && o.includes("line 1") && o.includes("def f(:"), "python error with line and text")
check(save("a.py", "def f(:\n    return 1\n").includes("still has the same"), "same error again -> short note")
check(save("a.py", "def f():\n    return 1\n").includes("parses correctly again"), "repaired -> one OK line")
quiet("a.py", "def f():\n    return 2\n", "good python afterwards")
check(save("tab.py", "if 1:\n\tx=1\n        y=2\n").includes("TabError"), "mixed tabs and spaces")
o = save("b.sh", "#!/bin/bash\nfor i in 1 2; do\n  echo $i\n")
check(o.includes("not valid Bash") && /line \d+/.test(o), "bash loop without done")
o = save("c.json", '{\n  "a": 1,\n  "b": 2,\n}\n')
check(o.includes("not valid JSON") && /line 4/.test(o), "json trailing comma with line: " + o.split("\n")[3])
check(save("tool", "#!/usr/bin/env python3\nprint('x'\n").includes("not valid Python"), "script without extension, by shebang")
check(save("e.py", "x = (\n", { tool: "edit_lines" }).includes("not valid Python"), "edit_lines covered")

// good or not ours
quiet("ok.py", "import os\nx = '\\d'\nprint(f\"{os.sep!r}\")\n", "python with a bad escape warning")
quiet("await.py", "async def f():\n    await g()\n", "async python")
quiet("ok.sh", "a=(1 2)\n[[ ${a[0]} == 1 ]] && cat <<'X'\nunclosed ' quote\nX\n", "bash arrays and heredoc")
quiet("z.sh", "#!/bin/zsh\nfor i (a b) echo $i\n", "zsh script")
quiet("ok.json", '\uFEFF{"a": [1, 2]}', "json with BOM")
quiet("tsconfig.json", '{ // comment\n "a": 1, }', "tsconfig with comments")
quiet(".vscode/settings.json", '{ // comment\n}', "editor settings with comments")
quiet("units.json", '// game config\n{ "a": 1, }', "json with comment lines")
quiet("old.py", "#!/usr/bin/env python2\nprint 1\n", "python 2 script")
check(save("url.json", '{"u": "http://x", }').includes("not valid JSON"), "a URL is not a comment")
quiet("empty.json", "", "empty file")
quiet("page.py.j2", "{% if x %}", "template")
quiet("notes.md", "def f(:", "other file type")
quiet("fail.py", "def f(:", "failed write", { status: "error" })
quiet("run.py", "def f(:", "other tool", { tool: "read" })

// parsed only, never executed, nothing left behind
save("side.py", `open(${JSON.stringify(join(dir, "ran-py"))}, "w")\n`)
save("side.sh", `touch ${join(dir, "ran-sh")}\n`)
check(!existsSync(join(dir, "ran-py")) && !existsSync(join(dir, "ran-sh")), "files are not executed")
check(!readdirSync(dir).includes("__pycache__"), "no __pycache__")
const gone = { tool: "write", sessionID: "s1", input: { path: join(dir, "none.py") }, result: { content: [{ type: "text", text: "saved" }] } }
hook(gone); check(gone.result.content[0].text === "saved", "missing file -> silent")

console.log(fails ? `FAILED ${fails}` : "ALL OK")
process.exit(fails ? 1 : 0)
