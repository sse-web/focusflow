#!/usr/bin/env python3
"""Static checks: the names shared by Core, the plugins and the app agree, and Core stays free of restricted code.
Run from the repository root:  python3 tests/plugins/test_contract.py
"""
import glob, json, os, re, subprocess, sys, xml.dom.minidom

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
os.chdir(ROOT)
read = lambda p: open(p, encoding="utf-8").read()
fails = 0
def ok(cond, msg):
    global fails
    print(("PASS " if cond else "FAIL ") + msg)
    fails += 0 if cond else 1

bridge = read("plugins/plugin-sdk/src/shared/java/expo/modules/focusguard/Bridge.kt")
const = dict(re.findall(r'const val (\w+) = "([^"]+)"', bridge))
registry = "".join(read(f) for f in glob.glob("src/plugins/extensions/*.ts"))
cfg = read("config-plugins/withPluginBridge.js")
core_manifest = read("modules/focus-guard/android/src/main/AndroidManifest.xml")
app_cfg = read("app.config.js")
ok(const["CORE_LITE"] == json.loads(read("app.json"))["expo"]["android"]["package"], "default package is Lite")
ok("sse.world.focusflow.${full ? 'full' : 'lite'}" in app_cfg and const["CORE_FULL"].endswith(".full"), "Full package name")
ok(const["PERMISSION"] in cfg and "'signature'" in cfg, "Full declares the signature permission")
ok("if (process.env.FOCUSFLOW_EDITION !== 'full') return config;" in cfg, "Lite gets no queries, permission or provider")
ok("sse.world.focusflow.plugin" not in core_manifest and const["PERMISSION"] not in core_manifest, "the shared manifest names no plugin")
ok("`${c.android.package}.bridge`" in cfg and "CoreBridgeProvider" in cfg, "Full's provider address")
ok("if (app == CORE_FULL) ALL else emptyList()" in bridge, "Lite answers no plugin")

PLUGINS = [("SHIELD", "shield-plus"), ("REELS", "reel-scroller"), ("QUIET", "quiet-inbox")]
for key, folder in PLUGINS:
    pkg = const[key]
    short = pkg.rsplit(".", 1)[1]
    man = read(f"plugins/{folder}/android/src/main/AndroidManifest.xml")
    ok(pkg in registry, f"{folder}: in the app's list")
    ok(f"'{short}'" in cfg, f"{folder}: Full can see the package")
    ok(const["PERMISSION"] in man and const["CORE_FULL"] in man and ("BIND_NOTIFICATION_LISTENER_SERVICE" if key == "QUIET" else "BIND_ACCESSIBILITY_SERVICE") in man, f"{folder}: talks to Full and holds its one permission")
    ok(f".plugin.{short}'" in read(f"plugins/{folder}/android/build.gradle"), f"{folder}: applicationId")
    ok(f"'{folder}'" in read("plugins/settings.gradle") and folder in read(".github/workflows/build-plugins.yml")
       and f'("{folder}", "{short}")' in read("scripts/make-plugins-manifest.py"), f"{folder}: built and released")
    ok("@drawable/ff_plugin_icon" in man and os.path.exists(f"plugins/{folder}/android/src/main/res/drawable-nodpi/ff_badge.png"), f"{folder}: own icon")
ok(sorted(d for d in os.listdir("plugins") if os.path.isdir(f"plugins/{d}/android")) == ["quiet-inbox", "reel-scroller", "shield-plus"], "only three companion apps")

res = "modules/focus-guard/android/src/main/res/"
for name in ["xml/ff_widget_info.xml", "layout/ff_widget.xml", "xml/ff_report_paths.xml"]:
    ok(os.path.exists(res + name), f"app resource {name}")
for part in [".FocusWidget", ".WallpaperReceiver", ".ReportFileProvider", "android.permission.SET_WALLPAPER"]:
    ok(part in core_manifest, f"app manifest has {part.lstrip('.')}")
kt = "".join(read(f) for f in glob.glob("modules/**/*.kt", recursive=True) + glob.glob("plugins/**/*.kt", recursive=True))
files = [f for f in glob.glob("modules/**/res/**/*.xml", recursive=True)]
for kind, name in set(re.findall(r"(?<![.\w])R\.(layout|drawable|xml|id)\.(\w+)", kt)):
    found = any(f"@+id/{name}\"" in read(f) for f in files) if kind == "id" else bool(glob.glob(res + f"{kind}*/{name}.*"))
    ok(found, f"R.{kind}.{name} exists")

