// Вгражда данните от design/topics/ecg/spec.json (+ английския превод) в site/js/sections/ecg.js между /*@DATA*/ и /*@END*/.
// Употреба: node design/tools/gen-ecg-data.cjs <превод.json>
const fs = require("fs"), path = require("path"), R = path.resolve(__dirname, "../..");
const spec = JSON.parse(fs.readFileSync(path.join(R, "design/topics/ecg/spec.json"), "utf8"));
const en = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], "utf8")) : {};
const presets = spec.presets.concat([
  { key: "post", label: "Заден STEMI", en: "Posterior STEMI", set: { wall: 5, ST: 0.3 }, note: "ST↑ във V7–V9; във V1–V3 огледално: ST↓ и висок R" },
  { key: "lr", label: "Разменени електроди RA↔LA", en: "RA↔LA lead reversal", set: { lr: 1 }, note: "отрицателни P и QRS в I, разменени II↔III и aVR↔aVL; гръдните са нормални" }]);
en["ST↑ във V7–V9; във V1–V3 огледално: ST↓ и висок R"] = "ST↑ in V7–V9; mirror image in V1–V3: ST↓ and tall R";
en["отрицателни P и QRS в I, разменени II↔III и aVR↔aVL; гръдните са нормални"] = "negative P and QRS in I, II↔III and aVR↔aVL swapped; chest leads are normal";
const exps = spec.experiments.map(e => Object.assign({}, e, { set: { pre: e.set.pre || (e.set.lr ? "lr" : "post") } }));
const D = { presets, walls: spec.walls, norms: spec.norms, electrodes: { limb: spec.electrodes.limb, precordial: spec.electrodes.chest.concat(spec.electrodes.extra || []) },
  questions: spec.questions, experiments: exps, terms: spec.terms, en };
const f = path.join(R, "site/js/sections/ecg.js"); let src = fs.readFileSync(f, "utf8");
src = src.replace(/\/\*@DATA\*\/[\s\S]*?\/\*@END\*\//, "/*@DATA*/" + JSON.stringify(D) + "/*@END*/");
fs.writeFileSync(f, src); console.log("ok", Object.keys(D).map(k => k + ":" + (Array.isArray(D[k]) ? D[k].length : Object.keys(D[k]).length)).join(" "));
