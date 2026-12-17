# PROJECT_MAP — PhysioNova

> Генерирано автоматично от `node tools/gen-map.mjs` на 2026-12-17. **Не редактирай на ръка** — пусни скрипта отново (`npm run map`).
> Номерата на редовете са към текущите файлове. Токените са груба оценка (UTF-8 байтове / 3,5).

## Обобщение

- Теми в SYLLABUS: **46**, готови: **46**, раздели: **12**
- index.html: 1.7 MB, 8193 реда; код ≈ 1.5 MB (≈449.7k токена); останалото са шрифтове (редове 9–12) и base64 3D данни.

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
| 7 | 8167 | `js/blood-renal.js` | 215 KB | раздели III и VI (2D модели, TESTS_*, EXP_*, речник) → Object.assign(VIEWS,…) |
| 8 | 8174 | `js/resp-renal-3d.js` | 69 KB | 3D за V и VI (R3, r3Attach) — обвива VIEWS.lungmech/gasx/respreg |
| 9 | 8175 | `js/blood-3d.js` | 107 KB | 3D за III — обвива VIEWS.hemost/hbcurve/bgroups |
| 10 | 8175 | `js/bpsim.js` | 34 KB | измерване на АН по Коротков |
| 11 | 8175 | `js/theory-cv.js` | 33 KB | допълнителна теория ССС (след sys2/figs2) |
| 12 | 8175 | `js/barostage.js` | 12 KB | поетапен барорефлекс в 3D |
| 13 | 8176 | `js/bladder.js` | 144 KB | GLB данни за пикочен мехур (window.__HB.blad) |
| 14 | 8177 | `js/sys2.js` | 675 KB | раздели VII–XII: Z (2D скелет), Z_BOOK/Z_TESTS/Z_EXP/Z_VIEWS/Z_GL → Object.assign |
| 15 | 8177 | `js/zorg.js` | 15 KB | анатомични икони за Z.org, __body, __leg |
| 16 | 8177 | `js/figs2.js` | 59 KB | заменя теоретичните фигури по aria-label |
| 17 | 8177 | `js/theory-rest.js` | 34 KB | допълнителна теория (останалите) |
| 18 | 8177 | inline |  | ЦЯЛОТО ЯДРО: SYLLABUS, библиотеки, теми I–V, TESTS, GL, BOOK, рутер |
| 19 | 8179 | `js/en.js` | 3.1 MB | речник BG→EN (window.__EN) |
| 20 | 8179 | `js/en_re.js` | 36 KB | регулярни изрази за английския речник |
| 21 | 8179 | `js/i18n.js` | 11 KB | превод на DOM и надписите в платната (T()) |
| 22 | 8179 | `js/config.js` | 293 B | публични настройки (НЕ се публикува в артефакта) |
| 23 | 8179 | `js/supabase.min.js` | 215 KB | Supabase клиент |
| 24 | 8179 | `js/sb.js` | 8 KB | профили/Supabase |
| 25 | 8179 | `js/native.js` | 5 KB | Capacitor (приложение) |
| 26 | 8179 | `js/shell.js` | 96 KB | обвивка: меню, начален екран, профил, admin, auth |
| 27 | 8179 | `js/legal.js` | 13 KB | поверителност и условия |
| 28 | 8179 | `js/atlas.js` | 122 KB | типография и SVG дефиниции |
| 29 | 8179 | `js/calm.js` | 4 KB |  |
| 30 | 8179 | `js/theme.js` | 28 KB |  |
| 31 | 8179 | `js/polish.js` | 59 KB |  |
| 32 | 8179 | `js/brutal.js` | 34 KB |  |
| 33 | 8179 | `js/chrome.js` | 37 KB |  |
| 34 | 8179 | `js/fullscreen.js` | 7 KB |  |
| 35 | 8179 | `js/fonttest.js` | 8 KB |  |
| 36 | 8179 | `js/intros.js` | 4 KB | въведения (английски) |
| 37 | 8179 | `js/introcine.js` | 9 KB |  |
| 38 | 8179 | `js/heartintro.js` | 32 KB |  |
| 39 | 8179 | `js/neurointro.js` | 56 KB |  |
| 40 | 8179 | `js/lungintro.js` | 41 KB |  |
| 41 | 8179 | `js/organs.js` | 16 KB |  |
| 42 | 8179 | `js/preload.js` | 5 KB |  |
| 43 | 8179 | `js/zreg.js` | 2 KB | zRegister — регистрация на тема от отделен файл |
| 44 | 8179 | `js/mod-menst.js` | 66 KB | модул: менструален цикъл |
| 45 | 8179 | `js/mod-adrenal.js` | 78 KB | модул: надбъбречна кора |
| 46 | 8179 | `js/mod-erythro.js` | 134 KB | модул: еритропоеза |
| 47 | 8179 | `js/mod-shock.js` | 101 KB | модул: шок |
| 48 | 8179 | `js/mobile.js` | 5 KB | телефони |
| 49 | 8179 | `js/glass.js` | 4 KB | стъклени бутони |
| 50 | 8179 | `js/search.js` | 17 KB |  |
| 51 | 8180 | `js/lab.js` | 8 KB |  |
| 52 | 8180 | `js/anketa.js` | 24 KB |  |
| 53 | 8180 | `js/sections/index.js` | 7 KB | ЗАРЕЖДАЧ: js/sections/*.js по списъка PHYS_SECTIONS, след всичко останало; zSection, SEC3D |
| 54 | 8181 | inline |  | ЦЯЛОТО ЯДРО: SYLLABUS, библиотеки, теми I–V, TESTS, GL, BOOK, рутер |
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
| 68 | (sections) | `js/sections/frogprep-ui.js` | 44 KB |  |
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
| `ghk` | Мембранен потенциал на покой (Нернст, GHK) | `viewGHK` index.html:471–510 (5 KB, ≈1.4k)<br><sub>рег.: index.html:8101 (map)</sub> | `STG_GHK` 4316–4381 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:5533–5543 | ? · index.html:461–470 `EXP_GHK` | index.html:7660–7716 |
| `ap` | Акционен потенциал (Hodgkin–Huxley) | `viewAP` index.html:562–613 (6 KB, ≈1.7k)<br><sub>рег.: index.html:8101 (map)</sub> | `STG_AP` 4387–4428 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:5544–5554 | ? · index.html:548–561 `EXP_AP` | index.html:7717–7784 |
| `neuron3d` | 3D неврон: провеждане и йонни канали | `viewNeuron3D` index.html:753–982 (28 KB, ≈8.1k)<br>+ обвивка js/sys2.js:2360 (+STG_FIBERS)<br><sub>рег.: index.html:8101 (map)</sub> | `STG_NEU` 4498–4558<br>`STG_FIBERS` js/sys2.js:1251–1276 | stageViewer (етапи), make3D, mk3DView, MK.*, R3.*, MarchingCubes | ? · index.html:5555–5563 | ? · index.html:743–752 `EXP_N3D` | index.html:7785–7802 |
| `channels` | Йонни канали отблизо: врати и градиенти | `viewChannels` index.html:997–1204 (23 KB, ≈6.7k)<br><sub>рег.: index.html:8101 (map)</sub> | `STG_CH` 4433–4494 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:5564–5574 | ? · index.html:985–996 `EXP_CH` | index.html:7803–7819 |
| `transport` | Мембранен транспорт: дифузия, преносители, помпи | `viewTransport` index.html:1305–1384 (12 KB, ≈3.5k)<br><sub>рег.: index.html:8101 (map)</sub> | `STG_TR` 4561–4689 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:1294–1304 `TESTS_TR` | ? · index.html:1288–1293 `EXP_TR` | index.html:7820–7838 |
| `nka` | Na⁺/K⁺-ATP-аза: фазите на помпата | `viewNKA` index.html:1424–1540 (23 KB, ≈6.7k)<br><sub>рег.: index.html:8101 (map)</sub> | `STG_NKA` 4692–4853 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:5941–5951 `TESTS_NKA` | ? · index.html:1414–1423 `EXP_NKA` | index.html:7839–7853 |
| `synapse` | Нервно-мускулен синапс | `viewSynapse` index.html:1560–1705 (21 KB, ≈6.3k)<br><sub>рег.: index.html:8101 (map)</sub> | `STG_NMJ` 4856–4964 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes | ? · index.html:1549–1559 `TESTS_SYN` | ? · index.html:1543–1548 `EXP_SYN` | index.html:7854–7866 |
| `chemsyn` | Химичен синапс (ЦНС): EPSP, IPSP, сумация | `viewChemSyn` index.html:2009–2140 (20 KB, ≈5.9k)<br>+ обвивка js/sys2.js:2360 (+STG_IONMET)<br><sub>рег.: index.html:8101 (map)</sub> | `STG_CS` 4967–5074<br>`STG_IONMET` js/sys2.js:1223–1247 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes | ? · index.html:1998–2008 `TESTS_CS` | ? · index.html:1991–1997 `EXP_CS` | index.html:7867–7884 |
| `elecsyn` | Електричен синапс (gap junction) | `viewElecSyn` index.html:2157–2200 (7 KB, ≈2.2k)<br><sub>рег.: index.html:8101 (map)</sub> | `STG_ES` 5077–5144 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), MK.* | ? · index.html:2149–2156 `TESTS_ES` | ? · index.html:2143–2148 `EXP_ES` | index.html:7885–7899 |

### II. Мускули

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `skeletal` | Скелетен мускул: саркомер, тетанус, дължина–сила | `viewSkeletal` index.html:1727–1847 (20 KB, ≈5.9k)<br><sub>рег.: index.html:8101 (map)</sub> | — | MK.loadMesh (PDB/органи от m/), make3D, mk3DView, R3.*, MarchingCubes | ? · index.html:1715–1726 `TESTS_SK` | ? · index.html:1708–1714 `EXP_SK` | index.html:7900–7916 |
| `xb` | Цикъл на напречните мостове: миозин, тропомиозин, ATP | `viewXB` index.html:2225–2354 (20 KB, ≈5.8k)<br><sub>рег.: index.html:8101 (map)</sub> | — | MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes | ? · index.html:2216–2224 `TESTS_XB` | ? · index.html:2211–2215 `EXP_XB` | index.html:7917–7931 |
| `smooth` | Гладък мускул: калмодулин, MLCK, латч | `viewSmooth` index.html:1866–1988 (20 KB, ≈5.8k)<br><sub>рег.: index.html:8101 (map)</sub> | `STG_SM` 5147–5304 | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, MK.*, R3.*, MarchingCubes | ? · index.html:1856–1865 `TESTS_SM` | ? · index.html:1850–1855 `EXP_SM` | index.html:7932–7951 |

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
| `heart3d` | Сърце: 3D модел и движение | `viewHeartSwitch` index.html:2521–2521 (107 B, ≈0.0k)<br><sub>рег.: index.html:8101 (map)</sub> | — | make3D, mk3DView, MarchingCubes, GLB/вградени данни | ? · index.html:2385–2393 `TESTS_HA` | ? · index.html:2379–2384 `EXP_HA.concat(EXP_HR)` | index.html:7485–7507 |
| `cardio` | Сърдечен цикъл и PV примка | `viewCardio` index.html:653–705 (7 KB, ≈2.0k)<br><sub>рег.: index.html:8101 (map)</sub> | — | THREE директно | ? · index.html:5575–5587 | ? · index.html:639–652 `EXP_CARDIO` | index.html:7508–7533 |
| `cardap` | Акционни потенциали на кардиомиоцити, автоматия | `viewCardiacAP` index.html:3084–3251 (24 KB, ≈6.9k)<br>+ обвивка js/sys2.js:2360 (+STG_MYOCH)<br><sub>рег.: index.html:8101 (map)</sub> | `STG_MYOCH` js/sys2.js:1282–1319 | stageViewer (етапи), make3D, mk3DView, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:5798–5811 `TESTS_CAP` | ? · index.html:3073–3083 `EXP_CAP` | index.html:7534–7555 |
| `ecg` | ЕКГ: 12 отвеждания, ритми и патологии | `viewECG` index.html:2909–3014 (16 KB, ≈4.6k)<br><sub>рег.: index.html:8101 (map)</sub> | — | make3D, mk3DView, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:2895–2908 `TESTS_ECG` | ? · index.html:2886–2894 `EXP_ECG` | index.html:7556–7580 |
| `hemo` | Хемодинамика: Поазьой, съпротивление, Guyton | `viewHemo` index.html:3371–3539 (28 KB, ≈8.1k)<br><sub>рег.: index.html:8101 (map)</sub> | — | make3D, mk3DView, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:5839–5852 `TESTS_HEMO` | ? · index.html:3360–3370 `EXP_HEMO` | index.html:7581–7606 |
| `bp` | Измерване на кръвното налягане (Коротков) | —<br><sub>рег.: js/bpsim.js:157 (map)</sub> | — | **няма 3D** | ? · js/bpsim.js:158 `TESTS_BP` | ? · js/bpsim.js:161 `EXP_BP` | js/bpsim.js:160 |
| `baro` | Барорефлекс и регулация на АН | `viewBaro` index.html:3602–3784 (30 KB, ≈8.9k)<br>+ обвивка js/barostage.js:32–67<br><sub>рег.: index.html:8101 (map)</sub> | — | make3D, mk3DView, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:5876–5889 `TESTS_BARO` | ? · index.html:3592–3601 `EXP_BARO` | index.html:7607–7629 |
| `starling` | Микроциркулация — сили на Starling | `viewStarling` index.html:3820–3960 (26 KB, ≈7.5k)<br><sub>рег.: index.html:8101 (map)</sub> | `STG_STAR` 5307–5400 | stageViewer (етапи), make3D, mk3DView, MK.*, R3.*, MarchingCubes | ? · index.html:5910–5923 `TESTS_STAR` | ? · index.html:3811–3819 `EXP_STAR` | index.html:7630–7657 |
| `shock` | Шок и кръвозагуба | модул `js/mod-shock.js` (101 KB, ≈29.5k)<br>`view` 350–435<br><sub>рег.: zRegister js/mod-shock.js:437</sub> | — | **няма 3D** | ? · js/mod-shock.js:301–315 | ? · js/mod-shock.js:316–321 | js/mod-shock.js:225–298 |

### V. Дишане

| id | Тема | Изглед (файл:редове, размер) | Етапи | 3D | Тест | Експ. | Теория |
|---|---|---|---|---|---|---|---|
| `lungmech` | Механика на дишането: обеми, комплайънс, спирометрия | `viewLungMech` index.html:6096–6173 (14 KB, ≈4.1k)<br>+ обвивка js/resp-renal-3d.js:174–186<br><sub>рег.: index.html:8101 (map)</sub> | в изгледа | stageViewer (етапи), MK.loadMesh (PDB/органи от m/), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:6718–6729 `TESTS_LM` | ? · index.html:6089–6095 `EXP_LM` | index.html:7954–7989 |
| `gasx` | Газообмен, V/Q и транспорт на O₂ и CO₂ | `viewGasX` index.html:6499–6585 (15 KB, ≈4.3k)<br>+ обвивка js/resp-renal-3d.js:189–242<br><sub>рег.: index.html:8101 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes | ? · index.html:6730–6744 `TESTS_GX` | ? · index.html:6491–6498 `EXP_GX` | index.html:7990–8023 |
| `respreg` | Регулация на дишането: център и хеморецептори | `viewRespReg` index.html:6614–6716 (17 KB, ≈5.1k)<br>+ обвивка js/resp-renal-3d.js:245–282<br><sub>рег.: index.html:8101 (map)</sub> | в изгледа | stageViewer (етапи), make3D, mk3DView, r3Attach, MK.*, R3.*, MarchingCubes, GLB/вградени данни | ? · index.html:6745–6756 `TESTS_RR` | ? · index.html:6607–6613 `EXP_RR` | index.html:8024–8050 |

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

- **ghk** (17 KB): `draw` js/blood-renal.js:100, `rcv` i:6052, `save` i:1591, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `hsClot` js/blood-renal.js:19, `RFONT` i:6051, `rArrow` i:6059, `rTag` i:6061, `lines` i:4109, `col` js/sys2.js:1355, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `apply` i:494, `experiments` i:437, `list` i:5506, `key` js/resp-renal-3d.js:392, `qEN` i:429, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:6016 … (+16)
- **ap** (23 KB): `draw` js/blood-renal.js:100, `rcv` i:6052, `save` i:1591, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `hsClot` js/blood-renal.js:19, `RFONT` i:6051, `rArrow` i:6059, `rTag` i:6061, `lines` i:4109, `col` js/sys2.js:1355, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `apply` i:494, `experiments` i:437, `list` i:5506, `key` js/resp-renal-3d.js:392, `qEN` i:429, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:6016 … (+23)
- **neuron3d** (88 KB): `makeCable` i:722, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `settleCable` i:741, `stepCable` i:730, `vtrap` i:525, `setMyelin` i:946, `rebuild` i:795, `apply` i:494, `draw` js/blood-renal.js:100, `rcv` i:6052, `save` i:1591, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6051, `rArrow` i:6059, `rTag` i:6061, `col` js/sys2.js:1355, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `now` i:818, `experiments` i:437, `list` i:5506 … (+95)
- **channels** (41 KB): `vtrap` i:525, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `stepM` i:1032, `rates` i:530, `settle` i:1037, `apply` i:494, `draw` js/blood-renal.js:100, `rcv` i:6052, `save` i:1591, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6051, `rArrow` i:6059, `rTag` i:6061, `col` js/sys2.js:1355, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `experiments` i:437, `list` i:5506, `key` js/resp-renal-3d.js:392, `qEN` i:429, `QLBL` i:424 … (+62)
- **transport** (37 KB): `controls` i:1318, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `get` i:4, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671, `vrKid` js/blood-renal.js:679, `vrBase` js/blood-renal.js:684, `tg` js/resp-renal-3d.js:344, `info` js/blood-renal.js:731, `setMode` i:1335, `Km` i:1338, `Vf` i:1339, `pumpRate` i:1340, `sgltJ` i:1341, `step` i:531, `rates` i:530, `vtrap` i:525, `experiments` i:437, `list` i:5506, `key` js/resp-renal-3d.js:392, `apply` i:494, `draw` js/blood-renal.js:100, `qEN` i:429 … (+41)
- **nka** (48 KB): `kDraw` i:1471, `kc0` i:1452, `get` i:4, `nkaSS` i:1390, `nkaInh` i:1397, `drawCycle` i:1456, `rr` i:1122, `cx` i:3948, `statsHTML` i:1285, `vEff` i:1453, `dS` i:3769, `K05` i:1454, `niceStep` i:406, `plot` i:374, `plotLater` i:371, `ticks` i:386, `save` i:1591, `xs` js/blood-renal.js:255, `kReset` i:1449, `setView` i:1450, `nkaCell` i:1401, `ghkJ` i:1399, `pumpJ` i:1404, `conc` i:1403, `solve` i:1405 … (+57)
- **synapse** (49 KB): `wrap3D` i:1279, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `qc` i:1582, `stepM` i:1032, `rates` i:530, `vtrap` i:525, `safetyF` i:1591, `fires` i:1591, `start` i:1594, `from` i:2449, `apply` i:494, `draw` js/blood-renal.js:100, `rcv` i:6052, `save` i:1591, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6051, `rArrow` i:6059, `rTag` i:6061, `col` js/sys2.js:1355, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136 … (+66)
- **chemsyn** (69 KB): `wrap3D` i:1279, `tgUpd` i:2024, `stepM` i:1032, `rates` i:530, `vtrap` i:525, `get` i:4, `send` i:1077, `start` i:1594, `from` i:2449, `experiments` i:437, `list` i:5506, `key` js/resp-renal-3d.js:392, `apply` i:494, `draw` js/blood-renal.js:100, `qEN` i:429, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:6016, `qWhyHTML` i:430, `pos` js/blood-renal.js:124, `qWhy` i:426, `qStgBtn` i:434, `go` i:435, `qTxt` i:425 … (+79)
- **elecsyn** (36 KB): `mk` js/blood-3d.js:177, `V3` js/resp-renal-3d.js:115, `vtrap` i:525, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `stepM` i:1032, `rates` i:530, `gEff` i:2175, `hs` i:2173, `start` i:1594, `from` i:2449, `cell` i:1488, `nkaCell` i:1401, `nkaSS` i:1390, `ghkJ` i:1399, `pumpJ` i:1404, `conc` i:1403, `solve` i:1405, `step` i:531, `experiments` i:437, `list` i:5506, `key` js/resp-renal-3d.js:392, `apply` i:494 … (+47)
- **skeletal** (47 KB): `wrap3D` i:1279, `apply` i:494, `draw` js/blood-renal.js:100, `rcv` i:6052, `save` i:1591, `par` js/blood-renal.js:88, `hsClot` js/blood-renal.js:19, `RFONT` i:6051, `rArrow` i:6059, `rTag` i:6061, `col` js/sys2.js:1355, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `experiments` i:437, `list` i:5506, `key` js/resp-renal-3d.js:392, `qEN` i:429, `get` i:4, `send` i:1077, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:6016, `qWhyHTML` i:430, `pos` js/blood-renal.js:124 … (+64)
- **xb** (47 KB): `wrap3D` i:1279, `setB` i:2234, `canAdvance` i:2236, `advance` i:2237, `experiments` i:437, `list` i:5506, `key` js/resp-renal-3d.js:392, `apply` i:494, `draw` js/blood-renal.js:100, `qEN` i:429, `get` i:4, `send` i:1077, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:6016, `qWhyHTML` i:430, `pos` js/blood-renal.js:124, `qWhy` i:426, `qStgBtn` i:434, `go` i:435, `qTxt` i:425, `add` js/sys2.js:96, `mat` js/sys2.js:95, `mark` i:443 … (+63)
- **smooth** (50 KB): `Mp` js/blood-renal.js:540, `wrap3D` i:1279, `setP` i:1878, `experiments` i:437, `list` i:5506, `key` js/resp-renal-3d.js:392, `apply` i:494, `draw` js/blood-renal.js:100, `qEN` i:429, `get` i:4, `send` i:1077, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:6016, `qWhyHTML` i:430, `pos` js/blood-renal.js:124, `qWhy` i:426, `qStgBtn` i:434, `go` i:435, `qTxt` i:425, `add` js/sys2.js:96, `mat` js/sys2.js:95, `mark` i:443, `updateProgress` i:8112 … (+72)
- **hemost** (58 KB): `add` js/sys2.js:96, `mat` js/sys2.js:95, `liverMaterial` i:6429, `LIN` i:1259, `zMat` js/sys2.js:51, `lab` js/blood-3d.js:128, `V3` js/resp-renal-3d.js:115, `chk` js/blood-renal.js:85, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `hsInit` js/blood-renal.js:2, `hsStep` js/blood-renal.js:17, `hsDer` js/blood-renal.js:3, `hsClot` js/blood-renal.js:19, `refRun` js/blood-renal.js:90, `restart` js/blood-renal.js:91, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `sim` js/sys2.js:441, `par` js/blood-renal.js:88 … (+65)
- **hbcurve** (51 KB): `setTy` js/blood-renal.js:204, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `ty` i:1804, `typ` i:1742, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `drawMol` js/blood-renal.js:213, `rcv` i:6052, `hbCalc` js/blood-renal.js:176, `cap` i:2252, `Sx` js/blood-renal.js:216, `save` i:1591, `RFONT` i:6051, `cx` i:3948, `rTag` i:6061, `lines` i:4109, `bound` js/blood-renal.js:223, `plots` js/blood-renal.js:254, `plot` i:374, `plotLater` i:371, `niceStep` i:406 … (+50)
- **bgroups** (59 KB): `opt` js/blood-renal.js:310, `now` i:818, `bgAnt` js/blood-renal.js:269, `bgAbs` js/blood-renal.js:270, `pos` js/blood-renal.js:124, `cells` js/blood-3d.js:67, `mkWells` js/blood-renal.js:317, `showGrp` js/blood-renal.js:321, `setGrp` js/blood-renal.js:322, `add` js/sys2.js:96, `mat` js/sys2.js:95, `liverMaterial` i:6429, `LIN` i:1259, `zMat` js/sys2.js:51, `drawCard` js/blood-renal.js:326, `rcv` i:6052, `save` i:1591, `RFONT` i:6051, `trans` js/blood-renal.js:339, `bgCompat` js/blood-renal.js:271, `rec` js/resp-renal-3d.js:78, `abo` js/blood-renal.js:273, `nm` js/blood-3d.js:142, `rr` i:1122, `drawTrans` js/blood-renal.js:346 … (+53)
- **erythro** (104 KB): `cl` js/sys2.js:113, `PaO2` i:6466, `gxPofC` i:6459, `gxC` i:6458, `gxS` i:6457, `draw` js/blood-renal.js:100, `rcv` i:6052, `save` i:1591, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1077, `hsClot` js/blood-renal.js:19, `RFONT` i:6051, `rArrow` i:6059, `rTag` i:6061, `lines` i:4109, `col` js/sys2.js:1355, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `arr` i:1517, `inward` i:3267, `add` js/sys2.js:96 … (+166)
- **heart3d** (73 KB): `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `viewHeartReal` i:2530, `heartModelBar` i:2522, `wrap3D` i:1279, `bindHeartBar` i:2523, `runHeart` i:617, `elastanceShape` i:616, `EDV` i:634, `setAv` i:2546, `experiments` i:437, `list` i:5506, `key` js/resp-renal-3d.js:392, `apply` i:494, `qEN` i:429, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `qWhyHTML` i:430, `pos` js/blood-renal.js:124, `qStgBtn` i:434, `qTxt` i:425, `add` js/sys2.js:96 … (+55)
- **cardio** (22 KB): `draw` js/blood-renal.js:100, `rcv` i:6052, `save` i:1591, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `hsClot` js/blood-renal.js:19, `RFONT` i:6051, `rArrow` i:6059, `rTag` i:6061, `lines` i:4109, `col` js/sys2.js:1355, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `apply` i:494, `experiments` i:437, `list` i:5506, `key` js/resp-renal-3d.js:392, `qEN` i:429, `QLBL` i:424, `qExpl` i:427, `qOrder` i:428, `keys` i:6016 … (+22)
- **cardap** (109 KB): `wrap3D` i:1279, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `statsHTML` i:1285, `plot` i:374, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `sym` i:3117, `vag` i:3719, `addNerve` i:3712, `pts` js/sys2.js:1070, `tube` i:3674, `nerveM` i:3711, `add` js/sys2.js:96, `key` js/resp-renal-3d.js:392, `mkVag` i:3717, `c1` i:3485, `mk3DView` i:1267, `now` i:818, `dispose` i:979, `loadThree` i:720, `loadMC` i:3966, `show3DError` i:1212 … (+142)
- **ecg** (71 KB): `wrap3D` i:1279, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `EcgEngine` i:2813, `rr` i:1122, `enoise` i:2812, `ehash` i:2811, `add` js/sys2.js:96, `mat` js/sys2.js:95, `egk` i:2773, `QT` i:2816, `tp` js/blood-3d.js:80, `sstep` i:2580, `ecgLeads` i:2771, `vec` i:2987, `qt` i:2844, `ax` i:2577, `sub` js/blood-renal.js:210, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671 … (+92)
- **hemo** (79 KB): `wrap3D` i:1279, `pUpd` i:3403, `poiseuille` i:3326, `hemoEta` i:3325, `get` i:4, `send` i:1077, `statsHTML` i:1285, `drawQR` i:3408, `plot` i:374, `ymax` i:3409, `xs` js/blood-renal.js:255, `gUpd` i:3429, `guytonCurves` i:3331, `Pms` i:3430, `VR` i:3332, `CO` i:3333, `tprF` i:3427, `cUpd` i:3416, `runHeart` i:617, `sh` js/resp-renal-3d.js:227, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `experiments` i:437, `list` i:5506 … (+79)
- **bp** (0 B): 
- **baro** (74 KB): `wrap3D` i:1279, `Baro0` i:3548, `baroStep` i:3551, `BARO_CO` i:3547, `setTog` i:3621, `info` js/blood-renal.js:731, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `get` i:4, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671, `vrKid` js/blood-renal.js:679, `vrBase` js/blood-renal.js:684, `tg` js/resp-renal-3d.js:344, `mark` i:443, `qWhyHTML` i:430, `pos` js/blood-renal.js:124, `QLBL` i:424, `qWhy` i:426, `qStgBtn` i:434, `go` i:435, `ev` i:3623, `experiments` i:437, `list` i:5506 … (+99)
- **starling** (59 KB): `wrap3D` i:1279, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `slStep` i:3793, `slForces` i:3790, `slPif` i:3788, `slLymph` i:3789, `Pif` i:3791, `sig` i:4041, `p0` i:3843, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671, `vrKid` js/blood-renal.js:679, `vrBase` js/blood-renal.js:684 … (+97)
- **shock** (103 KB): `cl` js/sys2.js:113, `VR` i:3332, `CO` i:3333, `PP` i:3919, `drink` js/resp-renal-3d.js:448, `stream` i:5051, `arr` i:1517, `inward` i:3267, `col` js/sys2.js:1355, `lx` i:3871, `def` i:1912, `ex` js/resp-renal-3d.js:381, `draw` js/blood-renal.js:100, `rcv` i:6052, `save` i:1591, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1077, `hsClot` js/blood-renal.js:19, `RFONT` i:6051, `rArrow` i:6059, `rTag` i:6061, `lines` i:4109 … (+157)
- **lungmech** (116 KB): `wrap3D` i:1279, `lmDerive` i:6084, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1077, `statsSp` i:6151, `statsHTML` i:1285, `drawFV` i:6149, `plot` i:374, `xs` js/blood-renal.js:255, `spReset` i:6133, `setPre` js/sys2.js:28, `upd` js/sys2.js:26, `stats` js/sys2.js:25, `drawSp` i:6140, `rcv` i:6052, `RFONT` i:6051, `save` i:1591, `br` i:6894, `ln` i:6826, `bx` i:4301, `drawPV` i:6153, `pr` js/sys2.js:1060 … (+144)
- **gasx** (51 KB): `recalc` i:6532, `gxSolve` i:6461, `gxP50` i:6456, `Ca` js/blood-renal.js:260, `gxS` i:6457, `gxC` i:6458, `gxPofC` i:6459, `PACO2` i:6462, `PaO2` i:6466, `prof` i:1622, `tt` js/sys2.js:1063, `CO` i:3333, `statsHTML` i:1285, `plot` i:374, `plotLater` i:371, `niceStep` i:406, `ticks` i:386, `save` i:1591, `xs` js/blood-renal.js:255, `drawVQ` i:6542, `rcv` i:6052, `RFONT` i:6051, `gxUnit` i:6469, `dot` i:6547, `vqOf` i:6527 … (+65)
- **respreg** (98 KB): `lab` js/blood-3d.js:128, `V3` js/resp-renal-3d.js:115, `chk` js/blood-renal.js:85, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `model` i:6650, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `drives` i:6643, `cen` i:2430, `PaO2` i:6466, `gxPofC` i:6459, `pattern` i:6658, `steadyAt` i:6649, `breath` i:6659, `reset` js/blood-renal.js:730, `vrInit` js/blood-renal.js:670, `opts` js/blood-renal.js:729, `vrStep` js/blood-renal.js:685, `vrDer` js/blood-renal.js:671, `vrKid` js/blood-renal.js:679, `vrBase` js/blood-renal.js:684 … (+152)
- **gfr** (109 KB): `upd` js/sys2.js:26, `stats` js/sys2.js:25, `statsHTML` i:1285, `plot` i:374, `piLP` js/blood-renal.js:399, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `gfrSolve` js/blood-renal.js:412, `gfrCore` js/blood-renal.js:406, `prot` js/resp-renal-3d.js:322, `pb` js/blood-renal.js:409, `gfrFilt` js/blood-renal.js:403, `prof` i:1622, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `setPre` js/sys2.js:28, `clUpd` js/blood-renal.js:488, `clCalc` js/blood-renal.js:440, `FL` js/resp-renal-3d.js:321, `ym` js/blood-renal.js:491, `xs` js/blood-renal.js:255, `setSub` js/blood-renal.js:486 … (+117)
- **tubule** (86 KB): `upd` js/sys2.js:26, `stats` js/sys2.js:25, `statsHTML` i:1285, `plot` i:374, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `tubCalc` js/blood-renal.js:538, `vr` js/sys2.js:2243, `cl` js/sys2.js:113, `Mp` js/blood-renal.js:540, `Sx` js/blood-renal.js:216, `UNa` js/blood-renal.js:545, `TUB_N` js/blood-renal.js:549, `setPre` js/sys2.js:28, `addP` js/blood-renal.js:618, `wig` js/blood-renal.js:619, `lin` js/blood-renal.js:621, `osmAt` js/blood-renal.js:625, `dep` js/resp-renal-3d.js:393, `rgb` js/sys2.js:1055, `showSeg` js/blood-renal.js:616, `draw` js/blood-renal.js:100, `rcv` i:6052 … (+94)
- **volreg** (88 KB): `vrBase` js/blood-renal.js:684, `vrInit` js/blood-renal.js:670, `vrDer` js/blood-renal.js:671, `Na` i:4371, `ADHt` js/blood-renal.js:673, `rent` js/blood-renal.js:675, `aldt` js/blood-renal.js:676, `anpt` js/blood-renal.js:677, `vrKid` js/blood-renal.js:679, `tubCalc` js/blood-renal.js:538, `UNa` js/blood-renal.js:545, `Sx` js/blood-renal.js:216, `get` i:4, `send` i:1077, `dir` js/resp-renal-3d.js:80, `rnd` i:867, `opts` js/blood-renal.js:729, `vrStep` js/blood-renal.js:685, `tg` js/resp-renal-3d.js:344, `info` js/blood-renal.js:731, `reset` js/blood-renal.js:730, `sim` js/sys2.js:441, `draw` js/blood-renal.js:100, `rcv` i:6052, `save` i:1591 … (+101)
- **acidbase** (60 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4075, `wrap3D` i:1279, `leg` i:4078, `go` i:435, `setB` i:2234, `setMech` i:4089, `showTxt` i:4099, `lockMinH` i:1281, `drawDia` i:4100, `lx` i:3871, `cx` i:3948, `st` js/resp-renal-3d.js:134, `mk3DView` i:1267, `make3D` i:1216, `vm` js/sys2.js:435, `loadMC` i:3966, `build` i:8060, `get` i:4, `stgXF` i:4040, `update` i:947, `render` i:5507, `labels` i:910, `stgWarm` i:4053, `statsHTML` i:1285 … (+60)
- **gimot** (74 KB): `stageViewer` i:4075, `wrap3D` i:1279, `leg` i:4078, `go` i:435, `setB` i:2234, `setMech` i:4089, `showTxt` i:4099, `drawDia` i:4100, `lockMinH` i:1281, `run` js/blood-renal.js:208, `lx` i:3871, `cx` i:3948, `st` js/resp-renal-3d.js:134, `mk3DView` i:1267, `now` i:818, `dispose` i:979, `loadThree` i:720, `loadMC` i:3966, `show3DError` i:1212, `loop` i:817, `make3D` i:1216, `cv` js/sys2.js:37, `add` js/sys2.js:96, `get` i:4, `up` i:853 … (+78)
- **gisec** (83 KB): `stageViewer` i:4075, `wrap3D` i:1279, `leg` i:4078, `go` i:435, `setB` i:2234, `setMech` i:4089, `showTxt` i:4099, `drawDia` i:4100, `lockMinH` i:1281, `run` js/blood-renal.js:208, `lx` i:3871, `cx` i:3948, `st` js/resp-renal-3d.js:134, `mk3DView` i:1267, `now` i:818, `dispose` i:979, `loadThree` i:720, `loadMC` i:3966, `show3DError` i:1212, `loop` i:817, `make3D` i:1216, `cv` js/sys2.js:37, `add` js/sys2.js:96, `get` i:4, `up` i:853 … (+80)
- **energy** (60 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4075, `wrap3D` i:1279, `leg` i:4078, `go` i:435, `setB` i:2234, `setMech` i:4089, `showTxt` i:4099, `lockMinH` i:1281, `drawDia` i:4100, `lx` i:3871, `cx` i:3948, `st` js/resp-renal-3d.js:134, `mk3DView` i:1267, `make3D` i:1216, `vm` js/sys2.js:435, `loadMC` i:3966, `build` i:8060, `get` i:4, `stgXF` i:4040, `update` i:947, `render` i:5507, `labels` i:910, `stgWarm` i:4053, `statsHTML` i:1285 … (+62)
- **thermo** (62 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4075, `wrap3D` i:1279, `leg` i:4078, `go` i:435, `setB` i:2234, `setMech` i:4089, `showTxt` i:4099, `lockMinH` i:1281, `drawDia` i:4100, `lx` i:3871, `cx` i:3948, `st` js/resp-renal-3d.js:134, `mk3DView` i:1267, `make3D` i:1216, `vm` js/sys2.js:435, `loadMC` i:3966, `build` i:8060, `get` i:4, `stgXF` i:4040, `update` i:947, `render` i:5507, `labels` i:910, `stgWarm` i:4053, `statsHTML` i:1285 … (+68)
- **hpaxis** (59 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4075, `wrap3D` i:1279, `leg` i:4078, `go` i:435, `setB` i:2234, `setMech` i:4089, `showTxt` i:4099, `lockMinH` i:1281, `drawDia` i:4100, `lx` i:3871, `cx` i:3948, `st` js/resp-renal-3d.js:134, `mk3DView` i:1267, `make3D` i:1216, `vm` js/sys2.js:435, `loadMC` i:3966, `build` i:8060, `get` i:4, `stgXF` i:4040, `update` i:947, `render` i:5507, `labels` i:910, `stgWarm` i:4053, `statsHTML` i:1285 … (+53)
- **glucose** (60 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4075, `wrap3D` i:1279, `leg` i:4078, `go` i:435, `setB` i:2234, `setMech` i:4089, `showTxt` i:4099, `lockMinH` i:1281, `drawDia` i:4100, `lx` i:3871, `cx` i:3948, `st` js/resp-renal-3d.js:134, `mk3DView` i:1267, `make3D` i:1216, `vm` js/sys2.js:435, `loadMC` i:3966, `build` i:8060, `get` i:4, `stgXF` i:4040, `update` i:947, `render` i:5507, `labels` i:910, `stgWarm` i:4053, `statsHTML` i:1285 … (+60)
- **calcium** (60 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4075, `wrap3D` i:1279, `leg` i:4078, `go` i:435, `setB` i:2234, `setMech` i:4089, `showTxt` i:4099, `lockMinH` i:1281, `drawDia` i:4100, `lx` i:3871, `cx` i:3948, `st` js/resp-renal-3d.js:134, `mk3DView` i:1267, `make3D` i:1216, `vm` js/sys2.js:435, `loadMC` i:3966, `build` i:8060, `get` i:4, `stgXF` i:4040, `update` i:947, `render` i:5507, `labels` i:910, `stgWarm` i:4053, `statsHTML` i:1285 … (+57)
- **adrenal** (110 KB): `cl` js/sys2.js:113, `draw` js/blood-renal.js:100, `rcv` i:6052, `save` i:1591, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1077, `hsClot` js/blood-renal.js:19, `RFONT` i:6051, `rArrow` i:6059, `rTag` i:6061, `lines` i:4109, `col` js/sys2.js:1355, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `arr` i:1517, `inward` i:3267, `add` js/sys2.js:96, `mat` js/sys2.js:95, `sub` js/blood-renal.js:210, `lx` i:3871, `box` i:440 … (+154)
- **menst** (81 KB): `cl` js/sys2.js:113, `draw` js/blood-renal.js:100, `rcv` i:6052, `save` i:1591, `par` js/blood-renal.js:88, `HS_N` js/blood-renal.js:1, `hid` js/blood-renal.js:87, `get` i:4, `send` i:1077, `hsClot` js/blood-renal.js:19, `RFONT` i:6051, `rArrow` i:6059, `rTag` i:6061, `lines` i:4109, `col` js/sys2.js:1355, `ph` js/blood-renal.js:215, `lnk` js/blood-renal.js:125, `inh` js/blood-renal.js:136, `arr` i:1517, `inward` i:3267, `add` js/sys2.js:96, `mat` js/sys2.js:95, `sub` js/blood-renal.js:210, `lx` i:3871, `w2` i:2450 … (+110)
- **receptor** (58 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4075, `wrap3D` i:1279, `leg` i:4078, `go` i:435, `setB` i:2234, `setMech` i:4089, `showTxt` i:4099, `lockMinH` i:1281, `drawDia` i:4100, `lx` i:3871, `cx` i:3948, `st` js/resp-renal-3d.js:134, `mk3DView` i:1267, `make3D` i:1216, `vm` js/sys2.js:435, `loadMC` i:3966, `build` i:8060, `get` i:4, `stgXF` i:4040, `update` i:947, `render` i:5507, `labels` i:910, `stgWarm` i:4053, `statsHTML` i:1285 … (+52)
- **senses** (58 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4075, `wrap3D` i:1279, `leg` i:4078, `go` i:435, `setB` i:2234, `setMech` i:4089, `showTxt` i:4099, `lockMinH` i:1281, `drawDia` i:4100, `lx` i:3871, `cx` i:3948, `st` js/resp-renal-3d.js:134, `mk3DView` i:1267, `make3D` i:1216, `vm` js/sys2.js:435, `loadMC` i:3966, `build` i:8060, `get` i:4, `stgXF` i:4040, `update` i:947, `render` i:5507, `labels` i:910, `stgWarm` i:4053, `statsHTML` i:1285 … (+54)
- **reflex** (61 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4075, `wrap3D` i:1279, `leg` i:4078, `go` i:435, `setB` i:2234, `setMech` i:4089, `showTxt` i:4099, `lockMinH` i:1281, `drawDia` i:4100, `lx` i:3871, `cx` i:3948, `st` js/resp-renal-3d.js:134, `mk3DView` i:1267, `make3D` i:1216, `vm` js/sys2.js:435, `loadMC` i:3966, `build` i:8060, `get` i:4, `stgXF` i:4040, `update` i:947, `render` i:5507, `labels` i:910, `stgWarm` i:4053, `statsHTML` i:1285 … (+59)
- **ans** (58 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4075, `wrap3D` i:1279, `leg` i:4078, `go` i:435, `setB` i:2234, `setMech` i:4089, `showTxt` i:4099, `lockMinH` i:1281, `drawDia` i:4100, `lx` i:3871, `cx` i:3948, `st` js/resp-renal-3d.js:134, `mk3DView` i:1267, `make3D` i:1216, `vm` js/sys2.js:435, `loadMC` i:3966, `build` i:8060, `get` i:4, `stgXF` i:4040, `update` i:947, `render` i:5507, `labels` i:910, `stgWarm` i:4053, `statsHTML` i:1285 … (+52)
- **eeg** (58 KB): `zAddStg` js/sys2.js:444, `stageViewer` i:4075, `wrap3D` i:1279, `leg` i:4078, `go` i:435, `setB` i:2234, `setMech` i:4089, `showTxt` i:4099, `lockMinH` i:1281, `drawDia` i:4100, `lx` i:3871, `cx` i:3948, `st` js/resp-renal-3d.js:134, `mk3DView` i:1267, `make3D` i:1216, `vm` js/sys2.js:435, `loadMC` i:3966, `build` i:8060, `get` i:4, `stgXF` i:4040, `update` i:947, `render` i:5507, `labels` i:910, `stgWarm` i:4053, `statsHTML` i:1285 … (+51)

</details>

### Теми без 3D (кандидати за надграждане)

- `cardio` — Сърдечен цикъл и PV примка
- `bp` — Измерване на кръвното налягане (Коротков)
- `shock` — Шок и кръвозагуба

## Общи библиотеки

| Име | Файл:редове | Размер | Какво прави |
|---|---|---|---|
| `loadThree` | index.html:720 | 373 B | зарежда three.js r128 от cdnjs (Promise) |
| `loadMC` | index.html:3966 | 261 B | зарежда THREE.MarchingCubes (за MK.blob) |
| `make3D` | index.html:1216–1258 | 7 KB | сцена+камера+рендерер, орбита с пръст/щипване, етикети в HTML, flyTo |
| `mk3DView` | index.html:1267–1278 | 3 KB | цикъл rAF с пауза извън екрана и cleanup |
| `wrap3D` | index.html:1279 | 674 B | HTML контейнер за 3D сцена със зареждащ индикатор |
| `vcolor` | index.html:1209–1210 | 311 B | цветова скала за мембранен потенциал (−90…+30 mV) |
| `LIN` | index.html:1259 | 47 B | hex → линеен THREE.Color |
| `stripeTex` | index.html:1260–1261 | 513 B | раирана CanvasTexture |
| `lipidSlab` | index.html:1262–1266 | 761 B | опростена мембрана (InstancedMesh) |
| `MK` | index.html:3969–4033 | 9 KB | библиотека за молекулни модели: mat, bilayer, blob, helix, pool, mol, sign, arrow, along, rnd |
| `easeIO` | index.html:3967 | 44 B | плавна крива 0..1 |
| `lerp` | index.html:3968 | 23 B | линейна интерполация |
| `SVI` | index.html:4035–4037 | 868 B | SVG икони на бутоните |
| `stageViewer` | index.html:4075–4129 | 9 KB | общ визуализатор на ЕТАПИ (бутони, кръгова/списъчна диаграма, текст, статистики, 3D) |
| `STAGES` | index.html:5402 | 170 B | карта тема → STG_* конфигурация |
| `r3Attach` | js/resp-renal-3d.js:4–15 | 2 KB | слага 3D сцена на мястото на 2D платно (бутон 3D/Схема) |
| `R3` | js/resp-renal-3d.js:16–45 | 4 KB | материали и анатомични модели за раздели V–VI (std, phys, glass, glow, …) |
| `r3Body` | js/resp-renal-3d.js:120–138 | 3 KB | силует на тяло (3D) |
| `r3Thorax` | js/resp-renal-3d.js:140–171 | 4 KB | гръден кош (3D) |
| `Z` | — |  | 2D скелет за раздели VII–XII (Z.T, Z.box, Z.org …) |
| `slider` | index.html:409–418 | 547 B | плъзгач с етикет и единица |
| `statsHTML` | index.html:1285 | 145 B | плочки със стойности |
| `lockMinH` | index.html:1281–1282 | 433 B | фиксира височина на сменящ се текст |
| `ratchetH` | index.html:1284 | 394 B | блоковете със стойности само растат |
| `TESTS` | index.html:5532–5588 | 24 KB | въпроси по тема (основен обект) |
| `MOD_NAMES` | index.html:5589 | 233 B | имена на модулите |
| `EXP_OF` | index.html:5590 | 376 B | карта тема → експерименти |
| `expLists` | index.html:6027 | 356 B | същото за напредъка |
| `testCard` | index.html:5591–5592 | 287 B | рисува теста на темата |
| `experiments` | index.html:437–453 | 1 KB | рисува списък с въпроси/експерименти |
| `GL` | index.html:5406–5469 | 29 KB | речник: {t, re, d} |
| `GL_ORDER` | index.html:5471 | 77 B | речник, подреден за подчертаване |
| `linkTerms` | index.html:5473–5487 | 1 KB | подчертава термините от речника в DOM |
| `BOOK` | index.html:7484–7658 | 55 KB | теория по тема: {title, adv, lead, secs[], key[]} |
| `BF` | index.html:6821–6966 | 20 KB | SVG помощници за фигурите в теорията |
| `renderBook` | index.html:8053–8077 | 4 KB | урок с табове Теория/Симулация/Тест/Речник |
| `lessonParts` | index.html:8079–8082 | 785 B | тест и речник в урока |
| `route` | index.html:8133–8153 | 2 KB | рутер по #hash → VIEWS[id] |
| `RFONT` | index.html:6051 | 75 B | шрифт за платната |
| `LOWGPU` | index.html:1208 | 181 B | флаг за слаби GPU (телефони): pixel ratio ≤1,5, по-леки липиди |
| `show3DError` | index.html:1212–1215 | 1 KB | причина + „Опитай отново“ вместо черен прозорец |
| `plot` | index.html:374–405 | 3 KB | 2D графики (оси, серии) |
| `EcgEngine` | index.html:2813–2859 | 4 KB | ЕКГ двигател |
| `Baro0` | index.html:3548–3550 | 513 B | модел на барорефлекса |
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
| `store` | index.html:357–360 | 199 B | localStorage с префикс fizsim_ |
| `SYLLABUS` | index.html:294–354 | 5 KB | списък на разделите и темите |

### Етапи (STG_* → STAGES)

| Тема | Конфигурация | Файл:редове | Размер | Етапи |
|---|---|---|---|---|
| ghk | `STG_GHK` | index.html:4316–4381 | 12 KB | 5 |
| ap | `STG_AP` | index.html:4387–4428 | 9 KB | 7 |
| channels | `STG_CH` | index.html:4433–4494 | 11 KB | 6 |
| neuron3d | `STG_NEU` | index.html:4498–4558 | 11 KB | 6 |
| transport | `STG_TR` | index.html:4561–4689 | 25 KB | 18 |
| nka | `STG_NKA` | index.html:4692–4853 | 29 KB | 13 |
| synapse | `STG_NMJ` | index.html:4856–4964 | 19 KB | 7 |
| chemsyn | `STG_CS` | index.html:4967–5074 | 19 KB | 9 |
| elecsyn | `STG_ES` | index.html:5077–5144 | 13 KB | 6 |
| smooth | `STG_SM` | index.html:5147–5304 | 27 KB | 8 |
| starling | `STG_STAR` | index.html:5307–5400 | 18 KB | 7 |
| gimot | `STG_GIMOT` | js/sys2.js:127–152 | 7 KB | 7 |
| gisec | `STG_GISEC` | js/sys2.js:153–183 | 8 KB | 6 |

Други STG_* (подават се директно на stageViewer от изгледа): `STG_GICELL` (js/sys2.js:329–399), `STG_SMC` (js/sys2.js:401–429), `STG_ABCELL` (js/sys2.js:459–516), `STG_MITO` (js/sys2.js:551–578), `STG_THCELL` (js/sys2.js:581–619), `STG_GLUCELL` (js/sys2.js:623–686), `STG_THYCELL` (js/sys2.js:691–751), `STG_CACELL` (js/sys2.js:753–816), `STG_RECCELL` (js/sys2.js:821–858), `STG_SENSCELL` (js/sys2.js:860–903), `STG_REFCELL` (js/sys2.js:911–954), `STG_ANSCELL` (js/sys2.js:956–999), `STG_EEGCELL` (js/sys2.js:1001–1035), `STG_REFARC` (js/sys2.js:1078–1137), `STG_ANSPATH` (js/sys2.js:1144–1218), `STG_IONMET` (js/sys2.js:1223–1247), `STG_FIBERS` (js/sys2.js:1251–1276), `STG_MYOCH` (js/sys2.js:1282–1319), `STG_GFILT` (js/sys2.js:1323–1360)

### 3D модели в site/m/ (зареждат се при нужда през getElementById → m/<id>.txt)

Органи: 74 файла в `site/m/`; белтъци (PDB): 125 файла в `site/m/mol/`. Формат: base64 `<II nv,nf><6f min,size>`, uint16 позиции, uint32 индекси, по желание uint8 RGB.

### Вградени 3D данни

| id | Ред | Размер |
|---|---|---|

| `window.__HB.gutglb` | js/gutdata.js | 1.1 MB |
| `window.__HB.blad` | js/bladder.js | 144 KB |

### Речник и превод

- `GL` (index.html:5406–5469) + `GL.push(…)` в js/blood-renal.js + `Z_GL.push(…)` в js/sys2.js. Запис: `{t:"Термин", re:"регулярен израз за подчертаване", d:"обяснение"}`.
- `js/en.js`: `window.__EN={"български текст":"English", …}`; ключът е нормализиран текст/innerHTML на блок. Числата се заменят с `#` (шаблонни ключове).
- `js/i18n.js`: `T(s)` превежда низ; автоматично превежда DOM (MutationObserver) и `fillText` в платната. Липсващите ключове се събират в `window.__miss`.
