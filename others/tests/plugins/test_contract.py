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
app_cfg = read("core/app.config.js")
ok(const["CORE_LITE"] == json.loads(read("core/app.json"))["expo"]["android"]["package"], "default package is Lite")
ok("sse.world.focusflow.${full ? 'full' : 'lite'}" in app_cfg and const["CORE_FULL"].endswith(".full"), "Full package name")
ok(const["PERMISSION"] in cfg and "'signature'" in cfg, "Core declares the signature permission")
ok(const["PERMISSION"] in core_manifest and "${applicationId}.bridge" in core_manifest, "Core provider is protected by it")
PLUGINS = [("SHIELD", "shield-plus"), ("REELS", "reel-scroller"), ("WALLPAPER", "exam-wallpaper"), ("TIMELOCK", "time-lock"),
           ("WIDGET", "widget"), ("LANGUAGE", "language"), ("SOUNDS", "sounds")]
for key, folder in PLUGINS:
    pkg = const[key]
    short = pkg.rsplit(".", 1)[1]
    full_only = key in ("SHIELD", "REELS")
    man = read(f"plugins/{folder}/android/src/main/AndroidManifest.xml")
    row = next((l for l in registry.splitlines() if pkg in l), "")
    ok(row and ("fullOnly: true" in row) == full_only, f"{folder}: in the app's list, Full-only = {full_only}")
    ok(("BIND_ACCESSIBILITY_SERVICE" in man) == full_only, f"{folder}: only Full-only plugins use Accessibility")
    ok(f"'{short}'" in cfg, f"{folder}: the app can see the package")
    ok(const["PERMISSION"] in man and const["CORE_FULL"] in man and (full_only or const["CORE_LITE"] in man), f"{folder}: asks for the permission and can see the app")
    ok(f".plugin.{short}'" in read(f"plugins/{folder}/android/build.gradle"), f"{folder}: applicationId")
    ok(f"'{folder}'" in read("plugins/settings.gradle") and folder in read(".github/workflows/build-plugins.yml")
       and f'("{folder}", "{short}")' in read("others/scripts/make-plugins-manifest.py"), f"{folder}: built and released")
ok(not glob.glob("core/assets/sounds/*"), "the app bundles no sounds")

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