# Home screen widgets may only use these views; anything else shows "error loading widget".
ALLOWED = {"FrameLayout", "LinearLayout", "RelativeLayout", "GridLayout", "TextView", "ImageView", "Button", "ImageButton", "ProgressBar",
           "Chronometer", "AnalogClock", "TextClock", "ViewFlipper", "ListView", "GridView", "StackView", "AdapterViewFlipper", "ViewStub"}
tags = {e.tagName for e in xml.dom.minidom.parse(res + "layout/ff_widget.xml").getElementsByTagName("*")}
ok(tags <= ALLOWED, f"widget uses only views Android allows {sorted(tags - ALLOWED) or ''}")

version = json.loads(read("app.json"))["expo"]["version"]
pkg_lock = json.loads(read("package-lock.json"))
ok(version == json.loads(read("package.json"))["version"] == pkg_lock["version"] == pkg_lock["packages"][""]["version"], f"app version {version} agrees everywhere")
ok(all(f'"{version}"' in read(f) for f in ["config-plugins/withSigning.js", "plugins/plugin-sdk/plugin.gradle"]) and f"V={version}; fi" in read(".github/workflows/build-plugins.yml"), "build fallbacks use the same version")

sm = subprocess.run(["node", "--check", "socket-server/module.mjs"], capture_output=True)
ok(sm.returncode == 0, "socket module parses")
ok("EXPO_PUBLIC_SOCKET_URL: ${{ vars.SOCKET_URL || '' }}" in read(".github/workflows/build-core.yml"), "the build passes the socket address")

# translation files (often machine-written, so check them)
src_locales = read("src/locales.ts")
en = json.loads(read("locales/en.json"))
holders = lambda s: sorted(re.findall(r"\{\w+\}", s))
problems = []
for f in sorted(glob.glob("locales/*.json")):
    code_ = os.path.basename(f)[:-5]
    try: d = json.loads(read(f))
    except ValueError as e: problems.append(f"{code_}: not valid JSON ({e})"); continue
    if not isinstance(d.get("_meta", {}).get("name"), str): problems.append(f"{code_}: no _meta.name")
    if f"code: '{code_}'" not in src_locales: problems.append(f"{code_}: not listed in src/locales.ts")
    for k, v in d.items():
        if k == "_meta": continue
        if k not in en: problems.append(f"{code_}: unknown key {k}")
        elif not isinstance(v, str): problems.append(f"{code_}: {k} is not text")
        elif v.strip() and holders(v) != holders(en[k]): problems.append(f"{code_}: {k} must keep {holders(en[k])}")
ok(not problems, "translation files are sound " + "; ".join(problems[:8]))

# every import of a file in this project points at something real
lost = []
for f in glob.glob("src/**/*.ts*", recursive=True) + ["App.tsx", "index.ts"]:
    for target in re.findall(r"""(?:from|import\()\s*['"](\.{1,2}/[^'"]+)['"]""", read(f)):
        base = os.path.normpath(os.path.join(os.path.dirname(f), target))
        if not any(os.path.isfile(base + x) for x in ["", ".ts", ".tsx", ".json", "/index.ts", "/index.tsx"]): lost.append(f"{f} -> {target}")
ok(not lost, f"every local import exists {lost or ''}")

release = read(".github/workflows/build-core.yml")
ok("generate_release_notes: true" not in release and "env.ADD_NOTES == 'true'" in release, "release notes are not added twice")

# components loaded on first use: the file must exist and export the name asked for
broken = []
for f in glob.glob("src/**/*.ts*", recursive=True):
    for target, name in re.findall(r"""require\(['"](\.{1,2}/[^'"]+)['"]\)(?:\.(\w+))?""", read(f)):
        base = os.path.normpath(os.path.join(os.path.dirname(f), target))
        path = next((base + x for x in ["", ".ts", ".tsx", "/index.ts"] if os.path.isfile(base + x)), None)
        if not path: broken.append(f"{f}: {target}"); continue
        if not name or not path.endswith((".ts", ".tsx")): continue
        pattern = r"export default" if name == "default" else rf"export (?:default )?(?:async )?(?:function|const|class) {name}\b"
        if not re.search(pattern, read(path)): broken.append(f"{f}: {target} has no {name}")
