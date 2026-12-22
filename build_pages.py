"""Assemble the public static editor from a fixed set of project assets."""
from pathlib import Path
import gzip
import json
import shutil

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "_site"
WEB = ROOT / "web"
PAGES = ROOT / "pages"

def tongue_rig(stream):
    header = stream.read(20)
    size = int.from_bytes(header[12:16], "little")
    mesh = json.loads(stream.read(size))["meshes"][0]
    return mesh["extras"].get("tongueRig")


def check_mouth():
    # Read just the JSON headers. The old compact model had tongueOut
    # but no lip / incisor contact points or flexible tongue mesh.
    with gzip.open(WEB / "head.glb.gz") as local, gzip.open(PAGES / "head.bin") as compact:
        size = int.from_bytes(compact.read(4), "little")
        _, table = json.loads(compact.read(size))
        compact.read(-size % 4)
        rig = tongue_rig(compact)
        if not rig or rig != tongue_rig(local):
            raise ValueError("Repack pages/head.bin with the current tongue rig from web/head.glb.gz")
        keys = json.loads((PAGES / "face.json").read_bytes())["targets"]
        slot = keys.index("tongueOut") + 1
        if not any(row[:3] == ["Mouth", slot, "position"] for row in table):
            raise ValueError("Missing tongue extension in the compact mouth mesh")


def copy_assets(source, names):
    for name in names.split():
        path = OUT / name
        path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source / name, path)

if __name__ == "__main__":
    check_mouth()
    copy_assets(PAGES, """
        index.html launch.js web.css lotus.svg face.json head.bin
        demo0.png demo1.png credits.txt ai.txt
    """)
    copy_assets(WEB, """
        Silk.png Cuts1.png Cuts2.png Cuts3.png
        character.css atelier_goblin.js atelier_ai.js
        atelier_skin.js pores.jpg roughness.jpg relief.bin
        atelier.js atelier_compact.js atelier_guard.js atelier_monk.js
        atelier_cloth.js atelier_gaze.js atelier_glasses.js atelier_habit.js
        atelier_hats.js atelier_makehuman.js atelier_marks.js atelier_mh_data.js
        atelier_palms.js atelier_photo.js atelier_silk.js atelier_tailoring.js
        atelier_tongue.js v6_materials.js v6_sculpt_materials.js
        three/LICENSE three/build/three.core.js three/build/three.module.js
        three/examples/jsm/loaders/GLTFLoader.js
        three/examples/jsm/utils/BufferGeometryUtils.js
        three/examples/jsm/utils/SkeletonUtils.js
    """)
