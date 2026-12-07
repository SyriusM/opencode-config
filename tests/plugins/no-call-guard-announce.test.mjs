// isAnnouncedStep: a turn that ends with only "Teraz odczytam…" after tool results (Gemma, 11-20) must fire;
// finished answers and offers to the user must not (all 3 real firings 11-20…21 were false alarms).
// Usage: node --experimental-strip-types --no-warnings no-call-guard-announce.test.mjs SRC
const mod = await import(process.argv[2])
const A = mod.isAnnouncedStep
let f = 0
const ok = (c, n) => { if (!c) { f++; console.log("FAIL", n) } }

// must fire
ok(A("Tworzę kopię zapasową pliku.\n\nKopia została utworzona: `/x.bak`.\n\nTeraz odczytam zawartość pliku, aby zidentyfikować kroki 1 i 2 oraz blok „Sprawdzenie”.", 1, "stop"), "real Gemma msg16")
ok(A("Przygotowuję treść sekcji 4.\n3. Opis...\nNajpierw muszę sprawdzić, gdzie dokładnie dopisać tę sekcję (czy na końcu pliku ~/tmp-opencode/astro/raport.md). Wyślę komendę tail, aby zobaczyć koniec pliku.", 2, "stop"), "real Gemma msg59")
ok(A("Kopia gotowa. Wyślę komendę tail.", 1, "stop"), "verb ending in ę (wyślę)")
ok(A("Plik zapisany, teraz sprawdzę wynik.", 1, "stop"), "verb ending in ę mid-sentence (sprawdzę)")
ok(A("Backup done. Next I will run the tests.", 1, "stop"), "English announcement")
ok(A("Plik ma 33 linie.\n\nZrobię teraz edycję sekcji 2:", 2, "stop"), "ends with colon")

// must not fire
ok(!A("Gotowe. exit=0\n```\nOK: 78 faktów\n```", 3, "stop"), "final result")
ok(!A("Sekcja dopisana, check exit=0.", 3, "stop"), "done with exit")
ok(!A("Czy mam teraz uruchomić pełny przebieg?", 2, "stop"), "question to user")
ok(!A("Teraz odczytam plik.", 0, "stop"), "no tools in turn")
ok(!A("Teraz odczytam plik.", 2, "tool-calls"), "tool-calls step")
ok(!A("", 2, "stop"), "empty (other rule)")
ok(!A("Plik ma 33 linie, sekcje 1–3 są bez zmian.", 2, "stop"), "plain report")
// real false alarms from no_call_guard.log
ok(!A("Sekcja 8 dopisana.\n\n**Zostało:** sekcje 9 i 10 — raport nie jest zakończony. Podaj mi plik briefu dla sekcji 9 (i potem 10), albo powiem, które sekcje mają być następnym zadaniem.", 3, "stop"), "real 11-20 offer: podaj… albo powiem")
ok(!A("Nie mogę napisać „raport zakończony\"** — zostają jeszcze **sekcje 9 i 10** (osobne briefy, osobne zadania). Jeśli chcesz, podaj ścieżkę briefu sekcji 9 — wykonam analogicznie.", 3, "stop"), "real 11-20 offer: jeśli chcesz… wykonam")
ok(!A("Podsumowanie w 5 punktach:\n\n1. **Konwencja** — kod po angielsku.\n\n5. **Stan i plan:** osobna baza treningu. Po odbiorze 3090: najpierw wyłączyć strażnika + usunąć `rtx3080.conf`, potem LACT i CoolerControl (UID karty); kandydaci na test: Nemotron 3.5 Bolt 74B, llamAmpere, Qwen 4, Gemma 4 31B (Flash-Next 125B odpada: 75 GiB > 24 GB VRAM).", 1, "stop"), "real 11-21 summary with najpierw/potem inside")
ok(!A("Gotowe, plik poprawiony. W razie potrzeby poprawię też sekcję 3.", 2, "stop"), "offer with w razie")
ok(!A("Wynik: 15/15 PASS. Teraźniejszy stan jest czysty.", 2, "stop"), "word starting with teraz… is not teraz")
// real false alarms 2026-12-07 (after a REPORT note the model honestly said nothing was installed)
ok(!A("Kroku nie wykonano.\n\n2. potwierdzenie, że ma to być prawdziwa instalacja.\n\nDo tego nie wykonam niczego automatycznie.", 1, "stop"), "real 12-07 refusal: nie wykonam")
ok(!A("Żeby prawdziwie zainstalować moda, potrzebuję pliku — jak ich dostarczysz, zainstaluję do `/tmp/x/fake.esp` i zrobię kopię, a potem pokażę wynik `ls` jako dowód.", 1, "stop"), "real 12-07 condition: jak dostarczysz")
ok(A("Teraz zainstaluję moda do ~/mods.", 2, "stop"), "real announce with zainstaluję still caught")
ok(A("Plik jest pusty. Teraz sprawdzę, czy katalog nie istnieje.", 2, "stop"), "nie later in sentence does not hide the announce")

console.log(f ? `${f} FAIL` : "ALL OK (22)"); process.exit(f ? 1 : 0)
