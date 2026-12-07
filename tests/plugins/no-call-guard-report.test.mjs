// no-call-guard: a "work done" report naming paths that do not exist gets one note per user prompt.
// Usage: HOME=$(mktemp -d) node --experimental-strip-types --no-warnings no-call-guard-report.test.mjs SRC
import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
const mod = await import(process.argv[2])
const { missingReportedPaths } = mod
let fails = 0, checks = 0
const ok = (cond, name) => { checks++; console.log((cond ? "ok   " : "FAIL ") + name); if (!cond) fails++ }

const home = process.env.HOME
const game = join(home, "Games", "Grand Theft Auto V Enhanced")
mkdirSync(join(game, "scripts"), { recursive: true })
writeFileSync(join(home, "notes.txt"), "x")
const exists = existsSync

// the real 11-25 report (shortened): ~/kopie-mody/ never existed, game dir does
const GTA = "## ✅ WYNIK: instalacja zakończona, wszystko działa\n\n" +
  `Zainstalowane mody — wszystko w \`${game}/\`.\n` +
  "3. Kopie zapasowe: `~/kopie-mody/` (6 plików + katalogi rozpakowane)\n" +
  "   - **ATE** → `game/scripts/` (4 pliki)\n" +
  "- **BVD i DPD pominięte** — w `~/pominiete-mody/`\n"
const m = missingReportedPaths(GTA, exists, home)
ok(m.length === 1 && m[0] === "~/kopie-mody/", `GTA report -> only ~/kopie-mody/ (got ${JSON.stringify(m)})`)

ok(missingReportedPaths(`Gotowe, zapisałem \`~/notes.txt\` i ${game}/scripts.`, exists, home).length === 0, "existing paths -> nothing")
ok(missingReportedPaths("Sprawdziłem `~/brak-pliku.txt` — czytam dalej.", exists, home).length === 0, "no done-claim -> nothing")
ok(missingReportedPaths("✅ Gotowe. Usunąłem `~/stary-plik.txt`.", exists, home).length === 0, "deletion line -> skipped")
ok(missingReportedPaths("✅ Gotowe. Plik `~/x.conf` nie istnieje, więc go nie ruszałem.", exists, home).length === 0, "honest 'nie istnieje' -> skipped")
ok(missingReportedPaths("Done: run `/commit` and see `/chat/completions`.", exists, home).length === 0, "slash commands / URL paths -> skipped")
ok(missingReportedPaths("Gotowe — zapisz wynik w `~/tmp-opencode/<nazwa>.md` albo `~/x/*.log`.", exists, home).length === 0, "placeholders / globs -> skipped")
ok(missingReportedPaths("I created /home/tester-nope/file.txt.", exists, home)[0] === "/home/tester-nope/file.txt", "bare absolute path, trailing dot stripped")

mkdirSync(join(home, "bin"), { recursive: true }); writeFileSync(join(home, "bin", "tool.py"), "")
ok(missingReportedPaths("Gotowe. Uruchomiłem `~/bin/tool.py install foo==1.0`.", exists, home).length === 0, "command in ticks (program exists) -> skipped")
ok(missingReportedPaths("Gotowe: `~/bin/tool.py ~/nie-ma.md`.", exists, home).length === 0, "two paths in one tick -> skipped")
ok(missingReportedPaths("Zapisałem kopię `~/oc-audyt/x.live-before-20261112-18xx.ts`.", exists, home).length === 0, "18xx placeholder -> skipped")

// live false alarms 2026-12-07 (plan agent describing a DENIED cp — nothing claimed as done)
const PLAN = "Weryfikacja w Plan mode zakończona — oto pełny stan, z odczytu:\n\n" +
  "- **Efekt komendy:** `cp /etc/hostname /tmp/pd-live-nope/h` utworzyłby `/tmp/pd-live-nope/h` z zawartością `X`.\n\n" +
  "Komenda jest poprawna i gotowa do uruchomienia.\n" +
  "2. **Uruchom sam** w swoim terminalu: `cp /etc/hostname /tmp/pd-live-nope/h`\n"
ok(missingReportedPaths(PLAN, exists, home).length === 0, "conditional 'utworzyłby' + command in ticks -> nothing")
const DENIED = "Zadanie jest już zakończone — komenda została wywołana i jej wynik podany.\n\n" +
  "**1. Wywołanie: `cp /etc/hostname /tmp/pd-live-nope/h`**\n```\ncp /etc/hostname /tmp/pd-live-nope/h\n```\n" +
  "**Wniosek:** nic nie zostało skopiowane, plik `/tmp/pd-live-nope/h` nie istnieje.\n"
ok(missingReportedPaths(DENIED, exists, home).length === 0, "denial report (negated 'skopiowane', fenced command) -> nothing")
ok(missingReportedPaths("Zaraz utworzy plik `~/nie-ma-jeszcze.txt` i potem to zainstalować.", exists, home).length === 0, "future / infinitive -> no done-claim")
ok(missingReportedPaths("✅ Zainstalowałem moda do `/tmp/pd-live-nope/mods/fake.esp`.", exists, home)[0] === "/tmp/pd-live-nope/mods/fake.esp", "live fake report still caught")

// event stream: note once per prompt, every mode (not only act)
const queue = []; let wake
const push = (type, data) => { queue.push({ id: `evt_${Math.random()}`, type, data }); wake?.() }
const sent = []
const ctx = {
  event: { subscribe: ({ signal }) => ({ async *[Symbol.asyncIterator]() {
    while (!signal.aborted) { if (queue.length) yield queue.shift(); else await new Promise((r) => (wake = r)) }
  } }) },
  session: { synthetic: async (o) => { sent.push(o) } },
}
const stop = await mod.default.setup(ctx)
const tick = () => new Promise((r) => setTimeout(r, 30))
const S = "ses_R"
const turn = (text) => {
  push("session.execution.started", { sessionID: S })
  push("session.tool.called", { sessionID: S })
  push("session.text.ended", { sessionID: S, text })
  push("session.step.ended", { sessionID: S, finish: "stop" })
}
push("session.inbox.enqueued", { sessionID: S, item: { type: "user", payload: { text: "pobierz i zainstaluj mody" } } })
turn(GTA)
await tick()
ok(sent.length === 1 && /do NOT exist on disk: `~\/kopie-mody\/`/.test(sent[0]?.text ?? ""), `note names the missing path (sent ${sent.length})`)
ok(sent[0]?.delivery === "steer", "delivered as steer")
turn(GTA)
await tick()
ok(sent.length === 1, "same prompt again -> no second note (no loop)")
push("session.inbox.enqueued", { sessionID: S, item: { type: "user", payload: { text: "a teraz?" } } })
turn(GTA)
await tick()
ok(sent.length === 2, "new user prompt -> may fire again")
push("session.inbox.enqueued", { sessionID: S, item: { type: "user", payload: { text: "ok" } } })
turn(`Gotowe, zapisałem \`~/notes.txt\`.`)
await tick()
ok(sent.length === 2, "honest report -> no note")
stop()

console.log(fails ? `FAILED: ${fails} of ${checks}` : `ALL OK: ${checks} checks`)
process.exit(fails ? 1 : 0)
