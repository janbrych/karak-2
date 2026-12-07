"""Sporový obláček – vznášející se shluk zelených krystalků, uvnitř svítí."""
import math
import random

from lib import PALETTE, empty, figure_base, gem, material, part, platform, set_parent

C = PALETTE["monsters"]["oblacek"]


def build():
    a, b, core = material(C["main"]), material(C["second"]), material(C["eye"], emission=2.2)
    root = empty("oblacek")
    set_parent(figure_base("#2f4a28"), root)
    rnd = random.Random(7)
    crystals = [gem("core", 0.13, core, loc=(0, 0, 0.75), seed=1, jitter=0.1)]
    for i in range(14):
        th, ph = rnd.uniform(0, 2 * math.pi), rnd.uniform(-0.9, 0.9)
        r = rnd.uniform(0.17, 0.26)
        crystals.append(gem(f"crystal_{i}", rnd.uniform(0.07, 0.12), a if i % 3 else b,
                            loc=(r * math.cos(th) * math.cos(ph), r * math.sin(th) * math.cos(ph), 0.75 + r * math.sin(ph)),
                            seed=i + 2, jitter=0.3))
    body = part("body", crystals, pivot=(0, 0, 0.75), parent=root)
    # dvě „oči“ – svítící úlomky vpředu
    part("head", [gem("eye_l", 0.04, core, loc=(0.07, -0.25, 0.8), seed=40),
                  gem("eye_r", 0.04, core, loc=(-0.07, -0.25, 0.8), seed=41)], pivot=(0, -0.2, 0.8), parent=body)
    platform(rings=1, seed=22)
    return {"root": root, "height": 1.0, "animate": True}
