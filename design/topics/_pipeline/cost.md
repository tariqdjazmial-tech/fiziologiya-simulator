# Разход: еднократна подготовка на пестеливия конвейер (пилот ghk)

Лимит: ≈250k. Легенда: **И** = измерено (`subagent_tokens`), **О** = оценено.

| # | Стъпка | Агент | Модел | Лимит | Токени | Бележка |
|---|---|---|---|---|---|---|
| 0 | AGENT_BRIEF.md, скилове, CLAUDE.md | главна сесия | — | 20k | О ≈15k | |
| 1 | gen-section.py + EN в spec (ghk) | simulation-engineer | Sonnet | 80k | **48 949** (И) | 15 инстр., 3 мин; 43/43 OK, QA ghk 0 грешки (ipad, phone) |
| 2 | S1.scene / S1.recipe + ghk-3d като обвивка | 3d-simulation-developer | Opus | 150k | | |
