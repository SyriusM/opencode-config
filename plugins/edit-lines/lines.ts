// Pure logic of the edit_lines tool (no opencode/effect imports, so the tests can load it directly).
// Idea: the model names WHERE (line numbers from the read output) and checks it with the first/last line text
// compared WITHOUT whitespace, so it never has to copy tabs, NBSP or trailing spaces exactly.

export type LineEditArgs = {
  startLine: number      // 1-based, first line to replace
  endLine: number        // inclusive; endLine = startLine - 1 inserts newText before startLine
  firstLine?: string     // text of startLine as shown by read (whitespace ignored)
  lastLine?: string      // text of endLine as shown by read (whitespace ignored), optional
  newText: string        // replacement; "" deletes the lines
  keepIndent?: boolean   // default true: same number of lines -> every line keeps its old indentation
}

export type LineEditResult =
  | { ok: true; content: string; message: string }
  | { ok: false; message: string }

const SEARCH_WINDOW = 40
const CONTEXT = 2

// whitespace-free comparison key; also drops a pasted read prefix like "12: " or "00012| "
export function norm(s: string): string {
  return s.replace(/^\s*\d+\s*[:|]\s?/, "").replace(/[\s ​﻿]+/g, "")
}

// newText pasted together with read line-number prefixes ("12: foo") -> strip them
export function stripPrefixes(text: string): { text: string; stripped: boolean } {
  const lines = text.split("\n")
  const nonEmpty = lines.filter((l) => l.trim() !== "")
  if (nonEmpty.length === 0) return { text, stripped: false }
  const re = /^\s*\d+(: |\| )/
  if (!nonEmpty.every((l) => re.test(l))) return { text, stripped: false }
  // consecutive numbers only, otherwise it may be real content (e.g. a numbered list)
  const nums = nonEmpty.map((l) => parseInt(l.trim(), 10))
  for (let i = 1; i < nums.length; i++) if (nums[i] !== nums[i - 1] + 1) return { text, stripped: false }
  return { text: lines.map((l) => l.replace(re, "")).join("\n"), stripped: true }
}

// literal "\\t" typed in the leading indentation (model escaped the TAB twice) -> real TAB
export function fixLiteralTabs(text: string): { text: string; fixed: boolean } {
  let fixed = false
  const out = text.split("\n").map((l) => l.replace(/^(?:[ \t]|\\t)+/, (m) => {
    if (!m.includes("\\t")) return m
    fixed = true
    return m.replace(/\\t/g, "\t")
  }))
  return { text: out.join("\n"), fixed }
}

const indentOf = (l: string) => (l.match(/^[ \t]*/) ?? [""])[0]

// 1:1 line replace: in the parts of the line the model did NOT change, keep the file's own whitespace characters
// (NBSP typed as a space, trailing spaces/TABs dropped). Whitespace kinds compare equal; the changed middle is the model's.
const WS = /[\s ​﻿]/
const trailOf = (l: string) => (l.match(/[\s ​﻿]*$/) ?? [""])[0]
export function keepInvisible(oldLine: string, newLine: string): string {
  const ot = trailOf(oldLine), nt = trailOf(newLine)
  const o = oldLine.slice(0, oldLine.length - ot.length), n = newLine.slice(0, newLine.length - nt.length)
  const same = (a: string, b: string) => a === b || (WS.test(a) && WS.test(b))
  let p = 0
  while (p < o.length && p < n.length && same(o[p], n[p])) p++
  let s = 0
  while (s < o.length - p && s < n.length - p && same(o[o.length - 1 - s], n[n.length - 1 - s])) s++
  const body = o.slice(0, p) + n.slice(p, n.length - s) + o.slice(o.length - s)
  return body + (nt === "" ? ot : nt)
}

// the model dropped the indentation: some new line starts at column 0, but every replaced line is indented
// -> give every new line the indentation of the first replaced line (relative indentation kept)
export function reindent(repl: string[], old: string[]): { lines: string[]; indent: string | null } {
  const nonEmpty = repl.filter((l) => l.trim() !== "")
  if (!nonEmpty.length || !old.length) return { lines: repl, indent: null }
  if (!nonEmpty.some((l) => indentOf(l) === "")) return { lines: repl, indent: null }
  const base = indentOf(old.find((l) => l.trim() !== "") ?? "")
  if (base === "" || !old.filter((l) => l.trim() !== "").every((l) => indentOf(l).length >= base.length)) return { lines: repl, indent: null }
  return { lines: repl.map((l) => (l.trim() === "" ? l : base + l)), indent: base }
}

