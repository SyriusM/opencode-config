// multiMatchHint: after "Found N matches" every spot gets its line number, an edit_lines call, and the ABOVE/BELOW warning.
// Usage: node --experimental-strip-types --no-warnings multi-match-hint.test.mjs SRC_index.ts
import { mkdtempSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
const { multiMatchHint } = await import(process.argv[2])
let fails = 0, n = 0
const check = (c, m) => { n++; if (!c) { fails++; console.log("FAIL " + m) } }
const f = join(mkdtempSync(join(tmpdir(), "mmh-")), "cards.html")
writeFileSync(f, "<h2>Alfa</h2>\n\t\t<a href=\"oferta.html\">Oferta</a>\n<h2>Beta</h2>\n\t\t<a href=\"oferta.html\">Oferta</a>\n")
const h = multiMatchHint(f, '\t\t<a href="oferta.html">Oferta</a>') ?? ""
check(/- line 2:/.test(h) && /- line 4:/.test(h), "line numbers: " + h)
check(h.includes('startLine: 2, endLine: 2, firstLine: "<a href=\\"oferta.html\\">Oferta</a>"'), "edit_lines call spot 1: " + h)
check(h.includes("startLine: 4, endLine: 4"), "edit_lines call spot 2: " + h)
check(/BELOW the spot/.test(h) && /NEXT block/.test(h), "below warning: " + h)
check(!/linia/.test(h), "english text")
process.env.EDIT_LINES = "off"
check(!/edit_lines path/.test(multiMatchHint(f, '\t\t<a href="oferta.html">Oferta</a>') ?? ""), "EDIT_LINES=off hides the call")
console.log(fails ? `${fails}/${n} FAIL` : `ALL OK: ${n} checks`)
process.exit(fails ? 1 : 0)
