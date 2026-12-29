# opencode-config

Wtyczki i skrypty dla [opencode](https://opencode.ai) 2.x na **lokalnych modelach**. Pomagają ograniczyć powtarzanie tych samych błędów narzędzi i dają modelowi tło z [MemPalace](https://github.com/MemPalace/mempalace).

To czysty kod, bez konfiguracji modeli, promptów i danych.

> 🇬🇧 English version: [README.md](README.md). Kod, komunikaty i prompty agentów są po angielsku (modele lepiej sobie z nim radzą); model odpowiada w języku użytkownika.

📝 Blog post on why and how: [English](https://syriusm.github.io/syriusm-blog/wpis-freecode-en.html) · [po polsku](https://syriusm.github.io/syriusm-blog/wpis-freecode.html).

## Zawartość

| Ścieżka | Co robi |
|---|---|
| `plugins/tool-input-fix` | Poprawia typowe błędy wejścia lokalnych modeli, zanim narzędzie ruszy: wyciek `</code>` z szablonu, `\"` poza stringami, ref-y Playwrighta, ms→s. Przerywa pętle identycznych nieudanych wywołań (`STOP` po 2×). Przy błędzie dokleja **KNOWN FIX** z kopalni wniosków. |
| `plugins/lesson-draft` | Po każdej turze zbiera błędy narzędzi ze strumienia zdarzeń. Powtarzający się wzorzec zapisuje jako szkic lekcji do ręcznego przeglądu (`~/tmp-opencode/lessons-draft.md`). |
| `plugins/palace-context` + `bin/palace-context` | Dokleja do promptu systemowego do 3 notatek z MemPalace dla katalogu sesji, tylko ze skrzydeł wybranych przy instalacji (domyślnie wszystkich; próg podobieństwa 0,57). Gdy embeddingi nie działają, dokleja ostrzeżenie zamiast pustki. |
| `plugins/auto-thinking` | Dynamiczny limit myślenia dla wariantu „auto”: nowe polecenie → medium, udane narzędzie → low, błędy albo `LOOP-STOP` → high (podmienia `auto_thinking` na `thinking_budget_tokens` w zapytaniu). Gdy nie zadziała, serwer stosuje własny limit. |
| `plugins/no-call-guard` | Wykrywa turę, w której model pokazał komendę z „wynikiem”, ale nie wywołał narzędzia (zmyślony wynik). Domyślnie tylko loguje; z `NO_CALL_GUARD=act` dopisuje notkę, która każe uruchomić komendę albo przyznać, że jej nie uruchamiał. |
| `plugins/power-cost` | Wtyczka TUI: koszt prądu GPU od startu. Stawka: ręczna z `POWER_COST_PER_KWH` (+ `POWER_COST_CURRENCY`; stara `POWER_COST_PLN_PER_KWH` też działa), inaczej średnia dla gospodarstw domowych z Eurostatu (`nrg_pc_204`, 2500–4999 kWh/rok, z podatkami, ostatnie półrocze) dla kraju z `POWER_COST_COUNTRY` albo `LANG`, w walucie kraju, cache `~/.cache/power-cost.json` na 30 dni; bez sieci i cache 1,26 zł/kWh i stan karty z `nvidia-smi`. W pasku bocznym sekcja „Power & GPU” (model, waty i szczyt, obciążenie, temperatura, wentylator, VRAM, Wh, koszt/h, stawka i źródło), na dole skrót `⚡ koszt · W · °C`, widoczny też przy schowanym pasku. Tylko NVIDIA. |
| `plugins/error-hook` | Zapisuje błędy narzędzi do JSONL (`~/mempalace/audit/`). |
| `plugins/danger-guard` | Zanim komenda powłoki (także z Code Mode) się wykona, blokuje groźne i wychodzące polecenia: `rm -rf` na `~` i `/`, `dd`/`mkfs` na dysk, `curl \| bash`, dostęp do kluczy SSH, `git push`, `gh … create`, publikację paczek i wysyłkę plików na obcy host. Zamiast tego model podaje komendę do ręcznego uruchomienia. Sprawdza też treść skryptu uruchamianego z komendy (jeden poziom). Chroni przed przypadkowymi wpadkami, nie przed celowym obejściem. Wzorce częściowo z Goose. Wyłączenie: `DANGER_GUARD=off`. |
| `plugins/fake-call-scrub` | Usuwa z historii rozmowy wywołania narzędzi wpisane tekstem (`<shell>…</shell>`, `<tool_call>{…}</tool_call>`), żeby model ich nie kopiował. Dla wybranych agentów wymusza prawdziwe wywołanie na starcie tury (`tool_choice=required`). Dla Gemmy 4 usuwa tekst obok `tool_calls`, bo przez niego szablon czatu zamyka turę. Wyłączenie: `FAKE_CALL_SCRUB=off`. |
| `plugins/site-lint-hook` + `bin/site-lint` | Po każdym zapisie `.html/.css/.js` uruchamia `site-lint` (statyczna strona bez sieci: klasy bez reguły CSS, martwe linki i kotwice, `alt`, `label`, niezbalansowane tagi, JSON-LD) i dokleja błędy do wyniku narzędzia. Milczy w projektach z `package.json`. Wyłączenie: `SITE_LINT_HOOK=off`. |
| `plugins/syntax-check` | Po każdym zapisie pliku Python, Bash lub JSON sprawdza samą składnię (niczego nie uruchamia) i dokleja błąd do wyniku narzędzia. Wyłączenie: `SYNTAX_CHECK=off` |
| `plugins/test-run-hook` | Po każdym zapisie pliku `.py` uruchamia testy z tego katalogu (`test_*.py` / `*_test.py` z blokiem `__main__`) i dokleja wynik. Milczy w projektach z `pyproject.toml`, `setup.py` albo `pytest.ini`. Wyłączenie: `TEST_RUN_HOOK=off`. |
| `plugins/work-mode` | Dopisuje do promptu, czy po drugiej stronie jest człowiek: w TUI model podaje opcje i czeka, w `opencode run` sam bierze rekomendowaną opcję. W trybie auto przerywa utknięcie na pytaniu „a czy b?”. Wymuszenie: `FREECODE_MODE=auto\|step`. |
| `plugins/adversary-guard` | Recenzent wywołań: przed zmianą plików lub komendą pyta ten sam model, czy wywołanie pasuje do zadania, i może je zablokować. Kosztuje jedno zapytanie na wywołanie, dlatego domyślnie działa tylko w bazie treningowej. `ADVERSARY_GUARD=on` włącza go wszędzie. |
| `plugins/auto-backup` | Przed każdą zmianą plików konfiguracji robi kopię zapasową (cofanie: `bin/backup-copy`). |
| `bin/lesson-note` | Kopalnia wniosków: `SYMPTOM / CAUSE / FIX / EXAMPLE` (stare pliki z `OBJAW / PRZYCZYNA / NAPRAWA / PRZYKŁAD` też są czytane) w plikach i w **osobnym** palace (`~/.mempalace-opencode`). Wnioski modeli nie mieszają się z pamięcią osobistą. Format: `lessons/EXAMPLE.md`. |
| `bin/agent-rule` | Pozwala modelowi dopisać krótką regułę do bloku `LEARNED` w `AGENTS.md` (limit 10 linii, z kopią). |
| `bin/freecode-tune` | Strojenie serwera llama.cpp uruchomionego jako usługa systemd `--user`: próba nowych flag, pomiar, a potem zostawienie albo cofnięcie zmiany. |
| `bin/crop-image` | Wycina fragment obrazka według współrzędnych w procentach, żeby model z obrazami mógł obejrzeć szczegół. |
| `skills/verify-dont-assume` | Skill dla modelu: sprawdzaj prawdziwy stan zamiast ufać kodowi wyjścia, nazwie narzędzia albo podsumowaniu po kompaktowaniu (kopie i ich kasowanie, flagi bez efektu, ścieżki i ID z podsumowań). Każda reguła pochodzi z prawdziwej wpadki. Instaluje go `install.sh`. |
| `freecode/freecode` | opencode tylko na lokalnych modelach: konfigurator przy pierwszym starcie, kontrola konfiguracji przed każdym startem (opis niżej). |
| `freecode/rebrand` | Kopia źródeł opencode z nazwą freecode (`rebrand SOURCE TARGET`; log `TARGET.log.tsv`, podsumowanie `TARGET.summary.md`). Czego nie można zmienić (licencja, domeny, repozytoria, zewnętrzne paczki npm, pliki binarne, logo), zapisuje do logu z plikiem i linią. Dodatkowo spisuje wszystkie adresy sieciowe w kodzie. |
| `bin/audit-retention` + `systemd/` | Co tydzień przenosi audyt starszy niż 30 dni do archiwum tar. Pliki kasuje dopiero po weryfikacji bajt w bajt. |

## Start od zera (`bootstrap.sh`)

Na czystym systemie jedna komenda stawia wszystko: llama.cpp, model z Hugging Face, opencode, wtyczki i freecode.

```sh
curl -fsSL https://raw.githubusercontent.com/SyriusM/opencode-config/main/bootstrap.sh | bash
./bootstrap.sh --dry-run   # z klonu repo: tylko pokaże wykryty sprzęt i plan
```

Skrypt rozpoznaje GPU, VRAM, RAM i sterownik, a potem dobiera:

| Sprzęt | llama.cpp | Model |
|---|---|---|
| NVIDIA, sterownik ≥ 580 / ≥ 570 | CUDA 13 / CUDA 12 (gotowe wydanie razem z bibliotekami CUDA) | |
| AMD, Intel (z Vulkanem) | Vulkan | |
| bez GPU | CPU | |
| RAM ≥ 28 GiB albo VRAM ≥ 22 GiB | | Qwen3.6-35B-A3B IQ4_NL (~18 GB; MoE: eksperci w RAM, reszta + cache ekspertów na GPU) |
| RAM ≥ 14 GiB albo VRAM ≥ 8 GiB | | Qwen3.5-9B Q4_K_XL (~6 GB) |
| mniej | | Qwen3-4B Instruct (~3 GB, słaby do narzędzi) |

**Minimalne wymagania** (lokalny model; poniżej tego bootstrap odmawia i proponuje `--url` z serwerem na innym komputerze):

| | Minimum | Lepiej |
|---|---|---|
| System | Linux x86_64 (gotowe wydania llama.cpp), Python ≥ 3.10, Node ≥ 20, git, curl | systemd --user (start na żądanie) |
| Pamięć | 8 GB RAM albo 6 GB VRAM — model 4B, słaby do pracy z narzędziami | 16 GB RAM → 9B; 32 GB RAM (albo 24 GB VRAM) → 35B |
| Procesor | x86_64; bez AVX2 działa, ale kilkukrotnie wolniej | AVX2, ≥ 6 rdzeni |
| Karta | niepotrzebna (samo CPU) | NVIDIA ze sterownikiem ≥ 570 (CUDA); AMD/Intel przez Vulkan — kalibracja sprawdza, czy w ogóle szybsza od CPU |
| Dysk | ~6 GB (4B), ~9 GB (9B), ~21 GB (35B) | NVMe (szybsze wczytywanie modelu) |

Minimum jest wyliczone z rozmiaru modelu i okna, **nie zmierzone na słabym sprzęcie**. Słabsze komputery (mniej RAM, ARM) to osobny temat: mniejsze modele albo serwer w LAN.

**Sprawdzony jest tylko zestaw RTX 3080 10 GB + 32 GB RAM** (35B, ~118 tok/s w czacie). Przy innym sprzęcie skrypt mówi to wprost, a rozkład warstw między GPU i RAM zostawia `--fit` llama.cpp. Build llama.cpp jest przypięty (`LLAMA_TAG` w skrypcie), bo nocne wydania zmieniają ustawienia domyślne.

**Sprawdzone systemy.** `bootstrap.sh` uruchomiono 2026-12-29 w czystych kontenerach x86_64 z atrapą serwera modelu (`--url`), więc próba nie objęła pobierania modelu, wykrywania karty ani usług systemd:

| System | Wynik |
|---|---|
| Arch Linux | przechodzi do końca, sesja freecode rusza |
| Debian 13 | przechodzi do końca, sesja freecode rusza |
| Ubuntu 24.04 | przechodzi do końca, sesja freecode rusza; Node 18 z pakietów jest za stary, więc Node 22 z nodejs.org trafia do `~/.local/share/freecode/node` |
| Fedora 45 (Python 3.15) | przechodzi do końca, sesja freecode rusza, ale **bez MemPalace** (na Pythonie 3.15 jeszcze się nie instaluje) |

Pełna próba z prawdziwym modelem (Qwen3-4B, sam procesor, 8 GB RAM) przeszła w czystej maszynie wirtualnej z Ubuntu 24.04: pobranie modelu, usługi systemd, start na żądanie i użycie narzędzia. Pierwsza odpowiedź trwała tam kilka minut.

Na co dzień całość działa na CachyOS (oparty na Archu).

**Nic poza tym nie było testowane**, w tym inne dystrybucje, macOS i Windows. Windows bez WSL nie jest obsługiwany: skrypty potrzebują basha, `/proc` i linuksowych wydań llama.cpp. Zgłoszenia mile widziane.

**WSL2 jest przygotowany, ale niesprawdzony na prawdziwym Windowsie.** Powyższa maszyna wirtualna go udawała (windowsowe `npm` i `opencode` w `PATH`, `nvidia-smi` w `/usr/lib/wsl/lib`); CUDA wewnątrz WSL2 nie była sprawdzana. WSL2 dostaje tylko część RAM komputera (domyślnie połowę), więc skrypt może wybrać mniejszy model, niż komputer by udźwignął; zwiększ `memory=` w sekcji `[wsl2]` pliku `%UserProfile%\.wslconfig` i uruchom `wsl --shutdown`.

Model startuje **na żądanie**: gniazdo `freecode-llama-proxy.socket` nasłuchuje na porcie, pierwsze zapytanie budzi `freecode-llama.service`, a po 15 min bezczynności serwer sam się wyłącza i zwalnia VRAM oraz RAM (ten sam układ co gniazda-proxy w naszym stacku). Pierwsze zapytanie po przerwie czeka, aż model się wczyta. `--idle N` zmienia czas, `--idle 0` = serwer działa stale. Wyłączenie na stałe: `systemctl --user disable --now freecode-llama-proxy.socket freecode-llama.service`; włączenie z powrotem: `systemctl --user enable --now freecode-llama-proxy.socket`. Pliki trafiają do `~/.local/share/freecode/` (`llama.cpp/`, `models/`). Na koniec skrypt robi próbę z narzędziem: model ma odczytać plik z losowym tekstem. Opcje: `--profile 35b|9b|4b`, `--backend cuda-13|cuda-12|vulkan|cpu`, `--llama-tag`, `--port`, `--url … --model …` (własny serwer), `--idle N`, `--no-smoke`.

**Kalibracja (Vulkan).** Vulkan widzi naraz każdą kartę, także grafikę w procesorze, a słaba zintegrowana bywa wolniejsza od samego CPU (Radeon 610M: 35B 8,7 tok/s, CPU 15,5). Dlatego po pobraniu modelu bootstrap mierzy `llama-bench` każdą kartę i samo CPU i bierze najszybsze. Do tego mierzy czas czekania na pamięć (PSI), bo przy braku RAM wynik mierzy swap, a nie kartę. Raport trafia do `~/.local/share/freecode/tune-report.json`.

**Strojenie: `freecode-tune` + skill `freecode-tune`.** Po instalacji można poprosić model w freecode: „dostrój model”. Model wybiera zmianę flagi z białej listy (`ctx`, `moe-cache`, `moe-cpu-share`, `n-cpu-moe`, `spec`, `threads`, `ubatch`, `batch`, `cache-ram`, każda w zakresie), a `~/bin/freecode-tune try KLUCZ=WARTOŚĆ` restartuje serwer i mierzy czat, przepisywanie kodu i długi prompt (~60% okna). Zmiana zostaje tylko wtedy, gdy wynik rośnie o ≥ 3% (albo większy kontekst traci ≤ 3%), a inaczej wraca. Model proponuje, skrypt rozstrzyga. Zmiany siedzą w drop-inie `freecode-llama.service.d/tune.conf`, a `freecode-tune rollback` przywraca ustawienia z bootstrapu. Ręcznie: `freecode-tune status`, `freecode-tune bench`. Własne usługi z llama-server też: `freecode-tune units`, potem `-u NAZWA` (zmiany idą do `NAZWA.service.d/tune.conf`). Gdy usługa ma `--mmproj`, pomiar wysyła też obrazek — zmiana, po której serwer pada na obrazku, wraca. Uwaga: `tune.conf` ma całą linię startu, więc ręczna zmiana flag w unicie po strojeniu nie zadziała — `freecode-tune status` to pokaże, a `freecode-tune rebase` przeniesie strojenie na nowe flagi.

## Instalacja

Wymagania: Linux, Python ≥ 3.10, opencode 2.x (`npm i -g @opencode/cli`), lokalny serwer modeli z API zgodnym z OpenAI (llama.cpp, Ollama, vLLM…).

```sh
git clone https://github.com/SyriusM/opencode-config && cd opencode-config
./install.sh          # pyta o MemPalace, port embeddingów i skrzydła; -y = wartości domyślne
./install.sh --check  # autotest istniejącej instalacji
./install.sh --uninstall
```

Co robi instalator:

1. Szuka MemPalace (`$MEMPALACE_PYTHON`, `~/mempalace/.venv`, potem systemowy `python3`). Jeśli go nie ma, proponuje venv w `~/.local/share/opencode-config/venv` i instalację z PyPI. Pyta o port serwera embeddingów do kontroli zdrowia: `0` = wbudowane w MemPalace, bez serwera (domyślnie), `8080` = llama.cpp, `11434` = Ollama.
2. Szuka serwera modeli na `127.0.0.1:8080` (llama.cpp) i `127.0.0.1:11434` (Ollama). Jeśli znajdzie, a nie masz jeszcze `~/.config/opencode/opencode.json`, proponuje jego zapis z pierwszym modelem z listy (z `enabled_providers` i lokalnym `small_model`). Istniejącego pliku nie rusza.
3. Kopiuje wtyczki do `~/.config/opencode/plugins/` (opencode wczytuje je stamtąd sam, nie trzeba ich wpisywać do `opencode.json`), skrypty do `~/bin/`, a ustawienia zapisuje w `~/.config/opencode-config/config`. Nadpisywane pliki dostają kopię `.bak-…`.
4. Włącza timer `audit-retention` (systemd `--user`, jeśli jest) i uruchamia autotest.

`~/bin` powinien być w `PATH`, bo model wywołuje `lesson-note` i `agent-rule` przez powłokę. Instalator ostrzega, jeśli nie jest.

## freecode: opencode tylko na lokalnych modelach

opencode 2.x bez poprawnej konfiguracji po cichu wysyła rozmowę do darmowych modeli w chmurze. Sprawdzone w kontenerze z 2.0.24:

| Sytuacja | Dokąd idzie prompt |
|---|---|
| brak `opencode.json` | chmura (`opencode/fledge-alpha-free`) |
| uszkodzony JSON | chmura (`exo-free`), bez komunikatu o błędzie |
| `enabled_providers` bez `small_model` | rozmowa lokalnie, **tytuły sesji do chmury** |
| `enabled_providers` + lokalny `small_model` | wszystko lokalnie |

Do tego usługa w tle (`opencode serve --service`) trzyma konfigurację z chwili swojego startu, więc poprawka pliku nie działa od razu.

`freecode` to **nakładka, nie fork**. opencode instalujesz i aktualizujesz normalnie (`npm i -g @opencode/cli`), a freecode przy każdym starcie pilnuje, żeby działał tylko na lokalnych modelach. `freecode --version` pokazuje obie wersje, np. `freecode 0.1 — a wrapper around opencode 2.0.24, local models only`. Po aktualizacji opencode zmień wersję w `.github/workflows/test.yml`, a test pokaże, czy nakładka dalej działa.

Co robi:

- **przy pierwszym starcie** odpala konfigurator. Ten wykrywa lokalny serwer (llama.cpp :8080, Ollama :11434, LM Studio :1234, vLLM :8000) i zapisuje bezpieczny `opencode.json`. Do istniejącego pliku proponuje dopisać `enabled_providers` i `small_model`, z kopią zapasową. Nowy plik dostaje też 4 agentów (general, coder, reasoner, reviewer) z promptami z `agents/` i rozmiar kontekstu odczytany z serwera. Ponowne uruchomienie: `freecode --configure`;
- **`freecode --configure`** działa w 4 osobnych etapach, każda zmiana z pytaniem:
  1. połączenie z lokalnym modelem (`opencode.json`);
  2. zgodność ze wzorcem z `agents/` (kontekst modelu względem serwera, `small_model`, brakujący agenci, brakujące sekcje `AGENTS.md`);
  3. styl pracy modelu (a/b/c: opcje przed zadaniem, opis kroków, swoboda zmian, język), zapisywany w bloku `PREFS` w `AGENTS.md`;
  4. opis komputera (blok `ENV`).
  `--configure 3` uruchamia tylko wybrany etap. Bootstrap robi etap 1 przed instalacją, a 2–4 po niej. Stara nazwa `--optimize` działa dalej;
- **`freecode --set narration=b`** zmienia styl pracy bez pytań. Model używa tego po złej ocenie pracy, ale tylko po Twojej zgodzie. **`freecode --undo`** cofa ostatnią zmianę (historia w `~/.local/share/freecode/prefs-history.jsonl`);
- **tryb pracy** (wtyczka `work-mode`): w `opencode run` / `--auto` nikt nie odpowie, więc model sam bierze rekomendowaną opcję i mówi, którą; w TUI podaje opcje i czeka. Wymuszenie: `FREECODE_MODE=auto|step`;
- **opisuje komputer w `AGENTS.md`** (blok `ENV`: system, menedżer pakietów, GPU i VRAM, RAM, model i kontekst), odświeżany co dobę albo ręcznie `freecode --env` — model nie musi pytać o podstawy. Reszty pliku nie rusza; własnych `AGENTS.md` i promptów `install.sh` nie nadpisuje;
- **przy każdym starcie** sprawdza wszystkie źródła konfiguracji: globalne, `$OPENCODE_CONFIG`, `$OPENCODE_CONFIG_CONTENT` i pliki projektu aż do korzenia repozytorium. Odmawia startu, jeśli JSON jest uszkodzony albo którykolwiek model czy dostawca nie jest lokalny (localhost, 127.0.0.0/8, ::1, hosty z `FREECODE_HOSTS`). To samo dotyczy innych dróg wyjścia treści sesji: `share: "auto"`, `enterprise.url`, włączonego zdalnego serwera MCP (`type: remote`) i adresu nadpisanego w `provider.X.api` albo na poziomie modelu. Nie przekazuje też do opencode poleceń, które wychodzą do sieci albo wystawiają serwer (`upgrade`, `auth`, `uninstall`, `plugin add/check/update`, `mcp auth`, `pair --remote`, nielokalne `--server`, `session import URL`). Po zmianie konfiguracji usługa w tle dostaje `opencode reload` zamiast restartu, więc otwarte sesje zostają;
- uruchamia opencode z `--standalone`, czyli z własnym serwerem z właśnie sprawdzoną konfiguracją, oraz z `OPENCODE_DISABLE_AUTOUPDATE` i `OPENCODE_DISABLE_MODELS_FETCH`.

```sh
freecode                 # TUI
freecode run "pytanie"   # jednorazowo
freecode --check         # tylko kontrola
```

Ograniczenie: freecode nie blokuje sieci. Narzędzia `webfetch`/`websearch` i serwery MCP nadal mogą łączyć się z internetem, a pilnowana jest tylko wysyłka promptów do modeli.

## Model: przykładowy `opencode.json`

Gdy instalator nie wykrył serwera albo masz model na innym porcie, zapisz `~/.config/opencode/opencode.json` ręcznie:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "enabled_providers": ["local"],
  "model": "local/qwen3-8b",
  "small_model": "local/qwen3-8b",
  "provider": {
    "local": {
      "npm": "@ai-sdk/openai-compatible",
      "options": { "baseURL": "http://127.0.0.1:8080/v1" },
      "models": { "qwen3-8b": { "name": "Qwen3 8B (local)" } }
    }
  }
}
```

`enabled_providers` i `small_model` są obowiązkowe, bo bez nich opencode korzysta z chmury (patrz freecode). Nazwa modelu (`qwen3-8b`) musi się zgadzać z tym, co serwer zwraca pod `/v1/models`. Model musi umieć wywoływać narzędzia. Dla llama.cpp oznacza to uruchomienie `llama-server` z `--jinja`.

## `AGENTS.md` (opcjonalnie)

Wtyczki działają bez tego pliku. Żeby model sam zapisywał wnioski i reguły, dopisz do `~/.config/opencode/AGENTS.md`:

```markdown
## Błędy narzędzi
Zanim zaczniesz szukać przyczyny błędu narzędzia, sprawdź `~/bin/lesson-note search "komunikat"`.
Gdy rozwiążesz nowy błąd, zapisz wniosek: `~/bin/lesson-note add "SYMPTOM" "CAUSE" "FIX" "EXAMPLE"`.

## Reguły wyuczone
Jedyne miejsce, w którym możesz sam dopisać regułę, i tylko poleceniem `~/bin/agent-rule add "co robić + przykład"`.
<!-- LEARNED:START -->
<!-- LEARNED:END -->
```

Bez znaczników `LEARNED` polecenie `agent-rule` odmawia zapisu. Starsze nazwy (`WYUCZONE`, `dodaj`, `szukaj`, `--sprawdz`, `FREECODE_HOSTY`) nadal działają.

## Gdzie co ląduje

| Ścieżka | Zawartość |
|---|---|
| `~/.mempalace/hook_state/*.log` | logi wtyczek (pierwsze miejsce do sprawdzenia, gdy coś nie działa) |
| `~/mempalace/audit/errors_RRRRMMDD.jsonl` | błędy narzędzi (`error-hook`) |
| `~/tmp-opencode/lessons-draft.md` | szkice lekcji (`lesson-draft`, gdy ten sam błąd powtórzy się ≥ 2× w turze) |
| `~/oc-audyt/kopalnia/`, `~/.mempalace-opencode` | kopalnia wniosków |
| `~/oc-audyt/auto-kopie/` | kopie plików konfiguracji |

Deinstalacja usuwa tylko zainstalowane pliki. Dane z tabeli, ustawienia i venv zostają, usuń je ręcznie.

## Testy

Przetestowane w czystym kontenerze Arch Linux z opencode 2.0.24: instalacja, autotest, deinstalacja oraz pełna sesja `opencode run` na atrapie serwera OpenAI. W tej sesji wszystkie wtyczki się ładują, `error-hook` i `lesson-draft` zapisują błędy narzędzia, a `palace-context` dokleja notatkę do promptu systemowego.

Ten sam test uruchamia GitHub Actions przy każdym pushu (`.github/workflows/test.yml`: shellcheck, składnia wtyczek przez esbuild, `tests/e2e.sh`). Lokalnie tylko w kontenerze, bo test instaluje wszystko od zera:

```sh
docker run --rm -v "$PWD":/repo:ro archlinux bash -c 'pacman -Syu --noconfirm --needed nodejs npm python curl diffutils >/dev/null && npm i -g --ignore-scripts=false @opencode/cli@2.0.24 >/dev/null && (cd "$(npm root -g)/@opencode/cli" && node postinstall.mjs) && cp -r /repo /tmp/oc && /tmp/oc/tests/e2e.sh'
```

Testy zachowania wtyczek (`tool-input-fix`, `no-call-guard`) nie potrzebują kontenera ani opencode, tylko Node 22:

```sh
tests/plugins/run.sh              # wtyczki z repo
tests/plugins/run.sh ~/.config/opencode/plugins   # wtyczki zainstalowane
```

Każdy test działa na sztucznym katalogu domowym w `/tmp`. Sprawdzają m.in. 95 przypadków poprawek i wskazówek (`tests/plugins/cases.json`, `@HOME@` = katalog domowy), treść wskazówek o zgadywanych ścieżkach, hamulec pętli z eskalacją, STOP przy powtarzanym „No changes to apply”, dostarczanie wskazówek dla read/edit/write w wyniku wywołania i wskazówkę „najpierw wczytaj plik”. Wskazówki dla `ls`/`cat`/`find`/`cp` rozpoznają ścieżki bezwzględne tylko w postaci `/home/<user>/…`, dlatego te przypadki są zapisane jako `~/…`.

## API wtyczek opencode 2.0.24 (zmierzone, nie z dokumentacji)

- Moduł: `export default { id, async setup(ctx) { … } }`. Wtyczka dostaje osobną instancję dla każdej lokalizacji, a strumień zdarzeń jest wspólny, więc trzeba deduplikować po `event.id`.
- `ctx` ma m.in. `location`, `session`, `tool`, `event`, `mcp`, `storage`. **Nie ma `ctx.client`.**
- Katalog sesji: `ctx.location.directory`. `process.cwd()` to katalog startu serwera.
- Prompt systemowy: `ctx.session.hook("context", async (p) => p.system.push({type: "text", text}))`. Pola `p`: `sessionID, model, system, messages, options, agent, tools`.
- Narzędzia: `ctx.tool.hook("execute.before" | "execute.after", cb)`. Wejście zmienia się przez `ev.input = …`.
- Zdarzenia: `ctx.event.subscribe()`. **`session.idle` nie istnieje.**
  - Koniec tury to `session.execution.succeeded|failed`.
  - `sessionID` jest w `event.data.sessionID`.
  - Błąd narzędzia to `session.tool.failed` (`data.error.message`, `data.id`).
  - Nazwa narzędzia jest w `session.tool.input.started` (`data.name`), a nie w `session.tool.called`.

## Podziękowania

To repozytorium to tylko cienka warstwa na pracy wielu ludzi, którzy oddali ją za darmo. Bez nich nic z tego by nie działało.

- **Linus Torvalds** i społeczność [Linuksa](https://kernel.org), **GNU**, **systemd**, [Arch Linux](https://archlinux.org) i [CachyOS](https://cachyos.org) — system, na którym to wszystko stoi.
- **Georgi Gerganov** i współtwórcy [llama.cpp](https://github.com/ggml-org/llama.cpp) — serwer, który uruchamia modele na zwykłej karcie.
- **Iwan Kawrakow** — autor kwantyzacji k-quants i i-quants w llama.cpp (plik `IQ4_NL`, na którym chodzi tu model 35B, to jego praca) oraz [ik_llama.cpp](https://github.com/ikawrakow/ik_llama.cpp).
- Zespół **Qwen** (Alibaba), **Google** (Gemma), **BAAI** (bge-m3) — otwarte modele.
- [unsloth](https://unsloth.ai) — kwantyzacje modeli z zachowaną warstwą MTP.
- Twórcy [opencode](https://opencode.ai) — harness, który te wtyczki rozszerzają.
- [MemPalace](https://github.com/MemPalace/mempalace) — pamięć dla modelu.
- [Anthropic](https://anthropic.com) — Claude pomagał projektować, pisać i mierzyć większość tego kodu.
- [SyriusM](https://github.com/SyriusM) — sobie, za to, że ta lista mogła powstać.

## Licencja

MIT
