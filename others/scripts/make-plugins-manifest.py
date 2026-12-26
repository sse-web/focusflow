#!/usr/bin/env python3
"""Usage: make-plugins-manifest.py <folder with plugin APKs> <version> <download base URL>"""
import hashlib, json, os, sys

folder, version, base = sys.argv[1:4]
plugins = []
for name, pid in [("shield-plus", "shield"), ("reel-scroller", "reels"), ("exam-wallpaper", "wallpaper"), ("time-lock", "timelock"),
                  ("widget", "widget"), ("language", "language"), ("sounds", "sounds")]:
    file = f"FocusFlow-Plugin-{name}-v{version}.apk"
    data = open(os.path.join(folder, file), "rb").read()  # a missing plugin fails the release
    plugins.append({"id": pid, "packageName": f"sse.world.focusflow.plugin.{pid}", "version": version, "size": len(data),
                    "sha256": hashlib.sha256(data).hexdigest(), "url": f"{base}/{file}", "minCoreVersion": "3.5.0"})
json.dump({"schema": 1, "plugins": plugins}, open(os.path.join(folder, "FocusFlow-plugins.json"), "w"), indent=2)
print(f"wrote FocusFlow-plugins.json with {len(plugins)} plugins")