// 11-21 task 30 r3: the model changed the Beta card while meaning Gamma, and reported "ALL OK".
// Name the block the edit landed in (nearest unique heading-like line above), but only where the file repeats
// structure around the edit — in a file without repeats the line number alone is clear.
const HEAD = /<h[1-6]\b|^\s*#{1,6}\s|^\s*(export\s+)?(async\s+)?(def|class|function|fn|func|interface|struct|impl)\s+\w|^\s*\[[^\]]+\]\s*$|^\s*[\w.#:>*\[\]=" -]+\{\s*$|\bid="[^"]+"/
export function blockLabel(lines: string[], i: number, n = 1): string {
  const count = new Map<string, number>()
  for (const l of lines) { const t = l.trim(); if (t) count.set(t, (count.get(t) ?? 0) + 1) }
  const repeated = lines.slice(Math.max(0, i - 2), i + n + 2).some((l) => (count.get(l.trim()) ?? 0) > 1)
  if (!repeated) return ""
  let fallback = -1
  // a unique heading INSIDE the edited lines names the block itself (live 11-21: lines 10-11 = Beta heading + price got "block of Alfa")
  for (let j = i; j < i + n && j < lines.length; j++) if (lines[j].trim() && count.get(lines[j].trim()) === 1 && HEAD.test(lines[j])) { fallback = j; break }
  const inside = fallback >= 0
  // a closing line (</tag>, }, end) at the edit's indentation or less ends the PREVIOUS block: stop there,
  // otherwise editing a card's own first line (<article>) would be named after the card above
  const width = (l: string) => (l.match(/^[ \t]*/) ?? [""])[0].replace(/\t/g, "    ").length
  const editIndent = width(lines.slice(i, i + n).find((l) => l.trim()) ?? "")
  for (let j = i - 1; !inside && j >= 0 && j >= i - 60; j--) {
    const t = lines[j].trim()
    if (/^(<\/[\w:-]+>|[}\])][;,]?|end\b.*|fi|done|esac)$/.test(t) && width(lines[j]) <= editIndent) break
    if (!t || count.get(t) !== 1) continue
    if (HEAD.test(lines[j])) { fallback = j; break }
    if (fallback < 0 && j >= i - 12) fallback = j
  }
  if (fallback < 0) return ""
  const where = n > 1 ? `lines ${i + 1}-${i + n}` : `line ${i + 1}`
  return `\nBlock check: the edit is at ${where}, in the block of line ${fallback + 1}: ${JSON.stringify(lines[fallback].trim().slice(0, 100))}. ` +
    `If you meant a different block, fix it now (that block's unique line is ABOVE the spot).`
}

export function excerpt(lines: string[], from: number, to: number): string {
  const a = Math.max(1, from), b = Math.min(lines.length, to)
  const out: string[] = []
  for (let i = a; i <= b; i++) out.push(`${i}: ${lines[i - 1]}`)
  return out.join("\n")
}

function splitContent(content: string) {
  const eol = content.includes("\r\n") ? "\r\n" : "\n"
  const trailing = content.endsWith("\n")
  const body = trailing ? content.slice(0, content.endsWith("\r\n") ? -2 : -1) : content
  const lines = body === "" ? [] : body.split(/\r?\n/)
  return { eol, trailing, lines }
}

// where does the block (firstLine .. lastLine, `span` lines long) start now? null = not found / ambiguous
function locate(lines: string[], start: number, span: number, first: string, last?: string): number | null {
  const f = norm(first), l = last === undefined ? undefined : norm(last)
  const fits = (s: number) =>
    s >= 1 && s <= lines.length && norm(lines[s - 1]) === f &&
    (l === undefined || span < 1 || (s + span - 1 <= lines.length && norm(lines[s + span - 2]) === l))
  if (fits(start)) return start
  const hits: number[] = []
  for (let s = start - SEARCH_WINDOW; s <= start + SEARCH_WINDOW; s++) if (s !== start && fits(s)) hits.push(s)
  return hits.length === 1 ? hits[0] : null
}

