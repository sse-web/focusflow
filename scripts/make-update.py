#!/usr/bin/env python3
"""
Builds the update files for one edition of one release:

  <out>/FocusFlow-v<new>-<edition>-from-<old>.patch   a small patch from each of the last few releases to this one
  <out>/FocusFlow-update-<edition>.json               the manifest the website and the app read

Every patch is checked before it is kept: the new APK is rebuilt from the old APK and the patch, and its SHA-256 must equal
the real new APK. A patch that fails, or that is not clearly smaller than the full APK, is dropped (users then get the full file).
The manifest lists the real APK too, so an app that cannot use a patch always has a fallback.
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(__file__))
import bsdiff40  # noqa: E402


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def vkey(v):
    return tuple(int(x) for x in re.findall(r"\d+", v))


def find_previous(prev_dir, edition, new_version):
    found = {}
    pat = re.compile(r"^FocusFlow-v(\d+(?:\.\d+)*)-" + re.escape(edition) + r"\.apk$", re.I)
    for root, _, files in os.walk(prev_dir):
        for name in files:
            m = pat.match(name)
            if m and vkey(m.group(1)) < vkey(new_version):
                found[m.group(1)] = os.path.join(root, name)
    return [(v, found[v]) for v in sorted(found, key=vkey, reverse=True)]


def previous_code(path):
    """versionCode of an older release, read from the manifest that was published beside its APK (if there is one)."""
    folder = os.path.dirname(path)
    for name in os.listdir(folder):
        if name.lower().endswith(".json") and "update" in name.lower():
            try:
                return int(json.load(open(os.path.join(folder, name))).get("versionCode"))
            except Exception:
                pass
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--app", default="focusflow")
    ap.add_argument("--edition", required=True)
    ap.add_argument("--apk", required=True)
    ap.add_argument("--version", required=True)
    ap.add_argument("--code", type=int, required=True)
    ap.add_argument("--prev", required=True, help="folder holding older FocusFlow-v*-<edition>.apk files")
    ap.add_argument("--out", required=True)
    ap.add_argument("--notes-file")
    ap.add_argument("--max-patches", type=int, default=3)
    ap.add_argument("--max-ratio", type=float, default=0.9, help="keep a patch only if it is smaller than this share of the full APK")
    ap.add_argument("--bsdiff", default=os.environ.get("BSDIFF", "bsdiff"), help="command that makes a patch: <cmd> old new patch")
    a = ap.parse_args()

    os.makedirs(a.out, exist_ok=True)
    new_bytes = open(a.apk, "rb").read()
    apk_name = os.path.basename(a.apk)
    apk_sha = bsdiff40.sha256(new_bytes)
    notes = open(a.notes_file).read().strip()[:4000] if a.notes_file and os.path.exists(a.notes_file) else ""

    patches = []
    for old_version, old_path in find_previous(a.prev, a.edition, a.version)[: a.max_patches]:
        patch_name = f"FocusFlow-v{a.version}-{a.edition}-from-{old_version}.patch"
        patch_path = os.path.join(a.out, patch_name)
        try:
            subprocess.run(a.bsdiff.split() + [old_path, a.apk, patch_path], check=True, capture_output=True)
            old_bytes = open(old_path, "rb").read()
            patch_bytes = open(patch_path, "rb").read()
            rebuilt = bsdiff40.apply(old_bytes, patch_bytes, expected_size=len(new_bytes))
            if bsdiff40.sha256(rebuilt) != apk_sha:
                raise bsdiff40.PatchError("rebuilt file does not match the new APK")
            if len(patch_bytes) >= a.max_ratio * len(new_bytes):
                print(f"skip   {patch_name}: {len(patch_bytes):,} bytes is not much smaller than the full {len(new_bytes):,}")
                os.remove(patch_path)
                continue
            patches.append({
                "fromVersion": old_version, "fromVersionCode": previous_code(old_path), "fromSha256": bsdiff40.sha256(old_bytes),
                "name": patch_name, "size": len(patch_bytes), "sha256": bsdiff40.sha256(patch_bytes), "algo": "bsdiff-bz2",
            })
            print(f"patch  {patch_name}: {len(patch_bytes):,} bytes ({100 * len(patch_bytes) / len(new_bytes):.1f}% of the full APK), verified")
        except Exception as e:  # never let a bad patch stop the release; the full APK is always there
            print(f"drop   {patch_name}: {e}")
            if os.path.exists(patch_path):
                os.remove(patch_path)

    manifest = {
        "schema": 1, "app": a.app, "edition": a.edition, "version": a.version, "versionCode": a.code,
        "apk": {"name": apk_name, "size": len(new_bytes), "sha256": apk_sha},
        "patches": patches, "notes": notes,
    }
    out = os.path.join(a.out, f"FocusFlow-update-{a.edition}.json")
    json.dump(manifest, open(out, "w"), indent=2)
    print(f"wrote  {os.path.basename(out)} with {len(patches)} patch(es)")


if __name__ == "__main__":
    main()
