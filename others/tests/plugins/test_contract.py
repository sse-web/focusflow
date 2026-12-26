#!/usr/bin/env python3
"""Static checks: the names shared by Core, the plugins and the app agree, and Core stays free of restricted code.
Run from the repository root:  python3 others/tests/plugins/test_contract.py
"""
import glob, json, os, re, sys, xml.dom.minidom

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
os.chdir(ROOT)
read = lambda p: open(p, encoding="utf-8").read()
fails = 0
def ok(cond, msg):
    global fails
    print(("PASS " if cond else "FAIL ") + msg)
    fails += 0 if cond else 1

bridge = read("plugins/plugin-sdk/src/shared/java/expo/modules/focusguard/Bridge.kt")
const = dict(re.findall(r'const val (\w+) = "([^"]+)"', bridge))
registry = read("core/src/plugins/registry.ts")
cfg = read("core/config-plugins/withPluginBridge.js")
core_manifest = read("core/modules/focus-guard/android/src/main/AndroidManifest.xml")
ok(const["CORE"] == json.loads(read("core/app.json"))["expo"]["android"]["package"], "Core package name matches app.json")
ok(const["PERMISSION"] in cfg and "'signature'" in cfg, "Core declares the signature permission")
ok(const["PERMISSION"] in core_manifest and const["AUTHORITY"] in core_manifest, "Core provider is protected by it")
for key, folder in [("SHIELD", "shield-plus"), ("REELS", "reel-scroller"), ("WALLPAPER", "exam-wallpaper")]:
    pkg = const[key]
    ok(pkg in registry, f"{folder}: app registry uses {pkg}")
    ok(f"'{pkg.rsplit('.', 1)[1]}'" in cfg, f"{folder}: Core can see the package")
    man = read(f"plugins/{folder}/android/src/main/AndroidManifest.xml")
    ok(const["PERMISSION"] in man and f'package android:name="{const["CORE"]}"' in man, f"{folder}: asks for the permission and can see Core")
    ok(pkg.rsplit(".", 1)[1] in read(f"plugins/{folder}/android/build.gradle"), f"{folder}: applicationId")

for f in glob.glob("plugins/**/*.xml", recursive=True) + glob.glob("core/modules/**/*.xml", recursive=True):
    try: xml.dom.minidom.parse(f)
    except Exception as e: ok(False, f"{f}: {e}")

core = glob.glob("core/modules/**/*.kt", recursive=True) + glob.glob("plugins/plugin-sdk/src/shared/**/*.kt", recursive=True) + glob.glob("core/modules/**/*.xml", recursive=True)
banned = ["android.accessibilityservice", "AccessibilityNodeInfo", "BIND_ACCESSIBILITY_SERVICE", "WebGuardService", "ShortsDetector", "Adult.", "SET_WALLPAPER", "WallpaperManager"]
hits = [(f, b) for f in core for b in banned if b in read(f)]
ok(not hits, f"Core sources hold no Accessibility or wallpaper code {hits or ''}")

en = json.loads(read("others/locales/en.json"))
used = set()
for f in glob.glob("core/src/**/*.tsx", recursive=True):
    used |= set(re.findall(r"\btr\('([\w.]+)'", read(f)))
ok(not used - set(en), f"every tr() key exists in en.json {sorted(used - set(en)) or ''}")
print("\nALL PASSED" if not fails else f"\n{fails} FAILED")
sys.exit(1 if fails else 0)