export function applyLineEdit(content: string, args: LineEditArgs): LineEditResult {
  const { eol, trailing, lines } = splitContent(content)
  let { startLine, endLine } = args
  if (!Number.isInteger(startLine) || !Number.isInteger(endLine)) return { ok: false, message: "startLine and endLine must be whole numbers (line numbers from the read output)." }
  const insert = endLine === startLine - 1
  if (startLine < 1 || (!insert && endLine < startLine)) return { ok: false, message: `Bad range ${startLine}-${endLine}. Use endLine >= startLine, or endLine = startLine - 1 to insert before startLine.` }
  if (startLine > lines.length + 1 || endLine > lines.length) return { ok: false, message: `The file has ${lines.length} lines; range ${startLine}-${endLine} is outside it. Read the file again.` }

  let note = ""
  const atEof = insert && startLine === lines.length + 1
  if (!atEof) {
    if (args.firstLine === undefined || norm(args.firstLine) === "" && norm(lines[startLine - 1] ?? "") !== "") {
      return { ok: false, message: `firstLine is required: copy the text of line ${startLine} from the read output (spaces and tabs do not matter).\nNow:\n${excerpt(lines, startLine - CONTEXT, startLine + CONTEXT)}` }
    }
    const span = insert ? 0 : endLine - startLine + 1
    const found = locate(lines, startLine, span, args.firstLine, insert ? undefined : args.lastLine)
    if (found === null) {
      return { ok: false, message:
        `Line ${startLine} is not "${args.firstLine.trim()}"${args.lastLine !== undefined && !insert ? ` (or line ${endLine} is not "${args.lastLine.trim()}")` : ""} — the file changed or the number is wrong. Nothing was edited. Current lines:\n` +
        excerpt(lines, startLine - 3, (insert ? startLine : endLine) + 3) + `\nCall edit_lines again with the numbers and text shown above.` }
    }
    if (found !== startLine) {
      note = `\nNote: the block was at line ${found}, not ${startLine} (the file shifted by ${found - startLine}); edited there.`
      endLine += found - startLine
      startLine = found
    }
  }

  const { text: t0, stripped } = stripPrefixes(args.newText)
  if (stripped) note += "\nNote: removed read line-number prefixes (\"12: \") from newText."
  const { text, fixed } = fixLiteralTabs(t0)
  if (fixed) note += "\nNote: turned literal \\t in the indentation into real TABs."
  let body = text.replace(/\r\n/g, "\n")
  if (body.endsWith("\n")) body = body.slice(0, -1)
  const removed = insert ? 0 : endLine - startLine + 1
  let repl = text === "" ? [] : body.split("\n")
  const oldBlock = insert ? [] : lines.slice(startLine - 1, startLine - 1 + removed)
  if (!insert && args.keepIndent !== false && repl.length === removed) {
    let changed = 0, kept = 0
    repl = repl.map((l, i) => {
      const o = oldBlock[i]
      if (l.trim() === "" || o.trim() === "") return l
      const want = indentOf(o)
      let r = l
      if (indentOf(l) !== want) { changed++; r = want + l.slice(indentOf(l).length) }
      // a whitespace-only change (e.g. "remove trailing spaces", "NBSP -> space") is the point of the edit: do not undo it
      if (norm(o) !== norm(l)) {
        const k = keepInvisible(o, r)
        if (k !== r) { kept++; r = k }
      }
      return r
    })
    if (changed) note += `\nNote: kept the original indentation of ${changed} line(s) (same number of lines replaced). To change indentation on purpose, call again with keepIndent: false.`
    if (kept) note += `\nNote: kept the file's own invisible characters (NBSP, trailing spaces/TABs) in the unchanged parts of ${kept} line(s). If you meant to change those characters, call again with keepIndent: false.`
  } else if (!insert) {
    const ri = reindent(repl, lines.slice(startLine - 1, startLine - 1 + removed))
    if (ri.indent !== null) {
      repl = ri.lines
      note += `\nNote: newText had no indentation; used the indentation of line ${startLine} (${JSON.stringify(ri.indent)}). If that is wrong, edit again with the full indentation.`
    }
  }
  const next = [...lines.slice(0, startLine - 1), ...repl, ...lines.slice(startLine - 1 + removed)]
  const out = next.join(eol) + (trailing || (lines.length === 0 && next.length > 0) ? eol : "")
  const shift = repl.length - removed
  const what = insert ? `inserted ${repl.length} line(s) before line ${startLine}` :
    repl.length === 0 ? `deleted lines ${startLine}-${endLine}` : `replaced lines ${startLine}-${endLine} (${removed}) with ${repl.length} line(s)`
  const after = shift === 0 ? "" : `\nLines after this block moved by ${shift > 0 ? "+" : ""}${shift}: use the numbers below or read again before the next edit_lines.`
  const lastNew = startLine + repl.length - 1
  if (repl.length) note += blockLabel(next, startLine - 1, repl.length)
  return { ok: true, content: out, message: `Done: ${what}.${note}${after}\n${excerpt(next, startLine - CONTEXT, Math.max(lastNew, startLine) + CONTEXT)}` }
}
