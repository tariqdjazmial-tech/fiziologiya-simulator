# PROJECT_MAP — PhysioNova

> Генерирано автоматично от `node tools/gen-map.mjs` на 2026-12-18. **Не редактирай на ръка** — пусни скрипта отново (`npm run map`).
> Номерата на редовете са към текущите файлове. Токените са груба оценка (UTF-8 байтове / 3,5).

## Обобщение

- Теми в SYLLABUS: **46**, готови: **46**, раздели: **12**
- index.html: 1.5 MB, 8246 реда; код ≈ 1.5 MB (≈453.0k токена); останалото са шрифтове (редове 9–12) и base64 3D данни.

## Ред на зареждане

Всичко е класически `<script>` (не модули). `const`/`function` на най-горно ниво са общи за всички скриптове. Главният inline скрипт (ред 286) дефинира всичко и в края вика `route()`. **Всеки по-късен файл, който заменя `VIEWS.<id>`, сам вика `route()` отново** (вж. края на blood-renal.js, resp-renal-3d.js, blood-3d.js).

| # | Ред в index.html | Скрипт | Размер | Роля |
|---|---|---|---|---|
| 1 | 3 | inline |  | екран за зареждане |
| 2 | 15 | `js/dark.js` | 2 KB |  |
| 3 | 19 | inline |  | екран за зареждане |
| 4 | 286 | inline |  | ЦЯЛОТО ЯДРО: SYLLABUS, библиотеки, теми I–V, TESTS, GL, BOOK, рутер |
| 5 | 288 | inline |  | ЦЯЛОТО ЯДРО: SYLLABUS, библиотеки, теми I–V, TESTS, GL, BOOK, рутер |
| 6 | 306 | inline |  | ЦЯЛОТО ЯДРО: SYLLABUS, библиотеки, теми I–V, TESTS, GL, BOOK, рутер |
| 7 | 8220 | `js/blood-renal.js` | 215 KB | раздели III и VI (2D модели, TESTS_*, EXP_*, речник) → Object.assign(VIEWS,…) |
| 8 | 8227 | `js/resp-renal-3d.js` | 69 KB | 3D за V и VI (R3, r3Attach) — обвива VIEWS.lungmech/gasx/respreg |
| 9 | 8228 | `js/blood-3d.js` | 107 KB | 3D за III — обвива VIEWS.hemost/hbcurve/bgroups |
| 10 | 8228 | `js/bpsim.js` | 34 KB | измерване на АН по Коротков |
| 11 | 8228 | `js/theory-cv.js` | 33 KB | допълнителна теория ССС (след sys2/figs2) |
| 12 | 8228 | `js/barostage.js` | 12 KB | поетапен барорефлекс в 3D |
| 13 | 8229 | `js/bladder.js` | 144 KB | GLB данни за пикочен мехур (window.__HB.blad) |
| 14 | 8230 | `js/sys2.js` | 675 KB | раздели VII–XII: Z (2D скелет), Z_BOOK/Z_TESTS/Z_EXP/Z_VIEWS/Z_GL → Object.assign |
| 15 | 8230 | `js/zorg.js` | 15 KB | анатомични икони за Z.org, __body, __leg |
| 16 | 8230 | `js/figs2.js` | 59 KB | заменя теоретичните фигури по aria-label |
| 17 | 8230 | `js/theory-rest.js` | 34 KB | допълнителна теория (останалите) |
| 18 | 8230 | inline |  | ЦЯЛОТО ЯДРО: SYLLABUS, библиотеки, теми I–V, TESTS, GL, BOOK, рутер |
| 19 | 8232 | `js/en.js` | 3.1 MB | речник BG→EN (window.__EN) |
| 20 | 8232 | `js/en_re.js` | 36 KB | регулярни изрази за английския речник |
| 21 | 8232 | `js/i18n.js` | 11 KB | превод на DOM и надписите в платната (T()) |
| 22 | 8232 | `js/config.js` | 293 B | публични настройки (НЕ се публикува в артефакта) |
| 23 | 8232 | `js/supabase.min.js` | 215 KB | Supabase клиент |
| 24 | 8232 | `js/sb.js` | 8 KB | профили/Supabase |
| 25 | 8232 | `js/native.js` | 5 KB | Capacitor (приложение) |
| 26 | 8232 | `js/shell.js` | 97 KB | обвивка: меню, начален екран, профил, admin, auth |
| 27 | 8232 | `js/legal.js` | 13 KB | поверителност и условия |
| 28 | 8232 | `js/atlas.js` | 9 KB | типография и SVG дефиниции |
| 29 | 8232 | `js/calm.js` | 4 KB |  |
| 30 | 8232 | `js/theme.js` | 27 KB |  |
| 31 | 8232 | `js/polish.js` | 59 KB |  |
| 32 | 8232 | `js/brutal.js` | 34 KB |  |
| 33 | 8232 | `js/chrome.js` | 38 KB |  |
| 34 | 8232 | `js/fullscreen.js` | 8 KB |  |
| 35 | 8232 | `js/fonttest.js` | 8 KB |  |
| 36 | 8232 | `js/intros.js` | 4 KB | въведения (английски) |
| 37 | 8232 | `js/introcine.js` | 9 KB |  |
| 38 | 8232 | `js/heartintro.js` | 32 KB |  |
| 39 | 8232 | `js/neurointro.js` | 56 KB |  |
| 40 | 8232 | `js/lungintro.js` | 41 KB |  |
| 41 | 8232 | `js/organs.js` | 16 KB |  |
| 42 | 8232 | `js/preload.js` | 5 KB |  |
| 43 | 8232 | `js/zreg.js` | 2 KB | zRegister — регистрация на тема от отделен файл |
| 44 | 8232 | `js/mod-menst.js` | 66 KB | модул: менструален цикъл |
| 45 | 8232 | `js/mod-adrenal.js` | 78 KB | модул: надбъбречна кора |
| 46 | 8232 | `js/mod-erythro.js` | 134 KB | модул: еритропоеза |
| 47 | 8232 | `js/mod-shock.js` | 101 KB | модул: шок |
| 48 | 8232 | `js/mobile.js` | 6 KB | телефони |
| 49 | 8232 | `js/glass.js` | 5 KB | стъклени бутони |
| 50 | 8232 | `js/search.js` | 17 KB |  |
| 51 | 8233 | `js/lab.js` | 8 KB |  |
| 52 | 8233 | `js/anketa.js` | 24 KB |  |
| 53 | 8233 | `js/sections/index.js` | 8 KB | ЗАРЕЖДАЧ: js/sections/*.js по списъка PHYS_SECTIONS, след всичко останало; zSection, SEC3D |
| 54 | 8234 | inline |  | ЦЯЛОТО ЯДРО: SYLLABUS, библиотеки, теми I–V, TESTS, GL, BOOK, рутер |
| 55 | (sections) | `js/sections/s1-kit.js` | 33 KB |  |
| 56 | (sections) | `js/sections/stg-extras.js` | 20 KB |  |
| 57 | (sections) | `js/sections/neuron3d.js` | 65 KB |  |
| 58 | (sections) | `js/sections/transport.js` | 85 KB |  |
| 59 | (sections) | `js/sections/nka.js` | 82 KB |  |
| 60 | (sections) | `js/sections/synapse.js` | 69 KB |  |
| 61 | (sections) | `js/sections/chemsyn.js` | 69 KB |  |
| 62 | (sections) | `js/sections/elecsyn.js` | 67 KB |  |
| 63 | (sections) | `js/sections/macro-pump.js` | 18 KB |  |
| 64 | (sections) | `js/sections/ap.js` | 106 KB |  |
| 65 | (sections) | `js/sections/channels.js` | 104 KB |  |
| 66 | (sections) | `js/sections/frogprep.js` | 17 KB |  |
| 67 | (sections) | `js/sections/frogprep-3d.js` | 27 KB |  |
| 68 | (sections) | `js/sections/frogprep-ui.js` | 51 KB |  |
| 69 | (sections) | `js/sections/frog.js` | 56 KB |  |
| 70 | (sections) | `js/sections/spinalfrog.js` | 9 KB |  |
| 71 | (sections) | `js/sections/spinalfrog-3d.js` | 18 KB |  |
| 72 | (sections) | `js/sections/spinalfrog-ui.js` | 21 KB |  |
| 73 | (sections) | `js/sections/cardio-3d.js` | 157 KB |  |
| 74 | (sections) | `js/sections/cardio.js` | 132 KB |  |
| 75 | (sections) | `js/sections/ecg-3d.js` | 90 KB |  |
| 76 | (sections) | `js/sections/ecg.js` | 80 KB |  |
| 77 | (sections) | `js/sections/ecg-read.js` | 78 KB |  |
| 78 | (sections) | `js/sections/coronary-3d.js` | 108 KB |  |
| 79 | (sections) | `js/sections/coronary.js` | 49 KB |  |
| 80 | (sections) | `js/sections/shock-3d.js` | 163 KB |  |
| 81 | (sections) | `js/sections/shock.js` | 16 KB |  |
| 82 | (sections) | `js/sections/lungmech-3d.js` | 154 KB |  |
| 83 | (sections) | `js/sections/lungmech.js` | 8 KB |  |
| 84 | (sections) | `js/sections/surfact-3d.js` | 43 KB |  |
| 85 | (sections) | `js/sections/surfact.js` | 71 KB |  |
| 86 | (sections) | `js/sections/gasx-3d.js` | 135 KB |  |
| 87 | (sections) | `js/sections/gasx.js` | 7 KB |  |
| 88 | (sections) | `js/sections/respreg-3d.js` | 127 KB |  |
| 89 | (sections) | `js/sections/respreg.js` | 9 KB |  |
| 90 | (sections) | `js/sections/exercise-3d.js` | 47 KB |  |
| 91 | (sections) | `js/sections/exercise.js` | 70 KB |  |
| 92 | (sections) | `js/sections/gfr-3d.js` | 101 KB |  |
| 93 | (sections) | `js/sections/gfr.js` | 9 KB |  |
| 94 | (sections) | `js/sections/tubule-3d.js` | 136 KB |  |
| 95 | (sections) | `js/sections/tubule.js` | 8 KB |  |
| 96 | (sections) | `js/sections/volreg-3d.js` | 123 KB |  |
| 97 | (sections) | `js/sections/volreg.js` | 71 KB |  |
| 98 | (sections) | `js/sections/acidbase-3d.js` | 124 KB |  |
| 99 | (sections) | `js/sections/acidbase.js` | 60 KB |  |
| 100 | (sections) | `js/sections/gimot-3d.js` | 108 KB |  |
| 101 | (sections) | `js/sections/gimot.js` | 64 KB |  |
| 102 | (sections) | `js/sections/gisec-3d.js` | 114 KB |  |
| 103 | (sections) | `js/sections/gisec.js` | 44 KB |  |
| 104 | (sections) | `js/sections/absorb-3d.js` | 66 KB |  |
| 105 | (sections) | `js/sections/absorb.js` | 65 KB |  |
| 106 | (sections) | `js/sections/energy-3d.js` | 51 KB |  |
| 107 | (sections) | `js/sections/energy.js` | 36 KB |  |
| 108 | (sections) | `js/sections/thermo-3d.js` | 101 KB |  |
| 109 | (sections) | `js/sections/thermo.js` | 38 KB |  |
| 110 | (sections) | `js/sections/hpaxis-3d.js` | 71 KB |  |
| 111 | (sections) | `js/sections/hpaxis.js` | 53 KB |  |
| 112 | (sections) | `js/sections/glucose-3d.js` | 105 KB |  |
| 113 | (sections) | `js/sections/glucose.js` | 40 KB |  |
| 114 | (sections) | `js/sections/calcium-3d.js` | 97 KB |  |
| 115 | (sections) | `js/sections/calcium.js` | 42 KB |  |
| 116 | (sections) | `js/sections/adrenal-3d.js` | 55 KB |  |
| 117 | (sections) | `js/sections/adrenal.js` | 46 KB |  |
| 118 | (sections) | `js/sections/menst-3d.js` | 100 KB |  |
| 119 | (sections) | `js/sections/menst.js` | 44 KB |  |
| 120 | (sections) | `js/sections/receptor-3d.js` | 128 KB |  |
| 121 | (sections) | `js/sections/receptor.js` | 44 KB |  |
| 122 | (sections) | `js/sections/reflex-3d.js` | 115 KB |  |
| 123 | (sections) | `js/sections/reflex.js` | 46 KB |  |
| 124 | (sections) | `js/sections/ans-3d.js` | 110 KB |  |
| 125 | (sections) | `js/sections/ans.js` | 50 KB |  |
| 126 | (sections) | `js/sections/eeg-3d.js` | 99 KB |  |
| 127 | (sections) | `js/sections/eeg.js` | 45 KB |  |
| 128 | (sections) | `js/sections/cbf-3d.js` | 46 KB |  |
| 129 | (sections) | `js/sections/cbf.js` | 79 KB |  |
| 130 | (sections) | `js/sections/motor-3d.js` | 52 KB |  |
| 131 | (sections) | `js/sections/motor.js` | 77 KB |  |
| 132 | (sections) | `js/sections/senses-3d.js` | 105 KB |  |
| 133 | (sections) | `js/sections/senses.js` | 46 KB |  |
| 134 | (sections) | `js/sections/baro-3d.js` | 121 KB |  |
| 135 | (sections) | `js/sections/baro.js` | 45 KB |  |
| 136 | (sections) | `js/sections/starling-3d.js` | 71 KB |  |
| 137 | (sections) | `js/sections/starling.js` | 45 KB |  |
| 138 | (sections) | `js/sections/hemo-3d.js` | 63 KB |  |
| 139 | (sections) | `js/sections/hemo.js` | 48 KB |  |
| 140 | (sections) | `js/sections/hbcurve-3d.js` | 88 KB |  |
| 141 | (sections) | `js/sections/hbcurve.js` | 46 KB |  |
| 142 | (sections) | `js/sections/hemost-3d.js` | 113 KB |  |
| 143 | (sections) | `js/sections/hemost.js` | 48 KB |  |
| 144 | (sections) | `js/sections/leuko-3d.js` | 46 KB |  |
| 145 | (sections) | `js/sections/leuko.js` | 76 KB |  |
| 146 | (sections) | `js/sections/bgroups-3d.js` | 89 KB |  |
| 147 | (sections) | `js/sections/bgroups.js` | 55 KB |  |
| 148 | (sections) | `js/sections/bp-3d.js` | 63 KB |  |
| 149 | (sections) | `js/sections/bp.js` | 81 KB |  |

## Теми

Колони: **Изглед** = функцията, която рисува темата (последната регистрация печели; „обвивка“ = `VIEWS.id=function(m){стар(m); 3D…}`). **3D** = какво 3D ползва изгледът транзитивно (до 3 нива извиквания).

### I. Обща физиология и възбудими тъкани

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `ghk` | Мембранен потенциал на покой (Нернст, GHK) | `viewGHK` index.html:486–525 (5 KB, ≈1.4k)<br><sub>рег.: index.html:8152 (map)</sub> | `STG_GHK` 4369–4434 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:5586–5596 | ? · index.html:476–485 `EXP_GHK` | index.html:7711–7767 |
| `ap` | Акционен потенциал (Hodgkin–Huxley) | `viewAP` index.html:577–628 (6 KB, ≈1.7k)<br><sub>рег.: index.html:8152 (map)</sub> | `STG_AP` 4440–4481 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:5597–5607 | ? · index.html:563–576 `EXP_AP` | index.html:7768–7835 |
| `neuron3d` | 3D неврон: провеждане и йонни канали | `viewNeuron3D` index.html:768–997 (28 KB, ≈8.1k)<br>+ обвивка js/sys2.js:2360 (+STG_FIBERS)<br><sub>рег.: index.html:8152 (map)</sub> | `STG_NEU` 4551–4611<br>`STG_FIBERS` js/sys2.js:1251–1276 | stageViewer (етапи), make3D, mk3DView, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:5608–5616 | ? · index.html:758–767 `EXP_N3D` | index.html:7836–7853 |
| `channels` | Йонни канали отблизо: врати и градиенти | `viewChannels` index.html:1012–1219 (23 KB, ≈6.7k)<br><sub>рег.: index.html:8152 (map)</sub> | `STG_CH` 4486–4547 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:5617–5627 | ? · index.html:1000–1011 `EXP_CH` | index.html:7854–7870 |
| `transport` | Мембранен транспорт: дифузия, преносители, помпи | `viewTransport` index.html:1354–1433 (12 KB, ≈3.5k)<br><sub>рег.: index.html:8152 (map)</sub> | `STG_TR` 4614–4742 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:1343–1353 `TESTS_TR` | ? · index.html:1337–1342 `EXP_TR` | index.html:7871–7889 |
| `nka` | Na⁺/K⁺-ATP-аза: фазите на помпата | `viewNKA` index.html:1473–1589 (23 KB, ≈6.7k)<br><sub>рег.: index.html:8152 (map)</sub> | `STG_NKA` 4745–4906 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:5994–6004 `TESTS_NKA` | ? · index.html:1463–1472 `EXP_NKA` | index.html:7890–7904 |
| `synapse` | Нервно-мускулен синапс | `viewSynapse` index.html:1609–1754 (21 KB, ≈6.3k)<br><sub>рег.: index.html:8152 (map)</sub> | `STG_NMJ` 4909–5017 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:1598–1608 `TESTS_SYN` | ? · index.html:1592–1597 `EXP_SYN` | index.html:7905–7917 |
| `chemsyn` | Химичен синапс (ЦНС): EPSP, IPSP, сумация | `viewChemSyn` index.html:2058–2189 (20 KB, ≈5.9k)<br>+ обвивка js/sys2.js:2360 (+STG_IONMET)<br><sub>рег.: index.html:8152 (map)</sub> | `STG_CS` 5020–5127<br>`STG_IONMET` js/sys2.js:1223–1247 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:2047–2057 `TESTS_CS` | ? · index.html:2040–2046 `EXP_CS` | index.html:7918–7935 |
| `elecsyn` | Електричен синапс (gap junction) | `viewElecSyn` index.html:2206–2249 (7 KB, ≈2.2k)<br><sub>рег.: index.html:8152 (map)</sub> | `STG_ES` 5130–5197 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:2198–2205 `TESTS_ES` | ? · index.html:2192–2197 `EXP_ES` | index.html:7936–7950 |

### II. Мускули

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `skeletal` | Скелетен мускул: саркомер, тетанус, дължина–сила | `viewSkeletal` index.html:1776–1896 (20 KB, ≈5.9k)<br><sub>рег.: index.html:8152 (map)</sub> | — | MK.loadMesh (PDB/органи от m/), make3D, mk3DView, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:1764–1775 `TESTS_SK` | ? · index.html:1757–1763 `EXP_SK` | index.html:7951–7967 |
| `xb` | Цикъл на напречните мостове: миозин, тропомиозин, ATP | `viewXB` index.html:2274–2403 (20 KB, ≈5.8k)<br><sub>рег.: index.html:8152 (map)</sub> | — | MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:2265–2273 `TESTS_XB` | ? · index.html:2260–2264 `EXP_XB` | index.html:7968–7982 |
| `smooth` | Гладък мускул: калмодулин, MLCK, латч | `viewSmooth` index.html:1915–2037 (20 KB, ≈5.8k)<br><sub>рег.: index.html:8152 (map)</sub> | `STG_SM` 5200–5357 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:1905–1914 `TESTS_SM` | ? · index.html:1899–1904 `EXP_SM` | index.html:7983–8002 |

### III. Кръв

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `hemost` | Хемостаза и коагулационна каскада | `viewHemost` js/blood-renal.js:61–147 (12 KB, ≈3.6k)<br>+ обвивка js/blood-3d.js:192<br><sub>рег.: js/blood-renal.js:958 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes | ? · js/blood-renal.js:892–902 `TESTS_HS` | ? · js/blood-renal.js:53–59 `EXP_HS` | js/blood-renal.js:837–845 |
| `hbcurve` | Хемоглобин и кислородна дисоциационна крива | `viewHbCurve` js/blood-renal.js:184–266 (11 KB, ≈3.3k)<br>+ обвивка js/blood-3d.js:193<br><sub>рег.: js/blood-renal.js:958 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes | ? · js/blood-renal.js:903–912 `TESTS_HB` | ? · js/blood-renal.js:169–175 `EXP_HB` | js/blood-renal.js:846–854 |
| `bgroups` | Кръвни групи, хематологични показатели | `viewBloodGroups` js/blood-renal.js:291–397 (18 KB, ≈5.3k)<br>+ обвивка js/blood-3d.js:194<br><sub>рег.: js/blood-renal.js:958 (map)</sub> | в изгледа | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes | ? · js/blood-renal.js:913–922 `TESTS_BG` | ? · js/blood-renal.js:284–290 `EXP_BG` | js/blood-renal.js:855–863 |
| `erythro` | Еритропоеза, желязо и анемии | модул `js/mod-erythro.js` (134 KB, ≈39.3k)<br>`view` 529–576<br><sub>рег.: zRegister js/mod-erythro.js:578</sub> | в изгледа | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.* | ? · js/mod-erythro.js:435–449 | ? · js/mod-erythro.js:450–455 | js/mod-erythro.js:370–432 |

### IV. Сърдечно-съдова система

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `heart3d` | Сърце: 3D модел и движение | `viewHeartSwitch` index.html:2575–2575 (107 B, ≈0.0k)<br><sub>рег.: index.html:8152 (map)</sub> | — | make3D, mk3DView, MarchingCubes, GLB/вградени данни | ? · index.html:2439–2447 `TESTS_HA` | ? · index.html:2433–2438 `EXP_HA.concat(EXP_HR)` | index.html:7536–7558 |
| `cardio` | Сърдечен цикъл и PV примка | `viewCardio` index.html:668–720 (7 KB, ≈2.0k)<br><sub>рег.: index.html:8152 (map)</sub> | — | THREE директно | ? · index.html:5628–5640 | ? · index.html:654–667 `EXP_CARDIO` | index.html:7559–7584 |
| `cardap` | Акционни потенциали на кардиомиоцити, автоматия | `viewCardiacAP` index.html:3137–3304 (24 KB, ≈6.9k)<br>+ обвивка js/sys2.js:2360 (+STG_MYOCH)<br><sub>рег.: index.html:8152 (map)</sub> | `STG_MYOCH` js/sys2.js:1282–1319 | stageViewer (етапи), make3D, mk3DView, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:5851–5864 `TESTS_CAP` | ? · index.html:3126–3136 `EXP_CAP` | index.html:7585–7606 |
| `ecg` | ЕКГ: 12 отвеждания, ритми и патологии | `viewECG` index.html:2962–3067 (16 KB, ≈4.6k)<br><sub>рег.: index.html:8152 (map)</sub> | — | make3D, mk3DView, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:2948–2961 `TESTS_ECG` | ? · index.html:2939–2947 `EXP_ECG` | index.html:7607–7631 |
| `hemo` | Хемодинамика: Поазьой, съпротивление, Guyton | `viewHemo` index.html:3424–3592 (28 KB, ≈8.1k)<br><sub>рег.: index.html:8152 (map)</sub> | — | make3D, mk3DView, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:5892–5905 `TESTS_HEMO` | ? · index.html:3413–3423 `EXP_HEMO` | index.html:7632–7657 |
| `bp` | Измерване на кръвното налягане (Коротков) | —<br><sub>рег.: js/bpsim.js:157 (map)</sub> | — | **няма 3D** | ? · js/bpsim.js:158 `TESTS_BP` | ? · js/bpsim.js:161 `EXP_BP` | js/bpsim.js:160 |
| `baro` | Барорефлекс и регулация на АН | `viewBaro` index.html:3655–3837 (30 KB, ≈8.9k)<br>+ обвивка js/barostage.js:32–67<br><sub>рег.: index.html:8152 (map)</sub> | — | make3D, mk3DView, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:5929–5942 `TESTS_BARO` | ? · index.html:3645–3654 `EXP_BARO` | index.html:7658–7680 |
| `starling` | Микроциркулация — сили на Starling | `viewStarling` index.html:3873–4013 (26 KB, ≈7.5k)<br><sub>рег.: index.html:8152 (map)</sub> | `STG_STAR` 5360–5453 | stageViewer (етапи), make3D, mk3DView, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:5963–5976 `TESTS_STAR` | ? · index.html:3864–3872 `EXP_STAR` | index.html:7681–7708 |
| `shock` | Шок и кръвозагуба | модул `js/mod-shock.js` (101 KB, ≈29.5k)<br>`view` 350–435<br><sub>рег.: zRegister js/mod-shock.js:437</sub> | — | **няма 3D** | ? · js/mod-shock.js:301–315 | ? · js/mod-shock.js:316–321 | js/mod-shock.js:225–298 |

### V. Дишане

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `lungmech` | Механика на дишането: обеми, комплайънс, спирометрия | `viewLungMech` index.html:6149–6226 (14 KB, ≈4.1k)<br>+ обвивка js/resp-renal-3d.js:174–186<br><sub>рег.: index.html:8152 (map)</sub> | в изгледа | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:6769–6780 `TESTS_LM` | ? · index.html:6142–6148 `EXP_LM` | index.html:8005–8040 |
| `gasx` | Газообмен, V/Q и транспорт на O₂ и CO₂ | `viewGasX` index.html:6550–6636 (15 KB, ≈4.3k)<br>+ обвивка js/resp-renal-3d.js:189–242<br><sub>рег.: index.html:8152 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes | ? · index.html:6781–6795 `TESTS_GX` | ? · index.html:6542–6549 `EXP_GX` | index.html:8041–8074 |
| `respreg` | Регулация на дишането: център и хеморецептори | `viewRespReg` index.html:6665–6767 (17 KB, ≈5.1k)<br>+ обвивка js/resp-renal-3d.js:245–282<br><sub>рег.: index.html:8152 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:6796–6807 `TESTS_RR` | ? · index.html:6658–6664 `EXP_RR` | index.html:8075–8101 |

### VI. Бъбреци и водно-електролитен баланс

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `gfr` | Гломерулна филтрация, клирънс | `viewGFR` js/blood-renal.js:454–536 (14 KB, ≈4.2k)<br>+ обвивка js/sys2.js:2360 (+STG_GFILT)<br><sub>рег.: js/blood-renal.js:958 (map)</sub> | `STG_GFILT` js/sys2.js:1323–1360 | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · js/blood-renal.js:923–933 `TESTS_GFR` | ? · js/blood-renal.js:447–453 `EXP_GFR` | js/blood-renal.js:864–872 |
| `tubule` | Тубулен транспорт, противотоков механизъм | `viewTubule` js/blood-renal.js:590–669 (12 KB, ≈3.4k)<br><sub>рег.: js/blood-renal.js:958 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · js/blood-renal.js:934–944 `TESTS_TUB` | ? · js/blood-renal.js:583–589 `EXP_TUB` | js/blood-renal.js:873–880 |
| `volreg` | Регулация на обема и осмолалитета (ADH, РААС) | `viewVolReg` js/blood-renal.js:716–772 (10 KB, ≈2.9k)<br><sub>рег.: js/blood-renal.js:958 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · js/blood-renal.js:945–955 `TESTS_VR` | ? · js/blood-renal.js:709–715 `EXP_VR` | js/blood-renal.js:881–889 |

### VII. Киселинно-алкален баланс

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `acidbase` | Хендерсон–Хаселбалх, диаграма на Давенпорт | `viewAcidBase` js/sys2.js:1378–1411 (6 KB, ≈1.8k)<br><sub>рег.: js/sys2.js:1443 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MK.*, MarchingCubes | ? · js/sys2.js:1433–1442 | ? · js/sys2.js:1371–1377 | js/sys2.js:1425–1432 |

### VIII. Храносмилане

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `gimot` | Моторика на храносмилателния тракт | `viewGiMot` js/sys2.js:1462–1504 (10 KB, ≈2.8k)<br><sub>рег.: js/sys2.js:1601 (Z_VIEWS)</sub> | `STG_GIMOT` js/sys2.js:127–152 | stageViewer (етапи), make3D, mk3DView, MK.*, MarchingCubes | ? · js/sys2.js:1582–1590 | ? · js/sys2.js:1456–1461 | js/sys2.js:1566–1573 |
| `gisec` | Секреция и регулация: гастрин, секретин, CCK | `viewGiSec` js/sys2.js:1517–1551 (8 KB, ≈2.2k)<br><sub>рег.: js/sys2.js:1601 (Z_VIEWS)</sub> | `STG_GISEC` js/sys2.js:153–183 | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:1591–1600 | ? · js/sys2.js:1510–1516 | js/sys2.js:1574–1581 |

### IX. Обмяна на веществата и терморегулация

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `energy` | Енергиен баланс, основна обмяна | `viewEnergy` js/sys2.js:1630–1654 (7 KB, ≈2.0k)<br><sub>рег.: js/sys2.js:1746 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:1727–1735 | ? · js/sys2.js:1624–1629 | js/sys2.js:1711–1718 |
| `thermo` | Терморегулация | `viewThermo` js/sys2.js:1666–1700 (9 KB, ≈2.6k)<br><sub>рег.: js/sys2.js:1746 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:1736–1745 | ? · js/sys2.js:1659–1665 | js/sys2.js:1719–1726 |

### X. Ендокринна система

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `hpaxis` | Обратни връзки: хипоталамус–хипофиза–периферия | `viewHpAxis` js/sys2.js:1844–1868 (7 KB, ≈1.9k)<br><sub>рег.: js/sys2.js:1907 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:1888–1898 | ? · js/sys2.js:1839–1843 | js/sys2.js:1878–1887 |
| `glucose` | Глюкозна хомеостаза: инсулин и глюкагон | `viewGlucose` js/sys2.js:1769–1796 (7 KB, ≈2.1k)<br><sub>рег.: js/sys2.js:1835 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MK.*, MarchingCubes | ? · js/sys2.js:1816–1826 | ? · js/sys2.js:1764–1768 | js/sys2.js:1806–1815 |
| `calcium` | Калциева хомеостаза: PTH, витамин D, калцитонин | `viewCalcium` js/sys2.js:1919–1944 (7 KB, ≈2.1k)<br><sub>рег.: js/sys2.js:1979 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MK.*, MarchingCubes | ? · js/sys2.js:1960–1970 | ? · js/sys2.js:1914–1918 | js/sys2.js:1950–1959 |
| `adrenal` | Надбъбречна кора: кортизол и алдостерон | модул `js/mod-adrenal.js` (78 KB, ≈22.9k)<br>`view` 266–293<br><sub>рег.: zRegister js/mod-adrenal.js:304</sub> | в изгледа | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.* | ? · js/mod-adrenal.js:196–210 | ? · js/mod-adrenal.js:211–216 | js/mod-adrenal.js:182–193 |
| `menst` | Женска полова ос и менструален цикъл | модул `js/mod-menst.js` (66 KB, ≈19.4k)<br>`view` 228–253<br><sub>рег.: zRegister js/mod-menst.js:265</sub> | — | make3D, mk3DView, MK.* | ? · js/mod-menst.js:99–113 | ? · js/mod-menst.js:114–119 | js/mod-menst.js:84–95 |

### XI. Сензорни системи

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `receptor` | Рецепторен потенциал, кодиране | `viewReceptor` js/sys2.js:1989–2017 (7 KB, ≈1.9k)<br><sub>рег.: js/sys2.js:2050 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:2034–2042 | ? · js/sys2.js:1984–1988 | js/sys2.js:2025–2033 |
| `senses` | Зрение, слух, вестибуларен апарат | `viewSenses` js/sys2.js:2061–2094 (9 KB, ≈2.5k)<br><sub>рег.: js/sys2.js:2134 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:2111–2122 | ? · js/sys2.js:2056–2060 | js/sys2.js:2102–2110 |

### XII. ЦНС и вегетативна нервна система

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `reflex` | Рефлекси, мускулно вретено | `viewReflex` js/sys2.js:2145–2175 (8 KB, ≈2.2k)<br><sub>рег.: js/sys2.js:2211 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:2192–2202 | ? · js/sys2.js:2140–2144 | js/sys2.js:2182–2191 |
| `ans` | Вегетативна регулация на органите | `viewAns` js/sys2.js:2221–2248 (8 KB, ≈2.2k)<br><sub>рег.: js/sys2.js:2282 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:2263–2273 | ? · js/sys2.js:2216–2220 | js/sys2.js:2254–2262 |
| `eeg` | ЕЕГ, сън, висши функции | `viewEeg` js/sys2.js:2299–2320 (6 KB, ≈1.8k)<br><sub>рег.: js/sys2.js:2352 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:2333–2343 | ? · js/sys2.js:2294–2298 | js/sys2.js:2324–2332 |

### Помощни функции по тема (транзитивно извиквани, сума от размерите)

<details><summary>разгъни</summary>

- **ghk** (17 KB): `draw` js/blood-renal.js:100, `rcv` i:6105, `save` i:1640, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `hsClot` js/blood-renal.js:19, `RFONT` i:6104, `rArrow` i:6112, `rTag` i:6114, `lines` i:4162, `col` js/sys2.js:1355, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `apply` i:509, `experiments` i:452, `list` i:5559, `key` js/resp-renal-3d.js:392, `qEN` i:444, `QLBL` i:439, `qExpl` i:442, `qOrder` i:443, `keys` i:6069 … (+16)
- **ap** (23 KB): `draw` js/blood-renal.js:100, `rcv` i:6105, `save` i:1640, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `hsClot` js/blood-renal.js:19, `RFONT` i:6104, `rArrow` i:6112, `rTag` i:6114, `lines` i:4162, `col` js/sys2.js:1355, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `apply` i:509, `experiments` i:452, `list` i:5559, `key` js/resp-renal-3d.js:392, `qEN` i:444, `QLBL` i:439, `qExpl` i:442, `qOrder` i:443, `keys` i:6069 … (+23)
- **neuron3d** (90 KB): `html` i:1235, `tr` i:1234, `makeCable` i:737, `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `settleCable` i:756, `stepCable` i:745, `vtrap` i:540, `setMyelin` i:961, `rebuild` i:810, `apply` i:509, `draw` js/blood-renal.js:100, `rcv` i:6105, `save` i:1640, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6104, `rArrow` i:6112, `rTag` i:6114, `col` js/sys2.js:1355, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `now` i:833 … (+103)
- **channels** (41 KB): `vtrap` i:540, `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `stepM` i:1047, `rates` i:545, `settle` i:1052, `apply` i:509, `draw` js/blood-renal.js:100, `rcv` i:6105, `save` i:1640, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6104, `rArrow` i:6112, `rTag` i:6114, `col` js/sys2.js:1355, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `experiments` i:452, `list` i:5559, `key` js/resp-renal-3d.js:392, `qEN` i:444, `QLBL` i:439 … (+62)
- **transport** (37 KB): `controls` i:1367, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `get` i:4, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671, `vrKid` js/blood-renal.js:679, `vrBase` js/blood-renal.js:684, `tg` js/resp-renal-3d.js:344, `info` js/blood-renal.js:731, `setMode` i:1384, `Km` i:1387, `Vf` i:1388, `pumpRate` i:1389, `sgltJ` i:1390, `step` i:546, `rates` i:545, `vtrap` i:540, `experiments` i:452, `list` i:5559, `key` js/resp-renal-3d.js:392, `apply` i:509, `draw` js/blood-renal.js:100, `qEN` i:444 … (+41)
- **nka** (48 KB): `kDraw` i:1520, `kc0` i:1501, `get` i:4, `nkaSS` i:1439, `nkaInh` i:1446, `drawCycle` i:1505, `rr` i:1137, `cx` i:4001, `statsHTML` i:1334, `vEff` i:1502, `dS` i:3822, `K05` i:1503, `niceStep` i:421, `plot` i:389, `plotLater` i:386, `ticks` i:401, `save` i:1640, `xs` js/blood-renal.js:255, `kReset` i:1498, `setView` i:1499, `nkaCell` i:1450, `ghkJ` i:1448, `pumpJ` i:1453, `conc` i:1452, `solve` i:1454 … (+57)
- **synapse** (52 KB): `wrap3D` i:1328, `html` i:1235, `tr` i:1234, `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `qc` i:1631, `stepM` i:1047, `rates` i:545, `vtrap` i:540, `safetyF` i:1640, `fires` i:1640, `start` i:1643, `from` i:2503, `apply` i:509, `draw` js/blood-renal.js:100, `rcv` i:6105, `save` i:1640, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6104, `rArrow` i:6112, `rTag` i:6114, `col` js/sys2.js:1355 … (+74)
- **chemsyn** (72 KB): `wrap3D` i:1328, `html` i:1235, `tr` i:1234, `tgUpd` i:2073, `stepM` i:1047, `rates` i:545, `vtrap` i:540, `get` i:4, `send` i:1092, `start` i:1643, `from` i:2503, `experiments` i:452, `list` i:5559, `key` js/resp-renal-3d.js:392, `apply` i:509, `draw` js/blood-renal.js:100, `qEN` i:444, `QLBL` i:439, `qExpl` i:442, `qOrder` i:443, `keys` i:6069, `qWhyHTML` i:445, `pos` js/blood-renal.js:124, `qWhy` i:441, `qStgBtn` i:449 … (+87)
- **elecsyn** (36 KB): `mk` js/blood-3d.js:177, `V3` js/resp-renal-3d.js:115, `vtrap` i:540, `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `stepM` i:1047, `rates` i:545, `gEff` i:2224, `hs` i:2222, `start` i:1643, `from` i:2503, `cell` i:1537, `nkaCell` i:1450, `nkaSS` i:1439, `ghkJ` i:1448, `pumpJ` i:1453, `conc` i:1452, `solve` i:1454, `step` i:546, `experiments` i:452, `list` i:5559, `key` js/resp-renal-3d.js:392, `apply` i:509 … (+47)
- **skeletal** (50 KB): `wrap3D` i:1328, `html` i:1235, `tr` i:1234, `apply` i:509, `draw` js/blood-renal.js:100, `rcv` i:6105, `save` i:1640, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6104, `rArrow` i:6112, `rTag` i:6114, `col` js/sys2.js:1355, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `experiments` i:452, `list` i:5559, `key` js/resp-renal-3d.js:392, `qEN` i:444, `get` i:4, `send` i:1092, `QLBL` i:439, `qExpl` i:442, `qOrder` i:443, `keys` i:6069 … (+72)
- **xb** (50 KB): `wrap3D` i:1328, `html` i:1235, `tr` i:1234, `setB` i:2283, `canAdvance` i:2285, `advance` i:2286, `experiments` i:452, `list` i:5559, `key` js/resp-renal-3d.js:392, `apply` i:509, `draw` js/blood-renal.js:100, `qEN` i:444, `get` i:4, `send` i:1092, `QLBL` i:439, `qExpl` i:442, `qOrder` i:443, `keys` i:6069, `qWhyHTML` i:445, `pos` js/blood-renal.js:124, `qWhy` i:441, `qStgBtn` i:449, `go` i:450, `qTxt` i:440, `add` js/sys2.js:96 … (+71)
- **smooth** (53 KB): `Mp` js/blood-renal.js:540, `wrap3D` i:1328, `html` i:1235, `tr` i:1234, `setP` i:1927, `experiments` i:452, `list` i:5559, `key` js/resp-renal-3d.js:392, `apply` i:509, `draw` js/blood-renal.js:100, `qEN` i:444, `get` i:4, `send` i:1092, `QLBL` i:439, `qExpl` i:442, `qOrder` i:443, `keys` i:6069, `qWhyHTML` i:445, `pos` js/blood-renal.js:124, `qWhy` i:441, `qStgBtn` i:449, `go` i:450, `qTxt` i:440, `add` js/sys2.js:96, `mat` js/sys2.js:95 … (+80)
- **hemost** (59 KB): `add` js/sys2.js:96, `mat` js/sys2.js:95, `liverMaterial` i:6480, `LIN` i:1308, `zMat` js/sys2.js:51, `lab` js/blood-3d.js:128, `V3` js/resp-renal-3d.js:115, `chk` js/blood-renal.js:85, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `hsInit` js/blood-renal.js:2, `hsStep` js/blood-renal.js:17, `hsDer` js/blood-renal.js:3, `hsClot` js/blood-renal.js:19, `refRun` js/blood-renal.js:90, `restart` js/blood-renal.js:91, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `sim` js/sys2.js:441, `par` js/blood-renal.js:88 … (+66)
- **hbcurve** (51 KB): `setTy` js/blood-renal.js:204, `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `ty` i:1853, `typ` i:1791, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `drawMol` js/blood-renal.js:213, `rcv` i:6105, `hbCalc` js/blood-renal.js:176, `cap` i:2301, `Sx` js/blood-renal.js:216, `save` i:1640, `RFONT` i:6104, `cx` i:4001, `rTag` i:6114, `lines` i:4162, `bound` js/blood-renal.js:223, `plots` js/blood-renal.js:254, `plot` i:389, `plotLater` i:386, `niceStep` i:421 … (+51)
- **bgroups** (59 KB): `opt` js/blood-renal.js:310, `now` i:833, `bgAnt` js/blood-renal.js:269, `bgAbs` js/blood-renal.js:270, `pos` js/blood-renal.js:124, `cells` js/blood-3d.js:67, `mkWells` js/blood-renal.js:317, `showGrp` js/blood-renal.js:321, `setGrp` js/blood-renal.js:322, `add` js/sys2.js:96, `mat` js/sys2.js:95, `liverMaterial` i:6480, `LIN` i:1308, `zMat` js/sys2.js:51, `drawCard` js/blood-renal.js:326, `rcv` i:6105, `save` i:1640, `RFONT` i:6104, `trans` js/blood-renal.js:339, `bgCompat` js/blood-renal.js:271, `rec` js/resp-renal-3d.js:78, `abo` js/blood-renal.js:273, `nm` js/blood-3d.js:142, `rr` i:1137, `drawTrans` js/blood-renal.js:346 … (+54)
- **erythro** (106 KB): `cl` js/sys2.js:113, `PaO2` i:6517, `gxPofC` i:6510, `gxC` i:6509, `gxS` i:6508, `draw` js/blood-renal.js:100, `rcv` i:6105, `save` i:1640, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1092, `hsClot` js/blood-renal.js:19, `RFONT` i:6104, `rArrow` i:6112, `rTag` i:6114, `lines` i:4162, `col` js/sys2.js:1355, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `arr` i:1566, `inward` i:3320, `add` js/sys2.js:96 … (+175)
- **heart3d** (74 KB): `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `viewHeartReal` i:2584, `heartModelBar` i:2576, `wrap3D` i:1328, `html` i:1235, `bindHeartBar` i:2577, `runHeart` i:632, `elastanceShape` i:631, `EDV` i:649, `setAv` i:2600, `experiments` i:452, `list` i:5559, `key` js/resp-renal-3d.js:392, `apply` i:509, `qEN` i:444, `QLBL` i:439, `qExpl` i:442, `qOrder` i:443, `qWhyHTML` i:445, `pos` js/blood-renal.js:124, `qStgBtn` i:449, `qTxt` i:440 … (+60)
- **cardio** (22 KB): `draw` js/blood-renal.js:100, `rcv` i:6105, `save` i:1640, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `hsClot` js/blood-renal.js:19, `RFONT` i:6104, `rArrow` i:6112, `rTag` i:6114, `lines` i:4162, `col` js/sys2.js:1355, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `apply` i:509, `experiments` i:452, `list` i:5559, `key` js/resp-renal-3d.js:392, `qEN` i:444, `QLBL` i:439, `qExpl` i:442, `qOrder` i:443, `keys` i:6069 … (+22)
- **cardap** (112 KB): `wrap3D` i:1328, `html` i:1235, `tr` i:1234, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `statsHTML` i:1334, `plot` i:389, `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `sym` i:3170, `vag` i:3772, `addNerve` i:3765, `pts` js/sys2.js:1070, `tube` i:3727, `nerveM` i:3764, `add` js/sys2.js:96, `key` js/resp-renal-3d.js:392, `mkVag` i:3770, `c1` i:3538, `mk3DView` i:1316, `now` i:833, `show` i:428, `dispose` i:994 … (+149)
- **ecg** (74 KB): `wrap3D` i:1328, `html` i:1235, `tr` i:1234, `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `EcgEngine` i:2866, `rr` i:1137, `enoise` i:2865, `ehash` i:2864, `add` js/sys2.js:96, `mat` js/sys2.js:95, `egk` i:2826, `QT` i:2869, `tp` js/blood-3d.js:80, `sstep` i:2634, `ecgLeads` i:2824, `vec` i:3040, `qt` i:2897, `ax` i:2631, `sub` js/blood-renal.js:210, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729 … (+101)
- **hemo** (82 KB): `wrap3D` i:1328, `html` i:1235, `tr` i:1234, `pUpd` i:3456, `poiseuille` i:3379, `hemoEta` i:3378, `get` i:4, `send` i:1092, `statsHTML` i:1334, `drawQR` i:3461, `plot` i:389, `ymax` i:3462, `xs` js/blood-renal.js:255, `gUpd` i:3482, `guytonCurves` i:3384, `Pms` i:3483, `VR` i:3385, `CO` i:3386, `tprF` i:3480, `cUpd` i:3469, `runHeart` i:632, `sh` js/resp-renal-3d.js:227, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25 … (+88)
- **bp** (0 B): 
- **baro** (76 KB): `wrap3D` i:1328, `html` i:1235, `tr` i:1234, `Baro0` i:3601, `baroStep` i:3604, `BARO_CO` i:3600, `setTog` i:3674, `info` js/blood-renal.js:731, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `get` i:4, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671, `vrKid` js/blood-renal.js:679, `vrBase` js/blood-renal.js:684, `tg` js/resp-renal-3d.js:344, `mark` i:458, `qWhyHTML` i:445, `pos` js/blood-renal.js:124, `QLBL` i:439, `qWhy` i:441, `qStgBtn` i:449, `go` i:450, `ev` i:3676 … (+107)
- **starling** (62 KB): `wrap3D` i:1328, `html` i:1235, `tr` i:1234, `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `slStep` i:3846, `slForces` i:3843, `slPif` i:3841, `slLymph` i:3842, `Pif` i:3844, `sig` i:4094, `p0` i:3896, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671 … (+105)
- **shock** (105 KB): `cl` js/sys2.js:113, `VR` i:3385, `CO` i:3386, `PP` i:3972, `drink` js/resp-renal-3d.js:448, `stream` i:5104, `arr` i:1566, `inward` i:3320, `col` js/sys2.js:1355, `lx` i:3924, `def` i:1961, `ex` js/resp-renal-3d.js:381, `draw` js/blood-renal.js:100, `rcv` i:6105, `save` i:1640, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1092, `hsClot` js/blood-renal.js:19, `RFONT` i:6104, `rArrow` i:6112, `rTag` i:6114, `lines` i:4162 … (+161)
- **lungmech** (117 KB): `wrap3D` i:1328, `html` i:1235, `tr` i:1234, `lmDerive` i:6137, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1092, `statsSp` i:6204, `statsHTML` i:1334, `drawFV` i:6202, `plot` i:389, `xs` js/blood-renal.js:255, `spReset` i:6186, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `drawSp` i:6193, `rcv` i:6105, `RFONT` i:6104, `save` i:1640, `br` i:6945, `ln` i:6877, `bx` i:4354 … (+148)
- **gasx** (52 KB): `recalc` i:6583, `gxSolve` i:6512, `gxP50` i:6507, `Ca` js/blood-renal.js:260, `gxS` i:6508, `gxC` i:6509, `gxPofC` i:6510, `PACO2` i:6513, `PaO2` i:6517, `prof` i:1671, `tt` js/sys2.js:1063, `CO` i:3386, `statsHTML` i:1334, `plot` i:389, `plotLater` i:386, `niceStep` i:421, `ticks` i:401, `save` i:1640, `xs` js/blood-renal.js:255, `drawVQ` i:6593, `rcv` i:6105, `RFONT` i:6104, `gxUnit` i:6520, `dot` i:6598, `vqOf` i:6578 … (+67)
- **respreg** (99 KB): `lab` js/blood-3d.js:128, `V3` js/resp-renal-3d.js:115, `chk` js/blood-renal.js:85, `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `model` i:6701, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `drives` i:6694, `cen` i:2484, `PaO2` i:6517, `gxPofC` i:6510, `pattern` i:6709, `steadyAt` i:6700, `breath` i:6710, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671, `vrKid` js/blood-renal.js:679, `vrBase` js/blood-renal.js:684 … (+152)
- **gfr** (111 KB): `upd` js/sys2.js:26, `stats` js/sys2.js:25, `statsHTML` i:1334, `plot` i:389, `piLP` js/blood-renal.js:399, `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `gfrSolve` js/blood-renal.js:412, `gfrCore` js/blood-renal.js:406, `prot` js/resp-renal-3d.js:322, `pb` js/blood-renal.js:409, `gfrFilt` js/blood-renal.js:403, `prof` i:1671, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `setPre` js/sys2.js:28, `clUpd` js/blood-renal.js:488, `clCalc` js/blood-renal.js:440, `FL` js/resp-renal-3d.js:321, `ym` js/blood-renal.js:491, `xs` js/blood-renal.js:255, `setSub` js/blood-renal.js:486 … (+120)
- **tubule** (87 KB): `upd` js/sys2.js:26, `stats` js/sys2.js:25, `statsHTML` i:1334, `plot` i:389, `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `tubCalc` js/blood-renal.js:538, `vr` js/sys2.js:2243, `cl` js/sys2.js:113, `Mp` js/blood-renal.js:540, `Sx` js/blood-renal.js:216, `UNa` js/blood-renal.js:545, `TUB_N` js/blood-renal.js:549, `setPre` js/sys2.js:28, `addP` js/blood-renal.js:618, `wig` js/blood-renal.js:619, `lin` js/blood-renal.js:621, `osmAt` js/blood-renal.js:625, `dep` js/resp-renal-3d.js:393, `rgb` js/sys2.js:1055, `showSeg` js/blood-renal.js:616, `draw` js/blood-renal.js:100, `rcv` i:6105 … (+94)
- **volreg** (89 KB): `vrBase` js/blood-renal.js:684, `vrInit` js/blood-renal.js:670, `vrDer` js/blood-renal.js:671, `Na` i:4424, `ADHt` js/blood-renal.js:673, `rent` js/blood-renal.js:675, `aldt` js/blood-renal.js:676, `anpt` js/blood-renal.js:677, `vrKid` js/blood-renal.js:679, `tubCalc` js/blood-renal.js:538, `UNa` js/blood-renal.js:545, `Sx` js/blood-renal.js:216, `get` i:4, `send` i:1092, `dir` js/resp-renal-3d.js:80, `rnd` i:882, `opts` js/blood-renal.js:729, `vrStep` js/blood-renal.js:685, `tg` js/resp-renal-3d.js:344, `info` js/blood-renal.js:731, `reset` js/blood-renal.js:730, `sim` js/sys2.js:441, `draw` js/blood-renal.js:100, `rcv` i:6105, `save` i:1640 … (+101)
- **acidbase** (62 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4128, `wrap3D` i:1328, `leg` i:4131, `go` i:450, `setB` i:2283, `setMech` i:4142, `showTxt` i:4152, `lockMinH` i:1330, `drawDia` i:4153, `lx` i:3924, `cx` i:4001, `st` js/resp-renal-3d.js:134, `mk3DView` i:1316, `make3D` i:1265, `vm` js/sys2.js:435, `loadMC` i:4019, `build` i:8111, `show3DError` i:1261, `get` i:4, `stgXF` i:4093, `update` i:962, `render` i:5560, `labels` i:925, `stgWarm` i:4106 … (+61)
- **gimot** (76 KB): `stageViewer` i:4128, `wrap3D` i:1328, `html` i:1235, `leg` i:4131, `go` i:450, `setB` i:2283, `setMech` i:4142, `showTxt` i:4152, `drawDia` i:4153, `lockMinH` i:1330, `run` js/blood-renal.js:208, `lx` i:3924, `cx` i:4001, `st` js/resp-renal-3d.js:134, `mk3DView` i:1316, `now` i:833, `show` i:428, `dispose` i:994, `loadThree` i:735, `loadMC` i:4019, `tick` i:1248, `ctx` js/resp-renal-3d.js:8, `idle` i:1246, `show3DError` i:1261, `loop` i:832 … (+83)
- **gisec** (84 KB): `stageViewer` i:4128, `wrap3D` i:1328, `html` i:1235, `leg` i:4131, `go` i:450, `setB` i:2283, `setMech` i:4142, `showTxt` i:4152, `drawDia` i:4153, `lockMinH` i:1330, `run` js/blood-renal.js:208, `lx` i:3924, `cx` i:4001, `st` js/resp-renal-3d.js:134, `mk3DView` i:1316, `now` i:833, `show` i:428, `dispose` i:994, `loadThree` i:735, `loadMC` i:4019, `tick` i:1248, `ctx` js/resp-renal-3d.js:8, `idle` i:1246, `show3DError` i:1261, `loop` i:832 … (+85)
- **energy** (61 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4128, `wrap3D` i:1328, `leg` i:4131, `go` i:450, `setB` i:2283, `setMech` i:4142, `showTxt` i:4152, `lockMinH` i:1330, `drawDia` i:4153, `lx` i:3924, `cx` i:4001, `st` js/resp-renal-3d.js:134, `mk3DView` i:1316, `make3D` i:1265, `vm` js/sys2.js:435, `loadMC` i:4019, `build` i:8111, `show3DError` i:1261, `get` i:4, `stgXF` i:4093, `update` i:962, `render` i:5560, `labels` i:925, `stgWarm` i:4106 … (+63)
- **thermo** (63 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4128, `wrap3D` i:1328, `leg` i:4131, `go` i:450, `setB` i:2283, `setMech` i:4142, `showTxt` i:4152, `lockMinH` i:1330, `drawDia` i:4153, `lx` i:3924, `cx` i:4001, `st` js/resp-renal-3d.js:134, `mk3DView` i:1316, `make3D` i:1265, `vm` js/sys2.js:435, `loadMC` i:4019, `build` i:8111, `show3DError` i:1261, `get` i:4, `stgXF` i:4093, `update` i:962, `render` i:5560, `labels` i:925, `stgWarm` i:4106 … (+69)
- **hpaxis** (60 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4128, `wrap3D` i:1328, `leg` i:4131, `go` i:450, `setB` i:2283, `setMech` i:4142, `showTxt` i:4152, `lockMinH` i:1330, `drawDia` i:4153, `lx` i:3924, `cx` i:4001, `st` js/resp-renal-3d.js:134, `mk3DView` i:1316, `make3D` i:1265, `vm` js/sys2.js:435, `loadMC` i:4019, `build` i:8111, `show3DError` i:1261, `get` i:4, `stgXF` i:4093, `update` i:962, `render` i:5560, `labels` i:925, `stgWarm` i:4106 … (+54)
- **glucose** (62 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4128, `wrap3D` i:1328, `leg` i:4131, `go` i:450, `setB` i:2283, `setMech` i:4142, `showTxt` i:4152, `lockMinH` i:1330, `drawDia` i:4153, `lx` i:3924, `cx` i:4001, `st` js/resp-renal-3d.js:134, `mk3DView` i:1316, `make3D` i:1265, `vm` js/sys2.js:435, `loadMC` i:4019, `build` i:8111, `show3DError` i:1261, `get` i:4, `stgXF` i:4093, `update` i:962, `render` i:5560, `labels` i:925, `stgWarm` i:4106 … (+61)
- **calcium** (61 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4128, `wrap3D` i:1328, `leg` i:4131, `go` i:450, `setB` i:2283, `setMech` i:4142, `showTxt` i:4152, `lockMinH` i:1330, `drawDia` i:4153, `lx` i:3924, `cx` i:4001, `st` js/resp-renal-3d.js:134, `mk3DView` i:1316, `make3D` i:1265, `vm` js/sys2.js:435, `loadMC` i:4019, `build` i:8111, `show3DError` i:1261, `get` i:4, `stgXF` i:4093, `update` i:962, `render` i:5560, `labels` i:925, `stgWarm` i:4106 … (+58)
- **adrenal** (113 KB): `cl` js/sys2.js:113, `draw` js/blood-renal.js:100, `rcv` i:6105, `save` i:1640, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1092, `hsClot` js/blood-renal.js:19, `RFONT` i:6104, `rArrow` i:6112, `rTag` i:6114, `lines` i:4162, `col` js/sys2.js:1355, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `arr` i:1566, `inward` i:3320, `add` js/sys2.js:96, `mat` js/sys2.js:95, `sub` js/blood-renal.js:210, `lx` i:3924, `box` i:455 … (+163)
- **menst** (84 KB): `cl` js/sys2.js:113, `draw` js/blood-renal.js:100, `rcv` i:6105, `save` i:1640, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1092, `hsClot` js/blood-renal.js:19, `RFONT` i:6104, `rArrow` i:6112, `rTag` i:6114, `lines` i:4162, `col` js/sys2.js:1355, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `arr` i:1566, `inward` i:3320, `add` js/sys2.js:96, `mat` js/sys2.js:95, `sub` js/blood-renal.js:210, `lx` i:3924, `w2` i:2504 … (+117)
- **receptor** (59 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4128, `wrap3D` i:1328, `leg` i:4131, `go` i:450, `setB` i:2283, `setMech` i:4142, `showTxt` i:4152, `lockMinH` i:1330, `drawDia` i:4153, `lx` i:3924, `cx` i:4001, `st` js/resp-renal-3d.js:134, `mk3DView` i:1316, `make3D` i:1265, `vm` js/sys2.js:435, `loadMC` i:4019, `build` i:8111, `show3DError` i:1261, `get` i:4, `stgXF` i:4093, `update` i:962, `render` i:5560, `labels` i:925, `stgWarm` i:4106 … (+53)
- **senses** (59 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4128, `wrap3D` i:1328, `leg` i:4131, `go` i:450, `setB` i:2283, `setMech` i:4142, `showTxt` i:4152, `lockMinH` i:1330, `drawDia` i:4153, `lx` i:3924, `cx` i:4001, `st` js/resp-renal-3d.js:134, `mk3DView` i:1316, `make3D` i:1265, `vm` js/sys2.js:435, `loadMC` i:4019, `build` i:8111, `show3DError` i:1261, `get` i:4, `stgXF` i:4093, `update` i:962, `render` i:5560, `labels` i:925, `stgWarm` i:4106 … (+55)
- **reflex** (63 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4128, `wrap3D` i:1328, `leg` i:4131, `go` i:450, `setB` i:2283, `setMech` i:4142, `showTxt` i:4152, `lockMinH` i:1330, `drawDia` i:4153, `lx` i:3924, `cx` i:4001, `st` js/resp-renal-3d.js:134, `mk3DView` i:1316, `make3D` i:1265, `vm` js/sys2.js:435, `loadMC` i:4019, `build` i:8111, `show3DError` i:1261, `get` i:4, `stgXF` i:4093, `update` i:962, `render` i:5560, `labels` i:925, `stgWarm` i:4106 … (+60)
- **ans** (59 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4128, `wrap3D` i:1328, `leg` i:4131, `go` i:450, `setB` i:2283, `setMech` i:4142, `showTxt` i:4152, `lockMinH` i:1330, `drawDia` i:4153, `lx` i:3924, `cx` i:4001, `st` js/resp-renal-3d.js:134, `mk3DView` i:1316, `make3D` i:1265, `vm` js/sys2.js:435, `loadMC` i:4019, `build` i:8111, `show3DError` i:1261, `get` i:4, `stgXF` i:4093, `update` i:962, `render` i:5560, `labels` i:925, `stgWarm` i:4106 … (+53)
- **eeg** (60 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4128, `wrap3D` i:1328, `leg` i:4131, `go` i:450, `setB` i:2283, `setMech` i:4142, `showTxt` i:4152, `lockMinH` i:1330, `drawDia` i:4153, `lx` i:3924, `cx` i:4001, `st` js/resp-renal-3d.js:134, `mk3DView` i:1316, `make3D` i:1265, `vm` js/sys2.js:435, `loadMC` i:4019, `build` i:8111, `show3DError` i:1261, `get` i:4, `stgXF` i:4093, `update` i:962, `render` i:5560, `labels` i:925, `stgWarm` i:4106 … (+52)

</details>

### Теми без 3D (кандидати за надграждане)

- `cardio` — Сърдечен цикъл и PV примка
- `bp` — Измерване на кръвното налягане (Коротков)
- `shock` — Шок и кръвозагуба

## Общи библиотеки

| Име | Файл:редове | Размер | Какво прави |
|---|---|---|---|
| `loadThree` | index.html:735 | 373 B | зарежда three.js r128 от cdnjs (Promise) |
| `loadMC` | index.html:4019 | 261 B | зарежда THREE.MarchingCubes (за MK.blob) |
| `make3D` | index.html:1265–1307 | 7 KB | сцена+камера+рендерер, орбита с пръст/щипване, етикети в HTML, flyTo |
| `mk3DView` | index.html:1316–1327 | 3 KB | цикъл rAF с пауза извън екрана и cleanup |
| `wrap3D` | index.html:1328 | 273 B | HTML контейнер за 3D сцена със зареждащ индикатор |
| `vcolor` | index.html:1224–1225 | 311 B | цветова скала за мембранен потенциал (−90…+30 mV) |
| `LIN` | index.html:1308 | 47 B | hex → линеен THREE.Color |
| `stripeTex` | index.html:1309–1310 | 513 B | раирана CanvasTexture |
| `lipidSlab` | index.html:1311–1315 | 761 B | опростена мембрана (InstancedMesh) |
| `MK` | index.html:4022–4086 | 9 KB | библиотека за молекулни модели: mat, bilayer, blob, helix, pool, mol, sign, arrow, along, rnd |
| `easeIO` | index.html:4020 | 44 B | плавна крива 0..1 |
| `lerp` | index.html:4021 | 23 B | линейна интерполация |
| `SVI` | index.html:4088–4090 | 868 B | SVG икони на бутоните |
| `stageViewer` | index.html:4128–4182 | 9 KB | общ визуализатор на ЕТАПИ (бутони, кръгова/списъчна диаграма, текст, статистики, 3D) |
| `STAGES` | index.html:5455 | 170 B | карта тема → STG_* конфигурация |
| `r3Attach` | js/resp-renal-3d.js:4–15 | 2 KB | слага 3D сцена на мястото на 2D платно (бутон 3D/Схема) |
| `R3` | js/resp-renal-3d.js:16–45 | 4 KB | материали и анатомични модели за раздели V–VI (std, phys, glass, glow, …) |
| `r3Body` | js/resp-renal-3d.js:120–138 | 3 KB | силует на тяло (3D) |
| `r3Thorax` | js/resp-renal-3d.js:140–171 | 4 KB | гръден кош (3D) |
| `Z` | — |  | 2D скелет за раздели VII–XII (Z.T, Z.box, Z.org …) |
| `slider` | index.html:424–433 | 547 B | плъзгач с етикет и единица |
| `statsHTML` | index.html:1334 | 145 B | плочки със стойности |
| `lockMinH` | index.html:1330–1331 | 433 B | фиксира височина на сменящ се текст |
| `ratchetH` | index.html:1333 | 394 B | блоковете със стойности само растат |
| `TESTS` | index.html:5585–5641 | 24 KB | въпроси по тема (основен обект) |
| `MOD_NAMES` | index.html:5642 | 233 B | имена на модулите |
| `EXP_OF` | index.html:5643 | 376 B | карта тема → експерименти |
| `expLists` | index.html:6080 | 356 B | същото за напредъка |
| `testCard` | index.html:5644–5645 | 287 B | рисува теста на темата |
| `experiments` | index.html:452–468 | 1 KB | рисува списък с въпроси/експерименти |
| `GL` | index.html:5459–5522 | 29 KB | речник: {t, re, d} |
| `GL_ORDER` | index.html:5524 | 77 B | речник, подреден за подчертаване |
| `linkTerms` | index.html:5526–5540 | 1 KB | подчертава термините от речника в DOM |
| `BOOK` | index.html:7535–7709 | 55 KB | теория по тема: {title, adv, lead, secs[], key[]} |
| `BF` | index.html:6872–7017 | 20 KB | SVG помощници за фигурите в теорията |
| `renderBook` | index.html:8104–8128 | 4 KB | урок с табове Теория/Симулация/Тест/Речник |
| `lessonParts` | index.html:8130–8133 | 785 B | тест и речник в урока |
| `route` | index.html:8184–8204 | 2 KB | рутер по #hash → VIEWS[id] |
| `RFONT` | index.html:6104 | 75 B | шрифт за платната |
| `LOWGPU` | index.html:1223 | 181 B | флаг за слаби GPU (телефони): pixel ratio ≤1,5, по-леки липиди |
| `show3DError` | index.html:1261–1264 | 1 KB | причина + „Опитай отново“ вместо черен прозорец |
| `plot` | index.html:389–420 | 3 KB | 2D графики (оси, серии) |
| `EcgEngine` | index.html:2866–2912 | 4 KB | ЕКГ двигател |
| `Baro0` | index.html:3601–3603 | 513 B | модел на барорефлекса |
| `mkSim` | js/sys2.js:12–39 | 3 KB | ОБЩА СИМУЛАЦИЯ: mkSim(main,{sl,ev,pre,init,step,stats,note,plots,exp}) — плъзгачи, пресети, графики |
| `ZC` | js/sys2.js:11 | 135 B | цветова палитра за VII–XII (без зелено/жълто) |
| `zMat` | js/sys2.js:51–62 | 2 KB | материал за процедурни органи |
| `zTube` | js/sys2.js:64–72 | 1 KB | процедурна тръба (ГИТ, съдове) |
| `zPool` | js/sys2.js:220–226 | 2 KB | частици (InstancedMesh); 3-ти елемент в ZSH = молекулен модел |
| `ZSH` | js/sys2.js:189–191 | 1 KB | форми/етикети на частиците |
| `ZK` | js/sys2.js:227–294 | 13 KB | помощници за клетъчните сцени |
| `zCellStg` | js/sys2.js:433–437 | 1 KB | поетапна клетъчна сцена: {mem, it:[{k,kind,col,p,pdb,extra,nm}], pools} + upd(C,i,u,t,sg,R) |
| `zAddStg` | js/sys2.js:444 | 218 B | добавя поетапен 3D изглед към изгледа на тема |
| `zMuscle` | js/sys2.js:1059–1065 | 1 KB | 3D мускул с корем и сухожилия |
| `zSpindle` | js/sys2.js:1067–1071 | 786 B | мускулно вретено |
| `caFlux` | js/sys2.js:1910–1913 | 601 B | модел на калциевия баланс |
| `zRegister` | js/zreg.js:11–24 | 1 KB | регистрира тема от отделен файл: zRegister(id,{name,view,book,tests,exp,gl,stage,en,enRe}) |
| `store` | index.html:372–375 | 199 B | localStorage с префикс fizsim_ |
| `SYLLABUS` | index.html:309–369 | 5 KB | списък на разделите и темите |

### Етапи (STG_* → STAGES)

| Тема | Конфигурация | Файл:редове | Размер | Етапи |
|---|---|---|---|---|
| ghk | `STG_GHK` | index.html:4369–4434 | 12 KB | 5 |
| ap | `STG_AP` | index.html:4440–4481 | 9 KB | 7 |
| channels | `STG_CH` | index.html:4486–4547 | 11 KB | 6 |
| neuron3d | `STG_NEU` | index.html:4551–4611 | 11 KB | 6 |
| transport | `STG_TR` | index.html:4614–4742 | 25 KB | 18 |
| nka | `STG_NKA` | index.html:4745–4906 | 29 KB | 13 |
| synapse | `STG_NMJ` | index.html:4909–5017 | 19 KB | 7 |
| chemsyn | `STG_CS` | index.html:5020–5127 | 19 KB | 9 |
| elecsyn | `STG_ES` | index.html:5130–5197 | 13 KB | 6 |
| smooth | `STG_SM` | index.html:5200–5357 | 27 KB | 8 |
| starling | `STG_STAR` | index.html:5360–5453 | 18 KB | 7 |
| gimot | `STG_GIMOT` | js/sys2.js:127–152 | 7 KB | 7 |
| gisec | `STG_GISEC` | js/sys2.js:153–183 | 8 KB | 6 |

Други STG_* (подават се директно на stageViewer от изгледа): `STG_GICELL` (js/sys2.js:329–399), `STG_SMC` (js/sys2.js:401–429), `STG_ABCELL` (js/sys2.js:459–516), `STG_MITO` (js/sys2.js:551–578), `STG_THCELL` (js/sys2.js:581–619), `STG_GLUCELL` (js/sys2.js:623–686), `STG_THYCELL` (js/sys2.js:691–751), `STG_CACELL` (js/sys2.js:753–816), `STG_RECCELL` (js/sys2.js:821–858), `STG_SENSCELL` (js/sys2.js:860–903), `STG_REFCELL` (js/sys2.js:911–954), `STG_ANSCELL` (js/sys2.js:956–999), `STG_EEGCELL` (js/sys2.js:1001–1035), `STG_REFARC` (js/sys2.js:1078–1137), `STG_ANSPATH` (js/sys2.js:1144–1218), `STG_IONMET` (js/sys2.js:1223–1247), `STG_FIBERS` (js/sys2.js:1251–1276), `STG_MYOCH` (js/sys2.js:1282–1319), `STG_GFILT` (js/sys2.js:1323–1360)

### 3D модели в site/m/ (зареждат се при нужда през getElementById → m/<id>.txt)

Органи: 88 файла в `site/m/`; белтъци (PDB): 131 файла в `site/m/mol/`. Формат: base64 `<II nv,nf><6f min,size>`, uint16 позиции, uint32 индекси, по желание uint8 RGB.

### Вградени 3D данни

| id | Ред | Размер |
|---|---|---|

| `window.__HB.gutglb` | js/gutdata.js | 1.1 MB |
| `window.__HB.blad` | js/bladder.js | 144 KB |

### Речник и превод

- `GL` (index.html:5459–5522) + `GL.push(…)` в js/blood-renal.js + `Z_GL.push(…)` в js/sys2.js. Запис: `{t:"Термин", re:"регулярен израз за подчертаване", d:"обяснение"}`.
- `js/en.js`: `window.__EN={"български текст":"English", …}`; ключът е нормализиран текст/innerHTML на блок. Числата се заменят с `#` (шаблонни ключове).
- `js/i18n.js`: `T(s)` превежда низ; автоматично превежда DOM (MutationObserver) и `fillText` в платната. Липсващите ключове се събират в `window.__miss`.
