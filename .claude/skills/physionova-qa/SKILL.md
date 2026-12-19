---
name: physionova-qa
description: Автоматична проверка на тема в PhysioNova без агенти — модел срещу spec-случаите, генератор, синтаксис, обхождане на 3D етапите с Playwright на iPad и телефон, английски превод и контактен лист за потребителя. Ползвай след промяна в sections/<id>.js или <id>-3d.js и преди публикуване.
---

# QA на тема `<id>` (0 токена за агенти)

SP = scratchpad на сесията.

1. Модел: `node design/tools/spec-test.mjs <id>` → 0 FAIL.
2. Генератор: `python3 design/tools/gen-section.py <id> --check` → актуален.
3. Синтаксис: `node --check site/js/sections/<id>*.js`.
4. Браузър (сам вдига сървър, заобикаля paywall и въведението):
   `SP=$SP/q NODE_PATH=$(npm root -g) node design/tools/qa/t_section.js <id> --dev ipad,phone`
   → `$SP/q/qa/<id>/{ipad,phone}_w3<id>_s<N>.png`, `*_page.png`, `report.json` (грешки, ms/кадър, WebGL, етапи).
   Тема, която още не е в PHYS_SECTIONS: `--sections <id>-3d,<id>`.
5. Английски: същото с `--lang en --dev ipad`; от `report.json` → `miss` махни общите за сайта низове (меню на шрифтове, заглавие на страницата) — останалите от темата трябва да са 0.
6. Контактен лист: PIL, етапите на iPad в 2 колони → PNG.
7. Чеклист с очите (по AGENT_BRIEF „Визуална самопроверка“): поза/опора, нещо виси или е отрязано, етикети на телефон, цветове ↔ легенда, без зелено/жълто (`cd site && python3 ../design/tools/qa/colorscan.py | grep <id>` — празно = чисто).
8. На потребителя — само контактния лист + ≤8 реда (грешки, слабости).
