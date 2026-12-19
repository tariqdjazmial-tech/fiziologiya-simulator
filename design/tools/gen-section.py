#!/usr/bin/env python3
"""Генерира блока с данни на тема (tests, EXP, gl) от design/topics/<id>/spec.json
в site/js/sections/<id>.js между /*GEN:BEGIN*/ и /*GEN:END*/.

Употреба: python3 design/tools/gen-section.py <id> [--check]
  --check  само проверява дали файлът е актуален (код 1, ако не е; без запис).

spec.json е единственият източник. Всеки елемент може да има `en`:
  questions[i].en = {q, opts[], why[], expl}; experiments[i].en = същото; terms[i].en = {t, d}.
Текст с en различно от бг -> L("бг","en"); без en или еднакъв -> гол низ (напр. "−95 mV").
Редът на отговорите в spec се пази; ако верният отговор е на една позиция в >40% от
въпросите, генераторът ги разбърква детерминистично (sha256 от id+индекс+опит),
като `opts`, `why` и `en.opts`/`en.why` се пренареждат заедно.
Не се генерират „Запомни“/book: в spec няма такива данни.
"""
import sys, json, hashlib, random, re, collections
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BEGIN, END = "/*GEN:BEGIN*/", "/*GEN:END*/"
MAXSHARE = 0.40
J = lambda v: json.dumps(v, ensure_ascii=False)


def L(bg, en):
    return f"L({J(bg)},{J(en)})" if en and en != bg else J(bg)


def en_of(item, key, i=None):
    e = (item.get("en") or {}).get(key)
    if e is None:
        return None
    return e[i] if i is not None else e


def shuffle_questions(id_, qs):
    """Връща списък от пермутации на опциите (или None = запази реда)."""
    n = len(qs)
    def share(perms):
        c = collections.Counter(p.index(q["a"]) for p, q in zip(perms, qs))
        return max(c.values()) / n
    ident = [list(range(len(q["opts"]))) for q in qs]
    if share(ident) <= MAXSHARE:
        return ident
    for attempt in range(1000):
        perms = []
        for i, q in enumerate(qs):
            seed = int(hashlib.sha256(f"{id_}:{i}:{attempt}".encode()).hexdigest(), 16)
            p = list(range(len(q["opts"]))); random.Random(seed).shuffle(p); perms.append(p)
        if share(perms) <= MAXSHARE:
            return perms
    raise SystemExit("не успях да разбъркам въпросите под 40 %")


def gen_questions(items, perms, name_extra=("lvl", "stg", "set")):
    out = []
    for q, p in zip(items, perms):
        opts = [q["opts"][j] for j in p]
        why = [q["why"][j] for j in p] if q.get("why") else []
        assert not why or len(why) == len(opts), "why трябва да е за всяка опция"
        a = p.index(q["a"])
        o = f"{{q:{L(q['q'], en_of(q, 'q'))},\n  opts:[{','.join(L(opts[k], en_of(q, 'opts', p[k])) for k in range(len(opts)))}],a:{a}"
        extra = [k for k in q if k not in ("q", "opts", "a", "why", "expl", "en")]
        for k in extra:
            o += f",{k}:{J(q[k])}"
        if why:
            o += ",\n  why:[" + ",\n   ".join(L(why[k], en_of(q, 'why', p[k])) for k in range(len(why))) + "]"
        if q.get("expl"):
            o += f",\n  expl:{L(q['expl'], en_of(q, 'expl'))}"
        out.append(o + "}")
    return out


def gen_terms(items):
    out = []
    for t in items:
        o = f"{{t:{L(t['t'], en_of(t, 't'))},re:{J(t['re'])},d:{L(t['d'], en_of(t, 'd'))}}}"
        out.append(o)
    return out


def build(id_):
    spec = json.loads((ROOT / f"design/topics/{id_}/spec.json").read_text(encoding="utf8"))
    qs, ex, tm = spec["questions"], spec["experiments"], spec["terms"]
    perms = shuffle_questions(id_, qs)
    eperms = [list(range(len(e["opts"]))) for e in ex]   # експериментите не се разбъркват
    parts = ["const tests=[\n " + ",\n ".join(gen_questions(qs, perms)) + ",\n];",
             "const EXP=[\n " + ",\n ".join(gen_questions(ex, eperms)) + ",\n];",
             "const gl=[\n " + ",\n ".join(gen_terms(tm)) + ",\n];"]
    return "\n".join(parts), perms, qs


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit(__doc__)
    id_ = args[0]; check = "--check" in sys.argv
    body, perms, qs = build(id_)
    f = ROOT / f"site/js/sections/{id_}.js"
    src = f.read_text(encoding="utf8")
    if BEGIN not in src or END not in src:
        sys.exit(f"липсват маркери {BEGIN}/{END} в {f}")
    pre, rest = src.split(BEGIN, 1); _, post = rest.split(END, 1)
    new = f"{pre}{BEGIN}\n{body}\n{END}{post}"
    c = collections.Counter(p.index(q["a"]) for p, q in zip(perms, qs))
    print("позиции на верния отговор:", {k: f"{v/len(qs):.0%}" for k, v in sorted(c.items())})
    if check:
        if new != src:
            print(f"НЕАКТУАЛЕН: {f}"); sys.exit(1)
        print(f"актуален: {f}"); return
    if new != src:
        f.write_text(new, encoding="utf8"); print(f"записан: {f}")
    else:
        print(f"без промяна: {f}")

main()
