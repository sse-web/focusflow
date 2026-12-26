#!/usr/bin/env python3
"""Tests for the patch tooling. Run from the project folder:  python3 others/tests/updates/test_updates.py"""
import hashlib, io, json, os, random, shutil, subprocess, sys, tempfile, time, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))  # the others/ folder
sys.path.insert(0, os.path.join(ROOT, "scripts"))
sys.path.insert(0, HERE)
import bsdiff40  # noqa: E402
import bsdiff_py  # noqa: E402

fails = 0
def ok(cond, msg):
    global fails
    print(("PASS " if cond else "FAIL ") + msg)
    fails += 0 if cond else 1

def rnd(seed, n):
    return random.Random(seed).randbytes(n)

def fake_apk(version, js_edit=0, dex_edit=0):
    """A zip shaped like a release APK: a big native library and sounds (unchanged between versions), a compressed JS bundle and dex that change a little."""
    bundle = "\n".join(f"function screen{i}(){{return 'FocusFlow screen {i} text text text {i*7}';}}" for i in range(1500))
    bundle += "".join(f"\n// change {j}: new feature code for {version}" for j in range(js_edit))
    dex = bytearray(rnd(11, 70_000)) + bytearray(b"classes " * 8000)
    for j in range(dex_edit):
        dex[1000 + j * 977] ^= 0x55
    manifest = f"<manifest versionName='{version}' package='sse.world.focusflow'/>".encode()
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr(zipfile.ZipInfo("AndroidManifest.xml"), manifest)
        z.writestr(zipfile.ZipInfo("classes.dex"), bytes(dex), zipfile.ZIP_DEFLATED)
        z.writestr(zipfile.ZipInfo("assets/index.android.bundle"), bundle.encode(), zipfile.ZIP_DEFLATED)
        z.writestr(zipfile.ZipInfo("lib/arm64-v8a/libhermes.so"), rnd(3, 220_000))
        z.writestr(zipfile.ZipInfo("assets/sounds/rain.wav"), rnd(4, 120_000))
        z.writestr(zipfile.ZipInfo("resources.arsc"), rnd(5, 40_000))
    return buf.getvalue()

