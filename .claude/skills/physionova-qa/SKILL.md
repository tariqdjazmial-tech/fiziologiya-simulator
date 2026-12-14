---
name: physionova-qa
description: Автоматична проверка на тема в PhysioNova без агенти — модел срещу spec-случаите, обхождане на 3D етапите с Playwright, грешки в конзолата и контактен лист за преглед от потребителя. Ползвай след промяна в sections/<id>.js или <id>-3d.js и преди публикуване.
---

# QA на тема `<id>` (0 токена за агенти)

SP=/tmp/claude-0/…/scratchpad (scratchpad на сесията).

1. Модел: `node design/tools/spec-test.mjs <id>` → трябва 0 FAIL.
2. Сървър (фонов): `cd site && python3 -m http.server 8765`.
3. Обхождане: `cd design/tools/qa && SP=$SP NODE_PATH=$(npm root -g) node t_sweep.js <id>`
   → снимки в `$SP/sheets/`, грешки от конзолата в `$SP/sheets/<id>.json`.
4. Тестов режим на урока: `node t_section.js <id>` (ако е приложимо).
5. Контактен лист: `python3 sheet.py $SP <id>` → един PNG.
6. Бърз автоматичен чеклист (grep, без агент):
   - жълто/златисто: `python3 colorscan.py site/js/sections/<id>-3d.js`
   - етикети ≤5 на етап, `foc` на всеки етап, легенда от реално ползвани S1.ion/S1.prot.
7. Покажи на потребителя САМО контактния лист + списък FAIL/грешки (≤10 реда). Не оценявай „реализъм“ с Codex.

Ограничения: стъпките се въртят в кръг (спира на 10 снимки); подсцените не се обхождат.
Не снимай повече от един контактен лист на кръг.
