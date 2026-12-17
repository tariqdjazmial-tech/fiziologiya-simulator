# PROJECT_MAP — PhysioNova

> Генерирано автоматично от `node tools/gen-map.mjs --runtime …` на 2026-12-17. **Не редактирай на ръка** — пусни скрипта отново (`npm run map`).
> Номерата на редовете са към текущите файлове. Токените са груба оценка (UTF-8 байтове / 3,5).

## Обобщение

- Теми в SYLLABUS: **46**, готови: **46**, раздели: **12**
- Въпроси (TESTS, по браузъра): **592**; експерименти: **223**; термини в речника (GL): **730**; превод en.js: **28448** записа
- Проверка в браузъра: без грешки в конзолата при зареждане
- index.html: 1.7 MB, 8146 реда; код ≈ 1.5 MB (≈447.3k токена); останалото са шрифтове (редове 9–12) и base64 3D данни.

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
| 7 | 8122 | `js/blood-renal.js` | 214 KB | раздели III и VI (2D модели, TESTS_*, EXP_*, речник) → Object.assign(VIEWS,…) |
| 8 | 8129 | `js/resp-renal-3d.js` | 69 KB | 3D за V и VI (R3, r3Attach) — обвива VIEWS.lungmech/gasx/respreg |
| 9 | 8130 | `js/blood-3d.js` | 107 KB | 3D за III — обвива VIEWS.hemost/hbcurve/bgroups |
| 10 | 8130 | `js/bpsim.js` | 34 KB | измерване на АН по Коротков |
| 11 | 8130 | `js/theory-cv.js` | 33 KB | допълнителна теория ССС (след sys2/figs2) |
| 12 | 8130 | `js/barostage.js` | 12 KB | поетапен барорефлекс в 3D |
| 13 | 8131 | `js/gutdata.js` | 1.1 MB | GLB данни за ГИТ (window.__HB.gutglb) |
| 14 | 8131 | `js/bladder.js` | 144 KB | GLB данни за пикочен мехур (window.__HB.blad) |
| 15 | 8132 | `js/sys2.js` | 674 KB | раздели VII–XII: Z (2D скелет), Z_BOOK/Z_TESTS/Z_EXP/Z_VIEWS/Z_GL → Object.assign |
| 16 | 8132 | `js/zorg.js` | 15 KB | анатомични икони за Z.org, __body, __leg |
| 17 | 8132 | `js/figs2.js` | 59 KB | заменя теоретичните фигури по aria-label |
| 18 | 8132 | `js/theory-rest.js` | 34 KB | допълнителна теория (останалите) |
| 19 | 8132 | `js/en.js` | 3.1 MB | речник BG→EN (window.__EN) |
| 20 | 8132 | `js/en_re.js` | 36 KB | регулярни изрази за английския речник |
| 21 | 8132 | `js/i18n.js` | 9 KB | превод на DOM и надписите в платната (T()) |
| 22 | 8132 | `js/config.js` | 293 B | публични настройки (НЕ се публикува в артефакта) |
| 23 | 8132 | `js/supabase.min.js` | 215 KB | Supabase клиент |
| 24 | 8132 | `js/sb.js` | 8 KB | профили/Supabase |
| 25 | 8132 | `js/native.js` | 5 KB | Capacitor (приложение) |
| 26 | 8132 | `js/shell.js` | 96 KB | обвивка: меню, начален екран, профил, admin, auth |
| 27 | 8132 | `js/legal.js` | 13 KB | поверителност и условия |
| 28 | 8132 | `js/atlas.js` | 122 KB | типография и SVG дефиниции |
| 29 | 8132 | `js/calm.js` | 4 KB |  |
| 30 | 8132 | `js/theme.js` | 28 KB |  |
| 31 | 8132 | `js/polish.js` | 56 KB |  |
| 32 | 8132 | `js/brutal.js` | 34 KB |  |
| 33 | 8132 | `js/chrome.js` | 37 KB |  |
| 34 | 8132 | `js/fullscreen.js` | 7 KB |  |
| 35 | 8132 | `js/fonttest.js` | 8 KB |  |
| 36 | 8132 | `js/intros.js` | 4 KB | въведения (английски) |
| 37 | 8132 | `js/introcine.js` | 9 KB |  |
| 38 | 8132 | `js/heartintro.js` | 32 KB |  |
| 39 | 8132 | `js/neurointro.js` | 56 KB |  |
| 40 | 8132 | `js/lungintro.js` | 41 KB |  |
| 41 | 8132 | `js/organs.js` | 12 KB |  |
| 42 | 8132 | `js/preload.js` | 5 KB |  |
| 43 | 8132 | `js/zreg.js` | 2 KB | zRegister — регистрация на тема от отделен файл |
| 44 | 8132 | `js/mod-menst.js` | 66 KB | модул: менструален цикъл |
| 45 | 8132 | `js/mod-adrenal.js` | 78 KB | модул: надбъбречна кора |
| 46 | 8132 | `js/mod-erythro.js` | 132 KB | модул: еритропоеза |
| 47 | 8132 | `js/mod-shock.js` | 101 KB | модул: шок |
| 48 | 8132 | `js/mobile.js` | 5 KB | телефони |
| 49 | 8132 | `js/glass.js` | 4 KB | стъклени бутони |
| 50 | 8132 | `js/search.js` | 17 KB |  |
| 51 | 8133 | `js/lab.js` | 8 KB |  |
| 52 | 8133 | `js/anketa.js` | 24 KB |  |
| 53 | 8133 | `js/sections/index.js` | 5 KB | ЗАРЕЖДАЧ: js/sections/*.js по списъка PHYS_SECTIONS, след всичко останало; zSection, SEC3D |
| 54 | 8134 | inline |  | ЦЯЛОТО ЯДРО: SYLLABUS, библиотеки, теми I–V, TESTS, GL, BOOK, рутер |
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
| 66 | (sections) | `js/sections/frogprep.js` | 9 KB |  |
| 67 | (sections) | `js/sections/frogprep-3d.js` | 18 KB |  |
| 68 | (sections) | `js/sections/frogprep-ui.js` | 19 KB |  |
| 69 | (sections) | `js/sections/spinalfrog.js` | 9 KB |  |
| 70 | (sections) | `js/sections/spinalfrog-3d.js` | 17 KB |  |
| 71 | (sections) | `js/sections/spinalfrog-ui.js` | 21 KB |  |
| 72 | (sections) | `js/sections/cardio-3d.js` | 157 KB |  |
| 73 | (sections) | `js/sections/cardio.js` | 132 KB |  |
| 74 | (sections) | `js/sections/ecg-3d.js` | 90 KB |  |
| 75 | (sections) | `js/sections/ecg.js` | 80 KB |  |
| 76 | (sections) | `js/sections/ecg-read.js` | 78 KB |  |
| 77 | (sections) | `js/sections/coronary-3d.js` | 107 KB |  |
| 78 | (sections) | `js/sections/coronary.js` | 49 KB |  |
| 79 | (sections) | `js/sections/shock-3d.js` | 155 KB |  |
| 80 | (sections) | `js/sections/shock.js` | 16 KB |  |
| 81 | (sections) | `js/sections/lungmech-3d.js` | 148 KB |  |
| 82 | (sections) | `js/sections/lungmech.js` | 8 KB |  |
| 83 | (sections) | `js/sections/gasx-3d.js` | 135 KB |  |
| 84 | (sections) | `js/sections/gasx.js` | 7 KB |  |
| 85 | (sections) | `js/sections/respreg-3d.js` | 127 KB |  |
| 86 | (sections) | `js/sections/respreg.js` | 8 KB |  |
| 87 | (sections) | `js/sections/gfr-3d.js` | 101 KB |  |
| 88 | (sections) | `js/sections/gfr.js` | 8 KB |  |
| 89 | (sections) | `js/sections/tubule-3d.js` | 134 KB |  |
| 90 | (sections) | `js/sections/tubule.js` | 8 KB |  |
| 91 | (sections) | `js/sections/volreg-3d.js` | 121 KB |  |
| 92 | (sections) | `js/sections/volreg.js` | 69 KB |  |
| 93 | (sections) | `js/sections/acidbase-3d.js` | 124 KB |  |
| 94 | (sections) | `js/sections/acidbase.js` | 60 KB |  |
| 95 | (sections) | `js/sections/gimot-3d.js` | 108 KB |  |
| 96 | (sections) | `js/sections/gimot.js` | 64 KB |  |
| 97 | (sections) | `js/sections/gisec-3d.js` | 114 KB |  |
| 98 | (sections) | `js/sections/gisec.js` | 44 KB |  |
| 99 | (sections) | `js/sections/energy-3d.js` | 84 KB |  |
| 100 | (sections) | `js/sections/energy.js` | 36 KB |  |
| 101 | (sections) | `js/sections/thermo-3d.js` | 101 KB |  |
| 102 | (sections) | `js/sections/thermo.js` | 38 KB |  |
| 103 | (sections) | `js/sections/hpaxis-3d.js` | 77 KB |  |
| 104 | (sections) | `js/sections/hpaxis.js` | 53 KB |  |
| 105 | (sections) | `js/sections/glucose-3d.js` | 105 KB |  |
| 106 | (sections) | `js/sections/glucose.js` | 40 KB |  |
| 107 | (sections) | `js/sections/calcium-3d.js` | 105 KB |  |
| 108 | (sections) | `js/sections/calcium.js` | 42 KB |  |
| 109 | (sections) | `js/sections/adrenal-3d.js` | 113 KB |  |
| 110 | (sections) | `js/sections/adrenal.js` | 46 KB |  |
| 111 | (sections) | `js/sections/menst-3d.js` | 100 KB |  |
| 112 | (sections) | `js/sections/menst.js` | 44 KB |  |
| 113 | (sections) | `js/sections/receptor-3d.js` | 118 KB |  |
| 114 | (sections) | `js/sections/receptor.js` | 44 KB |  |
| 115 | (sections) | `js/sections/reflex-3d.js` | 113 KB |  |
| 116 | (sections) | `js/sections/reflex.js` | 46 KB |  |
| 117 | (sections) | `js/sections/ans-3d.js` | 104 KB |  |
| 118 | (sections) | `js/sections/ans.js` | 50 KB |  |
| 119 | (sections) | `js/sections/eeg-3d.js` | 99 KB |  |
| 120 | (sections) | `js/sections/eeg.js` | 44 KB |  |
| 121 | (sections) | `js/sections/senses-3d.js` | 105 KB |  |
| 122 | (sections) | `js/sections/senses.js` | 46 KB |  |
| 123 | (sections) | `js/sections/baro-3d.js` | 121 KB |  |
| 124 | (sections) | `js/sections/baro.js` | 45 KB |  |
| 125 | (sections) | `js/sections/starling-3d.js` | 71 KB |  |
| 126 | (sections) | `js/sections/starling.js` | 45 KB |  |
| 127 | (sections) | `js/sections/hemo-3d.js` | 100 KB |  |
| 128 | (sections) | `js/sections/hemo.js` | 48 KB |  |
| 129 | (sections) | `js/sections/hbcurve-3d.js` | 88 KB |  |
| 130 | (sections) | `js/sections/hbcurve.js` | 46 KB |  |
| 131 | (sections) | `js/sections/hemost-3d.js` | 98 KB |  |
| 132 | (sections) | `js/sections/hemost.js` | 48 KB |  |
| 133 | (sections) | `js/sections/bgroups-3d.js` | 72 KB |  |
| 134 | (sections) | `js/sections/bgroups.js` | 55 KB |  |
| 135 | (sections) | `js/sections/bp-3d.js` | 59 KB |  |
| 136 | (sections) | `js/sections/bp.js` | 81 KB |  |

## Теми

Колони: **Изглед** = функцията, която рисува темата (последната регистрация печели; „обвивка“ = `VIEWS.id=function(m){стар(m); 3D…}`). **3D** = какво 3D ползва изгледът транзитивно (до 3 нива извиквания).

### I. Обща физиология и възбудими тъкани

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `ghk` | Мембранен потенциал на покой (Нернст, GHK) | `viewGHK` index.html:467–506 (5 KB, ≈1.4k)<br><sub>рег.: index.html:8056 (map)</sub> | `STG_GHK` 4277–4342 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | 10 · index.html:5493–5503 | 4 · index.html:457–466 `EXP_GHK` | index.html:7615–7671 |
| `ap` | Акционен потенциал (Hodgkin–Huxley) | `viewAP` index.html:558–609 (6 KB, ≈1.7k)<br><sub>рег.: index.html:8056 (map)</sub> | `STG_AP` 4348–4389 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | 14 · index.html:5504–5514 | 0 · index.html:544–557 `EXP_AP` | index.html:7672–7739 |
| `neuron3d` | 3D неврон: провеждане и йонни канали | `viewNeuron3D` index.html:749–978 (28 KB, ≈8.1k)<br>+ обвивка js/sys2.js:2349 (+STG_FIBERS)<br><sub>рег.: index.html:8056 (map)</sub> | `STG_NEU` 4459–4519<br>`STG_FIBERS` js/sys2.js:1248–1273 | stageViewer (етапи), make3D, mk3DView, MK.*, R3.*, MarchingCubes | 12 · index.html:5515–5523 | 4 · index.html:739–748 `EXP_N3D` | index.html:7740–7757 |
| `channels` | Йонни канали отблизо: врати и градиенти | `viewChannels` index.html:993–1200 (23 KB, ≈6.7k)<br><sub>рег.: index.html:8056 (map)</sub> | `STG_CH` 4394–4455 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | 14 · index.html:5524–5534 | 0 · index.html:981–992 `EXP_CH` | index.html:7758–7774 |
| `transport` | Мембранен транспорт: дифузия, преносители, помпи | `viewTransport` index.html:1286–1365 (12 KB, ≈3.5k)<br><sub>рег.: index.html:8056 (map)</sub> | `STG_TR` 4522–4650 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | 12 · index.html:1275–1285 `TESTS_TR` | 0 · index.html:1269–1274 `EXP_TR` | index.html:7775–7793 |
| `nka` | Na⁺/K⁺-ATP-аза: фазите на помпата | `viewNKA` index.html:1405–1521 (23 KB, ≈6.7k)<br><sub>рег.: index.html:8056 (map)</sub> | `STG_NKA` 4653–4814 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | 13 · index.html:5901–5911 `TESTS_NKA` | 0 · index.html:1395–1404 `EXP_NKA` | index.html:7794–7808 |
| `synapse` | Нервно-мускулен синапс | `viewSynapse` index.html:1541–1686 (21 KB, ≈6.3k)<br><sub>рег.: index.html:8056 (map)</sub> | `STG_NMJ` 4817–4925 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes | 12 · index.html:1530–1540 `TESTS_SYN` | 5 · index.html:1524–1529 `EXP_SYN` | index.html:7809–7821 |
| `chemsyn` | Химичен синапс (ЦНС): EPSP, IPSP, сумация | `viewChemSyn` index.html:1990–2121 (20 KB, ≈5.9k)<br>+ обвивка js/sys2.js:2349 (+STG_IONMET)<br><sub>рег.: index.html:8056 (map)</sub> | `STG_CS` 4928–5035<br>`STG_IONMET` js/sys2.js:1220–1244 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes | 12 · index.html:1979–1989 `TESTS_CS` | 4 · index.html:1972–1978 `EXP_CS` | index.html:7822–7839 |
| `elecsyn` | Електричен синапс (gap junction) | `viewElecSyn` index.html:2138–2181 (7 KB, ≈2.2k)<br><sub>рег.: index.html:8056 (map)</sub> | `STG_ES` 5038–5105 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | 12 · index.html:2130–2137 `TESTS_ES` | 5 · index.html:2124–2129 `EXP_ES` | index.html:7840–7854 |

### II. Мускули

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `skeletal` | Скелетен мускул: саркомер, тетанус, дължина–сила | `viewSkeletal` index.html:1708–1828 (20 KB, ≈5.9k)<br><sub>рег.: index.html:8056 (map)</sub> | — | MK.loadMesh (PDB/органи от m/), make3D, mk3DView, R3.*, MarchingCubes | 10 · index.html:1696–1707 `TESTS_SK` | 5 · index.html:1689–1695 `EXP_SK` | index.html:7855–7871 |
| `xb` | Цикъл на напречните мостове: миозин, тропомиозин, ATP | `viewXB` index.html:2206–2335 (20 KB, ≈5.8k)<br><sub>рег.: index.html:8056 (map)</sub> | — | MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes | 7 · index.html:2197–2205 `TESTS_XB` | 3 · index.html:2192–2196 `EXP_XB` | index.html:7872–7886 |
| `smooth` | Гладък мускул: калмодулин, MLCK, латч | `viewSmooth` index.html:1847–1969 (20 KB, ≈5.8k)<br><sub>рег.: index.html:8056 (map)</sub> | `STG_SM` 5108–5265 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes | 8 · index.html:1837–1846 `TESTS_SM` | 4 · index.html:1831–1836 `EXP_SM` | index.html:7887–7906 |

### III. Кръв

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `hemost` | Хемостаза и коагулационна каскада | `viewHemost` js/blood-renal.js:61–147 (12 KB, ≈3.6k)<br>+ обвивка js/blood-3d.js:192<br><sub>рег.: js/blood-renal.js:952 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes | 12 · js/blood-renal.js:886–896 `TESTS_HS` | 5 · js/blood-renal.js:53–59 `EXP_HS` | js/blood-renal.js:831–839 |
| `hbcurve` | Хемоглобин и кислородна дисоциационна крива | `viewHbCurve` js/blood-renal.js:184–266 (11 KB, ≈3.3k)<br>+ обвивка js/blood-3d.js:193<br><sub>рег.: js/blood-renal.js:952 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes | 13 · js/blood-renal.js:897–906 `TESTS_HB` | 5 · js/blood-renal.js:169–175 `EXP_HB` | js/blood-renal.js:840–848 |
| `bgroups` | Кръвни групи, хематологични показатели | `viewBloodGroups` js/blood-renal.js:291–397 (18 KB, ≈5.3k)<br>+ обвивка js/blood-3d.js:194<br><sub>рег.: js/blood-renal.js:952 (map)</sub> | в изгледа | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes | 12 · js/blood-renal.js:907–916 `TESTS_BG` | 4 · js/blood-renal.js:284–290 `EXP_BG` | js/blood-renal.js:849–857 |
| `erythro` | Еритропоеза, желязо и анемии | модул `js/mod-erythro.js` (132 KB, ≈38.7k)<br>`view` 523–570<br><sub>рег.: zRegister js/mod-erythro.js:572</sub> | в изгледа | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.* | 14 · js/mod-erythro.js:430–444 | 5 · js/mod-erythro.js:445–450 | js/mod-erythro.js:365–427 |

### IV. Сърдечно-съдова система

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `heart3d` | Сърце: 3D модел и движение | `viewHeartSwitch` index.html:2502–2502 (107 B, ≈0.0k)<br><sub>рег.: index.html:8056 (map)</sub> | — | make3D, mk3DView, MarchingCubes, GLB/вградени данни | 11 · index.html:2366–2374 `TESTS_HA` | 8 · index.html:2360–2365 `EXP_HA.concat(EXP_HR)` | index.html:7440–7462 |
| `cardio` | Сърдечен цикъл и PV примка | `viewCardio` index.html:649–701 (7 KB, ≈2.0k)<br><sub>рег.: index.html:8056 (map)</sub> | — | THREE директно | 26 · index.html:5535–5547 | 9 · index.html:635–648 `EXP_CARDIO` | index.html:7463–7488 |
| `cardap` | Акционни потенциали на кардиомиоцити, автоматия | `viewCardiacAP` index.html:3065–3232 (24 KB, ≈6.9k)<br>+ обвивка js/sys2.js:2349 (+STG_MYOCH)<br><sub>рег.: index.html:8056 (map)</sub> | `STG_MYOCH` js/sys2.js:1279–1308 | stageViewer (етапи), make3D, mk3DView, MK.*, R3.*, MarchingCubes, GLB/вградени данни | 12 · index.html:5758–5771 `TESTS_CAP` | 9 · index.html:3054–3064 `EXP_CAP` | index.html:7489–7510 |
| `ecg` | ЕКГ: 12 отвеждания, ритми и патологии | `viewECG` index.html:2890–2995 (16 KB, ≈4.6k)<br><sub>рег.: index.html:8056 (map)</sub> | — | make3D, mk3DView, R3.*, MarchingCubes, GLB/вградени данни | 26 · index.html:2876–2889 `TESTS_ECG` | 7 · index.html:2867–2875 `EXP_ECG` | index.html:7511–7535 |
| `hemo` | Хемодинамика: Поазьой, съпротивление, Guyton | `viewHemo` index.html:3352–3520 (28 KB, ≈8.1k)<br><sub>рег.: index.html:8056 (map)</sub> | — | make3D, mk3DView, R3.*, MarchingCubes, GLB/вградени данни | 12 · index.html:5799–5812 `TESTS_HEMO` | 5 · index.html:3341–3351 `EXP_HEMO` | index.html:7536–7561 |
| `bp` | Измерване на кръвното налягане (Коротков) | —<br><sub>рег.: js/bpsim.js:157 (map)</sub> | — | **няма 3D** | 13 · js/bpsim.js:158 `TESTS_BP` | 5 · js/bpsim.js:161 `EXP_BP` | js/bpsim.js:160 |
| `baro` | Барорефлекс и регулация на АН | `viewBaro` index.html:3583–3765 (30 KB, ≈8.9k)<br>+ обвивка js/barostage.js:32–67<br><sub>рег.: index.html:8056 (map)</sub> | — | make3D, mk3DView, R3.*, MarchingCubes, GLB/вградени данни | 12 · index.html:5836–5849 `TESTS_BARO` | 5 · index.html:3573–3582 `EXP_BARO` | index.html:7562–7584 |
| `starling` | Микроциркулация — сили на Starling | `viewStarling` index.html:3801–3941 (26 KB, ≈7.5k)<br><sub>рег.: index.html:8056 (map)</sub> | `STG_STAR` 5268–5361 | stageViewer (етапи), make3D, mk3DView, MK.*, R3.*, MarchingCubes | 12 · index.html:5870–5883 `TESTS_STAR` | 5 · index.html:3792–3800 `EXP_STAR` | index.html:7585–7612 |
| `shock` | Шок и кръвозагуба | модул `js/mod-shock.js` (101 KB, ≈29.5k)<br>`view` 350–435<br><sub>рег.: zRegister js/mod-shock.js:437</sub> | — | **няма 3D** | 14 · js/mod-shock.js:301–315 | 5 · js/mod-shock.js:316–321 | js/mod-shock.js:225–298 |

### V. Дишане

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `lungmech` | Механика на дишането: обеми, комплайънс, спирометрия | `viewLungMech` index.html:6056–6133 (14 KB, ≈4.1k)<br>+ обвивка js/resp-renal-3d.js:174–186<br><sub>рег.: index.html:8056 (map)</sub> | в изгледа | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | 11 · index.html:6673–6684 `TESTS_LM` | 6 · index.html:6049–6055 `EXP_LM` | index.html:7909–7944 |
| `gasx` | Газообмен, V/Q и транспорт на O₂ и CO₂ | `viewGasX` index.html:6458–6544 (15 KB, ≈4.3k)<br>+ обвивка js/resp-renal-3d.js:189–242<br><sub>рег.: index.html:8056 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes | 14 · index.html:6685–6699 `TESTS_GX` | 7 · index.html:6450–6457 `EXP_GX` | index.html:7945–7978 |
| `respreg` | Регулация на дишането: център и хеморецептори | `viewRespReg` index.html:6573–6671 (17 KB, ≈4.9k)<br>+ обвивка js/resp-renal-3d.js:245–282<br><sub>рег.: index.html:8056 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | 11 · index.html:6700–6711 `TESTS_RR` | 6 · index.html:6566–6572 `EXP_RR` | index.html:7979–8005 |

### VI. Бъбреци и водно-електролитен баланс

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `gfr` | Гломерулна филтрация, клирънс | `viewGFR` js/blood-renal.js:448–530 (14 KB, ≈4.2k)<br>+ обвивка js/sys2.js:2349 (+STG_GFILT)<br><sub>рег.: js/blood-renal.js:952 (map)</sub> | `STG_GFILT` js/sys2.js:1312–1349 | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | 10 · js/blood-renal.js:917–927 `TESTS_GFR` | 6 · js/blood-renal.js:441–447 `EXP_GFR` | js/blood-renal.js:858–866 |
| `tubule` | Тубулен транспорт, противотоков механизъм | `viewTubule` js/blood-renal.js:584–663 (12 KB, ≈3.4k)<br><sub>рег.: js/blood-renal.js:952 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | 10 · js/blood-renal.js:928–938 `TESTS_TUB` | 6 · js/blood-renal.js:577–583 `EXP_TUB` | js/blood-renal.js:867–874 |
| `volreg` | Регулация на обема и осмолалитета (ADH, РААС) | `viewVolReg` js/blood-renal.js:710–766 (10 KB, ≈2.9k)<br><sub>рег.: js/blood-renal.js:952 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | 14 · js/blood-renal.js:939–949 `TESTS_VR` | 6 · js/blood-renal.js:703–709 `EXP_VR` | js/blood-renal.js:875–883 |

### VII. Киселинно-алкален баланс

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `acidbase` | Хендерсон–Хаселбалх, диаграма на Давенпорт | `viewAcidBase` js/sys2.js:1367–1400 (6 KB, ≈1.8k)<br><sub>рег.: js/sys2.js:1432 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MK.*, MarchingCubes | 14 · js/sys2.js:1422–1431 | 6 · js/sys2.js:1360–1366 | js/sys2.js:1414–1421 |

### VIII. Храносмилане

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `gimot` | Моторика на храносмилателния тракт | `viewGiMot` js/sys2.js:1451–1493 (10 KB, ≈2.8k)<br><sub>рег.: js/sys2.js:1590 (Z_VIEWS)</sub> | `STG_GIMOT` js/sys2.js:124–149 | stageViewer (етапи), make3D, mk3DView, MK.*, MarchingCubes | 14 · js/sys2.js:1571–1579 | 6 · js/sys2.js:1445–1450 | js/sys2.js:1555–1562 |
| `gisec` | Секреция и регулация: гастрин, секретин, CCK | `viewGiSec` js/sys2.js:1506–1540 (8 KB, ≈2.2k)<br><sub>рег.: js/sys2.js:1590 (Z_VIEWS)</sub> | `STG_GISEC` js/sys2.js:150–180 | stageViewer (етапи), make3D, mk3DView, MarchingCubes | 12 · js/sys2.js:1580–1589 | 4 · js/sys2.js:1499–1505 | js/sys2.js:1563–1570 |

### IX. Обмяна на веществата и терморегулация

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `energy` | Енергиен баланс, основна обмяна | `viewEnergy` js/sys2.js:1619–1643 (7 KB, ≈2.0k)<br><sub>рег.: js/sys2.js:1735 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | 12 · js/sys2.js:1716–1724 | 4 · js/sys2.js:1613–1618 | js/sys2.js:1700–1707 |
| `thermo` | Терморегулация | `viewThermo` js/sys2.js:1655–1689 (9 KB, ≈2.6k)<br><sub>рег.: js/sys2.js:1735 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | 12 · js/sys2.js:1725–1734 | 5 · js/sys2.js:1648–1654 | js/sys2.js:1708–1715 |

### X. Ендокринна система

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `hpaxis` | Обратни връзки: хипоталамус–хипофиза–периферия | `viewHpAxis` js/sys2.js:1833–1857 (7 KB, ≈1.9k)<br><sub>рег.: js/sys2.js:1896 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | 12 · js/sys2.js:1877–1887 | 5 · js/sys2.js:1828–1832 | js/sys2.js:1867–1876 |
| `glucose` | Глюкозна хомеостаза: инсулин и глюкагон | `viewGlucose` js/sys2.js:1758–1785 (7 KB, ≈2.1k)<br><sub>рег.: js/sys2.js:1824 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MK.*, MarchingCubes | 12 · js/sys2.js:1805–1815 | 5 · js/sys2.js:1753–1757 | js/sys2.js:1795–1804 |
| `calcium` | Калциева хомеостаза: PTH, витамин D, калцитонин | `viewCalcium` js/sys2.js:1908–1933 (7 KB, ≈2.1k)<br><sub>рег.: js/sys2.js:1968 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MK.*, MarchingCubes | 12 · js/sys2.js:1949–1959 | 5 · js/sys2.js:1903–1907 | js/sys2.js:1939–1948 |
| `adrenal` | Надбъбречна кора: кортизол и алдостерон | модул `js/mod-adrenal.js` (78 KB, ≈22.9k)<br>`view` 266–293<br><sub>рег.: zRegister js/mod-adrenal.js:304</sub> | в изгледа | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.* | 12 · js/mod-adrenal.js:196–210 | 5 · js/mod-adrenal.js:211–216 | js/mod-adrenal.js:182–193 |
| `menst` | Женска полова ос и менструален цикъл | модул `js/mod-menst.js` (66 KB, ≈19.4k)<br>`view` 228–253<br><sub>рег.: zRegister js/mod-menst.js:265</sub> | — | make3D, mk3DView, MK.* | 12 · js/mod-menst.js:99–113 | 5 · js/mod-menst.js:114–119 | js/mod-menst.js:84–95 |

### XI. Сензорни системи

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `receptor` | Рецепторен потенциал, кодиране | `viewReceptor` js/sys2.js:1978–2006 (7 KB, ≈1.9k)<br><sub>рег.: js/sys2.js:2039 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | 12 · js/sys2.js:2023–2031 | 5 · js/sys2.js:1973–1977 | js/sys2.js:2014–2022 |
| `senses` | Зрение, слух, вестибуларен апарат | `viewSenses` js/sys2.js:2050–2083 (9 KB, ≈2.5k)<br><sub>рег.: js/sys2.js:2123 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | 12 · js/sys2.js:2100–2111 | 5 · js/sys2.js:2045–2049 | js/sys2.js:2091–2099 |

### XII. ЦНС и вегетативна нервна система

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `reflex` | Рефлекси, мускулно вретено | `viewReflex` js/sys2.js:2134–2164 (8 KB, ≈2.2k)<br><sub>рег.: js/sys2.js:2200 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | 12 · js/sys2.js:2181–2191 | 5 · js/sys2.js:2129–2133 | js/sys2.js:2171–2180 |
| `ans` | Вегетативна регулация на органите | `viewAns` js/sys2.js:2210–2237 (8 KB, ≈2.2k)<br><sub>рег.: js/sys2.js:2271 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | 12 · js/sys2.js:2252–2262 | 5 · js/sys2.js:2205–2209 | js/sys2.js:2243–2251 |
| `eeg` | ЕЕГ, сън, висши функции | `viewEeg` js/sys2.js:2288–2309 (6 KB, ≈1.8k)<br><sub>рег.: js/sys2.js:2341 (Z_VIEWS)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, MarchingCubes | 12 · js/sys2.js:2322–2332 | 5 · js/sys2.js:2283–2287 | js/sys2.js:2313–2321 |

### Помощни функции по тема (транзитивно извиквани, сума от размерите)

<details><summary>разгъни</summary>

- **ghk** (17 KB): `draw` js/blood-renal.js:100, `rcv` i:6012, `save` i:1572, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `hsClot` js/blood-renal.js:19, `RFONT` i:6011, `rArrow` i:6019, `rTag` i:6021, `lines` i:4080, `col` js/sys2.js:1344, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `apply` i:490, `experiments` i:433, `list` i:5466, `key` js/resp-renal-3d.js:392, `qEN` i:425, `QLBL` i:420, `qExpl` i:423, `qOrder` i:424, `keys` i:5976 … (+16)
- **ap** (23 KB): `draw` js/blood-renal.js:100, `rcv` i:6012, `save` i:1572, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `hsClot` js/blood-renal.js:19, `RFONT` i:6011, `rArrow` i:6019, `rTag` i:6021, `lines` i:4080, `col` js/sys2.js:1344, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `apply` i:490, `experiments` i:433, `list` i:5466, `key` js/resp-renal-3d.js:392, `qEN` i:425, `QLBL` i:420, `qExpl` i:423, `qOrder` i:424, `keys` i:5976 … (+23)
- **neuron3d** (84 KB): `makeCable` i:718, `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `settleCable` i:737, `stepCable` i:726, `vtrap` i:521, `setMyelin` i:942, `rebuild` i:791, `apply` i:490, `draw` js/blood-renal.js:100, `rcv` i:6012, `save` i:1572, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6011, `rArrow` i:6019, `rTag` i:6021, `col` js/sys2.js:1344, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `now` i:814, `experiments` i:433, `list` i:5466 … (+94)
- **channels** (41 KB): `vtrap` i:521, `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `stepM` i:1028, `rates` i:526, `settle` i:1033, `apply` i:490, `draw` js/blood-renal.js:100, `rcv` i:6012, `save` i:1572, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6011, `rArrow` i:6019, `rTag` i:6021, `col` js/sys2.js:1344, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `experiments` i:433, `list` i:5466, `key` js/resp-renal-3d.js:392, `qEN` i:425, `QLBL` i:420 … (+62)
- **transport** (37 KB): `controls` i:1299, `reset` js/blood-renal.js:724, `vrInit` js/blood-renal.js:664, `opts` js/blood-renal.js:723, `get` i:4, `vrStep` js/blood-renal.js:679, `vrDer` js/blood-renal.js:665, `vrKid` js/blood-renal.js:673, `vrBase` js/blood-renal.js:678, `tg` js/resp-renal-3d.js:344, `info` js/blood-renal.js:725, `setMode` i:1316, `Km` i:1319, `Vf` i:1320, `pumpRate` i:1321, `sgltJ` i:1322, `step` i:527, `rates` i:526, `vtrap` i:521, `experiments` i:433, `list` i:5466, `key` js/resp-renal-3d.js:392, `apply` i:490, `draw` js/blood-renal.js:100, `qEN` i:425 … (+41)
- **nka** (48 KB): `kDraw` i:1452, `kc0` i:1433, `get` i:4, `nkaSS` i:1371, `nkaInh` i:1378, `drawCycle` i:1437, `rr` i:1118, `cx` i:3929, `statsHTML` i:1266, `vEff` i:1434, `dS` i:3750, `K05` i:1435, `niceStep` i:402, `plot` i:374, `plotLater` i:371, `ticks` i:386, `save` i:1572, `xs` js/blood-renal.js:255, `kReset` i:1430, `setView` i:1431, `nkaCell` i:1382, `ghkJ` i:1380, `pumpJ` i:1385, `conc` i:1384, `solve` i:1386 … (+57)
- **synapse** (46 KB): `wrap3D` i:1260, `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `qc` i:1563, `stepM` i:1028, `rates` i:526, `vtrap` i:521, `safetyF` i:1572, `fires` i:1572, `start` i:1575, `from` i:2430, `apply` i:490, `draw` js/blood-renal.js:100, `rcv` i:6012, `save` i:1572, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6011, `rArrow` i:6019, `rTag` i:6021, `col` js/sys2.js:1344, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136 … (+65)
- **chemsyn** (66 KB): `wrap3D` i:1260, `tgUpd` i:2005, `stepM` i:1028, `rates` i:526, `vtrap` i:521, `get` i:4, `send` i:1073, `start` i:1575, `from` i:2430, `experiments` i:433, `list` i:5466, `key` js/resp-renal-3d.js:392, `apply` i:490, `draw` js/blood-renal.js:100, `qEN` i:425, `QLBL` i:420, `qExpl` i:423, `qOrder` i:424, `keys` i:5976, `qWhyHTML` i:426, `pos` js/blood-renal.js:124, `qWhy` i:422, `qStgBtn` i:430, `go` i:431, `qTxt` i:421 … (+78)
- **elecsyn** (36 KB): `mk` js/blood-3d.js:177, `V3` js/resp-renal-3d.js:115, `vtrap` i:521, `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `stepM` i:1028, `rates` i:526, `gEff` i:2156, `hs` i:2154, `start` i:1575, `from` i:2430, `cell` i:1469, `nkaCell` i:1382, `nkaSS` i:1371, `ghkJ` i:1380, `pumpJ` i:1385, `conc` i:1384, `solve` i:1386, `step` i:527, `experiments` i:433, `list` i:5466, `key` js/resp-renal-3d.js:392, `apply` i:490 … (+47)
- **skeletal** (44 KB): `wrap3D` i:1260, `apply` i:490, `draw` js/blood-renal.js:100, `rcv` i:6012, `save` i:1572, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6011, `rArrow` i:6019, `rTag` i:6021, `col` js/sys2.js:1344, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `experiments` i:433, `list` i:5466, `key` js/resp-renal-3d.js:392, `qEN` i:425, `get` i:4, `send` i:1073, `QLBL` i:420, `qExpl` i:423, `qOrder` i:424, `keys` i:5976, `qWhyHTML` i:426, `pos` js/blood-renal.js:124 … (+63)
- **xb** (45 KB): `wrap3D` i:1260, `setB` i:2215, `canAdvance` i:2217, `advance` i:2218, `experiments` i:433, `list` i:5466, `key` js/resp-renal-3d.js:392, `apply` i:490, `draw` js/blood-renal.js:100, `qEN` i:425, `get` i:4, `send` i:1073, `QLBL` i:420, `qExpl` i:423, `qOrder` i:424, `keys` i:5976, `qWhyHTML` i:426, `pos` js/blood-renal.js:124, `qWhy` i:422, `qStgBtn` i:430, `go` i:431, `qTxt` i:421, `add` js/sys2.js:93, `mat` js/sys2.js:92, `mark` i:439 … (+62)
- **smooth** (47 KB): `Mp` js/blood-renal.js:534, `wrap3D` i:1260, `setP` i:1859, `experiments` i:433, `list` i:5466, `key` js/resp-renal-3d.js:392, `apply` i:490, `draw` js/blood-renal.js:100, `qEN` i:425, `get` i:4, `send` i:1073, `QLBL` i:420, `qExpl` i:423, `qOrder` i:424, `keys` i:5976, `qWhyHTML` i:426, `pos` js/blood-renal.js:124, `qWhy` i:422, `qStgBtn` i:430, `go` i:431, `qTxt` i:421, `add` js/sys2.js:93, `mat` js/sys2.js:92, `mark` i:439, `updateProgress` i:8067 … (+71)
- **hemost** (55 KB): `add` js/sys2.js:93, `mat` js/sys2.js:92, `liverMaterial` i:6388, `LIN` i:1243, `zMat` js/sys2.js:48, `lab` js/blood-3d.js:128, `V3` js/resp-renal-3d.js:115, `chk` js/blood-renal.js:85, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `hsInit` js/blood-renal.js:2, `hsStep` js/blood-renal.js:17, `hsDer` js/blood-renal.js:3, `hsClot` js/blood-renal.js:19, `refRun` js/blood-renal.js:90, `restart` js/blood-renal.js:91, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `sim` js/sys2.js:438, `par` js/blood-renal.js:88 … (+65)
- **hbcurve** (47 KB): `setTy` js/blood-renal.js:204, `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `ty` i:1785, `typ` i:1723, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `drawMol` js/blood-renal.js:213, `rcv` i:6012, `hbCalc` js/blood-renal.js:176, `cap` i:2233, `Sx` js/blood-renal.js:216, `save` i:1572, `RFONT` i:6011, `cx` i:3929, `rTag` i:6021, `lines` i:4080, `bound` js/blood-renal.js:223, `plots` js/blood-renal.js:254, `plot` i:374, `plotLater` i:371, `niceStep` i:402 … (+50)
- **bgroups** (56 KB): `opt` js/blood-renal.js:310, `now` i:814, `bgAnt` js/blood-renal.js:269, `bgAbs` js/blood-renal.js:270, `pos` js/blood-renal.js:124, `cells` js/blood-3d.js:67, `mkWells` js/blood-renal.js:317, `showGrp` js/blood-renal.js:321, `setGrp` js/blood-renal.js:322, `add` js/sys2.js:93, `mat` js/sys2.js:92, `liverMaterial` i:6388, `LIN` i:1243, `zMat` js/sys2.js:48, `drawCard` js/blood-renal.js:326, `rcv` i:6012, `save` i:1572, `RFONT` i:6011, `trans` js/blood-renal.js:339, `bgCompat` js/blood-renal.js:271, `rec` js/resp-renal-3d.js:78, `abo` js/blood-renal.js:273, `nm` js/blood-3d.js:142, `rr` i:1118, `drawTrans` js/blood-renal.js:346 … (+53)
- **erythro** (100 KB): `cl` js/sys2.js:110, `PaO2` i:6425, `gxPofC` i:6418, `gxC` i:6417, `gxS` i:6416, `draw` js/blood-renal.js:100, `rcv` i:6012, `save` i:1572, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1073, `hsClot` js/blood-renal.js:19, `RFONT` i:6011, `rArrow` i:6019, `rTag` i:6021, `lines` i:4080, `col` js/sys2.js:1344, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `arr` i:1498, `inward` i:3248, `add` js/sys2.js:93 … (+165)
- **heart3d** (69 KB): `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `viewHeartReal` i:2511, `heartModelBar` i:2503, `wrap3D` i:1260, `bindHeartBar` i:2504, `runHeart` i:613, `elastanceShape` i:612, `EDV` i:630, `setAv` i:2527, `experiments` i:433, `list` i:5466, `key` js/resp-renal-3d.js:392, `apply` i:490, `qEN` i:425, `QLBL` i:420, `qExpl` i:423, `qOrder` i:424, `qWhyHTML` i:426, `pos` js/blood-renal.js:124, `qStgBtn` i:430, `qTxt` i:421, `add` js/sys2.js:93 … (+54)
- **cardio** (22 KB): `draw` js/blood-renal.js:100, `rcv` i:6012, `save` i:1572, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `hsClot` js/blood-renal.js:19, `RFONT` i:6011, `rArrow` i:6019, `rTag` i:6021, `lines` i:4080, `col` js/sys2.js:1344, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `apply` i:490, `experiments` i:433, `list` i:5466, `key` js/resp-renal-3d.js:392, `qEN` i:425, `QLBL` i:420, `qExpl` i:423, `qOrder` i:424, `keys` i:5976 … (+22)
- **cardap** (106 KB): `wrap3D` i:1260, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `statsHTML` i:1266, `plot` i:374, `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `sym` i:3098, `vag` i:3700, `addNerve` i:3693, `pts` js/sys2.js:1067, `tube` i:3655, `nerveM` i:3692, `add` js/sys2.js:93, `key` js/resp-renal-3d.js:392, `mkVag` i:3698, `c1` i:3466, `mk3DView` i:1251, `now` i:814, `dispose` i:975, `loadThree` i:716, `loadMC` i:3947, `show3DError` i:1208 … (+141)
- **ecg** (68 KB): `wrap3D` i:1260, `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `EcgEngine` i:2794, `rr` i:1118, `enoise` i:2793, `ehash` i:2792, `add` js/sys2.js:93, `mat` js/sys2.js:92, `egk` i:2754, `QT` i:2797, `tp` js/blood-3d.js:80, `sstep` i:2561, `ecgLeads` i:2752, `vec` i:2968, `qt` i:2825, `ax` i:2558, `sub` js/blood-renal.js:210, `reset` js/blood-renal.js:724, `vrInit` js/blood-renal.js:664, `opts` js/blood-renal.js:723, `vrStep` js/blood-renal.js:679, `vrDer` js/blood-renal.js:665 … (+91)
- **hemo** (76 KB): `wrap3D` i:1260, `pUpd` i:3384, `poiseuille` i:3307, `hemoEta` i:3306, `get` i:4, `send` i:1073, `statsHTML` i:1266, `drawQR` i:3389, `plot` i:374, `ymax` i:3390, `xs` js/blood-renal.js:255, `gUpd` i:3410, `guytonCurves` i:3312, `Pms` i:3411, `VR` i:3313, `CO` i:3314, `tprF` i:3408, `cUpd` i:3397, `runHeart` i:613, `sh` js/resp-renal-3d.js:227, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `experiments` i:433, `list` i:5466 … (+78)
- **bp** (0 B): 
- **baro** (70 KB): `wrap3D` i:1260, `Baro0` i:3529, `baroStep` i:3532, `BARO_CO` i:3528, `setTog` i:3602, `info` js/blood-renal.js:725, `reset` js/blood-renal.js:724, `vrInit` js/blood-renal.js:664, `opts` js/blood-renal.js:723, `get` i:4, `vrStep` js/blood-renal.js:679, `vrDer` js/blood-renal.js:665, `vrKid` js/blood-renal.js:673, `vrBase` js/blood-renal.js:678, `tg` js/resp-renal-3d.js:344, `mark` i:439, `qWhyHTML` i:426, `pos` js/blood-renal.js:124, `QLBL` i:420, `qWhy` i:422, `qStgBtn` i:430, `go` i:431, `ev` i:3604, `experiments` i:433, `list` i:5466 … (+98)
- **starling** (56 KB): `wrap3D` i:1260, `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `slStep` i:3774, `slForces` i:3771, `slPif` i:3769, `slLymph` i:3770, `Pif` i:3772, `sig` i:4012, `p0` i:3824, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `reset` js/blood-renal.js:724, `vrInit` js/blood-renal.js:664, `opts` js/blood-renal.js:723, `vrStep` js/blood-renal.js:679, `vrDer` js/blood-renal.js:665, `vrKid` js/blood-renal.js:673, `vrBase` js/blood-renal.js:678 … (+96)
- **shock** (100 KB): `cl` js/sys2.js:110, `VR` i:3313, `CO` i:3314, `PP` i:3900, `drink` js/resp-renal-3d.js:448, `stream` i:5012, `arr` i:1498, `inward` i:3248, `col` js/sys2.js:1344, `lx` i:3852, `def` i:1893, `ex` js/resp-renal-3d.js:381, `draw` js/blood-renal.js:100, `rcv` i:6012, `save` i:1572, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1073, `hsClot` js/blood-renal.js:19, `RFONT` i:6011, `rArrow` i:6019, `rTag` i:6021, `lines` i:4080 … (+156)
- **lungmech** (112 KB): `wrap3D` i:1260, `lmDerive` i:6044, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1073, `statsSp` i:6111, `statsHTML` i:1266, `drawFV` i:6109, `plot` i:374, `xs` js/blood-renal.js:255, `spReset` i:6093, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `drawSp` i:6100, `rcv` i:6012, `RFONT` i:6011, `save` i:1572, `br` i:6849, `ln` i:6781, `bx` i:4262, `drawPV` i:6113, `pr` js/sys2.js:1057 … (+143)
- **gasx** (48 KB): `recalc` i:6491, `gxSolve` i:6420, `gxP50` i:6415, `Ca` js/blood-renal.js:260, `gxS` i:6416, `gxC` i:6417, `gxPofC` i:6418, `PACO2` i:6421, `PaO2` i:6425, `prof` js/blood-renal.js:402, `tt` js/sys2.js:1060, `CO` i:3314, `statsHTML` i:1266, `plot` i:374, `plotLater` i:371, `niceStep` i:402, `ticks` i:386, `save` i:1572, `xs` js/blood-renal.js:255, `drawVQ` i:6501, `rcv` i:6012, `RFONT` i:6011, `gxUnit` i:6428, `dot` i:6506, `vqOf` i:6486 … (+65)
- **respreg** (95 KB): `lab` js/blood-3d.js:128, `V3` js/resp-renal-3d.js:115, `chk` js/blood-renal.js:85, `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `model` i:6605, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `drives` i:6600, `cen` i:2411, `PaO2` i:6425, `gxPofC` i:6418, `pattern` i:6613, `steadyAt` i:6604, `breath` i:6614, `reset` js/blood-renal.js:724, `vrInit` js/blood-renal.js:664, `opts` js/blood-renal.js:723, `vrStep` js/blood-renal.js:679, `vrDer` js/blood-renal.js:665, `vrKid` js/blood-renal.js:673, `vrBase` js/blood-renal.js:678 … (+152)
- **gfr** (105 KB): `upd` js/sys2.js:26, `stats` js/sys2.js:25, `statsHTML` i:1266, `plot` i:374, `piLP` js/blood-renal.js:399, `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `gfrSolve` js/blood-renal.js:406, `gfrCore` js/blood-renal.js:400, `prot` js/resp-renal-3d.js:322, `pb` i:4106, `prof` js/blood-renal.js:402, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `setPre` js/sys2.js:28, `clUpd` js/blood-renal.js:482, `clCalc` js/blood-renal.js:434, `FL` js/resp-renal-3d.js:321, `ym` js/blood-renal.js:485, `xs` js/blood-renal.js:255, `setSub` js/blood-renal.js:480, `g0` js/resp-renal-3d.js:353 … (+116)
- **tubule** (82 KB): `upd` js/sys2.js:26, `stats` js/sys2.js:25, `statsHTML` i:1266, `plot` i:374, `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `tubCalc` js/blood-renal.js:532, `vr` js/sys2.js:2232, `cl` js/sys2.js:110, `Mp` js/blood-renal.js:534, `Sx` js/blood-renal.js:216, `UNa` js/blood-renal.js:539, `TUB_N` js/blood-renal.js:543, `setPre` js/sys2.js:28, `addP` js/blood-renal.js:612, `wig` js/blood-renal.js:613, `lin` js/blood-renal.js:615, `osmAt` js/blood-renal.js:619, `dep` js/resp-renal-3d.js:393, `rgb` js/sys2.js:1052, `showSeg` js/blood-renal.js:610, `draw` js/blood-renal.js:100, `rcv` i:6012 … (+94)
- **volreg** (85 KB): `vrBase` js/blood-renal.js:678, `vrInit` js/blood-renal.js:664, `vrDer` js/blood-renal.js:665, `Na` i:4332, `ADHt` js/blood-renal.js:667, `rent` js/blood-renal.js:669, `aldt` js/blood-renal.js:670, `anpt` js/blood-renal.js:671, `vrKid` js/blood-renal.js:673, `tubCalc` js/blood-renal.js:532, `UNa` js/blood-renal.js:539, `Sx` js/blood-renal.js:216, `get` i:4, `send` i:1073, `dir` js/resp-renal-3d.js:80, `rnd` i:863, `opts` js/blood-renal.js:723, `vrStep` js/blood-renal.js:679, `tg` js/resp-renal-3d.js:344, `info` js/blood-renal.js:725, `reset` js/blood-renal.js:724, `sim` js/sys2.js:438, `draw` js/blood-renal.js:100, `rcv` i:6012, `save` i:1572 … (+101)
- **acidbase** (57 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4046, `wrap3D` i:1260, `leg` i:4049, `go` i:431, `setB` i:2215, `setMech` i:4060, `showTxt` i:4070, `lockMinH` i:1262, `drawDia` i:4071, `lx` i:3852, `cx` i:3929, `st` js/resp-renal-3d.js:134, `mk3DView` i:1251, `make3D` i:1212, `vm` js/sys2.js:432, `loadMC` i:3947, `build` i:8015, `get` i:4, `stgXF` i:4011, `update` i:943, `render` i:5467, `labels` i:906, `stgWarm` i:4024, `statsHTML` i:1266 … (+60)
- **gimot** (71 KB): `stageViewer` i:4046, `wrap3D` i:1260, `leg` i:4049, `go` i:431, `setB` i:2215, `setMech` i:4060, `showTxt` i:4070, `drawDia` i:4071, `lockMinH` i:1262, `run` js/blood-renal.js:208, `lx` i:3852, `cx` i:3929, `st` js/resp-renal-3d.js:134, `mk3DView` i:1251, `now` i:814, `dispose` i:975, `loadThree` i:716, `loadMC` i:3947, `show3DError` i:1208, `loop` i:813, `make3D` i:1212, `cv` js/sys2.js:37, `add` js/sys2.js:93, `get` i:4, `up` i:849 … (+77)
- **gisec** (79 KB): `stageViewer` i:4046, `wrap3D` i:1260, `leg` i:4049, `go` i:431, `setB` i:2215, `setMech` i:4060, `showTxt` i:4070, `drawDia` i:4071, `lockMinH` i:1262, `run` js/blood-renal.js:208, `lx` i:3852, `cx` i:3929, `st` js/resp-renal-3d.js:134, `mk3DView` i:1251, `now` i:814, `dispose` i:975, `loadThree` i:716, `loadMC` i:3947, `show3DError` i:1208, `loop` i:813, `make3D` i:1212, `cv` js/sys2.js:37, `add` js/sys2.js:93, `get` i:4, `up` i:849 … (+79)
- **energy** (56 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4046, `wrap3D` i:1260, `leg` i:4049, `go` i:431, `setB` i:2215, `setMech` i:4060, `showTxt` i:4070, `lockMinH` i:1262, `drawDia` i:4071, `lx` i:3852, `cx` i:3929, `st` js/resp-renal-3d.js:134, `mk3DView` i:1251, `make3D` i:1212, `vm` js/sys2.js:432, `loadMC` i:3947, `build` i:8015, `get` i:4, `stgXF` i:4011, `update` i:943, `render` i:5467, `labels` i:906, `stgWarm` i:4024, `statsHTML` i:1266 … (+62)
- **thermo** (59 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4046, `wrap3D` i:1260, `leg` i:4049, `go` i:431, `setB` i:2215, `setMech` i:4060, `showTxt` i:4070, `lockMinH` i:1262, `drawDia` i:4071, `lx` i:3852, `cx` i:3929, `st` js/resp-renal-3d.js:134, `mk3DView` i:1251, `make3D` i:1212, `vm` js/sys2.js:432, `loadMC` i:3947, `build` i:8015, `get` i:4, `stgXF` i:4011, `update` i:943, `render` i:5467, `labels` i:906, `stgWarm` i:4024, `statsHTML` i:1266 … (+68)
- **hpaxis** (55 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4046, `wrap3D` i:1260, `leg` i:4049, `go` i:431, `setB` i:2215, `setMech` i:4060, `showTxt` i:4070, `lockMinH` i:1262, `drawDia` i:4071, `lx` i:3852, `cx` i:3929, `st` js/resp-renal-3d.js:134, `mk3DView` i:1251, `make3D` i:1212, `vm` js/sys2.js:432, `loadMC` i:3947, `build` i:8015, `get` i:4, `stgXF` i:4011, `update` i:943, `render` i:5467, `labels` i:906, `stgWarm` i:4024, `statsHTML` i:1266 … (+53)
- **glucose** (57 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4046, `wrap3D` i:1260, `leg` i:4049, `go` i:431, `setB` i:2215, `setMech` i:4060, `showTxt` i:4070, `lockMinH` i:1262, `drawDia` i:4071, `lx` i:3852, `cx` i:3929, `st` js/resp-renal-3d.js:134, `mk3DView` i:1251, `make3D` i:1212, `vm` js/sys2.js:432, `loadMC` i:3947, `build` i:8015, `get` i:4, `stgXF` i:4011, `update` i:943, `render` i:5467, `labels` i:906, `stgWarm` i:4024, `statsHTML` i:1266 … (+60)
- **calcium** (56 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4046, `wrap3D` i:1260, `leg` i:4049, `go` i:431, `setB` i:2215, `setMech` i:4060, `showTxt` i:4070, `lockMinH` i:1262, `drawDia` i:4071, `lx` i:3852, `cx` i:3929, `st` js/resp-renal-3d.js:134, `mk3DView` i:1251, `make3D` i:1212, `vm` js/sys2.js:432, `loadMC` i:3947, `build` i:8015, `get` i:4, `stgXF` i:4011, `update` i:943, `render` i:5467, `labels` i:906, `stgWarm` i:4024, `statsHTML` i:1266 … (+57)
- **adrenal** (107 KB): `cl` js/sys2.js:110, `draw` js/blood-renal.js:100, `rcv` i:6012, `save` i:1572, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1073, `hsClot` js/blood-renal.js:19, `RFONT` i:6011, `rArrow` i:6019, `rTag` i:6021, `lines` i:4080, `col` js/sys2.js:1344, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `arr` i:1498, `inward` i:3248, `add` js/sys2.js:93, `mat` js/sys2.js:92, `sub` js/blood-renal.js:210, `lx` i:3852, `box` i:436 … (+153)
- **menst** (77 KB): `cl` js/sys2.js:110, `draw` js/blood-renal.js:100, `rcv` i:6012, `save` i:1572, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1073, `hsClot` js/blood-renal.js:19, `RFONT` i:6011, `rArrow` i:6019, `rTag` i:6021, `lines` i:4080, `col` js/sys2.js:1344, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `arr` i:1498, `inward` i:3248, `add` js/sys2.js:93, `mat` js/sys2.js:92, `sub` js/blood-renal.js:210, `lx` i:3852, `w2` i:2431 … (+109)
- **receptor** (54 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4046, `wrap3D` i:1260, `leg` i:4049, `go` i:431, `setB` i:2215, `setMech` i:4060, `showTxt` i:4070, `lockMinH` i:1262, `drawDia` i:4071, `lx` i:3852, `cx` i:3929, `st` js/resp-renal-3d.js:134, `mk3DView` i:1251, `make3D` i:1212, `vm` js/sys2.js:432, `loadMC` i:3947, `build` i:8015, `get` i:4, `stgXF` i:4011, `update` i:943, `render` i:5467, `labels` i:906, `stgWarm` i:4024, `statsHTML` i:1266 … (+52)
- **senses** (54 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4046, `wrap3D` i:1260, `leg` i:4049, `go` i:431, `setB` i:2215, `setMech` i:4060, `showTxt` i:4070, `lockMinH` i:1262, `drawDia` i:4071, `lx` i:3852, `cx` i:3929, `st` js/resp-renal-3d.js:134, `mk3DView` i:1251, `make3D` i:1212, `vm` js/sys2.js:432, `loadMC` i:3947, `build` i:8015, `get` i:4, `stgXF` i:4011, `update` i:943, `render` i:5467, `labels` i:906, `stgWarm` i:4024, `statsHTML` i:1266 … (+54)
- **reflex** (58 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4046, `wrap3D` i:1260, `leg` i:4049, `go` i:431, `setB` i:2215, `setMech` i:4060, `showTxt` i:4070, `lockMinH` i:1262, `drawDia` i:4071, `lx` i:3852, `cx` i:3929, `st` js/resp-renal-3d.js:134, `mk3DView` i:1251, `make3D` i:1212, `vm` js/sys2.js:432, `loadMC` i:3947, `build` i:8015, `get` i:4, `stgXF` i:4011, `update` i:943, `render` i:5467, `labels` i:906, `stgWarm` i:4024, `statsHTML` i:1266 … (+59)
- **ans** (55 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4046, `wrap3D` i:1260, `leg` i:4049, `go` i:431, `setB` i:2215, `setMech` i:4060, `showTxt` i:4070, `lockMinH` i:1262, `drawDia` i:4071, `lx` i:3852, `cx` i:3929, `st` js/resp-renal-3d.js:134, `mk3DView` i:1251, `make3D` i:1212, `vm` js/sys2.js:432, `loadMC` i:3947, `build` i:8015, `get` i:4, `stgXF` i:4011, `update` i:943, `render` i:5467, `labels` i:906, `stgWarm` i:4024, `statsHTML` i:1266 … (+52)
- **eeg** (55 KB): `zAddStg` js/sys2.js:441, `stageViewer` i:4046, `wrap3D` i:1260, `leg` i:4049, `go` i:431, `setB` i:2215, `setMech` i:4060, `showTxt` i:4070, `lockMinH` i:1262, `drawDia` i:4071, `lx` i:3852, `cx` i:3929, `st` js/resp-renal-3d.js:134, `mk3DView` i:1251, `make3D` i:1212, `vm` js/sys2.js:432, `loadMC` i:3947, `build` i:8015, `get` i:4, `stgXF` i:4011, `update` i:943, `render` i:5467, `labels` i:906, `stgWarm` i:4024, `statsHTML` i:1266 … (+51)

</details>

### Теми без 3D (кандидати за надграждане)

- `cardio` — Сърдечен цикъл и PV примка
- `bp` — Измерване на кръвното налягане (Коротков)
- `shock` — Шок и кръвозагуба

## Общи библиотеки

| Име | Файл:редове | Размер | Какво прави |
|---|---|---|---|
| `loadThree` | index.html:716 | 373 B | зарежда three.js r128 от cdnjs (Promise) |
| `loadMC` | index.html:3947 | 261 B | зарежда THREE.MarchingCubes (за MK.blob) |
| `make3D` | index.html:1212–1242 | 5 KB | сцена+камера+рендерер, орбита с пръст/щипване, етикети в HTML, flyTo |
| `mk3DView` | index.html:1251–1259 | 2 KB | цикъл rAF с пауза извън екрана и cleanup |
| `wrap3D` | index.html:1260 | 674 B | HTML контейнер за 3D сцена със зареждащ индикатор |
| `vcolor` | index.html:1205–1206 | 311 B | цветова скала за мембранен потенциал (−90…+30 mV) |
| `LIN` | index.html:1243 | 47 B | hex → линеен THREE.Color |
| `stripeTex` | index.html:1244–1245 | 513 B | раирана CanvasTexture |
| `lipidSlab` | index.html:1246–1250 | 761 B | опростена мембрана (InstancedMesh) |
| `MK` | index.html:3950–4004 | 8 KB | библиотека за молекулни модели: mat, bilayer, blob, helix, pool, mol, sign, arrow, along, rnd |
| `easeIO` | index.html:3948 | 44 B | плавна крива 0..1 |
| `lerp` | index.html:3949 | 23 B | линейна интерполация |
| `SVI` | index.html:4006–4008 | 868 B | SVG икони на бутоните |
| `stageViewer` | index.html:4046–4100 | 9 KB | общ визуализатор на ЕТАПИ (бутони, кръгова/списъчна диаграма, текст, статистики, 3D) |
| `STAGES` | index.html:5363 | 170 B | карта тема → STG_* конфигурация |
| `r3Attach` | js/resp-renal-3d.js:4–15 | 2 KB | слага 3D сцена на мястото на 2D платно (бутон 3D/Схема) |
| `R3` | js/resp-renal-3d.js:16–45 | 4 KB | материали и анатомични модели за раздели V–VI (std, phys, glass, glow, …) |
| `r3Body` | js/resp-renal-3d.js:120–138 | 3 KB | силует на тяло (3D) |
| `r3Thorax` | js/resp-renal-3d.js:140–171 | 4 KB | гръден кош (3D) |
| `Z` | — |  | 2D скелет за раздели VII–XII (Z.T, Z.box, Z.org …) |
| `slider` | index.html:405–414 | 547 B | плъзгач с етикет и единица |
| `statsHTML` | index.html:1266 | 145 B | плочки със стойности |
| `lockMinH` | index.html:1262–1263 | 433 B | фиксира височина на сменящ се текст |
| `ratchetH` | index.html:1265 | 394 B | блоковете със стойности само растат |
| `TESTS` | index.html:5492–5548 | 24 KB | въпроси по тема (основен обект) |
| `MOD_NAMES` | index.html:5549 | 233 B | имена на модулите |
| `EXP_OF` | index.html:5550 | 376 B | карта тема → експерименти |
| `expLists` | index.html:5987 | 356 B | същото за напредъка |
| `testCard` | index.html:5551–5552 | 287 B | рисува теста на темата |
| `experiments` | index.html:433–449 | 1 KB | рисува списък с въпроси/експерименти |
| `GL` | index.html:5367–5430 | 29 KB | речник: {t, re, d} |
| `GL_ORDER` | index.html:5432 | 77 B | речник, подреден за подчертаване |
| `linkTerms` | index.html:5434–5447 | 928 B | подчертава термините от речника в DOM |
| `BOOK` | index.html:7439–7613 | 55 KB | теория по тема: {title, adv, lead, secs[], key[]} |
| `BF` | index.html:6776–6921 | 20 KB | SVG помощници за фигурите в теорията |
| `renderBook` | index.html:8008–8032 | 4 KB | урок с табове Теория/Симулация/Тест/Речник |
| `lessonParts` | index.html:8034–8037 | 785 B | тест и речник в урока |
| `route` | index.html:8088–8108 | 2 KB | рутер по #hash → VIEWS[id] |
| `RFONT` | index.html:6011 | 75 B | шрифт за платната |
| `LOWGPU` | index.html:1204 | 181 B | флаг за слаби GPU (телефони): pixel ratio ≤1,5, по-леки липиди |
| `show3DError` | index.html:1208–1211 | 1 KB | причина + „Опитай отново“ вместо черен прозорец |
| `plot` | index.html:374–401 | 3 KB | 2D графики (оси, серии) |
| `EcgEngine` | index.html:2794–2840 | 4 KB | ЕКГ двигател |
| `Baro0` | index.html:3529–3531 | 513 B | модел на барорефлекса |
| `mkSim` | js/sys2.js:12–39 | 3 KB | ОБЩА СИМУЛАЦИЯ: mkSim(main,{sl,ev,pre,init,step,stats,note,plots,exp}) — плъзгачи, пресети, графики |
| `ZC` | js/sys2.js:11 | 135 B | цветова палитра за VII–XII (без зелено/жълто) |
| `zMat` | js/sys2.js:48–59 | 2 KB | материал за процедурни органи |
| `zTube` | js/sys2.js:61–69 | 1 KB | процедурна тръба (ГИТ, съдове) |
| `zPool` | js/sys2.js:217–223 | 2 KB | частици (InstancedMesh); 3-ти елемент в ZSH = молекулен модел |
| `ZSH` | js/sys2.js:186–188 | 1 KB | форми/етикети на частиците |
| `ZK` | js/sys2.js:224–291 | 13 KB | помощници за клетъчните сцени |
| `zCellStg` | js/sys2.js:430–434 | 1022 B | поетапна клетъчна сцена: {mem, it:[{k,kind,col,p,pdb,extra,nm}], pools} + upd(C,i,u,t,sg,R) |
| `zAddStg` | js/sys2.js:441 | 218 B | добавя поетапен 3D изглед към изгледа на тема |
| `zMuscle` | js/sys2.js:1056–1062 | 1 KB | 3D мускул с корем и сухожилия |
| `zSpindle` | js/sys2.js:1064–1068 | 786 B | мускулно вретено |
| `caFlux` | js/sys2.js:1899–1902 | 601 B | модел на калциевия баланс |
| `zRegister` | js/zreg.js:11–24 | 1 KB | регистрира тема от отделен файл: zRegister(id,{name,view,book,tests,exp,gl,stage,en,enRe}) |
| `store` | index.html:357–360 | 199 B | localStorage с префикс fizsim_ |
| `SYLLABUS` | index.html:294–354 | 5 KB | списък на разделите и темите |

### Етапи (STG_* → STAGES)

| Тема | Конфигурация | Файл:редове | Размер | Етапи |
|---|---|---|---|---|
| ghk | `STG_GHK` | index.html:4277–4342 | 12 KB | 5 |
| ap | `STG_AP` | index.html:4348–4389 | 9 KB | 7 |
| channels | `STG_CH` | index.html:4394–4455 | 11 KB | 6 |
| neuron3d | `STG_NEU` | index.html:4459–4519 | 11 KB | 6 |
| transport | `STG_TR` | index.html:4522–4650 | 25 KB | 18 |
| nka | `STG_NKA` | index.html:4653–4814 | 29 KB | 13 |
| synapse | `STG_NMJ` | index.html:4817–4925 | 19 KB | 7 |
| chemsyn | `STG_CS` | index.html:4928–5035 | 19 KB | 9 |
| elecsyn | `STG_ES` | index.html:5038–5105 | 13 KB | 6 |
| smooth | `STG_SM` | index.html:5108–5265 | 27 KB | 8 |
| starling | `STG_STAR` | index.html:5268–5361 | 18 KB | 0 |
| gimot | `STG_GIMOT` | js/sys2.js:124–149 | 7 KB | 0 |
| gisec | `STG_GISEC` | js/sys2.js:150–180 | 8 KB | 0 |

Други STG_* (подават се директно на stageViewer от изгледа): `STG_GICELL` (js/sys2.js:326–396), `STG_SMC` (js/sys2.js:398–426), `STG_ABCELL` (js/sys2.js:456–513), `STG_MITO` (js/sys2.js:548–575), `STG_THCELL` (js/sys2.js:578–616), `STG_GLUCELL` (js/sys2.js:620–683), `STG_THYCELL` (js/sys2.js:688–748), `STG_CACELL` (js/sys2.js:750–813), `STG_RECCELL` (js/sys2.js:818–855), `STG_SENSCELL` (js/sys2.js:857–900), `STG_REFCELL` (js/sys2.js:908–951), `STG_ANSCELL` (js/sys2.js:953–996), `STG_EEGCELL` (js/sys2.js:998–1032), `STG_REFARC` (js/sys2.js:1075–1134), `STG_ANSPATH` (js/sys2.js:1141–1215), `STG_IONMET` (js/sys2.js:1220–1244), `STG_FIBERS` (js/sys2.js:1248–1273), `STG_MYOCH` (js/sys2.js:1279–1308), `STG_GFILT` (js/sys2.js:1312–1349)

### 3D модели в site/m/ (зареждат се при нужда през getElementById → m/<id>.txt)

Органи: 64 файла в `site/m/`; белтъци (PDB): 101 файла в `site/m/mol/`. Формат: base64 `<II nv,nf><6f min,size>`, uint16 позиции, uint32 индекси, по желание uint8 RGB.

### Вградени 3D данни

| id | Ред | Размер |
|---|---|---|

| `window.__HB.gutglb` | js/gutdata.js | 1.1 MB |
| `window.__HB.blad` | js/bladder.js | 144 KB |

### Речник и превод

- `GL` (index.html:5367–5430) + `GL.push(…)` в js/blood-renal.js + `Z_GL.push(…)` в js/sys2.js. Запис: `{t:"Термин", re:"регулярен израз за подчертаване", d:"обяснение"}`.
- `js/en.js`: `window.__EN={"български текст":"English", …}`; ключът е нормализиран текст/innerHTML на блок. Числата се заменят с `#` (шаблонни ключове).
- `js/i18n.js`: `T(s)` превежда низ; автоматично превежда DOM (MutationObserver) и `fillText` в платната. Липсващите ключове се събират в `window.__miss`.
