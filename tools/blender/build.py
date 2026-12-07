"""
Postaví modely z tools/blender/models/*.py → client/public/models/<jméno>.glb + docs/img/models/<jméno>.png.

  npm run models                 # všechny
  npm run models -- borek bedla  # jen vybrané

Každý soubor v models/ má funkci build() → dict:
  { "root": objekt, "height": výška pro kameru náhledu, "distance": vzdálenost kamery,
    "animate": True (idle/walk/attack/hit/death) nebo seznam klipů }
"""
import importlib.util
import pathlib
import sys
import time

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import lib  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
names = args or sorted(p.stem for p in (HERE / "models").glob("*.py") if not p.stem.startswith("_"))

ok, failed = [], []
for name in names:
    t0 = time.time()
    try:
        lib.reset()
        spec = importlib.util.spec_from_file_location(name, HERE / "models" / f"{name}.py")
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        info = mod.build()
        if info.get("animate"):
            lib.animate(info["root"], *([info["animate"]] if isinstance(info["animate"], (list, tuple)) else []))
        glb = lib.export_glb(name, [info["root"]])
        lib.mute_animations(info["root"])
        png = lib.render_preview(name, height=info.get("height", 1.4), distance=info.get("distance"),
                                 frame=info.get("preview_frame"))
        kb = glb.stat().st_size / 1024
        print(f"✓ {name}: {glb.relative_to(lib.ROOT)} ({kb:.0f} kB), {png.relative_to(lib.ROOT)} [{time.time() - t0:.1f} s]")
        ok.append(name)
    except Exception as e:  # pokračovat s dalšími modely
        import traceback
        traceback.print_exc()
        print(f"✗ {name}: {e}")
        failed.append(name)

# seznam modelů pro klienta (galerie, načítání)
import json  # noqa: E402
index = sorted(p.stem for p in lib.MODELS_OUT.glob("*.glb"))
(lib.MODELS_OUT / "index.json").write_text(json.dumps(index, indent=1) + "\n")

print(f"\nHotovo: {len(ok)} modelů" + (f", CHYBY: {', '.join(failed)}" if failed else ""))
sys.exit(1 if failed else 0)