tmp = tempfile.mkdtemp()
try:
    v1, v2 = fake_apk("3.1.0"), fake_apk("3.2.0", js_edit=6, dex_edit=40)
    print(f"fake APKs: v1 {len(v1):,} bytes, v2 {len(v2):,} bytes")

    # 1. a patch rebuilds the new file exactly, and is far smaller than the full file
    t = time.time(); patch = bsdiff_py.bsdiff(v1, v2); print(f"(made a patch in {time.time()-t:.1f}s)")
    rebuilt = bsdiff40.apply(v1, patch, expected_size=len(v2))
    ok(rebuilt == v2, "rebuilt file is byte-for-byte the new APK")
    ok(len(patch) < 0.15 * len(v2), f"patch is {len(patch):,} bytes, {100*len(patch)/len(v2):.1f}% of the full APK")
    z = zipfile.ZipFile(io.BytesIO(rebuilt)); ok(z.testzip() is None and "classes.dex" in z.namelist(), "rebuilt file is a valid zip with all its entries")
    ok(bsdiff40.sha256(rebuilt) == hashlib.sha256(v2).hexdigest(), "SHA-256 of the rebuilt file matches")

    # 2. broken patches are refused, never half applied
    def refuses(p, label, **kw):
        try: bsdiff40.apply(v1, p, **kw); ok(False, label)
        except bsdiff40.PatchError: ok(True, label)
    refuses(b"NOTAPATCH" + patch[9:], "wrong header is refused")
    refuses(patch[:len(patch)//2], "a cut-off patch is refused")
    bad = bytearray(patch); bad[-40] ^= 0xFF; refuses(bytes(bad), "a flipped byte is caught")
    refuses(patch, "a patch for a different size is refused", expected_size=len(v2) + 1)
    other = fake_apk("3.1.0", js_edit=1)
    try:
        wrong = bsdiff40.apply(other, patch)
        ok(hashlib.sha256(wrong).hexdigest() != hashlib.sha256(v2).hexdigest(), "applying to the wrong base gives a different file, which the SHA-256 check rejects")
    except bsdiff40.PatchError:
        ok(True, "applying to the wrong base is refused")

    # 3. the release tool: several old versions, one unrelated file
    prev = os.path.join(tmp, "prev"); out = os.path.join(tmp, "out"); os.makedirs(prev)
    for name, data in [("3.0.0", fake_apk("3.0.0", js_edit=2, dex_edit=10)), ("3.1.0", v1), ("2.0.0", rnd(99, len(v1)))]:
        os.makedirs(os.path.join(prev, name)); open(os.path.join(prev, name, f"FocusFlow-v{name}-full.apk"), "wb").write(data)
    open(os.path.join(prev, "3.1.0", "FocusFlow-update-full.json"), "w").write(json.dumps({"versionCode": 56}))
    newp = os.path.join(tmp, "FocusFlow-v3.2.0-full.apk"); open(newp, "wb").write(v2)
    r = subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "make-update.py"), "--edition", "full", "--apk", newp, "--version", "3.2.0", "--code", "57",
                        "--prev", prev, "--out", out, "--bsdiff", f"{sys.executable} {os.path.join(HERE, 'bsdiff_py.py')}"], capture_output=True, text=True)
    print(r.stdout.strip()); print(r.stderr.strip()[-400:])
    man = json.load(open(os.path.join(out, "FocusFlow-update-full.json")))
    ok(r.returncode == 0 and man["version"] == "3.2.0" and man["versionCode"] == 57, "manifest has the new version and code")
    ok(man["apk"]["sha256"] == hashlib.sha256(v2).hexdigest() and man["apk"]["size"] == len(v2), "manifest lists the real full APK with its SHA-256")
    froms = [p["fromVersion"] for p in man["patches"]]
    ok(froms == ["3.1.0", "3.0.0"], f"patches from the two real older versions, newest first {froms}")
    ok("2.0.0" not in froms, "an unrelated old file gives no patch (not smaller), so those users get the full APK")
    ok(all(os.path.exists(os.path.join(out, p["name"])) for p in man["patches"]), "every listed patch file exists")
    ok(man["patches"][0]["fromVersionCode"] == 56, "older version code is read from its published manifest")
    ok(not any(f.endswith("2.0.0.patch") for f in os.listdir(out)), "the rejected patch file was removed")
    # the app picks a patch by the SHA-256 of the APK it has installed; check that match works end to end for each
    for p in man["patches"]:
        base = v1 if p["fromVersion"] == "3.1.0" else open(os.path.join(prev, "3.0.0", "FocusFlow-v3.0.0-full.apk"), "rb").read()
        ok(p["fromSha256"] == hashlib.sha256(base).hexdigest(), f"fromSha256 identifies the installed {p['fromVersion']} APK")
        data = open(os.path.join(out, p["name"]), "rb").read()
        ok(hashlib.sha256(data).hexdigest() == p["sha256"] and len(data) == p["size"], f"patch {p['fromVersion']}: listed size and SHA-256 are right")
        ok(hashlib.sha256(bsdiff40.apply(base, data)).hexdigest() == man["apk"]["sha256"], f"patch {p['fromVersion']}: rebuilds the exact new APK")
    # 4. no previous releases at all: still a valid manifest (full APK only)
    out2 = os.path.join(tmp, "out2")
    r = subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "make-update.py"), "--edition", "lite", "--apk", newp, "--version", "3.2.0", "--code", "57",
                        "--prev", os.path.join(tmp, "nothing"), "--out", out2], capture_output=True, text=True)
    m2 = json.load(open(os.path.join(out2, "FocusFlow-update-lite.json")))
    ok(r.returncode == 0 and m2["patches"] == [], "first release: manifest with no patches")
finally:
    shutil.rmtree(tmp, ignore_errors=True)
print("\nALL PASSED" if fails == 0 else f"\n{fails} FAILED")
sys.exit(1 if fails else 0)
