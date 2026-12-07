"""Kořenový průchod – obří kořeny tvořící oblouk, svítí tyrkysově (portál na dlaždici)."""
import math
import random

from lib import empty, gem, hexa, material, part, platform, strut

TEAL = "#3fd0c0"


def build():
    root_mat, glow = material("#6a4a2a"), material(TEAL, emission=3.0)
    root = empty("oblouk")
    rnd = random.Random(4)
    pieces = []
    for side in (1, -1):
        for strand in range(3):
            off = (strand - 1) * 0.06
            pts = [(side * (0.55 + 0.05 * strand), off, 0.0), (side * 0.5, off, 0.45), (side * 0.38, off, 0.85),
                   (side * 0.12, off, 1.05), (0.0, off, 1.08)]
            for i in range(len(pts) - 1):
                r = 0.07 - i * 0.012
                pieces.append(strut(f"root_{side}_{strand}_{i}", pts[i], pts[i + 1], r, r - 0.01, root_mat, overlap=0.05))
    for i in range(7):  # svítící výhonky na oblouku
        a = math.pi * (i + 0.5) / 7
        pieces.append(gem(f"glow_{i}", 0.035, glow, loc=(0.5 * math.cos(a), -0.08, 0.1 + 0.95 * math.sin(a)), seed=i))
    part("arch", pieces, pivot=(0, 0, 0), parent=root)
    part("portal", [hexa("veil", 0.36, 0.02, material(TEAL, emission=1.2), loc=(0, 0, 0.5), rot=(math.pi / 2, 0, 0),
                         scale=(1, 1.35, 1))], pivot=(0, 0, 0.5), parent=root)
    platform(rings=1, seed=34)
    return {"root": root, "height": 1.2}
