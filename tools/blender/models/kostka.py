"""
Kostka k6 – ostré hrany, zkosené rohy, tečky jako vyřezané hexagony.
Stěny: +Z=1, −Z=6, +X=2, −X=5, −Y=3, +Y=4 (v glTF: +Y=1, −Y=6, +X=2, −X=5, +Z=3, −Z=4).
"""
import math

from lib import box, empty, hexa, material, platform, set_parent

S = 0.3  # hrana kostky
PIPS = {  # stěna → tečky v souřadnicích stěny (u, v) v násobcích S/4
    1: [(0, 0)],
    2: [(-1, -1), (1, 1)],
    3: [(-1, -1), (0, 0), (1, 1)],
    4: [(-1, -1), (-1, 1), (1, -1), (1, 1)],
    5: [(-1, -1), (-1, 1), (0, 0), (1, -1), (1, 1)],
    6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)],
}
# normála stěny, osa u, osa v, rotace hexu tečky (aby ležel ve stěně)
FACES = {
    1: ((0, 0, 1), (1, 0, 0), (0, 1, 0), (0, 0, 0)),
    6: ((0, 0, -1), (1, 0, 0), (0, 1, 0), (math.pi, 0, 0)),
    2: ((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, math.pi / 2, 0)),
    5: ((-1, 0, 0), (0, 1, 0), (0, 0, 1), (0, -math.pi / 2, 0)),
    3: ((0, -1, 0), (1, 0, 0), (0, 0, 1), (math.pi / 2, 0, 0)),
    4: ((0, 1, 0), (1, 0, 0), (0, 0, 1), (-math.pi / 2, 0, 0)),
}


def build():
    bone, pip = material("#efe6cf", roughness=0.6), material("#4a2f5a")
    root = empty("kostka")
    c = S / 2 + 0.02
    pieces = [box("cube", (S, S, S), bone, loc=(0, 0, c - S / 2), bevel=0.035)]
    for face, (n, u, v, rot) in FACES.items():
        for i, (a, b) in enumerate(PIPS[face]):
            k = S / 4
            loc = tuple(c * (ax == 2) + n[ax] * (S / 2 - 0.006) + u[ax] * a * k + v[ax] * b * k for ax in range(3))
            pieces.append(hexa(f"pip_{face}_{i}", 0.028, 0.012, pip, loc=loc, rot=rot))
    from lib import join
    die = join("die", pieces)
    set_parent(die, root)
    die.rotation_euler = (0.25, 0.0, 0.6)  # jen pro náhled; klient si kostku točí sám
    platform(rings=1, seed=33)
    return {"root": root, "height": 0.5, "distance": 1.4}
