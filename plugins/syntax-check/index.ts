import { appendFileSync, mkdirSync, readFileSync, statSync } from "node:fs"
import { homedir } from "node:os"
import { basename, isAbsolute, join } from "node:path"
import { spawnSync } from "node:child_process"

// SYNTAX-CHECK — after every successful write/edit of a Python, Bash or JSON file parses it (never runs it)
// and appends the syntax error to the tool result, so the model repairs it right away.
// Reason (2026-12-27): nothing in the stack looked at these files until the model ran them, and some it never runs.
// Hook V2: ctx.tool.hook("execute.after"). Never throws; a missing checker or a timeout = silence.
// Disable: SYNTAX_CHECK=off. Log: ~/.mempalace/hook_state/syntax_check.log

const LOG = join(homedir(), ".mempalace", "hook_state", "syntax_check.log")
const MAX_BYTES = 2_000_000
const MAX_TEXT = 600

function log(line: string) {
  try {
    mkdirSync(join(LOG, ".."), { recursive: true })
    appendFileSync(LOG, `[${new Date().toISOString()}] ${line}\n`)
  } catch {}
}

export type Kind = "python" | "bash" | "json"

// JSON files that officially allow comments / trailing commas
const JSONC = /^(tsconfig|jsconfig)([.-].*)?\.json$|^(devcontainer|\.eslintrc|\.babelrc|\.swcrc)(\.json)?$/i

export function kindOf(path: string, text: string): Kind | null {
  const name = basename(path)
  if (/\.(j2|jinja2?|tmpl|tpl|template|in)$/i.test(name)) return null
  if (/\.pyi?$/i.test(name)) return /^#!.*\bpython2/.test(text) ? null : "python"
  if (/\.(sh|bash)$/i.test(name)) return /^#!.*\b(zsh|fish|ksh)\b/.test(text) ? null : "bash"
  // a line that starts with a comment = the program reading this file allows comments (game and editor configs)
  if (/\.json$/i.test(name)) return JSONC.test(name) || /^\s*(\/\/|\/\*)/m.test(text) || /[\\/]\.(vscode|zed)[\\/]/.test(path) ? null : "json"
  if (!name.includes(".")) {
    const first = text.slice(0, 200).split("\n")[0]
    if (/^#!.*\bpython3?(\.\d+)?\b/.test(first)) return "python"
    if (/^#!.*\b(ba|da)?sh\b/.test(first)) return "bash"
  }
  return null
}

// source goes through stdin: no .pyc files, and nothing next to the checked file can be imported (-I)
const PY = [
  "import sys, warnings",
  "warnings.simplefilter('ignore')",
  "try:",
  "    compile(sys.stdin.buffer.read(), 'file', 'exec', dont_inherit=True)",
  "except SyntaxError as e:",
  "    print(f'line {e.lineno}: {type(e).__name__}: {e.msg}')",
  "    if e.text: print('    ' + e.text.strip()[:160])",
  "    sys.exit(1)",
  "except ValueError as e:",
  "    print(f'ValueError: {e}')",
  "    sys.exit(1)",
].join("\n")

// null = fine or not checkable, string = the error to show
export function syntaxError(kind: Kind, text: string): string | null {
  if (!text.trim()) return null
  if (kind === "json") {
    try { JSON.parse(text.replace(/^\uFEFF/, "")); return null } catch (e: any) {
      const msg = String(e?.message ?? e)
      const pos = Number((msg.match(/position (\d+)/) || [])[1])
      const line = Number.isFinite(pos) && !/line \d+/.test(msg) ? ` (line ${text.slice(0, pos).split("\n").length})` : ""
      return (msg + line).slice(0, MAX_TEXT)
    }
  }
  const [cmd, args] = kind === "python" ? ["python3", ["-I", "-c", PY]] : ["bash", ["--norc", "-n"]]
  const r = spawnSync(cmd as string, args as string[], {
    input: text, encoding: "utf8", timeout: 5000, env: { ...process.env, LC_ALL: "C.UTF-8", BASH_ENV: "" },
  })
  if (r.error || r.signal || r.status === 0 || r.status === null) return null
  const out = String((kind === "python" ? r.stdout : r.stderr) || "").trim()
  return out ? out.replace(/^bash: /gm, "").slice(0, MAX_TEXT) : null
}

function append(ev: any, text: string): string[] {
  const targets: string[] = []
  const res = ev.result
  if (res && Array.isArray(res.content)) {
    const last = [...res.content].reverse().find((x: any) => x && typeof x.text === "string")
    if (last) { last.text += text; targets.push("result.content") }
    else { res.content.push({ type: "text", text: text.trim() }); targets.push("result.content+") }
  }
  if (res && typeof res.output === "string") { res.output += text; targets.push("result.output") }
  if (typeof ev.output === "string") { ev.output += text; targets.push("output") }
  return targets
}

const broken = new Map<string, string>() // session+file → last error (repeat = short note, repaired = one "OK" line)

export default {
  id: "syntax-check",
  async setup(ctx: any) {
    if (process.env.SYNTAX_CHECK === "off") {
      log("syntax-check disabled (SYNTAX_CHECK=off)")
      return
    }
    log("plugin-load syntax-check")
    await ctx.tool.hook("execute.after", (ev: any) => {
      try {
        if (!/^(write|edit|multiedit|edit_lines)$/.test(String(ev.tool ?? ""))) return
        if (ev.status === "error" || ev.result?.metadata?.error === true) return
        let fp = String(ev.input?.filePath ?? ev.input?.path ?? "")
        if (!fp) return
        if (!isAbsolute(fp)) fp = join(String(ev.directory ?? ev.cwd ?? process.cwd()), fp)
        const st = statSync(fp)
        if (!st.isFile() || st.size > MAX_BYTES) return
        const text = readFileSync(fp, "utf8")
        const kind = kindOf(fp, text)
        if (!kind) return
        const key = `${ev.sessionID}\u0000${fp}`
        const err = syntaxError(kind, text)
        const before = broken.get(key)
        if (!err) {
          if (before === undefined) return
          broken.delete(key)
          append(ev, `\n\nsyntax-check: ${basename(fp)} parses correctly again.`)
          log(`FIXED ${kind} ${fp} ses=${ev.sessionID ?? "?"}`)
          return
        }
        if (broken.size > 200) broken.clear()
        broken.set(key, err)
        const note = before === err
          ? `\n\nsyntax-check (automatic): ${basename(fp)} still has the same syntax error: ${err}`
          : `\n\nsyntax-check (automatic): the file was saved, but ${fp} is not valid ${kind === "json" ? "JSON" : kind === "bash" ? "Bash" : "Python"}:\n${err}\n` +
            "Read the lines around it and fix the file before you go on."
        log(`ERROR ${kind} ${fp} ses=${ev.sessionID ?? "?"} → ${append(ev, note).join(",") || "NO TARGET"}: ${err.split("\n")[0]}`)
      } catch (e) {
        log(`syntax-check failed: ${e}`)
      }
    })
  },
}
