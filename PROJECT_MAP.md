# PROJECT_MAP — PhysioNova

> Генерирано автоматично от `node tools/gen-map.mjs` на 2026-12-17. **Не редактирай на ръка** — пусни скрипта отново (`npm run map`).
> Номерата на редовете са към текущите файлове. Токените са груба оценка (UTF-8 байтове / 3,5).

## Обобщение

- Теми в SYLLABUS: **46**, готови: **46**, раздели: **12**
- index.html: 1.7 MB, 8174 реда; код ≈ 1.5 MB (≈448.7k токена); останалото са шрифтове (редове 9–12) и base64 3D данни.

## Ред на зареждане

Всичко е класически `<script>` (не модули). `const`/`function` на най-горно ниво са общи за всички скриптове. Главният inline скрипт (ред 256) дефинира всичко и в края вика `route()`. **Всеки по-късен файл, който заменя `VIEWS.<id>`, сам вика `route()` отново** (вж. края на blood-renal.js, resp-renal-3d.js, blood-3d.js).

| # | Ред в index.html | Скрипт | Размер | Роля |
|---|---|---|---|---|
| 1 | 3 | inline |  | екран за зареждане |
| 2 | 15 | `js/dark.js` | 2 KB |  |
| 3 | 19 | inline |  | екран за зареждане |
| 4 | 250 | inline |  | екран за зареждане |
| 5 | 256 | inline |  | екран за зареждане |
| 6 | 291 | inline |  | ЦЯЛОТО ЯДРО: SYLLABUS, библиотеки, теми I–V, TESTS, GL, BOOK, рутер |
| 7 | 8150 | `js/blood-renal.js` | 215 KB | раздели III и VI (2D модели, TESTS_*, EXP_*, речник) → Object.assign(VIEWS,…) |
| 8 | 8157 | `js/resp-renal-3d.js` | 69 KB | 3D за V и VI (R3, r3Attach) — обвива VIEWS.lungmech/gasx/respreg |
| 9 | 8158 | `js/blood-3d.js` | 107 KB | 3D за III — обвива VIEWS.hemost/hbcurve/bgroups |
| 10 | 8158 | `js/bpsim.js` | 34 KB | измерване на АН по Коротков |
| 11 | 8158 | `js/theory-cv.js` | 33 KB | допълнителна теория ССС (след sys2/figs2) |
| 12 | 8158 | `js/barostage.js` | 12 KB | поетапен барорефлекс в 3D |
| 13 | 8159 | `js/gutdata.js` | 1.1 MB | GLB данни за ГИТ (window.__HB.gutglb) |
| 14 | 8159 | `js/bladder.js` | 144 KB | GLB данни за пикочен мехур (window.__HB.blad) |
| 15 | 8160 | `js/sys2.js` | 675 KB | раздели VII–XII: Z (2D скелет), Z_BOOK/Z_TESTS/Z_EXP/Z_VIEWS/Z_GL → Object.assign |
| 16 | 8160 | `js/zorg.js` | 15 KB | анатомични икони за Z.org, __body, __leg |
| 17 | 8160 | `js/figs2.js` | 59 KB | заменя теоретичните фигури по aria-label |
| 18 | 8160 | `js/theory-rest.js` | 34 KB | допълнителна теория (останалите) |
| 19 | 8160 | `js/en.js` | 3.1 MB | речник BG→EN (window.__EN) |
| 20 | 8160 | `js/en_re.js` | 36 KB | регулярни изрази за английския речник |
| 21 | 8160 | `js/i18n.js` | 11 KB | превод на DOM и надписите в платната (T()) |
| 22 | 8160 | `js/config.js` | 293 B | публични настройки (НЕ се публикува в артефакта) |
| 23 | 8160 | `js/supabase.min.js` | 215 KB | Supabase клиент |
| 24 | 8160 | `js/sb.js` | 8 KB | профили/Supabase |
| 25 | 8160 | `js/native.js` | 5 KB | Capacitor (приложение) |
| 26 | 8160 | `js/shell.js` | 96 KB | обвивка: меню, начален екран, профил, admin, auth |
| 27 | 8160 | `js/legal.js` | 13 KB | поверителност и условия |
| 28 | 8160 | `js/atlas.js` | 122 KB | типография и SVG дефиниции |
| 29 | 8160 | `js/calm.js` | 4 KB |  |
| 30 | 8160 | `js/theme.js` | 28 KB |  |
| 31 | 8160 | `js/polish.js` | 58 KB |  |
| 32 | 8160 | `js/brutal.js` | 34 KB |  |
| 33 | 8160 | `js/chrome.js` | 37 KB |  |
| 34 | 8160 | `js/fullscreen.js` | 7 KB |  |
| 35 | 8160 | `js/fonttest.js` | 8 KB |  |
| 36 | 8160 | `js/intros.js` | 4 KB | въведения (английски) |
| 37 | 8160 | `js/introcine.js` | 9 KB |  |
| 38 | 8160 | `js/heartintro.js` | 32 KB |  |
| 39 | 8160 | `js/neurointro.js` | 56 KB |  |
| 40 | 8160 | `js/lungintro.js` | 41 KB |  |
| 41 | 8160 | `js/organs.js` | 14 KB |  |
| 42 | 8160 | `js/preload.js` | 5 KB |  |
| 43 | 8160 | `js/zreg.js` | 2 KB | zRegister — регистрация на тема от отделен файл |
| 44 | 8160 | `js/mod-menst.js` | 66 KB | модул: менструален цикъл |
| 45 | 8160 | `js/mod-adrenal.js` | 78 KB | модул: надбъбречна кора |
| 46 | 8160 | `js/mod-erythro.js` | 134 KB | модул: еритропоеза |
| 47 | 8160 | `js/mod-shock.js` | 101 KB | модул: шок |
| 48 | 8160 | `js/mobile.js` | 5 KB | телефони |
| 49 | 8160 | `js/glass.js` | 4 KB | стъклени бутони |
| 50 | 8160 | `js/search.js` | 17 KB |  |
| 51 | 8161 | `js/lab.js` | 8 KB |  |
| 52 | 8161 | `js/anketa.js` | 24 KB |  |
| 53 | 8161 | `js/sections/index.js` | 5 KB | ЗАРЕЖДАЧ: js/sections/*.js по списъка PHYS_SECTIONS, след всичко останало; zSection, SEC3D |
| 54 | 8162 | inline |  | ЦЯЛОТО ЯДРО: SYLLABUS, библиотеки, теми I–V, TESTS, GL, BOOK, рутер |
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
| 68 | (sections) | `js/sections/frogprep-ui.js` | 43 KB |  |
| 69 | (sections) | `js/sections/spinalfrog.js` | 9 KB |  |
| 70 | (sections) | `js/sections/spinalfrog-3d.js` | 17 KB |  |
| 71 | (sections) | `js/sections/spinalfrog-ui.js` | 21 KB |  |
| 72 | (sections) | `js/sections/cardio-3d.js` | 157 KB |  |
| 73 | (sections) | `js/sections/cardio.js` | 132 KB |  |
| 74 | (sections) | `js/sections/ecg-3d.js` | 90 KB |  |
| 75 | (sections) | `js/sections/ecg.js` | 80 KB |  |
| 76 | (sections) | `js/sections/ecg-read.js` | 78 KB |  |
| 77 | (sections) | `js/sections/coronary-3d.js` | 108 KB |  |
| 78 | (sections) | `js/sections/coronary.js` | 49 KB |  |
| 79 | (sections) | `js/sections/shock-3d.js` | 163 KB |  |
| 80 | (sections) | `js/sections/shock.js` | 16 KB |  |
| 81 | (sections) | `js/sections/lungmech-3d.js` | 154 KB |  |
| 82 | (sections) | `js/sections/lungmech.js` | 8 KB |  |
| 83 | (sections) | `js/sections/gasx-3d.js` | 135 KB |  |
| 84 | (sections) | `js/sections/gasx.js` | 7 KB |  |
| 85 | (sections) | `js/sections/respreg-3d.js` | 127 KB |  |
| 86 | (sections) | `js/sections/respreg.js` | 9 KB |  |
| 87 | (sections) | `js/sections/gfr-3d.js` | 101 KB |  |
| 88 | (sections) | `js/sections/gfr.js` | 9 KB |  |
| 89 | (sections) | `js/sections/tubule-3d.js` | 136 KB |  |
| 90 | (sections) | `js/sections/tubule.js` | 8 KB |  |
| 91 | (sections) | `js/sections/volreg-3d.js` | 123 KB |  |
| 92 | (sections) | `js/sections/volreg.js` | 71 KB |  |
| 93 | (sections) | `js/sections/acidbase-3d.js` | 124 KB |  |
| 94 | (sections) | `js/sections/acidbase.js` | 60 KB |  |
| 95 | (sections) | `js/sections/gimot-3d.js` | 108 KB |  |
| 96 | (sections) | `js/sections/gimot.js` | 64 KB |  |
| 97 | (sections) | `js/sections/gisec-3d.js` | 114 KB |  |
| 98 | (sections) | `js/sections/gisec.js` | 44 KB |  |
| 99 | (sections) | `js/sections/energy-3d.js` | 51 KB |  |
| 100 | (sections) | `js/sections/energy.js` | 36 KB |  |
| 101 | (sections) | `js/sections/thermo-3d.js` | 101 KB |  |
| 102 | (sections) | `js/sections/thermo.js` | 38 KB |  |
| 103 | (sections) | `js/sections/hpaxis-3d.js` | 71 KB |  |
| 104 | (sections) | `js/sections/hpaxis.js` | 53 KB |  |
| 105 | (sections) | `js/sections/glucose-3d.js` | 105 KB |  |
| 106 | (sections) | `js/sections/glucose.js` | 40 KB |  |
| 107 | (sections) | `js/sections/calcium-3d.js` | 97 KB |  |
| 108 | (sections) | `js/sections/calcium.js` | 42 KB |  |
| 109 | (sections) | `js/sections/adrenal-3d.js` | 55 KB |  |
| 110 | (sections) | `js/sections/adrenal.js` | 46 KB |  |
| 111 | (sections) | `js/sections/menst-3d.js` | 100 KB |  |
| 112 | (sections) | `js/sections/menst.js` | 44 KB |  |
| 113 | (sections) | `js/sections/receptor-3d.js` | 128 KB |  |
| 114 | (sections) | `js/sections/receptor.js` | 44 KB |  |
| 115 | (sections) | `js/sections/reflex-3d.js` | 115 KB |  |
| 116 | (sections) | `js/sections/reflex.js` | 46 KB |  |
| 117 | (sections) | `js/sections/ans-3d.js` | 110 KB |  |
| 118 | (sections) | `js/sections/ans.js` | 50 KB |  |
| 119 | (sections) | `js/sections/eeg-3d.js` | 99 KB |  |
| 120 | (sections) | `js/sections/eeg.js` | 45 KB |  |
| 121 | (sections) | `js/sections/senses-3d.js` | 105 KB |  |
| 122 | (sections) | `js/sections/senses.js` | 46 KB |  |
| 123 | (sections) | `js/sections/baro-3d.js` | 121 KB |  |
| 124 | (sections) | `js/sections/baro.js` | 45 KB |  |
| 125 | (sections) | `js/sections/starling-3d.js` | 71 KB |  |
| 126 | (sections) | `js/sections/starling.js` | 45 KB |  |
| 127 | (sections) | `js/sections/hemo-3d.js` | 63 KB |  |
| 128 | (sections) | `js/sections/hemo.js` | 48 KB |  |
| 129 | (sections) | `js/sections/hbcurve-3d.js` | 88 KB |  |
| 130 | (sections) | `js/sections/hbcurve.js` | 46 KB |  |
| 131 | (sections) | `js/sections/hemost-3d.js` | 113 KB |  |
| 132 | (sections) | `js/sections/hemost.js` | 48 KB |  |
| 133 | (sections) | `js/sections/bgroups-3d.js` | 89 KB |  |
| 134 | (sections) | `js/sections/bgroups.js` | 55 KB |  |
| 135 | (sections) | `js/sections/bp-3d.js` | 63 KB |  |
| 136 | (sections) | `js/sections/bp.js` | 81 KB |  |

## Теми

Колони: **Изглед** = функцията, която рисува темата (последната регистрация печели; „обвивка“ = `VIEWS.id=function(m){стар(m); 3D…}`). **3D** = какво 3D ползва изгледът транзитивно (до 3 нива извиквания).

### I. Обща физиология и възбудими тъкани

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `ghk` | Мембранен потенциал на покой (Нернст, GHK) | `viewGHK` index.html:471–510 (5 KB, ≈1.4k)<br><sub>рег.: index.html:8084 (map)</sub> | `STG_GHK` 4300–4365 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:5516–5526 | ? · index.html:461–470 `EXP_GHK` | index.html:7643–7699 |
| `ap` | Акционен потенциал (Hodgkin–Huxley) | `viewAP` index.html:562–613 (6 KB, ≈1.7k)<br><sub>рег.: index.html:8084 (map)</sub> | `STG_AP` 4371–4412 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:5527–5537 | ? · index.html:548–561 `EXP_AP` | index.html:7700–7767 |
| `neuron3d` | 3D неврон: провеждане и йонни канали | `viewNeuron3D` index.html:753–982 (28 KB, ≈8.1k)<br>+ обвивка js/sys2.js:2357 (+STG_FIBERS)<br><sub>рег.: index.html:8084 (map)</sub> | `STG_NEU` 4482–4542<br>`STG_FIBERS` js/sys2.js:1248–1273 | stageViewer (етапи), make3D, mk3DView, MK.*, R3.*, MarchingCubes | ? · index.html:5538–5546 | ? · index.html:743–752 `EXP_N3D` | index.html:7768–7785 |
| `channels` | Йонни канали отблизо: врати и градиенти | `viewChannels` index.html:997–1204 (23 KB, ≈6.7k)<br><sub>рег.: index.html:8084 (map)</sub> | `STG_CH` 4417–4478 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:5547–5557 | ? · index.html:985–996 `EXP_CH` | index.html:7786–7802 |
| `transport` | Мембранен транспорт: дифузия, преносители, помпи | `viewTransport` index.html:1295–1374 (12 KB, ≈3.5k)<br><sub>рег.: index.html:8084 (map)</sub> | `STG_TR` 4545–4673 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:1284–1294 `TESTS_TR` | ? · index.html:1278–1283 `EXP_TR` | index.html:7803–7821 |
| `nka` | Na⁺/K⁺-ATP-аза: фазите на помпата | `viewNKA` index.html:1414–1530 (23 KB, ≈6.7k)<br><sub>рег.: index.html:8084 (map)</sub> | `STG_NKA` 4676–4837 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:5924–5934 `TESTS_NKA` | ? · index.html:1404–1413 `EXP_NKA` | index.html:7822–7836 |
| `synapse` | Нервно-мускулен синапс | `viewSynapse` index.html:1550–1695 (21 KB, ≈6.3k)<br><sub>рег.: index.html:8084 (map)</sub> | `STG_NMJ` 4840–4948 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes | ? · index.html:1539–1549 `TESTS_SYN` | ? · index.html:1533–1538 `EXP_SYN` | index.html:7837–7849 |
| `chemsyn` | Химичен синапс (ЦНС): EPSP, IPSP, сумация | `viewChemSyn` index.html:1999–2130 (20 KB, ≈5.9k)<br>+ обвивка js/sys2.js:2357 (+STG_IONMET)<br><sub>рег.: index.html:8084 (map)</sub> | `STG_CS` 4951–5058<br>`STG_IONMET` js/sys2.js:1220–1244 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes | ? · index.html:1988–1998 `TESTS_CS` | ? · index.html:1981–1987 `EXP_CS` | index.html:7850–7867 |
| `elecsyn` | Електричен синапс (gap junction) | `viewElecSyn` index.html:2147–2190 (7 KB, ≈2.2k)<br><sub>рег.: index.html:8084 (map)</sub> | `STG_ES` 5061–5128 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:2139–2146 `TESTS_ES` | ? · index.html:2133–2138 `EXP_ES` | index.html:7868–7882 |

### II. Мускули

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `skeletal` | Скелетен мускул: саркомер, тетанус, дължина–сила | `viewSkeletal` index.html:1717–1837 (20 KB, ≈5.9k)<br><sub>рег.: index.html:8084 (map)</sub> | — | MK.loadMesh (PDB/органи от m/), make3D, mk3DView, R3.*, MarchingCubes | ? · index.html:1705–1716 `TESTS_SK` | ? · index.html:1698–1704 `EXP_SK` | index.html:7883–7899 |
| `xb` | Цикъл на напречните мостове: миозин, тропомиозин, ATP | `viewXB` index.html:2215–2344 (20 KB, ≈5.8k)<br><sub>рег.: index.html:8084 (map)</sub> | — | MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes | ? · index.html:2206–2214 `TESTS_XB` | ? · index.html:2201–2205 `EXP_XB` | index.html:7900–7914 |
| `smooth` | Гладък мускул: калмодулин, MLCK, латч | `viewSmooth` index.html:1856–1978 (20 KB, ≈5.8k)<br><sub>рег.: index.html:8084 (map)</sub> | `STG_SM` 5131–5288 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes | ? · index.html:1846–1855 `TESTS_SM` | ? · index.html:1840–1845 `EXP_SM` | index.html:7915–7934 |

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
| `heart3d` | Сърце: 3D модел и движение | `viewHeartSwitch` index.html:2511–2511 (107 B, ≈0.0k)<br><sub>рег.: index.html:8084 (map)</sub> | — | make3D, mk3DView, MarchingCubes, GLB/вградени данни | ? · index.html:2375–2383 `TESTS_HA` | ? · index.html:2369–2374 `EXP_HA.concat(EXP_HR)` | index.html:7468–7490 |
| `cardio` | Сърдечен цикъл и PV примка | `viewCardio` index.html:653–705 (7 KB, ≈2.0k)<br><sub>рег.: index.html:8084 (map)</sub> | — | THREE директно | ? · index.html:5558–5570 | ? · index.html:639–652 `EXP_CARDIO` | index.html:7491–7516 |
| `cardap` | Акционни потенциали на кардиомиоцити, автоматия | `viewCardiacAP` index.html:3074–3241 (24 KB, ≈6.9k)<br>+ обвивка js/sys2.js:2357 (+STG_MYOCH)<br><sub>рег.: index.html:8084 (map)</sub> | `STG_MYOCH` js/sys2.js:1279–1316 | stageViewer (етапи), make3D, mk3DView, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:5781–5794 `TESTS_CAP` | ? · index.html:3063–3073 `EXP_CAP` | index.html:7517–7538 |
| `ecg` | ЕКГ: 12 отвеждания, ритми и патологии | `viewECG` index.html:2899–3004 (16 KB, ≈4.6k)<br><sub>рег.: index.html:8084 (map)</sub> | — | make3D, mk3DView, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:2885–2898 `TESTS_ECG` | ? · index.html:2876–2884 `EXP_ECG` | index.html:7539–7563 |
| `hemo` | Хемодинамика: Поазьой, съпротивление, Guyton | `viewHemo` index.html:3361–3529 (28 KB, ≈8.1k)<br><sub>рег.: index.html:8084 (map)</sub> | — | make3D, mk3DView, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:5822–5835 `TESTS_HEMO` | ? · index.html:3350–3360 `EXP_HEMO` | index.html:7564–7589 |
| `bp` | Измерване на кръвното налягане (Коротков) | —<br><sub>рег.: js/bpsim.js:157 (map)</sub> | — | **няма 3D** | ? · js/bpsim.js:158 `TESTS_BP` | ? · js/bpsim.js:161 `EXP_BP` | js/bpsim.js:160 |
| `baro` | Барорефлекс и регулация на АН | `viewBaro` index.html:3592–3774 (30 KB, ≈8.9k)<br>+ обвивка js/barostage.js:32–67<br><sub>рег.: index.html:8084 (map)</sub> | — | make3D, mk3DView, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:5859–5872 `TESTS_BARO` | ? · index.html:3582–3591 `EXP_BARO` | index.html:7590–7612 |
| `starling` | Микроциркулация — сили на Starling | `viewStarling` index.html:3810–3950 (26 KB, ≈7.5k)<br><sub>рег.: index.html:8084 (map)</sub> | `STG_STAR` 5291–5384 | stageViewer (етапи), make3D, mk3DView, MK.*, R3.*, MarchingCubes | ? · index.html:5893–5906 `TESTS_STAR` | ? · index.html:3801–3809 `EXP_STAR` | index.html:7613–7640 |
| `shock` | Шок и кръвозагуба | модул `js/mod-shock.js` (101 KB, ≈29.5k)<br>`view` 350–435<br><sub>рег.: zRegister js/mod-shock.js:437</sub> | — | **няма 3D** | ? · js/mod-shock.js:301–315 | ? · js/mod-shock.js:316–321 | js/mod-shock.js:225–298 |

### V. Дишане

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `lungmech` | Механика на дишането: обеми, комплайънс, спирометрия | `viewLungMech` index.html:6079–6156 (14 KB, ≈4.1k)<br>+ обвивка js/resp-renal-3d.js:174–186<br><sub>рег.: index.html:8084 (map)</sub> | в изгледа | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:6701–6712 `TESTS_LM` | ? · index.html:6072–6078 `EXP_LM` | index.html:7937–7972 |
| `gasx` | Газообмен, V/Q и транспорт на O₂ и CO₂ | `viewGasX` index.html:6482–6568 (15 KB, ≈4.3k)<br>+ обвивка js/resp-renal-3d.js:189–242<br><sub>рег.: index.html:8084 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes | ? · index.html:6713–6727 `TESTS_GX` | ? · index.html:6474–6481 `EXP_GX` | index.html:7973–8006 |
| `respreg` | Регулация на дишането: център и хеморецептори | `viewRespReg` index.html:6597–6699 (17 KB, ≈5.1k)<br>+ обвивка js/resp-renal-3d.js:245–282<br><sub>рег.: index.html:8084 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:6728–6739 `TESTS_RR` | ? · index.html:6590–6596 `EXP_RR` | index.html:8007–8033 |

### VI. Бъбреци и водно-електролитен баланс

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `gfr` | Гломерулна филтрация, клирънс | `viewGFR` js/blood-renal.js:454–536 (14 KB, ≈4.2k)<br>+ обвивка js/sys2.js:2357 (+STG_GFILT)<br><sub>рег.: js/blood-renal.js:958 (map)</sub> | `STG_GFILT` js/sys2.js:1320–1357 | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · js/blood-renal.js:923–933 `TESTS_GFR` | ? · js/blood-renal.js:447–453 `EXP_GFR` | js/blood-renal.js:864–872 |
| `tubule` | Тубулен транспорт, противотоков механизъм | `viewTubule` js/blood-renal.js:590–669 (12 KB, ≈3.4k)<br><sub>рег.: js/blood-renal.js:958 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · js/blood-renal.js:934–944 `TESTS_TUB` | ? · js/blood-renal.js:583–589 `EXP_TUB` | js/blood-renal.js:873–880 |
| `volreg` | Регулация на обема и осмолалитета (ADH, РААС) | `viewVolReg` js/blood-renal.js:716–772 (10 KB, ≈2.9k)<br><sub>рег.: js/blood-renal.js:958 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · js/blood-renal.js:945–955 `TESTS_VR` | ? · js/blood-renal.js:709–715 `EXP_VR` | js/blood-renal.js:881–889 |

### VII. Киселинно-алкален баланс

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `acidbase` | Хендерсон–Хаселбалх, диаграма на Давенпорт | `viewAcidBase` js/sys2.js:1375–1408 (6 KB, ≈1.8k)<br><sub>рег.: js/sys2.js:1440 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MK.*, MarchingCubes | ? · js/sys2.js:1430–1439 | ? · js/sys2.js:1368–1374 | js/sys2.js:1422–1429 |

### VIII. Храносмилане

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `gimot` | Моторика на храносмилателния тракт | `viewGiMot` js/sys2.js:1459–1501 (10 KB, ≈2.8k)<br><sub>рег.: js/sys2.js:1598 (Z_VIEWS)</sub> | `STG_GIMOT` js/sys2.js:124–149 | stageViewer (етапи), make3D, mk3DView, MK.*, MarchingCubes | ? · js/sys2.js:1579–1587 | ? · js/sys2.js:1453–1458 | js/sys2.js:1563–1570 |
| `gisec` | Секреция и регулация: гастрин, секретин, CCK | `viewGiSec` js/sys2.js:1514–1548 (8 KB, ≈2.2k)<br><sub>рег.: js/sys2.js:1598 (Z_VIEWS)</sub> | `STG_GISEC` js/sys2.js:150–180 | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:1588–1597 | ? · js/sys2.js:1507–1513 | js/sys2.js:1571–1578 |

### IX. Обмяна на веществата и терморегулация

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `energy` | Енергиен баланс, основна обмяна | `viewEnergy` js/sys2.js:1627–1651 (7 KB, ≈2.0k)<br><sub>рег.: js/sys2.js:1743 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:1724–1732 | ? · js/sys2.js:1621–1626 | js/sys2.js:1708–1715 |
| `thermo` | Терморегулация | `viewThermo` js/sys2.js:1663–1697 (9 KB, ≈2.6k)<br><sub>рег.: js/sys2.js:1743 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:1733–1742 | ? · js/sys2.js:1656–1662 | js/sys2.js:1716–1723 |

### X. Ендокринна система

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `hpaxis` | Обратни връзки: хипоталамус–хипофиза–периферия | `viewHpAxis` js/sys2.js:1841–1865 (7 KB, ≈1.9k)<br><sub>рег.: js/sys2.js:1904 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:1885–1895 | ? · js/sys2.js:1836–1840 | js/sys2.js:1875–1884 |
| `glucose` | Глюкозна хомеостаза: инсулин и глюкагон | `viewGlucose` js/sys2.js:1766–1793 (7 KB, ≈2.1k)<br><sub>рег.: js/sys2.js:1832 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MK.*, MarchingCubes | ? · js/sys2.js:1813–1823 | ? · js/sys2.js:1761–1765 | js/sys2.js:1803–1812 |
| `calcium` | Калциева хомеостаза: PTH, витамин D, калцитонин | `viewCalcium` js/sys2.js:1916–1941 (7 KB, ≈2.1k)<br><sub>рег.: js/sys2.js:1976 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MK.*, MarchingCubes | ? · js/sys2.js:1957–1967 | ? · js/sys2.js:1911–1915 | js/sys2.js:1947–1956 |
| `adrenal` | Надбъбречна кора: кортизол и алдостерон | модул `js/mod-adrenal.js` (78 KB, ≈22.9k)<br>`view` 266–293<br><sub>рег.: zRegister js/mod-adrenal.js:304</sub> | в изгледа | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.* | ? · js/mod-adrenal.js:196–210 | ? · js/mod-adrenal.js:211–216 | js/mod-adrenal.js:182–193 |
| `menst` | Женска полова ос и менструален цикъл | модул `js/mod-menst.js` (66 KB, ≈19.4k)<br>`view` 228–253<br><sub>рег.: zRegister js/mod-menst.js:265</sub> | — | make3D, mk3DView, MK.* | ? · js/mod-menst.js:99–113 | ? · js/mod-menst.js:114–119 | js/mod-menst.js:84–95 |

### XI. Сензорни системи

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `receptor` | Рецепторен потенциал, кодиране | `viewReceptor` js/sys2.js:1986–2014 (7 KB, ≈1.9k)<br><sub>рег.: js/sys2.js:2047 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:2031–2039 | ? · js/sys2.js:1981–1985 | js/sys2.js:2022–2030 |
| `senses` | Зрение, слух, вестибуларен апарат | `viewSenses` js/sys2.js:2058–2091 (9 KB, ≈2.5k)<br><sub>рег.: js/sys2.js:2131 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:2108–2119 | ? · js/sys2.js:2053–2057 | js/sys2.js:2099–2107 |

### XII. ЦНС и вегетативна нервна система

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `reflex` | Рефлекси, мускулно вретено | `viewReflex` js/sys2.js:2142–2172 (8 KB, ≈2.2k)<br><sub>рег.: js/sys2.js:2208 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:2189–2199 | ? · js/sys2.js:2137–2141 | js/sys2.js:2179–2188 |
| `ans` | Вегетативна регулация на органите | `viewAns` js/sys2.js:2218–2245 (8 KB, ≈2.2k)<br><sub>рег.: js/sys2.js:2279 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:2260–2270 | ? · js/sys2.js:2213–2217 | js/sys2.js:2251–2259 |
| `eeg` | ЕЕГ, сън, висши функции | `viewEeg` js/sys2.js:2296–2317 (6 KB, ≈1.8k)<br><sub>рег.: js/sys2.js:2349 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | ? · js/sys2.js:2330–2340 | ? · js/sys2.js:2291–2295 | js/sys2.js:2321–2329 |

### Помощни функции по тема (транзитивно извиквани, сума от размерите)

<details><summary>разгъни</summary>

- **ghk** (17 KB): `draw` js/blood-renal.js:100, `rcv` i:6035, `save` i:1581, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `hsClot` js/blood-renal.js:19, `RFONT` i:6034, `rArrow` i:6042, `rTag` i:6044, `lines` i:4099, `col` js/sys2.js:1352, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `apply` i:494, `experiments` i:437, `list` i:5489, `key` js/resp-renal-3d.js:392, `qEN` i:429, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:5999 … (+16)
- **ap** (23 KB): `draw` js/blood-renal.js:100, `rcv` i:6035, `save` i:1581, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `hsClot` js/blood-renal.js:19, `RFONT` i:6034, `rArrow` i:6042, `rTag` i:6044, `lines` i:4099, `col` js/sys2.js:1352, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `apply` i:494, `experiments` i:437, `list` i:5489, `key` js/resp-renal-3d.js:392, `qEN` i:429, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:5999 … (+23)
- **neuron3d** (86 KB): `makeCable` i:722, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `settleCable` i:741, `stepCable` i:730, `vtrap` i:525, `setMyelin` i:946, `rebuild` i:795, `apply` i:494, `draw` js/blood-renal.js:100, `rcv` i:6035, `save` i:1581, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6034, `rArrow` i:6042, `rTag` i:6044, `col` js/sys2.js:1352, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `now` i:818, `experiments` i:437, `list` i:5489 … (+95)
- **channels** (41 KB): `vtrap` i:525, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `stepM` i:1032, `rates` i:530, `settle` i:1037, `apply` i:494, `draw` js/blood-renal.js:100, `rcv` i:6035, `save` i:1581, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6034, `rArrow` i:6042, `rTag` i:6044, `col` js/sys2.js:1352, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `experiments` i:437, `list` i:5489, `key` js/resp-renal-3d.js:392, `qEN` i:429, `QLBL` i:424 … (+62)
- **transport** (37 KB): `controls` i:1308, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `get` i:4, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671, `vrKid` js/blood-renal.js:679, `vrBase` js/blood-renal.js:684, `tg` js/resp-renal-3d.js:344, `info` js/blood-renal.js:731, `setMode` i:1325, `Km` i:1328, `Vf` i:1329, `pumpRate` i:1330, `sgltJ` i:1331, `step` i:531, `rates` i:530, `vtrap` i:525, `experiments` i:437, `list` i:5489, `key` js/resp-renal-3d.js:392, `apply` i:494, `draw` js/blood-renal.js:100, `qEN` i:429 … (+41)
- **nka** (48 KB): `kDraw` i:1461, `kc0` i:1442, `get` i:4, `nkaSS` i:1380, `nkaInh` i:1387, `drawCycle` i:1446, `rr` i:1122, `cx` i:3938, `statsHTML` i:1275, `vEff` i:1443, `dS` i:3759, `K05` i:1444, `niceStep` i:406, `plot` i:374, `plotLater` i:371, `ticks` i:386, `save` i:1581, `xs` js/blood-renal.js:255, `kReset` i:1439, `setView` i:1440, `nkaCell` i:1391, `ghkJ` i:1389, `pumpJ` i:1394, `conc` i:1393, `solve` i:1395 … (+57)
- **synapse** (48 KB): `wrap3D` i:1269, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `qc` i:1572, `stepM` i:1032, `rates` i:530, `vtrap` i:525, `safetyF` i:1581, `fires` i:1581, `start` i:1584, `from` i:2439, `apply` i:494, `draw` js/blood-renal.js:100, `rcv` i:6035, `save` i:1581, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6034, `rArrow` i:6042, `rTag` i:6044, `col` js/sys2.js:1352, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136 … (+66)
- **chemsyn** (67 KB): `wrap3D` i:1269, `tgUpd` i:2014, `stepM` i:1032, `rates` i:530, `vtrap` i:525, `get` i:4, `send` i:1077, `start` i:1584, `from` i:2439, `experiments` i:437, `list` i:5489, `key` js/resp-renal-3d.js:392, `apply` i:494, `draw` js/blood-renal.js:100, `qEN` i:429, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:5999, `qWhyHTML` i:430, `pos` js/blood-renal.js:124, `qWhy` i:426, `qStgBtn` i:434, `go` i:435, `qTxt` i:425 … (+79)
- **elecsyn** (36 KB): `mk` js/blood-3d.js:177, `V3` js/resp-renal-3d.js:115, `vtrap` i:525, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `stepM` i:1032, `rates` i:530, `gEff` i:2165, `hs` i:2163, `start` i:1584, `from` i:2439, `cell` i:1478, `nkaCell` i:1391, `nkaSS` i:1380, `ghkJ` i:1389, `pumpJ` i:1394, `conc` i:1393, `solve` i:1395, `step` i:531, `experiments` i:437, `list` i:5489, `key` js/resp-renal-3d.js:392, `apply` i:494 … (+47)
- **skeletal** (45 KB): `wrap3D` i:1269, `apply` i:494, `draw` js/blood-renal.js:100, `rcv` i:6035, `save` i:1581, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6034, `rArrow` i:6042, `rTag` i:6044, `col` js/sys2.js:1352, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `experiments` i:437, `list` i:5489, `key` js/resp-renal-3d.js:392, `qEN` i:429, `get` i:4, `send` i:1077, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:5999, `qWhyHTML` i:430, `pos` js/blood-renal.js:124 … (+64)
- **xb** (46 KB): `wrap3D` i:1269, `setB` i:2224, `canAdvance` i:2226, `advance` i:2227, `experiments` i:437, `list` i:5489, `key` js/resp-renal-3d.js:392, `apply` i:494, `draw` js/blood-renal.js:100, `qEN` i:429, `get` i:4, `send` i:1077, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:5999, `qWhyHTML` i:430, `pos` js/blood-renal.js:124, `qWhy` i:426, `qStgBtn` i:434, `go` i:435, `qTxt` i:425, `add` js/sys2.js:93, `mat` js/sys2.js:92, `mark` i:443 … (+63)
- **smooth** (49 KB): `Mp` js/blood-renal.js:540, `wrap3D` i:1269, `setP` i:1868, `experiments` i:437, `list` i:5489, `key` js/resp-renal-3d.js:392, `apply` i:494, `draw` js/blood-renal.js:100, `qEN` i:429, `get` i:4, `send` i:1077, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:5999, `qWhyHTML` i:430, `pos` js/blood-renal.js:124, `qWhy` i:426, `qStgBtn` i:434, `go` i:435, `qTxt` i:425, `add` js/sys2.js:93, `mat` js/sys2.js:92, `mark` i:443, `updateProgress` i:8095 … (+72)
- **hemost** (56 KB): `add` js/sys2.js:93, `mat` js/sys2.js:92, `liverMaterial` i:6412, `LIN` i:1252, `zMat` js/sys2.js:48, `lab` js/blood-3d.js:128, `V3` js/resp-renal-3d.js:115, `chk` js/blood-renal.js:85, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `hsInit` js/blood-renal.js:2, `hsStep` js/blood-renal.js:17, `hsDer` js/blood-renal.js:3, `hsClot` js/blood-renal.js:19, `refRun` js/blood-renal.js:90, `restart` js/blood-renal.js:91, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `sim` js/sys2.js:438, `par` js/blood-renal.js:88 … (+65)
- **hbcurve** (49 KB): `setTy` js/blood-renal.js:204, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `ty` i:1794, `typ` i:1732, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `drawMol` js/blood-renal.js:213, `rcv` i:6035, `hbCalc` js/blood-renal.js:176, `cap` i:2242, `Sx` js/blood-renal.js:216, `save` i:1581, `RFONT` i:6034, `cx` i:3938, `rTag` i:6044, `lines` i:4099, `bound` js/blood-renal.js:223, `plots` js/blood-renal.js:254, `plot` i:374, `plotLater` i:371, `niceStep` i:406 … (+50)
- **bgroups** (57 KB): `opt` js/blood-renal.js:310, `now` i:818, `bgAnt` js/blood-renal.js:269, `bgAbs` js/blood-renal.js:270, `pos` js/blood-renal.js:124, `cells` js/blood-3d.js:67, `mkWells` js/blood-renal.js:317, `showGrp` js/blood-renal.js:321, `setGrp` js/blood-renal.js:322, `add` js/sys2.js:93, `mat` js/sys2.js:92, `liverMaterial` i:6412, `LIN` i:1252, `zMat` js/sys2.js:48, `drawCard` js/blood-renal.js:326, `rcv` i:6035, `save` i:1581, `RFONT` i:6034, `trans` js/blood-renal.js:339, `bgCompat` js/blood-renal.js:271, `rec` js/resp-renal-3d.js:78, `abo` js/blood-renal.js:273, `nm` js/blood-3d.js:142, `rr` i:1122, `drawTrans` js/blood-renal.js:346 … (+53)
- **erythro** (102 KB): `cl` js/sys2.js:110, `PaO2` i:6449, `gxPofC` i:6442, `gxC` i:6441, `gxS` i:6440, `draw` js/blood-renal.js:100, `rcv` i:6035, `save` i:1581, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1077, `hsClot` js/blood-renal.js:19, `RFONT` i:6034, `rArrow` i:6042, `rTag` i:6044, `lines` i:4099, `col` js/sys2.js:1352, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `arr` i:1507, `inward` i:3257, `add` js/sys2.js:93 … (+166)
- **heart3d** (71 KB): `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `viewHeartReal` i:2520, `heartModelBar` i:2512, `wrap3D` i:1269, `bindHeartBar` i:2513, `runHeart` i:617, `elastanceShape` i:616, `EDV` i:634, `setAv` i:2536, `experiments` i:437, `list` i:5489, `key` js/resp-renal-3d.js:392, `apply` i:494, `qEN` i:429, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `qWhyHTML` i:430, `pos` js/blood-renal.js:124, `qStgBtn` i:434, `qTxt` i:425, `add` js/sys2.js:93 … (+55)
- **cardio** (22 KB): `draw` js/blood-renal.js:100, `rcv` i:6035, `save` i:1581, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `hsClot` js/blood-renal.js:19, `RFONT` i:6034, `rArrow` i:6042, `rTag` i:6044, `lines` i:4099, `col` js/sys2.js:1352, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `apply` i:494, `experiments` i:437, `list` i:5489, `key` js/resp-renal-3d.js:392, `qEN` i:429, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:5999 … (+22)
- **cardap** (108 KB): `wrap3D` i:1269, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `statsHTML` i:1275, `plot` i:374, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `sym` i:3107, `vag` i:3709, `addNerve` i:3702, `pts` js/sys2.js:1067, `tube` i:3664, `nerveM` i:3701, `add` js/sys2.js:93, `key` js/resp-renal-3d.js:392, `mkVag` i:3707, `c1` i:3475, `mk3DView` i:1260, `now` i:818, `dispose` i:979, `loadThree` i:720, `loadMC` i:3956, `show3DError` i:1212 … (+142)
- **ecg** (69 KB): `wrap3D` i:1269, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `EcgEngine` i:2803, `rr` i:1122, `enoise` i:2802, `ehash` i:2801, `add` js/sys2.js:93, `mat` js/sys2.js:92, `egk` i:2763, `QT` i:2806, `tp` js/blood-3d.js:80, `sstep` i:2570, `ecgLeads` i:2761, `vec` i:2977, `qt` i:2834, `ax` i:2567, `sub` js/blood-renal.js:210, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671 … (+92)
- **hemo** (78 KB): `wrap3D` i:1269, `pUpd` i:3393, `poiseuille` i:3316, `hemoEta` i:3315, `get` i:4, `send` i:1077, `statsHTML` i:1275, `drawQR` i:3398, `plot` i:374, `ymax` i:3399, `xs` js/blood-renal.js:255, `gUpd` i:3419, `guytonCurves` i:3321, `Pms` i:3420, `VR` i:3322, `CO` i:3323, `tprF` i:3417, `cUpd` i:3406, `runHeart` i:617, `sh` js/resp-renal-3d.js:227, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `experiments` i:437, `list` i:5489 … (+79)
- **bp** (0 B): 
- **baro** (72 KB): `wrap3D` i:1269, `Baro0` i:3538, `baroStep` i:3541, `BARO_CO` i:3537, `setTog` i:3611, `info` js/blood-renal.js:731, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `get` i:4, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671, `vrKid` js/blood-renal.js:679, `vrBase` js/blood-renal.js:684, `tg` js/resp-renal-3d.js:344, `mark` i:443, `qWhyHTML` i:430, `pos` js/blood-renal.js:124, `QLBL` i:424, `qWhy` i:426, `qStgBtn` i:434, `go` i:435, `ev` i:3613, `experiments` i:437, `list` i:5489 … (+99)
- **starling** (58 KB): `wrap3D` i:1269, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `slStep` i:3783, `slForces` i:3780, `slPif` i:3778, `slLymph` i:3779, `Pif` i:3781, `sig` i:4031, `p0` i:3833, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671, `vrKid` js/blood-renal.js:679, `vrBase` js/blood-renal.js:684 … (+97)
- **shock** (102 KB): `cl` js/sys2.js:110, `VR` i:3322, `CO` i:3323, `PP` i:3909, `drink` js/resp-renal-3d.js:448, `stream` i:5035, `arr` i:1507, `inward` i:3257, `col` js/sys2.js:1352, `lx` i:3861, `def` i:1902, `ex` js/resp-renal-3d.js:381, `draw` js/blood-renal.js:100, `rcv` i:6035, `save` i:1581, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1077, `hsClot` js/blood-renal.js:19, `RFONT` i:6034, `rArrow` i:6042, `rTag` i:6044, `lines` i:4099 … (+157)
- **lungmech** (114 KB): `wrap3D` i:1269, `lmDerive` i:6067, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1077, `statsSp` i:6134, `statsHTML` i:1275, `drawFV` i:6132, `plot` i:374, `xs` js/blood-renal.js:255, `spReset` i:6116, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `drawSp` i:6123, `rcv` i:6035, `RFONT` i:6034, `save` i:1581, `br` i:6877, `ln` i:6809, `bx` i:4285, `drawPV` i:6136, `pr` js/sys2.js:1057 … (+144)
- **gasx** (50 KB): `recalc` i:6515, `gxSolve` i:6444, `gxP50` i:6439, `Ca` js/blood-renal.js:260, `gxS` i:6440, `gxC` i:6441, `gxPofC` i:6442, `PACO2` i:6445, `PaO2` i:6449, `prof` i:1612, `tt` js/sys2.js:1060, `CO` i:3323, `statsHTML` i:1275, `plot` i:374, `plotLater` i:371, `niceStep` i:406, `ticks` i:386, `save` i:1581, `xs` js/blood-renal.js:255, `drawVQ` i:6525, `rcv` i:6035, `RFONT` i:6034, `gxUnit` i:6452, `dot` i:6530, `vqOf` i:6510 … (+65)
- **respreg** (97 KB): `lab` js/blood-3d.js:128, `V3` js/resp-renal-3d.js:115, `chk` js/blood-renal.js:85, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `model` i:6633, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `drives` i:6626, `cen` i:2420, `PaO2` i:6449, `gxPofC` i:6442, `pattern` i:6641, `steadyAt` i:6632, `breath` i:6642, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671, `vrKid` js/blood-renal.js:679, `vrBase` js/blood-renal.js:684 … (+152)
- **gfr** (107 KB): `upd` js/sys2.js:26, `stats` js/sys2.js:25, `statsHTML` i:1275, `plot` i:374, `piLP` js/blood-renal.js:399, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `gfrSolve` js/blood-renal.js:412, `gfrCore` js/blood-renal.js:406, `prot` js/resp-renal-3d.js:322, `pb` js/blood-renal.js:409, `gfrFilt` js/blood-renal.js:403, `prof` i:1612, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `setPre` js/sys2.js:28, `clUpd` js/blood-renal.js:488, `clCalc` js/blood-renal.js:440, `FL` js/resp-renal-3d.js:321, `ym` js/blood-renal.js:491, `xs` js/blood-renal.js:255, `setSub` js/blood-renal.js:486 … (+117)
- **tubule** (84 KB): `upd` js/sys2.js:26, `stats` js/sys2.js:25, `statsHTML` i:1275, `plot` i:374, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `tubCalc` js/blood-renal.js:538, `vr` js/sys2.js:2240, `cl` js/sys2.js:110, `Mp` js/blood-renal.js:540, `Sx` js/blood-renal.js:216, `UNa` js/blood-renal.js:545, `TUB_N` js/blood-renal.js:549, `setPre` js/sys2.js:28, `addP` js/blood-renal.js:618, `wig` js/blood-renal.js:619, `lin` js/blood-renal.js:621, `osmAt` js/blood-renal.js:625, `dep` js/resp-renal-3d.js:393, `rgb` js/sys2.js:1052, `showSeg` js/blood-renal.js:616, `draw` js/blood-renal.js:100, `rcv` i:6035 … (+94)
- **volreg** (86 KB): `vrBase` js/blood-renal.js:684, `vrInit` js/blood-renal.js:670, `vrDer` js/blood-renal.js:671, `Na` i:4355, `ADHt` js/blood-renal.js:673, `rent` js/blood-renal.js:675, `aldt` js/blood-renal.js:676, `anpt` js/blood-renal.js:677, `vrKid` js/blood-renal.js:679, `tubCalc` js/blood-renal.js:538, `UNa` js/blood-renal.js:545, `Sx` js/blood-renal.js:216, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `opts` js/blood-renal.js:729, `vrStep` js/blood-renal.js:685, `tg` js/resp-renal-3d.js:344, `info` js/blood-renal.js:731, `reset` js/blood-renal.js:730, `sim` js/sys2.js:438, `draw` js/blood-renal.js:100, `rcv` i:6035, `save` i:1581 … (+101)
- **acidbase** (58 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4065, `wrap3D` i:1269, `leg` i:4068, `go` i:435, `setB` i:2224, `setMech` i:4079, `showTxt` i:4089, `lockMinH` i:1271, `drawDia` i:4090, `lx` i:3861, `cx` i:3938, `st` js/resp-renal-3d.js:134, `mk3DView` i:1260, `make3D` i:1216, `vm` js/sys2.js:432, `loadMC` i:3956, `build` i:8043, `get` i:4, `stgXF` i:4030, `update` i:947, `render` i:5490, `labels` i:910, `stgWarm` i:4043, `statsHTML` i:1275 … (+60)
- **gimot** (72 KB): `stageViewer` i:4065, `wrap3D` i:1269, `leg` i:4068, `go` i:435, `setB` i:2224, `setMech` i:4079, `showTxt` i:4089, `drawDia` i:4090, `lockMinH` i:1271, `run` js/blood-renal.js:208, `lx` i:3861, `cx` i:3938, `st` js/resp-renal-3d.js:134, `mk3DView` i:1260, `now` i:818, `dispose` i:979, `loadThree` i:720, `loadMC` i:3956, `show3DError` i:1212, `loop` i:817, `make3D` i:1216, `cv` js/sys2.js:37, `add` js/sys2.js:93, `get` i:4, `up` i:853 … (+78)
- **gisec** (81 KB): `stageViewer` i:4065, `wrap3D` i:1269, `leg` i:4068, `go` i:435, `setB` i:2224, `setMech` i:4079, `showTxt` i:4089, `drawDia` i:4090, `lockMinH` i:1271, `run` js/blood-renal.js:208, `lx` i:3861, `cx` i:3938, `st` js/resp-renal-3d.js:134, `mk3DView` i:1260, `now` i:818, `dispose` i:979, `loadThree` i:720, `loadMC` i:3956, `show3DError` i:1212, `loop` i:817, `make3D` i:1216, `cv` js/sys2.js:37, `add` js/sys2.js:93, `get` i:4, `up` i:853 … (+80)
- **energy** (58 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4065, `wrap3D` i:1269, `leg` i:4068, `go` i:435, `setB` i:2224, `setMech` i:4079, `showTxt` i:4089, `lockMinH` i:1271, `drawDia` i:4090, `lx` i:3861, `cx` i:3938, `st` js/resp-renal-3d.js:134, `mk3DView` i:1260, `make3D` i:1216, `vm` js/sys2.js:432, `loadMC` i:3956, `build` i:8043, `get` i:4, `stgXF` i:4030, `update` i:947, `render` i:5490, `labels` i:910, `stgWarm` i:4043, `statsHTML` i:1275 … (+62)
- **thermo** (60 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4065, `wrap3D` i:1269, `leg` i:4068, `go` i:435, `setB` i:2224, `setMech` i:4079, `showTxt` i:4089, `lockMinH` i:1271, `drawDia` i:4090, `lx` i:3861, `cx` i:3938, `st` js/resp-renal-3d.js:134, `mk3DView` i:1260, `make3D` i:1216, `vm` js/sys2.js:432, `loadMC` i:3956, `build` i:8043, `get` i:4, `stgXF` i:4030, `update` i:947, `render` i:5490, `labels` i:910, `stgWarm` i:4043, `statsHTML` i:1275 … (+68)
- **hpaxis** (57 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4065, `wrap3D` i:1269, `leg` i:4068, `go` i:435, `setB` i:2224, `setMech` i:4079, `showTxt` i:4089, `lockMinH` i:1271, `drawDia` i:4090, `lx` i:3861, `cx` i:3938, `st` js/resp-renal-3d.js:134, `mk3DView` i:1260, `make3D` i:1216, `vm` js/sys2.js:432, `loadMC` i:3956, `build` i:8043, `get` i:4, `stgXF` i:4030, `update` i:947, `render` i:5490, `labels` i:910, `stgWarm` i:4043, `statsHTML` i:1275 … (+53)
- **glucose** (58 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4065, `wrap3D` i:1269, `leg` i:4068, `go` i:435, `setB` i:2224, `setMech` i:4079, `showTxt` i:4089, `lockMinH` i:1271, `drawDia` i:4090, `lx` i:3861, `cx` i:3938, `st` js/resp-renal-3d.js:134, `mk3DView` i:1260, `make3D` i:1216, `vm` js/sys2.js:432, `loadMC` i:3956, `build` i:8043, `get` i:4, `stgXF` i:4030, `update` i:947, `render` i:5490, `labels` i:910, `stgWarm` i:4043, `statsHTML` i:1275 … (+60)
- **calcium** (58 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4065, `wrap3D` i:1269, `leg` i:4068, `go` i:435, `setB` i:2224, `setMech` i:4079, `showTxt` i:4089, `lockMinH` i:1271, `drawDia` i:4090, `lx` i:3861, `cx` i:3938, `st` js/resp-renal-3d.js:134, `mk3DView` i:1260, `make3D` i:1216, `vm` js/sys2.js:432, `loadMC` i:3956, `build` i:8043, `get` i:4, `stgXF` i:4030, `update` i:947, `render` i:5490, `labels` i:910, `stgWarm` i:4043, `statsHTML` i:1275 … (+57)
- **adrenal** (108 KB): `cl` js/sys2.js:110, `draw` js/blood-renal.js:100, `rcv` i:6035, `save` i:1581, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1077, `hsClot` js/blood-renal.js:19, `RFONT` i:6034, `rArrow` i:6042, `rTag` i:6044, `lines` i:4099, `col` js/sys2.js:1352, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `arr` i:1507, `inward` i:3257, `add` js/sys2.js:93, `mat` js/sys2.js:92, `sub` js/blood-renal.js:210, `lx` i:3861, `box` i:440 … (+154)
- **menst** (79 KB): `cl` js/sys2.js:110, `draw` js/blood-renal.js:100, `rcv` i:6035, `save` i:1581, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1077, `hsClot` js/blood-renal.js:19, `RFONT` i:6034, `rArrow` i:6042, `rTag` i:6044, `lines` i:4099, `col` js/sys2.js:1352, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `arr` i:1507, `inward` i:3257, `add` js/sys2.js:93, `mat` js/sys2.js:92, `sub` js/blood-renal.js:210, `lx` i:3861, `w2` i:2440 … (+110)
- **receptor** (56 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4065, `wrap3D` i:1269, `leg` i:4068, `go` i:435, `setB` i:2224, `setMech` i:4079, `showTxt` i:4089, `lockMinH` i:1271, `drawDia` i:4090, `lx` i:3861, `cx` i:3938, `st` js/resp-renal-3d.js:134, `mk3DView` i:1260, `make3D` i:1216, `vm` js/sys2.js:432, `loadMC` i:3956, `build` i:8043, `get` i:4, `stgXF` i:4030, `update` i:947, `render` i:5490, `labels` i:910, `stgWarm` i:4043, `statsHTML` i:1275 … (+52)
- **senses** (56 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4065, `wrap3D` i:1269, `leg` i:4068, `go` i:435, `setB` i:2224, `setMech` i:4079, `showTxt` i:4089, `lockMinH` i:1271, `drawDia` i:4090, `lx` i:3861, `cx` i:3938, `st` js/resp-renal-3d.js:134, `mk3DView` i:1260, `make3D` i:1216, `vm` js/sys2.js:432, `loadMC` i:3956, `build` i:8043, `get` i:4, `stgXF` i:4030, `update` i:947, `render` i:5490, `labels` i:910, `stgWarm` i:4043, `statsHTML` i:1275 … (+54)
- **reflex** (60 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4065, `wrap3D` i:1269, `leg` i:4068, `go` i:435, `setB` i:2224, `setMech` i:4079, `showTxt` i:4089, `lockMinH` i:1271, `drawDia` i:4090, `lx` i:3861, `cx` i:3938, `st` js/resp-renal-3d.js:134, `mk3DView` i:1260, `make3D` i:1216, `vm` js/sys2.js:432, `loadMC` i:3956, `build` i:8043, `get` i:4, `stgXF` i:4030, `update` i:947, `render` i:5490, `labels` i:910, `stgWarm` i:4043, `statsHTML` i:1275 … (+59)
- **ans** (56 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4065, `wrap3D` i:1269, `leg` i:4068, `go` i:435, `setB` i:2224, `setMech` i:4079, `showTxt` i:4089, `lockMinH` i:1271, `drawDia` i:4090, `lx` i:3861, `cx` i:3938, `st` js/resp-renal-3d.js:134, `mk3DView` i:1260, `make3D` i:1216, `vm` js/sys2.js:432, `loadMC` i:3956, `build` i:8043, `get` i:4, `stgXF` i:4030, `update` i:947, `render` i:5490, `labels` i:910, `stgWarm` i:4043, `statsHTML` i:1275 … (+52)
- **eeg** (56 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4065, `wrap3D` i:1269, `leg` i:4068, `go` i:435, `setB` i:2224, `setMech` i:4079, `showTxt` i:4089, `lockMinH` i:1271, `drawDia` i:4090, `lx` i:3861, `cx` i:3938, `st` js/resp-renal-3d.js:134, `mk3DView` i:1260, `make3D` i:1216, `vm` js/sys2.js:432, `loadMC` i:3956, `build` i:8043, `get` i:4, `stgXF` i:4030, `update` i:947, `render` i:5490, `labels` i:910, `stgWarm` i:4043, `statsHTML` i:1275 … (+51)

</details>

### Теми без 3D (кандидати за надграждане)

- `cardio` — Сърдечен цикъл и PV примка
- `bp` — Измерване на кръвното налягане (Коротков)
- `shock` — Шок и кръвозагуба

## Общи библиотеки

| Име | Файл:редове | Размер | Какво прави |
|---|---|---|---|
| `loadThree` | index.html:720 | 373 B | зарежда three.js r128 от cdnjs (Promise) |
| `loadMC` | index.html:3956 | 261 B | зарежда THREE.MarchingCubes (за MK.blob) |
| `make3D` | index.html:1216–1251 | 6 KB | сцена+камера+рендерер, орбита с пръст/щипване, етикети в HTML, flyTo |
| `mk3DView` | index.html:1260–1268 | 2 KB | цикъл rAF с пауза извън екрана и cleanup |
| `wrap3D` | index.html:1269 | 674 B | HTML контейнер за 3D сцена със зареждащ индикатор |
| `vcolor` | index.html:1209–1210 | 311 B | цветова скала за мембранен потенциал (−90…+30 mV) |
| `LIN` | index.html:1252 | 47 B | hex → линеен THREE.Color |
| `stripeTex` | index.html:1253–1254 | 513 B | раирана CanvasTexture |
| `lipidSlab` | index.html:1255–1259 | 761 B | опростена мембрана (InstancedMesh) |
| `MK` | index.html:3959–4023 | 9 KB | библиотека за молекулни модели: mat, bilayer, blob, helix, pool, mol, sign, arrow, along, rnd |
| `easeIO` | index.html:3957 | 44 B | плавна крива 0..1 |
| `lerp` | index.html:3958 | 23 B | линейна интерполация |
| `SVI` | index.html:4025–4027 | 868 B | SVG икони на бутоните |
| `stageViewer` | index.html:4065–4119 | 9 KB | общ визуализатор на ЕТАПИ (бутони, кръгова/списъчна диаграма, текст, статистики, 3D) |
| `STAGES` | index.html:5386 | 170 B | карта тема → STG_* конфигурация |
| `r3Attach` | js/resp-renal-3d.js:4–15 | 2 KB | слага 3D сцена на мястото на 2D платно (бутон 3D/Схема) |
| `R3` | js/resp-renal-3d.js:16–45 | 4 KB | материали и анатомични модели за раздели V–VI (std, phys, glass, glow, …) |
| `r3Body` | js/resp-renal-3d.js:120–138 | 3 KB | силует на тяло (3D) |
| `r3Thorax` | js/resp-renal-3d.js:140–171 | 4 KB | гръден кош (3D) |
| `Z` | — |  | 2D скелет за раздели VII–XII (Z.T, Z.box, Z.org …) |
| `slider` | index.html:409–418 | 547 B | плъзгач с етикет и единица |
| `statsHTML` | index.html:1275 | 145 B | плочки със стойности |
| `lockMinH` | index.html:1271–1272 | 433 B | фиксира височина на сменящ се текст |
| `ratchetH` | index.html:1274 | 394 B | блоковете със стойности само растат |
| `TESTS` | index.html:5515–5571 | 24 KB | въпроси по тема (основен обект) |
| `MOD_NAMES` | index.html:5572 | 233 B | имена на модулите |
| `EXP_OF` | index.html:5573 | 376 B | карта тема → експерименти |
| `expLists` | index.html:6010 | 356 B | същото за напредъка |
| `testCard` | index.html:5574–5575 | 287 B | рисува теста на темата |
| `experiments` | index.html:437–453 | 1 KB | рисува списък с въпроси/експерименти |
| `GL` | index.html:5390–5453 | 29 KB | речник: {t, re, d} |
| `GL_ORDER` | index.html:5455 | 77 B | речник, подреден за подчертаване |
| `linkTerms` | index.html:5457–5470 | 928 B | подчертава термините от речника в DOM |
| `BOOK` | index.html:7467–7641 | 55 KB | теория по тема: {title, adv, lead, secs[], key[]} |
| `BF` | index.html:6804–6949 | 20 KB | SVG помощници за фигурите в теорията |
| `renderBook` | index.html:8036–8060 | 4 KB | урок с табове Теория/Симулация/Тест/Речник |
| `lessonParts` | index.html:8062–8065 | 785 B | тест и речник в урока |
| `route` | index.html:8116–8136 | 2 KB | рутер по #hash → VIEWS[id] |
| `RFONT` | index.html:6034 | 75 B | шрифт за платната |
| `LOWGPU` | index.html:1208 | 181 B | флаг за слаби GPU (телефони): pixel ratio ≤1,5, по-леки липиди |
| `show3DError` | index.html:1212–1215 | 1 KB | причина + „Опитай отново“ вместо черен прозорец |
| `plot` | index.html:374–405 | 3 KB | 2D графики (оси, серии) |
| `EcgEngine` | index.html:2803–2849 | 4 KB | ЕКГ двигател |
| `Baro0` | index.html:3538–3540 | 513 B | модел на барорефлекса |
| `mkSim` | js/sys2.js:12–39 | 3 KB | ОБЩА СИМУЛАЦИЯ: mkSim(main,{sl,ev,pre,init,step,stats,note,plots,exp}) — плъзгачи, пресети, графики |
| `ZC` | js/sys2.js:11 | 135 B | цветова палитра за VII–XII (без зелено/жълто) |
| `zMat` | js/sys2.js:48–59 | 2 KB | материал за процедурни органи |
| `zTube` | js/sys2.js:61–69 | 1 KB | процедурна тръба (ГИТ, съдове) |
| `zPool` | js/sys2.js:217–223 | 2 KB | частици (InstancedMesh); 3-ти елемент в ZSH = молекулен модел |
| `ZSH` | js/sys2.js:186–188 | 1 KB | форми/етикети на частиците |
| `ZK` | js/sys2.js:224–291 | 13 KB | помощници за клетъчните сцени |
| `zCellStg` | js/sys2.js:430–434 | 1 KB | поетапна клетъчна сцена: {mem, it:[{k,kind,col,p,pdb,extra,nm}], pools} + upd(C,i,u,t,sg,R) |
| `zAddStg` | js/sys2.js:441 | 218 B | добавя поетапен 3D изглед към изгледа на тема |
| `zMuscle` | js/sys2.js:1056–1062 | 1 KB | 3D мускул с корем и сухожилия |
| `zSpindle` | js/sys2.js:1064–1068 | 786 B | мускулно вретено |
| `caFlux` | js/sys2.js:1907–1910 | 601 B | модел на калциевия баланс |
| `zRegister` | js/zreg.js:11–24 | 1 KB | регистрира тема от отделен файл: zRegister(id,{name,view,book,tests,exp,gl,stage,en,enRe}) |
| `store` | index.html:357–360 | 199 B | localStorage с префикс fizsim_ |
| `SYLLABUS` | index.html:294–354 | 5 KB | списък на разделите и темите |

### Етапи (STG_* → STAGES)

| Тема | Конфигурация | Файл:редове | Размер | Етапи |
|---|---|---|---|---|
| ghk | `STG_GHK` | index.html:4300–4365 | 12 KB | 5 |
| ap | `STG_AP` | index.html:4371–4412 | 9 KB | 7 |
| channels | `STG_CH` | index.html:4417–4478 | 11 KB | 6 |
| neuron3d | `STG_NEU` | index.html:4482–4542 | 11 KB | 6 |
| transport | `STG_TR` | index.html:4545–4673 | 25 KB | 18 |
| nka | `STG_NKA` | index.html:4676–4837 | 29 KB | 13 |
| synapse | `STG_NMJ` | index.html:4840–4948 | 19 KB | 7 |
| chemsyn | `STG_CS` | index.html:4951–5058 | 19 KB | 9 |
| elecsyn | `STG_ES` | index.html:5061–5128 | 13 KB | 6 |
| smooth | `STG_SM` | index.html:5131–5288 | 27 KB | 8 |
| starling | `STG_STAR` | index.html:5291–5384 | 18 KB | 7 |
| gimot | `STG_GIMOT` | js/sys2.js:124–149 | 7 KB | 7 |
| gisec | `STG_GISEC` | js/sys2.js:150–180 | 8 KB | 6 |

Други STG_* (подават се директно на stageViewer от изгледа): `STG_GICELL` (js/sys2.js:326–396), `STG_SMC` (js/sys2.js:398–426), `STG_ABCELL` (js/sys2.js:456–513), `STG_MITO` (js/sys2.js:548–575), `STG_THCELL` (js/sys2.js:578–616), `STG_GLUCELL` (js/sys2.js:620–683), `STG_THYCELL` (js/sys2.js:688–748), `STG_CACELL` (js/sys2.js:750–813), `STG_RECCELL` (js/sys2.js:818–855), `STG_SENSCELL` (js/sys2.js:857–900), `STG_REFCELL` (js/sys2.js:908–951), `STG_ANSCELL` (js/sys2.js:953–996), `STG_EEGCELL` (js/sys2.js:998–1032), `STG_REFARC` (js/sys2.js:1075–1134), `STG_ANSPATH` (js/sys2.js:1141–1215), `STG_IONMET` (js/sys2.js:1220–1244), `STG_FIBERS` (js/sys2.js:1248–1273), `STG_MYOCH` (js/sys2.js:1279–1316), `STG_GFILT` (js/sys2.js:1320–1357)

### 3D модели в site/m/ (зареждат се при нужда през getElementById → m/<id>.txt)

Органи: 74 файла в `site/m/`; белтъци (PDB): 125 файла в `site/m/mol/`. Формат: base64 `<II nv,nf><6f min,size>`, uint16 позиции, uint32 индекси, по желание uint8 RGB.

### Вградени 3D данни

| id | Ред | Размер |
|---|---|---|

| `window.__HB.gutglb` | js/gutdata.js | 1.1 MB |
| `window.__HB.blad` | js/bladder.js | 144 KB |

### Речник и превод

- `GL` (index.html:5390–5453) + `GL.push(…)` в js/blood-renal.js + `Z_GL.push(…)` в js/sys2.js. Запис: `{t:"Термин", re:"регулярен израз за подчертаване", d:"обяснение"}`.
- `js/en.js`: `window.__EN={"български текст":"English", …}`; ключът е нормализиран текст/innerHTML на блок. Числата се заменят с `#` (шаблонни ключове).
- `js/i18n.js`: `T(s)` превежда низ; автоматично превежда DOM (MutationObserver) и `fillText` в платната. Липсващите ключове се събират в `window.__miss`.
