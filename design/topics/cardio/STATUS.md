# cardio: състояние (01.12.2026, преди изчистване на контекста)

## Готово (commit-нато, публикувано в артефакта v93)
- Пилотът cardio, стъпки 0–5 (spec, модел, 3D v1, проверки, публикуване). Разходът е в cost.md.
- Реалистичност: design/reference/realism/RUBRIC.md, агент 3d-realism-reviewer, design/tools/realism-review.sh (Codex с изображения).
- Органи (site/js/organs.js, ORG): бял дроб, черен дроб, бъбрек, мозък (CC BY) + разрези на сърце heart_plax (CC BY-SA) и heart_a4c (CC BY), фотограметрия UMCG. Инструменти: design/tools/organs/.
- Сърцето от ЕКГ (hglb3, makeRealHeart) НЕ се сменя (изрично желание на потребителя).
- Старите органи в симулациите са сменени с ORG (lungThorax, r3Body мозък, надбъбрек, еритропоеза). Жлъчният мехур и жлъчката вече не са зелени, панкреасът не е кремав.
- Механика на дишането: гръдният кош е махнат (не е публикувано).

## В работа (фонови агенти, след подновяване поради лимит на API)
1. 3D агентът: cardio-3d.js върху heart_plax/heart_a4c (анимация по V_lv, клапи, кръв), проверка с t_section + realism-review.sh.
2. ГОТОВО (spec-test 111/111): агентът за звука: cardio.js — тонове и шумове по design/topics/cardio/spec_sounds.json (нови параметри Rar/Vmvp/Rmvp, производни, Web Audio, фонокардиограма, 5 точки за аускултация, маневри, урок/тест/речник/EN; cases_add в spec.json → spec-test изцяло).
Ако агентите са изчезнали: файловете са на диска и в git (междинни commit-и); провери node --check, spec-test, t_section и довърши.

## След това
- Проверки (физиолог, код, дизайн, реалистичност, Codex) → ≤2 кръга → commit, push, публикуване (index.html + променените js + m/org_*; без js/config.js).
- ЕКГ: design/topics/ecg/REQUEST.md (електроди, стени на отвежданията, електрична ос с градуси).
- Codex е влязъл в контейнера; Sketchfab токенът е в средата (api.sketchfab.com).