ok(not broken, f"every lazily loaded component exists {broken or ''}")

# every native function the app calls is defined, and the other way round
module = read("modules/focus-guard/android/src/main/java/expo/modules/focusguard/FocusGuardModule.kt")
js = read("modules/focus-guard/index.ts")
defined = set(re.findall(r'(?:Async)?Function\("(\w+)"\)', module))
called = set(re.findall(r"native\??\.(\w+)\(", js))
ok(called <= defined, f"native functions exist {sorted(called - defined) or ''}")

# the download list matches the files, or the app would reject them
sys.path.insert(0, "scripts")
gen = __import__("importlib").import_module("gen-packs-index")
ok(json.loads(read("packs/index.json")).get("files") == gen.files(), "download checksums match (run scripts/gen-packs-index.py)")

for f in glob.glob("plugins/**/*.xml", recursive=True) + glob.glob("modules/**/*.xml", recursive=True):
    try: xml.dom.minidom.parse(f)
    except Exception as e: ok(False, f"{f}: {e}")

core = glob.glob("modules/**/*.kt", recursive=True) + glob.glob("plugins/plugin-sdk/src/shared/**/*.kt", recursive=True) + glob.glob("modules/**/*.xml", recursive=True)
banned = ["android.accessibilityservice", "AccessibilityNodeInfo", "BIND_ACCESSIBILITY_SERVICE", "WebGuardService", "ShortsDetector", "Adult."]
hits = [(f, b) for f in core for b in banned if b in read(f)]
ok(not hits, f"Core sources hold no Accessibility code {hits or ''}")

# What each APK compiles. A class declared twice, or used but not included, stops the Kotlin compiler.
def sources(*dirs): return [f for d in dirs for f in glob.glob(d + "/**/*.kt", recursive=True)]
SDK = "plugins/plugin-sdk/src/"
units = {"app": sources("modules/focus-guard/android/src/main", SDK + "shared")}
for _, folder in PLUGINS:
    kinds = re.findall(r"'(\w+)'", re.search(r"ffSdk = \[(.*)\]", read(f"plugins/{folder}/android/build.gradle")).group(1))
    units[folder] = sources(f"plugins/{folder}/android/src", *[SDK + k for k in kinds])
def code(f): return re.sub(r'"(\\.|[^"\\\n])*"|//[^\n]*|/\*.*?\*/', " ", read(f), flags=re.S)
DECL = re.compile(r"^(?:(?:private|internal|data|sealed|abstract|open|enum) )*(?:class|object|interface) (\w+)", re.M)
everything = {n for fs in units.values() for f in fs for n in DECL.findall(code(f))}
for name, files in units.items():
    seen = [n for f in files for n in DECL.findall(re.sub(r"(?m)^private .*$", "", code(f)))]
    twice = sorted({n for n in seen if seen.count(n) > 1})
    ok(not twice, f"{name}: nothing is declared twice {twice or ''}")
    text = "\n".join(code(f) for f in files)
    have = set(DECL.findall(text)) | set(re.findall(r"(?:class|object|interface) (\w+)", text))
    missing = sorted(n for n in everything - have if re.search(rf"(?<![.\w]){n}\b", text))
    ok(not missing, f"{name}: every class it uses is compiled into it {missing or ''}")

gradle = read("plugins/plugin-sdk/plugin.gradle")
ok("ext.ff" not in gradle.split("\nandroid {")[1], "plugin.gradle reads its settings outside android { }")
ok("pip install numpy" in read(".github/workflows/build-core.yml"), "the build installs what the patch test needs")

en = json.loads(read("locales/en.json"))
used = set()
for f in glob.glob("src/**/*.tsx", recursive=True):
    used |= set(re.findall(r"\btr\('([\w.]+)'", read(f)))
ok(not used - set(en), f"every tr() key exists in en.json {sorted(used - set(en)) or ''}")
print("\nALL PASSED" if not fails else f"\n{fails} FAILED")
sys.exit(1 if fails else 0)
