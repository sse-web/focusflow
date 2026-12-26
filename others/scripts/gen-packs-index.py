#!/usr/bin/env python3
"""Rewrites the "files" list (languages and sounds) in others/packs/index.json. Run after changing a locale or a sound."""
import glob, hashlib, json, os

OTHERS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
INDEX = os.path.join(OTHERS, "packs", "index.json")


def files():
    out = []
    for kind, pattern, prefix in [("languages", "locales/*.json", "../locales/"), ("sounds", "packs/sounds/*.wav", "sounds/")]:
        for path in sorted(glob.glob(os.path.join(OTHERS, pattern))):
            name = os.path.basename(path)
            if name in ("en.json", "hi.json"):  # built into the app
                continue
            data = open(path, "rb").read()
            out.append({"kind": kind, "name": name, "path": prefix + name, "size": len(data), "sha256": hashlib.sha256(data).hexdigest()})
    return out


if __name__ == "__main__":
    index = json.load(open(INDEX, encoding="utf-8"))
    index["files"] = files()
    json.dump(index, open(INDEX, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    print(f"{len(index['files'])} files listed")
