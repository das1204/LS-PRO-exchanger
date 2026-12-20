import argparse
import json
import shutil
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

parser = argparse.ArgumentParser()
parser.add_argument("--unpacked-only", action="store_true")
args = parser.parse_args()

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8-sig"))
files = {"manifest.json", "LICENSE"}
for script in manifest["content_scripts"]:
    files.update(script.get("js", []))
    files.update(script.get("css", []))

for resource in manifest.get("web_accessible_resources", []):
    files.update(resource.get("resources", []))

sources = {}
for name in sorted(files):
    path = (root / name).resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise ValueError(f"Invalid extension file: {name}")
    sources[name] = path

out = root / "dist"
out.mkdir(exist_ok=True)
stem = f"LS-PRO-exchanger-{manifest['version']}"
unpacked = out / stem
unpacked.mkdir(exist_ok=True)
for name, path in sources.items():
    destination = unpacked / name
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(path, destination)

print(f"Unpacked: {unpacked}")
if not args.unpacked_only:
    archive = out / f"{stem}.zip"
    with ZipFile(archive, "w", ZIP_DEFLATED) as z:
        for name in sources:
            z.write(unpacked / name, name)
    print(f"ZIP: {archive}")
