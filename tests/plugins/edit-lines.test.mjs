// edit-lines: replacing lines by number, checked by first/last line text with whitespace ignored.
// Usage: node --experimental-strip-types --no-warnings edit-lines.test.mjs SRC_lines.ts
const { applyLineEdit, stripPrefixes, keepInvisible } = await import(process.argv[2])
let fails = 0, n = 0
const check = (cond, msg) => { n++; if (!cond) { fails++; console.log("FAIL " + msg) } }
const ed = (c, a) => applyLineEdit(c, a)

const F = "a\n\tb\n    \tc \nd\ne\n"
// 1. plain replace, firstLine without the tricky whitespace
let r = ed(F, { startLine: 3, endLine: 3, firstLine: "c", newText: "\tC" })
check(r.ok && r.content === "a\n\tb\n    \tC\u00a0\nd\ne\n", "replace one line (original indentation + trailing NBSP kept): " + JSON.stringify(r))
// 2. multi-line replace with lastLine
r = ed(F, { startLine: 2, endLine: 4, firstLine: "b", lastLine: "d", newText: "X\nY" })
check(r.ok && r.content === "a\nX\nY\ne\n" && /moved by -1/.test(r.message), "replace 3 with 2: " + JSON.stringify(r))
// 3. wrong firstLine -> error with current lines, file unchanged
r = ed(F, { startLine: 2, endLine: 2, firstLine: "zzz", newText: "Q" })
check(!r.ok && /Nothing was edited/.test(r.message) && /2: \tb/.test(r.message), "mismatch error: " + JSON.stringify(r))
// 4. shifted file: block found nearby
r = ed("new1\nnew2\n" + F, { startLine: 2, endLine: 2, firstLine: "b", newText: "B" })
check(r.ok && r.content === "new1\nnew2\na\n\tB\n    \tc \nd\ne\n" && /was at line 4/.test(r.message), "shift found: " + JSON.stringify(r))
// 5. ambiguous shift -> refuse
r = ed("x\nx\nq\nx\n", { startLine: 3, endLine: 3, firstLine: "x", newText: "Y" })
check(!r.ok, "ambiguous refused: " + JSON.stringify(r))
// 6. insert before a line
r = ed(F, { startLine: 2, endLine: 1, firstLine: "b", newText: "ins" })
check(r.ok && r.content === "a\nins\n\tb\n    \tc \nd\ne\n", "insert: " + JSON.stringify(r))
// 7. append at end of file, no firstLine needed
r = ed(F, { startLine: 6, endLine: 5, newText: "f" })
check(r.ok && r.content === F + "f\n", "append: " + JSON.stringify(r))
// 8. delete lines
r = ed(F, { startLine: 4, endLine: 5, firstLine: "d", lastLine: "e", newText: "" })
check(r.ok && r.content === "a\n\tb\n    \tc \n", "delete: " + JSON.stringify(r))
// 9. CRLF preserved
r = ed("a\r\nb\r\nc\r\n", { startLine: 2, endLine: 2, firstLine: "b", newText: "B" })
check(r.ok && r.content === "a\r\nB\r\nc\r\n", "crlf: " + JSON.stringify(r))
// 10. no trailing newline preserved
r = ed("a\nb", { startLine: 2, endLine: 2, firstLine: "b", newText: "B" })
check(r.ok && r.content === "a\nB", "no trailing nl: " + JSON.stringify(r))
// 11. pasted read prefixes in newText and firstLine are stripped
r = ed(F, { startLine: 1, endLine: 1, firstLine: "1: a", newText: "1: A\n2: A2" })
check(r.ok && r.content.startsWith("A\nA2\n\tb") && /removed read line-number/.test(r.message), "prefix strip: " + JSON.stringify(r))
// 12. a real numbered list is not stripped
check(!stripPrefixes("1: one\n3: three").stripped, "non-consecutive numbers kept")
// 13. missing firstLine -> error
r = ed(F, { startLine: 2, endLine: 2, newText: "Q" })
check(!r.ok && /firstLine is required/.test(r.message), "firstLine required: " + JSON.stringify(r))
// 14. out of range
r = ed(F, { startLine: 9, endLine: 9, firstLine: "x", newText: "Q" })
check(!r.ok && /has 5 lines/.test(r.message), "out of range: " + JSON.stringify(r))
// 15. lastLine mismatch -> refuse
r = ed(F, { startLine: 2, endLine: 3, firstLine: "b", lastLine: "nope", newText: "Q" })
check(!r.ok, "lastLine mismatch refused: " + JSON.stringify(r))
// 16. trailing newline in newText does not add an empty line
r = ed(F, { startLine: 1, endLine: 1, firstLine: "a", newText: "A\n" })
check(r.ok && r.content === "A\n\tb\n    \tc \nd\ne\n", "newText trailing nl: " + JSON.stringify(r))

