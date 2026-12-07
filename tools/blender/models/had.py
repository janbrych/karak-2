"""Kořenový had – článkované tělo z kořenů, hlava jako dřevěný klín."""
import math

from lib import PALETTE, empty, figure_base, gem, material, part, platform, prism, set_parent, strut, wedge

C = PALETTE["monsters"]["had"]
# osa těla: stočený ocas vzadu, tělo se zvedá do esa, hlava vpředu nahoře (vpředu = −Y)
PATH = [(0.24, 0.24, 0.11), (0.0, 0.3, 0.11), (-0.22, 0.18, 0.11), (-0.22, -0.04, 0.12),
        (-0.04, -0.06, 0.18), (0.06, 0.04, 0.34), (0.0, -0.02, 0.52)]


def build():
    bark, dark, eye = material(C["main"]), material(C["second"]), material(C["eye"], emission=2.5)
    root = empty("had")
    set_parent(figure_base("#3a2a1c"), root)
    prev = root
    for i in range(len(PATH) - 1):
        p0, p1 = PATH[i], PATH[i + 1]
        r = 0.05 + i * 0.008
        pieces = [strut(f"seg_{i}", p0, p1, r, r + 0.008, bark if i % 2 else dark, overlap=0.06),
                  # kořínky trčící z článku
                  prism(f"rootlet_{i}", 4, 0.018, 0.0, 0.1, dark, loc=p0, rot=(0.9, 0.6 * (-1) ** i, i * 1.3))]
        prev = part(f"seg_{i}", pieces, pivot=p0, parent=prev)
    hx, hy, hz = PATH[-1]
    part("head", [
        wedge("jaw", 0.2, 0.14, 0.3, bark, loc=(hx, hy + 0.04, hz), rot=(math.pi / 2, 0, 0)),
        wedge("brow", 0.22, 0.05, 0.22, dark, loc=(hx, hy + 0.06, hz + 0.07), rot=(math.pi / 2, 0, 0)),
        gem("eye_l", 0.03, eye, loc=(hx + 0.07, hy - 0.1, hz + 0.08), seed=3),
        gem("eye_r", 0.03, eye, loc=(hx - 0.07, hy - 0.1, hz + 0.08), seed=4),
    ], pivot=(hx, hy, hz), parent=prev)
    platform(rings=1, seed=23)
    return {"root": root, "height": 0.8, "animate": True}
