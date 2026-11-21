import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { isAbsolute, join, resolve } from "node:path"
import { Schema } from "effect"
import { applyLineEdit } from "./lines.ts"

// EDIT-LINES — an extra edit tool: replace lines startLine..endLine (numbers from the read output) with newText.
// The place is checked by the text of the first/last line with whitespace ignored, so the model never has to
// copy indentation exactly. Reason (night health report 11-21): ~30% of edits right after an exact
// "Could not find oldString" hint failed again (tabs after spaces, NBSP, trailing spaces copied wrong).
// Disable: EDIT_LINES=off. Log: ~/.mempalace/hook_state/edit_lines.log

const HOME = homedir()
const LOG = join(HOME, ".mempalace", "hook_state", "edit_lines.log")

function log(line: string) {
  try {
    mkdirSync(join(LOG, ".."), { recursive: true })
    appendFileSync(LOG, `[${new Date().toISOString()}] ${line}\n`)
  } catch {}
}

const DESCRIPTION =
  "Edit a file by LINE NUMBERS from the read output: lines startLine..endLine (inclusive) are replaced with newText. " +
  "Use it instead of edit when indentation is tricky (tabs, mixed whitespace) or edit failed with \"Could not find oldString\". " +
  "firstLine = the text of line startLine as read shows it (without the \"12: \" prefix); spaces and tabs in it do not matter, " +
  "it only proves you have the right place. lastLine = the text of line endLine, recommended when replacing several lines. " +
  "newText = the new lines, no line-number prefixes; \"\" deletes the lines. When you replace N lines with N lines, each line keeps its ORIGINAL indentation automatically (you do not need to copy tabs), and NBSP/trailing spaces in the parts of a line you did not change stay as in the file; a line where you change ONLY whitespace is written exactly as you give it. keepIndent: false turns all of that off. " +
  "To insert without replacing, set endLine = startLine - 1 (the text goes before startLine). " +
  "After an edit that adds or removes lines, the following line numbers move: use the numbers in the result."

export default {
  id: "edit-lines",
  async setup(ctx: any) {
    if (process.env.EDIT_LINES === "off") {
      log("edit-lines disabled (EDIT_LINES=off)")
      return
    }
    const baseDir = String(ctx?.location?.directory ?? process.cwd())
    await ctx.tool.transform((draft: any) => {
      draft.add({
        id: "edit_lines",
        name: "edit_lines",
        description: DESCRIPTION,
        options: { codemode: false, permission: "edit" },
        input: Schema.Struct({
          path: Schema.String.annotate({ description: "File to edit (absolute path preferred)" }),
          startLine: Schema.Union([Schema.Number, Schema.String]).annotate({ description: "First line to replace, 1-based, from the read output" }),
          endLine: Schema.Union([Schema.Number, Schema.String]).annotate({ description: "Last line to replace (inclusive). startLine - 1 = insert before startLine" }),
          firstLine: Schema.optional(Schema.String.annotate({ description: "Text of line startLine as read shows it; whitespace ignored. Required unless appending at the end of the file" })),
          lastLine: Schema.optional(Schema.String.annotate({ description: "Text of line endLine as read shows it; whitespace ignored" })),
          newText: Schema.String.annotate({ description: "Replacement lines with real indentation; \"\" deletes the lines" }),
          keepIndent: Schema.optional(Schema.Union([Schema.Boolean, Schema.String]).annotate({ description: "Default true: when replacing N lines with N lines each line keeps its original indentation. false = use the indentation from newText exactly" })),
        }),
        output: Schema.String,  // execute still returns {title, output, metadata}: a bare string crashes opencode ("a is not an Object")
        execute: async (args: any) => {
          const p = String(args?.path ?? "")
          const file = isAbsolute(p) ? p : resolve(baseDir, p.replace(/^~(?=\/)/, HOME))
          if (!p || !existsSync(file)) {
            log(`NOFILE ${file}`)
            throw new Error(`File not found: ${file}. edit_lines only changes existing files; create new ones with write.`)
          }
          const before = readFileSync(file, "utf8")
          const r = applyLineEdit(before, {
            startLine: Number(args.startLine), endLine: Number(args.endLine),
            firstLine: args.firstLine, lastLine: args.lastLine, newText: String(args.newText ?? ""),
            keepIndent: args.keepIndent === false || args.keepIndent === "false" ? false : true,
          })
          if (!r.ok) {
            log(`FAIL ${file} ${args.startLine}-${args.endLine} ${r.message.split("\n")[0].slice(0, 120)}`)
            throw new Error(r.message)
          }
          writeFileSync(file, r.content)
          log(`OK ${file} ${args.startLine}-${args.endLine} ${r.message.split("\n")[0].slice(0, 120)}`)
          return { title: file, output: `${file}\n${r.message}`, metadata: {} }
        },
      })
    })
    log("edit_lines registered")
  },
}
