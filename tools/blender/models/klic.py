"""Klíč – velký kovový klíč s šestiúhelníkovým očkem."""
import math

from lib import PALETTE, assembly, box, empty, hexa, material, platform, prism, set_parent

I = PALETTE["items"]


def build():
    brass = material(I["key"], roughness=0.45)
    root = empty("klic")
    # očko = šestiúhelníkový prstenec ze šesti trámků
    ring = []
    for i in range(6):
        a = i * math.pi / 3
        ring.append(box(f"ring_{i}", (0.16, 0.045, 0.04), brass,
                        loc=(0.13 * math.cos(a + math.pi / 6), 0, 0.13 * math.sin(a + math.pi / 6)), rot=(0, -a - math.pi / 6 + math.pi / 2, 0)))
    key = assembly("key", [
        *ring,
        hexa("gem", 0.04, 0.05, material("#3fd0c0", emission=2.0), loc=(0, -0.025, 0), rot=(math.pi / 2, 0, 0)),
        box("shaft", (0.04, 0.04, 0.42), brass, loc=(0, 0, -0.33)),
        box("bit1", (0.1, 0.035, 0.04), brass, loc=(0.06, 0, -0.5)),
        box("bit2", (0.07, 0.035, 0.04), brass, loc=(0.045, 0, -0.42)),
    ], loc=(0, 0, 0.7), rot=(0, 0, 0))  # leží na zemi
    set_parent(key, root)
    # stojí na podstavci jako ostatní předměty, ve hře se pomalu točí a vznáší
    set_parent(hexa("pedestal", 0.2, 0.07, material("#8a8f80")), root)
    set_parent(hexa("pedestal_ring", 0.205, 0.018, material(I["key"], emission=2.0), loc=(0, 0, 0.02)), root)
    platform(rings=1, seed=32)
    return {"root": root, "height": 0.9, "distance": 1.8}
