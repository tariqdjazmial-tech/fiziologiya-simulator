// Проверка на модела spinalfrog (без браузър):  node design/tools/qa/spinalfrog.test.mjs
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(root, "site/js/sections/spinalfrog.js"), "utf8"), ctx);
const M = ctx.window.__M.spinalfrog;
function run(o) {                       // една пълна серия; връща числата ѝ
  const p = Object.assign(M.params0(), o); let s = M.init(p); const T = 0.4 + M.derived(s, p).period - 0.01;
  let mx = { Fi: 0, Fc: 0, Ff: 0, E: 0, vE: 0, vF: -99 }, lo = 0;
  while (s.t < T) { s = M.step(s, p, 0.004); const d = M.derived(s, p); for (const k of ["Fi", "Fc", "Ff", "E"]) mx[k] = Math.max(mx[k], s[k]); mx.vF = Math.max(mx.vF, d.vF); lo = Math.min(lo, d.vE + 70);
    for (const k of ["c", "Fi", "Fc", "Ff", "E"]) if (!Number.isFinite(s[k]) || s[k] < -1e-9) throw new Error("bad state " + k); }
  return { rt: s.rt, ext: s.ext, n: s.nThr, mx, ipsp: lo, end: s };
}
let fail = 0; const ok = (name, cond, info) => { console.log((cond ? "PASS " : "FAIL ") + name + (info ? "  [" + info + "]" : "")); if (!cond) fail++; };
let r;
r = run({});                                   ok("контрола 1,2 V · 10 Hz: местен рефлекс", r.ext === 1 && r.rt > 100 && r.rt < 400, `rt=${r.rt.toFixed(0)} ms n=${r.n}`);
ok("прагът се стига със сумация (≥2 импулса)", r.n >= 2 && r.n <= 5, "n=" + r.n);
ok("екстензорният мотоневрон е хиперполяризиран (ТПСП)", r.ipsp < -2 && r.ipsp >= -8.01, r.ipsp.toFixed(1) + " mV");
r = run({ n: 1 });                             ok("единичен стимул 1,2 V: без рефлекс", r.ext === 0 && Number.isNaN(r.rt), "vF max " + r.mx.vF.toFixed(1));
r = run({ V: 0.8 });                           ok("0,8 V · 10 Hz: подпрагово", r.ext === 0);
r = run({ V: 0.8, f: 25 });                    ok("0,8 V · 25 Hz: времева сумация → рефлекс", r.ext >= 1, `rt=${r.rt.toFixed(0)}`);
r = run({ V: 0.8, site: 1 });                  ok("0,8 V · две точки: пространствена сумация → рефлекс", r.ext >= 1, `rt=${r.rt.toFixed(0)}`);
r = run({ V: 0.25, f: 50, n: 30 });            ok("под прага на рецепторите: нищо при никаква честота", r.ext === 0);
const a = run({ V: 1.2 }).rt, b = run({ V: 1.5 }).rt, c = run({ V: 2.4 }).rt;
ok("по-силен стимул → по-късо рефлексно време (Тюрк)", a > b && b > c && c > 15 && c < 60, [a, b, c].map(x => x.toFixed(0)).join(" > "));
r = run({ V: 2.4, f: 10 });                    ok("силен стимул 10 Hz: и срещуположният крак", r.ext === 2, "ext=" + r.ext);
r = run({ V: 2.4, f: 40, n: 30 });             ok("силен стимул 40 Hz: ирадиация до предните крайници", r.ext === 3, "ext=" + r.ext);
r = run({ V: 1.0, n: 1, drug: M.DRUG.strych }); ok("стрихнин: един слаб стимул → общ екстензорен гърч", r.ext === 4 && r.mx.E > 0.9 && r.mx.Fi === 0, `E=${r.mx.E.toFixed(2)}`);
ok("стрихнин: няма ТПСП", r.ipsp >= 0);
const dur = (() => { const p = Object.assign(M.params0(), { V: 1.0, n: 1, drug: M.DRUG.strych }); let s = M.init(p), t0 = 0, t1 = 0; while (s.t < 3.8) { s = M.step(s, p, 0.004); if (s.E > 0.5) { if (!t0) t0 = s.t; t1 = s.t; } } return t1 - t0; })();
ok("стрихнин: продължително последействие (>0,3 s)", dur > 0.3, dur.toFixed(2) + " s");
r = run({ V: 2.4, f: 40, drug: M.DRUG.procaine }); ok("прокаин върху нерва: няма рефлекс", r.ext === 0);
r = run({ V: 2.4, f: 40, drug: M.DRUG.pithed });   ok("разрушен гръбначен мозък: няма рефлекс", r.ext === 0);
r = run({ drug: M.DRUG.mg });                      ok("MgSO₄: същият стимул вече е подпрагов", r.ext === 0);
r = run({ V: 2.0, f: 20, drug: M.DRUG.mg });       ok("MgSO₄: по-силен и по-чест стимул пак дава рефлекс", r.ext >= 1);
r = run({});                                       ok("след серията кракът се връща в покой", r.end.Fi < 0.02 && r.end.c < 0.01, "Fi=" + r.end.Fi.toFixed(3));
console.log(fail ? `\n${fail} FAIL` : "\n0 FAIL"); process.exit(fail ? 1 : 0);
