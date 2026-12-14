#!/usr/bin/env node
// Еднократна миграция: взима tests/EXP/gl от site/js/sections/<id>.js (с L("бг","en"))
// и ги записва в design/topics/<id>/spec.json като questions/experiments/terms с поле `en`,
// после слага маркерите /*GEN:BEGIN*/…/*GEN:END*/ в <id>.js. След това: python3 design/tools/gen-section.py <id>
// Употреба: node design/tools/import-en.cjs <id>
const fs = require("fs"), path = require("path"), vm = require("vm");
const id = process.argv[2]; if (!id) { console.error("Употреба: node import-en.cjs <id>"); process.exit(2); }
const R = path.resolve(__dirname, "../.."), jsP = `${R}/site/js/sections/${id}.js`, spP = `${R}/design/topics/${id}/spec.json`;
let js = fs.readFileSync(jsP, "utf8");
if (js.includes("/*GEN:BEGIN*/")) { console.error("вече е мигриран"); process.exit(1); }
const a = js.indexOf("\nconst tests=["), g = js.indexOf("\nconst gl=[");
const e = js.indexOf("\n];", g) + 3;
if (a < 0 || g < 0 || e < 3) { console.error("не намирам tests/gl"); process.exit(1); }
const block = js.slice(a, e);
const ctx = { L: (bg, en) => ({ __bg: bg, __en: en }) };
vm.runInNewContext(block + "\n;this.__r={tests,EXP,gl};", ctx);
const bgOf = v => v && v.__bg !== undefined ? v.__bg : Array.isArray(v) ? v.map(bgOf) : v;
const enOf = v => v && v.__bg !== undefined ? (v.__en || v.__bg) : Array.isArray(v) ? v.map(enOf) : v;
const hasL = v => v && v.__bg !== undefined ? !!v.__en : Array.isArray(v) ? v.some(hasL) : false;
const conv = (o, enKeys) => { const r = {}, en = {}; for (const k in o) { r[k] = bgOf(o[k]); if (enKeys.includes(k) && hasL(o[k])) en[k] = enOf(o[k]); } if (Object.keys(en).length) r.en = en; return r; };
const QK = ["q", "opts", "why", "expl"], TK = ["t", "d"];
const sp = JSON.parse(fs.readFileSync(spP, "utf8"));
sp.questions = ctx.__r.tests.map(o => conv(o, QK));
sp.experiments = ctx.__r.EXP.map(o => conv(o, QK));
sp.terms = ctx.__r.gl.map(o => conv(o, TK));
fs.writeFileSync(spP, JSON.stringify(sp, null, 2) + "\n");
fs.writeFileSync(jsP, js.slice(0, a) + "\n/*GEN:BEGIN*/\n/*GEN:END*/" + js.slice(e));
console.log(`${id}: ${sp.questions.length} въпроса, ${sp.experiments.length} експеримента, ${sp.terms.length} термина → spec.json; маркерите са сложени`);
