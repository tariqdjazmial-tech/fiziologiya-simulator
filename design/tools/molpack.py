#!/usr/bin/env python3
"""Пакетира няколко малки модела от site/m/mol/ в един файл (JSON: име → base64).

Защо: артефактът приема най-много 512 файла. Пакетът не променя извикванията —
MK.PACK в index.html пренасочва "m/mol/<ключ>.txt" към пакета и MK._loadMesh0
взема base64 оттам.

Употреба:
    python3 design/tools/molpack.py p_hb hbR_a1 hbR_a2 …
После в index.html, до другите:
    MK.packAdd("p_hb",["hbR_a1","hbR_a2",…]);
и се трият оригиналните .txt файлове.

Пакетирай само модели, които една тема зарежда заедно — пакетът се тегли цял.
"""
import json
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "site", "m", "mol")


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 1
    name, keys = argv[1], argv[2:]
    out = {}
    for k in keys:
        with open(os.path.join(ROOT, k + ".txt"), encoding="ascii") as f:
            out[k] = f.read().strip()
    path = os.path.join(ROOT, name + ".txt")
    with open(path, "w", encoding="ascii") as f:
        json.dump(out, f, separators=(",", ":"))
    print("%s  %.2f MB  от %d файла" % (path, os.path.getsize(path) / 1e6, len(keys)))
    print('MK.packAdd("%s",%s);' % (name, json.dumps(keys)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
