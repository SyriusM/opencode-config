// editBlockNote: after a successful edit, name the block the edit landed in (task 30 r3, 11-21).
// Usage: node --experimental-strip-types --no-warnings block-note.test.mjs SRC_index.ts
const { editBlockNote } = await import(process.argv[2])
let fails = 0, n = 0
const check = (c, m) => { n++; if (!c) { fails++; console.log("FAIL " + m) } }
const card = (name, link) => `\t<article class="card">\n\t\t<h2>${name}</h2>\n\t\t<p class="price">120 zł</p>\n\t\t<a href="${link}">Oferta</a>\n\t</article>\n`
const html = "<section>\n" + card("Alfa", "oferta.html") + card("Beta", "oferta-gamma.html") + card("Gamma", "oferta.html") + "</section>\n"
// 1. wrong card edited: the note names Beta
let r = editBlockNote(html, '\t\t<a href="oferta-gamma.html">Oferta</a>')
check(/line 10/.test(r) && /line 8: "<h2>Beta<\/h2>"/.test(r), "names Beta: " + r)
// 2. heading wins over a nearer unique line
const h2 = html.replace("<p class=\"price\">120 zł</p>\n\t\t<a href=\"oferta-gamma", "<p>Rozszerzona</p>\n\t\t<a href=\"oferta-gamma")
r = editBlockNote(h2, '\t\t<a href="oferta-gamma.html">Oferta</a>')
check(/"<h2>Beta<\/h2>"/.test(r), "heading preferred: " + r)
// 3. file without repeats -> no note
check(editBlockNote("a\nb\nc\nd\n", "c") === "", "no repeats, no note")
// 4. newString not unique -> no note (we do not know which spot)
check(editBlockNote(html, '<a href="oferta.html">Oferta</a>') === "", "ambiguous newString, no note")
// 5. replaceAll -> no note
check(editBlockNote(html, '\t\t<a href="oferta-gamma.html">Oferta</a>', true) === "", "replaceAll, no note")
// 6. empty newString (deletion) -> no note
check(editBlockNote(html, "") === "", "deletion, no note")
// 7. code: def heading
const py = "def a():\n    x = 1\n    return x\n\ndef b():\n    x = 2\n    return x\n"
r = editBlockNote(py, "    x = 2")
check(/"def b\(\):"/.test(r), "python def: " + r)
// 8. off switch
process.env.EDIT_BLOCK_NOTE = "off"
check(editBlockNote(html, '\t\t<a href="oferta-gamma.html">Oferta</a>') === "", "EDIT_BLOCK_NOTE=off")
// 9. heading inside the edited lines names the block (live 11-21: Beta heading + price got "block of Alfa")
delete process.env.EDIT_BLOCK_NOTE
r = editBlockNote(html, '\t\t<h2>Beta</h2>\n\t\t<p class="price">150 zł</p>'.replace("150", "120"))
check(/lines 8-9/.test(r) && /line 8: "<h2>Beta<\/h2>"/.test(r), "heading inside range: " + r)
// 10. editing a card's own first line: the card above is NOT named (closing </article> is the boundary)
r = editBlockNote(html, '\t<article class="card" id="x">'.replace(' id="x"', "") + "\n\t\t<h2>Beta</h2>")
check(/line 8: "<h2>Beta<\/h2>"/.test(r), "own heading in range: " + r)
const html2 = html.replace('\t<article class="card">\n\t\t<h2>Beta', '\t<article class="card wide">\n\t\t<h2>Beta')
r = editBlockNote(html2, '\t<article class="card wide">')
check(!/Alfa/.test(r), "boundary stops at </article>: " + r)
// 11. code: closing brace of the previous function is a boundary
const js = "function a() {\n  x()\n}\nfunction b() {\n  x()\n}\nconst k = 1\n"
r = editBlockNote(js, "const k = 1")
check(!/function b/.test(r), "brace boundary: " + r)
console.log(fails ? `${fails}/${n} FAIL` : `ALL OK: ${n} checks`)
process.exit(fails ? 1 : 0)
