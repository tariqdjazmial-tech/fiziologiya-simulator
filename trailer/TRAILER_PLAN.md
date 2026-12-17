# PhysioNova — трейлър с Higgsfield Muse Video 2.0 (за преглед)

**Нищо не е генерирано. Не е похарчен нито един кредит.**

| Параметър | Стойност |
|---|---|
| Модел | `muse_video_2_0` (Meta), режим `generate` |
| Дължина / формат | 30 s, 16:9 (720p), със звук |
| Цена | 30 кредита (баланс 57.75) |
| Референции | 11 картинки от `trailer/refs/` (моделът приема до 20) |
| Език на надписите | английски, както са интрата |

## Референции (`trailer/refs/`)
Всички кадри са от най-новата версия: клон `claude/pensive-ride-icb7cd` (17.12) и одобрените интро видеа от 15.12.

| Файл | Какво показва на модела |
|---|---|
| `00_palette.png` | цветовата палитра: графит, кардио-червено, тъканно розово, слива, синьо; без зелено и жълто |
| `01_logo.jpg` | логото и финалния екран |
| `03_neurons.jpg` | неврони + AP монитор (интро „Лекарят“) |
| `09_sarcomere.jpg` | саркомер, цикъл на напречните мостове (интро „Маратон“) |
| `20_heart.jpg` | текстурирано сърце с коронарна артерия (ЕКГ — твоят еталон) |
| `21_lungs.jpg` | бели дробове (газообмен) |
| `22_kidney.jpg` | бъбрек в разрез (GFR) |
| `23_stomach.jpg` | стомах и дуоденум (моторика) |
| `24_capillary_rbc.jpg` | капиляр с еритроцити сред алвеоли |
| `25_muscle_spindle.jpg` | мускулно вретено с нервни влакна (рефлекс) |
| `26_app_screen.jpg` | екранът на приложението (газообмен с 3D бял дроб) — какво се вижда на лаптопа на студента |

## Сценарий (30 s)

| Време | Кадър | Надпис на екрана | Звук |
|---|---|---|---|
| 0–3 s | Черно. Една червена ЕКГ линия пулсира | — | един сърдечен удар |
| 3–8 s | Камерата обикаля текстурираното сърце, коронарната артерия свети | **See physiology move.** | удар, нисък бас |
| 8–12 s | Прелитане през бял дроб → в капиляр, еритроцитите се движат | Every breath. | вдишване, въздух |
| 12–16 s | Неврони, импулс пробягва по аксона, AP пик на монитора | Every impulse. | електрическо „пукане“ |
| 16–20 s | Бърз монтаж: бъбрек в разрез → стомах се свива → саркомер скъсява | Every system. | ритъмът се ускорява |
| 20–25 s | **Преход:** органите и процесите се смаляват и влитат в екрана на лаптоп → камерата се отдалечава: студент седи вечер на бюро и учи, на екрана е PhysioNova с 3D белия дроб, светлината от екрана огрява лицето на студента | 3D models · live simulations · tests | музиката се успокоява, тракане по клавиатура |
| 25–30 s | Бял стъклен екран, лого **PhysioNova** + червена ЕКГ линия | Physiology simulator for medical students | финален удар, тишина |

## Промпт (английски, за Muse 2)

```text
A 30-second cinematic trailer for "PhysioNova", a 3D physiology simulator for medical students.
Use the reference images as the exact visual style: realistic textured anatomical 3D models
on a dark graphite background, soft studio lighting, shallow depth of field, slow smooth camera moves.
Colour palette strictly from the palette image: graphite, PhysioNova red #C8102E, warm tissue pink,
deep plum, signal blue. Absolutely no green, no yellow, no gold.

Shot 1 (0-3s): black screen, a single red ECG trace pulses once.
Shot 2 (3-8s): slow orbit around a realistic beating human heart with a glowing coronary artery.
  Title text: "See physiology move."
Shot 3 (8-12s): fly through translucent lungs into a capillary; red blood cells stream past alveoli.
  Text: "Every breath."
Shot 4 (12-16s): a network of pink-white neurons; an electrical impulse races along an axon,
  an action-potential spike on a dark monitor. Text: "Every impulse."
Shot 5 (16-20s): quick cuts - a kidney cut in half, a stomach contracting, a sarcomere shortening
  as myosin heads pull actin. Text: "Every system."
Shot 6 (20-25s): transition - the heart, lungs, neurons, kidney and sarcomere shrink and fly
  into the glowing screen of a laptop. The camera pulls back to reveal a medical student sitting
  at a desk in the evening, studying. On the laptop screen is the PhysioNova app (as in the app
  screenshot reference) with a 3D lung model; the screen light falls on the student's focused face.
  Soft neutral-white desk lamp (no warm yellow light), dark graphite room, realistic, natural. Text: "3D models · live simulations · tests"
Shot 7 (25-30s): clean frosted-white screen, the "PhysioNova" logo (dark "Physio", red "Nova")
  with a red ECG line beneath. Text: "Physiology simulator for medical students".
Sound: deep cinematic heartbeat as the rhythm, airy breath, subtle electric crackles,
  building synth score, final hit then silence. No voice-over.
Style: premium medical-education trailer, realistic, not cartoonish, not AI-glossy.
```

## Идеи и варианти
1. **9:16 за TikTok/Reels**: същият сценарий, вертикално (+30 кр.). Подходящ за студенти.
2. **По-евтина проба**: първо 15 s само на сърцето → белия дроб → логото (15 кр.). Ако стилът стане, правим пълния.
3. **На български**: надписите „Виж как се движи физиологията“, „Всеки дъх“, „Всеки импулс“, „Всяка система“.
4. **Глас зад кадър** (по желание): „Stop memorizing. Start understanding.“
5. **Монтаж от истински кадри**: вместо да ги генерираме, сглобяваме петте интро видеа и записи от симулациите. Така всичко на екрана е 100% от приложението. Muse 2 може да прави `video_edit`/`video_extend` върху тях.

## Рискове
- Генерираните видео модели често объркват текста и логото. Вероятно ще е по-добре логото и надписите да се сложат след това в монтажа.
- Анатомията може да излезе „по ИИ“. Референциите намаляват този риск, но не го премахват.
