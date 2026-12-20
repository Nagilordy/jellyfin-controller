"""Writes meta.json for the plugin zip, or adds a release to manifest.json.

Used by .github/workflows/release.yml:
  python3 .github/release.py meta               prints meta.json
  python3 .github/release.py manifest CHECKSUM  adds this version to manifest.json
"""
import datetime
import json
import os
import sys

GUID = "11ee9c0c-b5d6-4449-9552-f7ebc1511926"
NAME = "Controller Support"
OWNER = "Nagilordy"
REPO = "Nagilordy/jellyfin-controller"
DESCRIPTION = "Full controller support for the Jellyfin web app: move, open, back, tabs, search, menus and player controls with any standard controller, including the Steam Controller."
OVERVIEW = "Full controller support for Jellyfin's web app."
CATEGORY = "General"
TARGET_ABI = "12.0.0.0"

version = os.environ["VERSION"]
full_version = version + ".0"
changelog = os.environ.get("CHANGELOG", "")
timestamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def meta():
    print(json.dumps({
        "guid": GUID,
        "name": NAME,
        "description": DESCRIPTION,
        "overview": OVERVIEW,
        "owner": OWNER,
        "category": CATEGORY,
        "version": full_version,
        "targetAbi": TARGET_ABI,
        "changelog": changelog,
        "timestamp": timestamp,
        "status": "Active",
        "autoUpdate": True,
        "assemblies": ["Jellyfin.Plugin.Controller.dll"],
    }, indent=2))


def manifest(checksum):
    path = "manifest.json"
    with open(path, encoding="utf-8") as f:
        plugins = json.load(f)
    entry = next((p for p in plugins if p["guid"] == GUID), None)
    if entry is None:
        entry = {"guid": GUID, "versions": []}
        plugins.append(entry)
    entry.update({
        "name": NAME,
        "description": DESCRIPTION,
        "overview": OVERVIEW,
        "owner": OWNER,
        "category": CATEGORY,
    })
    entry["versions"] = [v for v in entry["versions"] if v["version"] != full_version]
    entry["versions"].insert(0, {
        "version": full_version,
        "changelog": changelog,
        "targetAbi": TARGET_ABI,
        "sourceUrl": f"https://github.com/{REPO}/releases/download/v{version}/jellyfin-controller_{full_version}.zip",
        "checksum": checksum,
        "timestamp": timestamp,
    })
    with open(path, "w", encoding="utf-8") as f:
        json.dump(plugins, f, indent=2)
        f.write("\n")


if __name__ == "__main__":
    if sys.argv[1] == "meta":
        meta()
    elif sys.argv[1] == "manifest":
        manifest(sys.argv[2])
