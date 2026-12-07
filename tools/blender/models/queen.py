"""Houbová královna – vysoká postava z prolínajících se plodnic, koruna z fialových a tyrkysových klobouků, trůn z podhoubí."""
import math
import random

from lib import PALETTE, empty, gem, hexa, material, part, platform, prism, set_parent

C = PALETTE["monsters"]["queen"]
M = PALETTE["mushroom"]
SEAT = 0.42


def build():
    violet, teal = material(C["main"]), material(C["second"], emission=2.0)
    glow, mycel = material(C["eye"], emission=4.0), material("#d8ccb0")
    dark = material("#2a1f33")
    root = empty("queen")
    rnd = random.Random(9)
    # trůn z podhoubí: stupňovité hexagony + kořínky + opěradlo
    throne = [hexa("step0", 0.62, 0.12, dark, loc=(0, 0, 0)),
              hexa("step1", 0.5, 0.14, material("#3a2a45"), loc=(0, 0.04, 0.12)),
              hexa("seat", 0.36, 0.16, mycel, loc=(0, 0.06, 0.26)),
              prism("back", 6, 0.42, 0.2, 1.35, mycel, loc=(0, 0.34, 0.26), scale=(1, 0.3, 1), twist=math.pi / 6)]
    for i in range(10):
        a = rnd.uniform(0, 2 * math.pi)
        throne.append(prism(f"root_{i}", 4, 0.035, 0.0, rnd.uniform(0.25, 0.45), mycel,
                            loc=(0.5 * math.cos(a), 0.5 * math.sin(a), 0.05), rot=(rnd.uniform(-1, 1), rnd.uniform(0.6, 1.2), a)))
    part("throne", throne, pivot=(0, 0, 0), parent=root)
    # tělo: prolínající se plodnice, točené hexagony
    trunk = [prism(f"stalk_{i}", 6, 0.2 - i * 0.025, 0.17 - i * 0.025, 0.24, violet if i % 2 == 0 else dark,
                   loc=(0, 0, SEAT + i * 0.2), twist=i * 0.35) for i in range(4)]
    trunk += [prism(f"frill_{i}", 6, 0.3 - i * 0.04, 0.02, 0.06, teal if i == 1 else violet,
                    loc=(0, 0, SEAT + 0.18 + i * 0.22), twist=i * 0.5) for i in range(3)]
    trunk.append(prism("skirt", 6, 0.36, 0.2, 0.3, violet, loc=(0, -0.04, SEAT - 0.02), twist=math.pi / 6))
    body = part("body", trunk, pivot=(0, 0, SEAT + 0.1), parent=root)
    hz = SEAT + 0.86
    crown = []
    for i in range(7):
        a = i * 2 * math.pi / 7
        r = 0.13
        z = hz + 0.22 + 0.03 * (i % 2)
        crown += [prism(f"cstem_{i}", 6, 0.02, 0.02, 0.12, mycel, loc=(r * math.cos(a), r * math.sin(a), z - 0.06)),
                  prism(f"ccap_{i}", 6, 0.07, 0.0, 0.06, teal if i % 2 else glow, loc=(r * math.cos(a), r * math.sin(a), z + 0.05))]
    part("head", [prism("face", 6, 0.13, 0.11, 0.24, mycel, loc=(0, 0, hz)),
                  prism("hood", 6, 0.17, 0.12, 0.2, violet, loc=(0, 0.03, hz + 0.08)),
                  gem("eye_l", 0.03, glow, loc=(0.05, -0.12, hz + 0.13), seed=1),
                  gem("eye_r", 0.03, glow, loc=(-0.05, -0.12, hz + 0.13), seed=2),
                  *crown], pivot=(0, 0, hz), parent=body)
    for side, x in (("l", 0.24), ("r", -0.24)):
        sz = SEAT + 0.72
        part(f"arm_{side}", [
            prism(f"arm_{side}", 6, 0.05, 0.065, 0.44, violet, loc=(x * 1.1, -0.05, sz - 0.44), rot=(0.25, 0, 0)),
            prism(f"cuff_{side}", 6, 0.1, 0.0, 0.08, teal, loc=(x * 1.1, -0.15, sz - 0.46), rot=(math.pi, 0, 0)),
            *([prism("scepter", 6, 0.025, 0.025, 0.9, mycel, loc=(x * 1.15, -0.2, sz - 0.9)),
               gem("orb", 0.08, glow, loc=(x * 1.15, -0.2, sz + 0.05), seed=7)] if side == "r" else []),
        ], pivot=(x, 0, sz), parent=body)
    platform(rings=1, seed=28)
    return {"root": root, "height": 2.0, "animate": True}
