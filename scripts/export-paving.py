"""Extract the local game's paving texture for the offline Blender project."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
import struct
import gzip
import base64
import sys


raw=gzip.decompress(Path("public/university.bin").read_bytes())
offset=struct.unpack_from("<I",raw)[0]
commands=json.loads(raw[4:4+offset])[-1]["paths"]
code=Path("client/paving.mjs").read_text(encoding="utf8").replace("export function","function")
with sync_playwright() as api:
    browser=api.chromium.launch(channel="msedge")
    try:
        page=browser.new_page()
        page.add_script_tag(content=code)
        data=page.evaluate("paths => schoolPaving(paths,4).toDataURL().split(',')[1]",commands)
        Path(sys.argv[1]).write_bytes(base64.b64decode(data))
    finally:
        browser.close()
print("Saved",len(commands),"path commands to",sys.argv[1])
