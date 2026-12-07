// tool-input-fix: lesson recall must not fire on the generic Polish "no such file" message.
// Usage: node --experimental-strip-types lesson-generic.test.mjs SRC
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

// own fake home, set before the import: the plugin reads lessons from $HOME
const home = mkdtempSync(join(tmpdir(), "lesson-generic-"))
const mine = join(home, "oc-audyt", "kopalnia")
mkdirSync(mine, { recursive: true })
const LESSON = "projects-decompiled.md"
writeFileSync(join(mine, LESSON), "OBJAW: nie-ma-takiego-pliku-ani-katalogu Projects DECOMPILED RE-TCE\nPRZYCZYNA: guessed path\nNAPRAWA: run ls first\n")
process.env.HOME = home

const { matchLesson } = await import(resolve(process.argv[2]))
let fails = 0
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); if (!cond) fails++ }

check(!matchLesson("ls: nie ma dostępu do '/tmp/opencode/mods/': Nie ma takiego pliku ani katalogu"),
  "unrelated ls error -> no lesson")
check(!matchLesson("cat: /home/tester/Pobrane/notes.txt: Nie ma takiego pliku ani katalogu"),
  "unrelated cat error -> no lesson")
check(matchLesson("cat: /home/tester/Projects/DECOMPILED/main.c: Nie ma takiego pliku ani katalogu")?.file === LESSON,
  "matching path -> lesson still recalled")

rmSync(home, { recursive: true, force: true })
console.log(fails ? `FAILED: ${fails} of 3` : "ALL OK: 3 checks")
process.exit(fails ? 1 : 0)
