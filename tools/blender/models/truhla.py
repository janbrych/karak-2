"""Truhla – hranatá dřevěná truhla s kovovým kováním, uvnitř zlaté úlomky. Víko `lid` se otevírá (animace 4.7)."""
import random

from lib import PALETTE, chest, empty, gem, material, platform

I = PALETTE["items"]


def build():
    gold = material(I["relic"], emission=1.5, roughness=0.4)
    rnd = random.Random(2)
    shards = [gem(f"gold_{i}", rnd.uniform(0.04, 0.06), gold,
                  loc=(rnd.uniform(-0.2, 0.2), rnd.uniform(-0.12, 0.12), 0.27), seed=i) for i in range(9)]
    root = empty("truhla")
    chest("truhla", I["wood"], I["metal"], parent=root, body_extra=shards)
    platform(rings=1, seed=31)
    return {"root": root, "height": 0.6, "animate": ["open"]}