// 17. model dropped the indentation -> indentation of the replaced line is used
r = ed(F, { startLine: 2, endLine: 2, firstLine: "b", newText: "B" })
check(r.ok && r.content.split("\n")[1] === "\tB" && /kept the original indentation/.test(r.message), "reindent single: " + JSON.stringify(r))
r = ed("x\n    \tsum += i\n", { startLine: 2, endLine: 2, firstLine: "sum += i", newText: "total += i" })
check(r.ok && r.content === "x\n    \ttotal += i\n", "reindent tab-after-spaces: " + JSON.stringify(r))
// 18. relative indentation kept when re-indenting a block
r = ed("def f():\n    a\n    b\n", { startLine: 2, endLine: 3, firstLine: "a", lastLine: "b", newText: "if x:\n    a\nb" })
check(r.ok && r.content === "def f():\n    if x:\n        a\n    b\n", "reindent block: " + JSON.stringify(r))
// 19. intended indentation is not touched; dedent to column 0 of a top-level line is not touched
r = ed(F, { startLine: 1, endLine: 1, firstLine: "a", newText: "A" })
check(r.ok && r.content.startsWith("A\n"), "top-level unchanged: " + JSON.stringify(r))
// 20. literal \t in the indentation -> TAB; \t inside code kept
r = ed(F, { startLine: 2, endLine: 2, firstLine: "b", newText: "\\t\\tprint('a\\tb')", keepIndent: false })
check(r.ok && r.content.split("\n")[1] === "\t\tprint('a\\tb')" && /literal/.test(r.message), "literal tab: " + JSON.stringify(r))
// 21. numbers given as strings (models send "2")
r = ed(F, { startLine: Number("2"), endLine: Number("2"), firstLine: "b", newText: "\tB" })
check(r.ok, "string numbers via Number(): " + JSON.stringify(r))

// 22. 1:1 replace with spaces where the file has space+TAB (live test 11-21) -> original indentation kept
r = ed("x\n    \tsum = 0\n    \t\tsum += i\n", { startLine: 2, endLine: 3, firstLine: "sum = 0", lastLine: "sum += i", newText: "    total = 0\n        total += i" })
check(r.ok && r.content === "x\n    \ttotal = 0\n    \t\ttotal += i\n", "keep indent 1:1: " + JSON.stringify(r))
// 23. keepIndent false -> newText indentation exactly
r = ed("x\n    \tsum = 0\n", { startLine: 2, endLine: 2, firstLine: "sum = 0", newText: "    total = 0", keepIndent: false })
check(r.ok && r.content === "x\n    total = 0\n", "keepIndent false: " + JSON.stringify(r))

// 24. NBSP inside the unchanged part of the line survives a plain space typed by the model (task 30)
r = ed("x\n\t<b>120\u00a0zł</b> \n", { startLine: 2, endLine: 2, firstLine: "<b>120 zł</b>", newText: "\t<b>150 zł</b>" })
check(r.ok && r.content === "x\n\t<b>150\u00a0zł</b> \n" && /invisible characters/.test(r.message), "nbsp kept: " + JSON.stringify(r))
// 25. the changed middle is the model's own text
check(keepInvisible("a\u00a0b c", "a b X") === "a\u00a0b X", "middle from model: " + JSON.stringify(keepInvisible("a\u00a0b c", "a b X")))
// 26. trailing whitespace typed by the model wins
check(keepInvisible("foo\u00a0", "bar  ") === "bar  ", "model trailing wins")
// 27. a space the model ADDS stays a space
check(keepInvisible("ab", "a b") === "a b", "added space: " + JSON.stringify(keepInvisible("ab", "a b")))
// 28. whitespace-only change is intended: trailing spaces removed, NBSP -> space (side-agent note 11-21)
r = ed("x\nfoo  \nA\u00a0b\n", { startLine: 2, endLine: 3, firstLine: "foo", lastLine: "A b", newText: "foo\nA b" })
check(r.ok && r.content === "x\nfoo\nA b\n" && !/invisible characters/.test(r.message), "whitespace-only edit kept: " + JSON.stringify(r))
// 29. the kept-invisible note tells how to turn it off
r = ed("x\n<b>1\u00a0zł</b>\n", { startLine: 2, endLine: 2, firstLine: "<b>1 zł</b>", newText: "<b>2 zł</b>" })
check(r.ok && /keepIndent: false/.test(r.message), "note names keepIndent: " + JSON.stringify(r))
// 30. block check: edit inside repeated cards names the card (task 30 r3)
const cards = ["Alfa", "Beta", "Gamma"].map((x) => `<article>\n<h2>${x}</h2>\n<a href="o.html">O</a>\n</article>`).join("\n") + "\n"
r = ed(cards, { startLine: 7, endLine: 7, firstLine: '<a href="o.html">O</a>', newText: '<a href="o-b.html">O</a>' })
check(r.ok && /in the block of line 6: "<h2>Beta<\/h2>"/.test(r.message), "block check: " + JSON.stringify(r.message))
// 31. no repeated structure -> no block check
r = ed("a\nb\nc\n", { startLine: 2, endLine: 2, firstLine: "b", newText: "B" })
check(r.ok && !/Block check/.test(r.message), "no block check without repeats")
// 32. heading inside the edited range wins over the one above
r = ed(cards, { startLine: 6, endLine: 7, firstLine: "<h2>Beta</h2>", lastLine: '<a href="o.html">O</a>', newText: '<h2>Beta</h2>\n<a href="o-b.html">O</a>' })
check(r.ok && /in the block of line 6: "<h2>Beta<\/h2>"/.test(r.message), "heading inside range: " + JSON.stringify(r.message))
// 33. editing a card's own <article> line: the card above is not named (</article> is the boundary)
r = ed(cards, { startLine: 5, endLine: 5, firstLine: "<article>", newText: '<article class="b">' })
check(r.ok && !/Alfa/.test(r.message), "boundary: " + JSON.stringify(r.message))
console.log(fails ? `${fails}/${n} FAIL` : `${n}/${n} OK`)
process.exit(fails ? 1 : 0)
