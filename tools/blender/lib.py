"""
Knihovna pro stavbu low-poly modelů v Blenderu (krok 4.2).

Všechno se skládá z hranatých tvarů (šestiboké hranoly, kužely, kvádry, klíny), barvy jsou
z client/src/scene/palette.json. Model se exportuje do .glb (pro hru) a vyrenderuje se náhled.
Spouští se přes build.py:  blender -b --factory-startup -P tools/blender/build.py -- [jména]
"""
from __future__ import annotations

import json
import math
import pathlib
import random

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

ROOT = pathlib.Path(__file__).resolve().parents[2]
PALETTE = json.loads((ROOT / "client/src/scene/palette.json").read_text())
MODELS_OUT = ROOT / "client/public/models"
PREVIEW_OUT = ROOT / "docs/img/models"


# ------------------------------------------------------------------ scéna
def reset() -> None:
    """Prázdná scéna (bez výchozí krychle, světla a kamery)."""
    _materials.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.objects, bpy.data.armatures, bpy.data.actions):
        for block in list(coll):
            coll.remove(block)
    bpy.context.scene.render.fps = 30


def hex_color(h: str) -> tuple[float, float, float, float]:
    """'#rrggbb' → lineární RGBA (Blender pracuje v lineárním prostoru)."""
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (lin[0], lin[1], lin[2], 1.0)


_materials: dict[str, bpy.types.Material] = {}


def material(color: str, emission: float = 0.0, roughness: float = 0.88, name: str | None = None) -> bpy.types.Material:
    """Matný materiál jedné barvy; `emission` > 0 = svítí (houby, oči, magie)."""
    key = f"{color}|{emission}|{roughness}"
    if key in _materials:
        return _materials[key]
    m = bpy.data.materials.new(name or f"c{color.lstrip('#')}{'_glow' if emission else ''}")
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = hex_color(color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = 0.0
    if emission > 0:
        bsdf.inputs["Emission Color"].default_value = hex_color(color)
        bsdf.inputs["Emission Strength"].default_value = emission
    _materials[key] = m
    return m


# ------------------------------------------------------------------ tvary
def _object(name: str, bm: bmesh.types.BMesh, mat: bpy.types.Material | None) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = False  # ploché stěny
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def prism(name: str, sides: int, r_bottom: float, r_top: float, height: float, mat=None,
          loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), twist: float = 0.0) -> bpy.types.Object:
    """Hranol / komolý kužel s `sides` stěnami, základna v z=0 (vrchol r_top=0 → jehlan)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=sides,
                          radius1=r_bottom, radius2=max(r_top, 0.0001), depth=height)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, height / 2))
    if twist:
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(twist, 3, "Z"))
    if r_top <= 0.0001:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)
    obj = _object(name, bm, mat)
    obj.location, obj.rotation_euler, obj.scale = loc, Euler(rot), scale
    return obj


def hexa(name: str, radius: float, height: float, mat=None, **kw) -> bpy.types.Object:
    """Šestiboký hranol (základní stavební kámen celého stylu)."""
    return prism(name, 6, radius, radius, height, mat, **kw)


def box(name: str, size=(1, 1, 1), mat=None, loc=(0, 0, 0), rot=(0, 0, 0), bevel: float = 0.0) -> bpy.types.Object:
    """Kvádr se základnou v z=0; `bevel` zkosí hrany (jedna úroveň – zůstane hranatý)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=bm.verts, vec=size)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, size[2] / 2))
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES")
    obj = _object(name, bm, mat)
    obj.location, obj.rotation_euler = loc, Euler(rot)
    return obj


def gem(name: str, radius: float, mat=None, loc=(0, 0, 0), seed: int = 0, jitter: float = 0.18) -> bpy.types.Object:
    """Hranatý „kamínek“ (ikosaedr bez dělení, trochu pokřivený) – náhrada koule."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=radius)
    rnd = random.Random(seed)
    for v in bm.verts:
        v.co *= 1 + rnd.uniform(-jitter, jitter)
    obj = _object(name, bm, mat)
    obj.location = loc
    return obj


def wedge(name: str, w: float, d: float, h: float, mat=None, loc=(0, 0, 0), rot=(0, 0, 0)) -> bpy.types.Object:
    """Klín (trojboký hranol) – čepele, hlavy hadů, střechy."""
    bm = bmesh.new()
    pts = [(-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (0, -d / 2, h), (-w / 2, d / 2, 0), (w / 2, d / 2, 0), (0, d / 2, h)]
    v = [bm.verts.new(p) for p in pts]
    for f in [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]:
        bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = _object(name, bm, mat)
    obj.location, obj.rotation_euler = loc, Euler(rot)
    return obj


def join(name: str, objs: list[bpy.types.Object]) -> bpy.types.Object:
    """Spojí části do jednoho objektu (méně draw callů ve hře)."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    obj.data.name = name
    return obj


def apply_transforms(obj: bpy.types.Object) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)


def figure_base(color: str, name: str = "base") -> bpy.types.Object:
    """Šestiboký podstavec figurky (jako u deskové hry)."""
    r = PALETTE["size"]["figureBase"]
    return join(name, [
        hexa(f"{name}_a", r, 0.06, material("#2a3022")),
        hexa(f"{name}_b", r * 0.9, 0.05, material(color), loc=(0, 0, 0.06)),
    ])


# ------------------------------------------------------------------ export a náhled
def export_glb(name: str, objects: list[bpy.types.Object] | None = None) -> pathlib.Path:
    MODELS_OUT.mkdir(parents=True, exist_ok=True)
    path = MODELS_OUT / f"{name}.glb"
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects or bpy.context.scene.objects:
        o.select_set(True)
        for c in o.children_recursive:
            c.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", use_selection=True, export_apply=True,
        export_yup=True, export_animations=True, export_animation_mode="ACTIONS",
        export_merge_animation="NLA_TRACK", export_anim_slide_to_zero=True,  # stopa „walk“ na všech částech = 1 animace
        export_force_sampling=True, export_lights=False, export_cameras=False,
    )
    return path


def _look_at(obj: bpy.types.Object, target: Vector) -> None:
    obj.rotation_euler = (target - obj.location).to_track_quat("-Z", "Y").to_euler()


def render_preview(name: str, height: float = 1.4, distance: float | None = None, frame: int | None = None) -> pathlib.Path:
    """Náhled 3/4 shora se světlem podle palety (pro dokumentaci a schválení stylu)."""
    PREVIEW_OUT.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    for engine in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        try:
            scene.render.engine = engine
            break
        except TypeError:
            continue
    scene.render.resolution_x = scene.render.resolution_y = 512
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "Standard"
    if frame is not None:
        scene.frame_set(frame)

    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = hex_color(PALETTE["background"])
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
    scene.world = world

    L = PALETTE["light"]
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.2
    sun.data.color = hex_color(L["sun"])[:3]
    sun.data.angle = math.radians(8)
    sun.location = (L["sunPosition"][0], -L["sunPosition"][2], L["sunPosition"][1])
    _look_at(sun, Vector((0, 0, 0)))
    fill = bpy.data.objects.new("fill", bpy.data.lights.new("fill", "SUN"))
    fill.data.energy = 1.6
    fill.data.color = hex_color(L["sky"])[:3]
    fill.location = (-5, -6, 4)
    _look_at(fill, Vector((0, 0, 0)))
    scene.collection.objects.link(sun)
    scene.collection.objects.link(fill)

    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = 50
    d = distance or height * 1.9 + 0.9
    cam.location = (-d * 0.38, -d * 0.9, height * 0.55 + d * 0.42)
    _look_at(cam, Vector((0, 0, height * 0.45)))
    scene.collection.objects.link(cam)
    scene.camera = cam

    path = PREVIEW_OUT / f"{name}.png"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    for o in (sun, fill, cam):
        bpy.data.objects.remove(o, do_unlink=True)
    return path


# ------------------------------------------------------------------ figurky z částí
def empty(name: str, loc=(0, 0, 0)) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_size = 0.2
    obj.location = loc
    bpy.context.scene.collection.objects.link(obj)
    return obj


def part(name: str, pieces: list[bpy.types.Object], pivot=(0, 0, 0), parent: bpy.types.Object | None = None) -> bpy.types.Object:
    """
    Spojí kousky do jedné části postavy s počátkem v kloubu `pivot` (rameno, kyčel, krk).
    Kolem počátku se pak část otáčí v animaci (krok 4.7).
    """
    obj = join(name, pieces) if len(pieces) > 1 else pieces[0]
    obj.name = name
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    p = Vector(pivot)
    obj.data.transform(Matrix.Translation(-p))
    obj.location = p
    bpy.context.view_layer.update()
    if parent:
        set_parent(obj, parent)
    return obj


def assembly(name: str, pieces: list[bpy.types.Object], loc=(0, 0, 0), rot=(0, 0, 0)) -> bpy.types.Object:
    """
    Předmět poskládaný kolem počátku (meč, hůl, kopí…), pak umístěný a natočený jako celek.
    Typicky: rukojeť v počátku, čepel ve směru +Z.
    """
    obj = join(name, pieces) if len(pieces) > 1 else pieces[0]
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.location, obj.rotation_euler = loc, Euler(rot)
    bpy.context.view_layer.update()
    return obj


def set_parent(child: bpy.types.Object, parent: bpy.types.Object) -> None:
    """Rodič bez posunu dítěte ve světě."""
    bpy.context.view_layer.update()  # matrix_world se po změně location sama nepřepočítá
    world = child.matrix_world.copy()
    child.parent = parent
    child.matrix_world = world


def platform(rings: int = 1, seed: int = 1) -> list[bpy.types.Object]:
    """Kousek dlaždice pod figurku do náhledu (nevyváží se – jen pro render)."""
    rnd = random.Random(seed)
    hexr = PALETTE["size"]["hex"]
    w = math.sqrt(3) * hexr
    out = []
    floors = PALETTE["stone"]["floor"]
    for q in range(-rings, rings + 1):
        for r in range(max(-rings, -q - rings), min(rings, -q + rings) + 1):
            # stejné rozložení jako v klientu: špička malého hexu ve směru „dopředu“
            x, y = w * (q + r / 2), 1.5 * hexr * r
            h = 0.3 + rnd.random() * 0.08
            out.append(hexa(f"plat_{q}_{r}", hexr - PALETTE["size"]["hexGap"], h, material(rnd.choice(floors)),
                            loc=(x, y, -h), rot=(0, 0, math.pi / 6)))
    return out


# ------------------------------------------------------------------ společná kostra hrdinů
HIP_Z, SHOULDER_Z, NECK_Z = 0.46, 0.78, 0.86


def humanoid(name: str, colors: dict, *, width: float = 1.0, robe: str | None = None,
             torso: list | None = None, head: list | None = None, hand_l: list | None = None,
             hand_r: list | None = None, back: list | None = None, sleeve: str | None = None) -> dict:
    """
    Postava hrdiny z částí s klouby: base, leg_l/r, body, head, arm_l/r (jména používají animace).
    `robe` = barva roucha/pláště přes nohy, `torso`/`head`/`hand_*`/`back` = vlastní kousky.
    """
    main, second, skin = material(colors["main"]), material(colors["second"]), material(colors["skin"])
    dark = material("#2a2c26")
    root = empty(name)
    base = figure_base(colors["second"])
    set_parent(base, root)
    sx = 0.12 * width
    legs = []
    for side, x in (("l", sx), ("r", -sx)):
        legs.append(part(f"leg_{side}", [
            prism(f"thigh_{side}", 6, 0.075, 0.09, 0.22, second, loc=(x, 0, 0.2)),
            prism(f"boot_{side}", 6, 0.095, 0.08, 0.1, dark, loc=(x, -0.02, 0.11)),
        ], pivot=(x, 0, HIP_Z), parent=root))

    pieces = list(torso or [prism("torso", 6, 0.18 * width, 0.24 * width, 0.36, main, loc=(0, 0, 0.46))])
    if robe:
        # roucho / plášť: rozšířený šestiboký kužel přes nohy
        pieces.append(prism("robe", 6, 0.27 * width, 0.2 * width, 0.42, material(robe), loc=(0, 0, 0.13)))
    body = part("body", pieces, pivot=(0, 0, HIP_Z), parent=root)

    head_obj = part("head", [prism("neck", 6, 0.06, 0.06, 0.06, skin, loc=(0, 0, NECK_Z - 0.02)),
                             *(head or [prism("skull", 6, 0.13, 0.12, 0.2, skin, loc=(0, 0, NECK_Z + 0.02))])],
                    pivot=(0, 0, NECK_Z + 0.02), parent=body)

    ax = 0.26 * width
    sleeve_mat = material(sleeve) if sleeve else main
    arms = []
    for side, x, extra in (("l", ax, hand_l), ("r", -ax, hand_r)):
        arms.append(part(f"arm_{side}", [
            prism(f"upper_{side}", 6, 0.06, 0.075, 0.28, sleeve_mat, loc=(x, 0, SHOULDER_Z - 0.28)),
            prism(f"hand_{side}", 6, 0.055, 0.055, 0.07, skin, loc=(x, 0, SHOULDER_Z - 0.34)),
            *(extra or []),
        ], pivot=(x, 0, SHOULDER_Z), parent=body))
    if back:
        part("back", back, pivot=(0, 0.15, 0.7), parent=body)
    return {"root": root, "base": base, "legs": legs, "body": body, "head": head_obj, "arms": arms}


# ------------------------------------------------------------------ truhla (mimik + rekvizita)
def chest(name: str, wood: str, metal: str, *, w: float = 0.62, d: float = 0.42, h: float = 0.3,
          lid_h: float = 0.16, open_angle: float = 0.0, parent=None,
          body_extra: list | None = None, lid_extra: list | None = None) -> dict:
    """Hranatá truhla s kováním. Víko je samostatná část `lid` s pantem vzadu (otevírá se kolem osy X)."""
    W, M = material(wood), material(metal)
    body = part("chest_body", [
        box("box", (w, d, h), W, bevel=0.012),  # box() má základnu v z=0
        box("band_l", (0.05, d + 0.02, h + 0.005), M, loc=(w * 0.3, 0, 0)),
        box("band_r", (0.05, d + 0.02, h + 0.005), M, loc=(-w * 0.3, 0, 0)),
        box("lock", (0.08, 0.04, 0.09), M, loc=(0, -d / 2 - 0.015, h - 0.1)),
        *(body_extra or []),
    ], pivot=(0, 0, 0), parent=parent)
    lid = part("lid", [
        prism("lid_top", 4, 0.7071, 0.45, lid_h, W, loc=(0, 0, h), twist=math.pi / 4, scale=(w, d, 1)),
        box("lid_band_l", (0.05, d + 0.03, 0.04), M, loc=(w * 0.3, 0, h)),
        box("lid_band_r", (0.05, d + 0.03, 0.04), M, loc=(-w * 0.3, 0, h)),
        *(lid_extra or []),
    ], pivot=(0, d / 2, h), parent=body)
    lid.rotation_euler.x = -open_angle  # záporně = víko se zvedá dopředu nahoru
    return {"body": body, "lid": lid}


def strut(name: str, p0, p1, r0: float, r1: float | None = None, mat=None, sides: int = 6, overlap: float = 0.0) -> bpy.types.Object:
    """Hranol z bodu p0 do bodu p1 (nohy pavouka, články hada, kořeny)."""
    d = Vector(p1) - Vector(p0)
    length = d.length + overlap
    o = prism(name, sides, r0, r0 if r1 is None else r1, length, mat, loc=Vector(p0) - d.normalized() * overlap / 2)
    o.rotation_euler = (0, math.acos(max(-1, min(1, d.z / d.length))), math.atan2(d.y, d.x))  # XYZ: náklon, pak otočení
    return o



# ------------------------------------------------------------------ animace (krok 4.7)
FPS = 30
CLIPS = ("idle", "walk", "attack", "hit", "death")


def _parts(root) -> dict:
    by = {o.name: o for o in root.children_recursive}
    legs = sorted([o for n, o in by.items() if n.startswith("leg_")], key=lambda o: o.name)
    return {
        "body": by.get("body") or by.get("chest_body"), "head": by.get("head"),
        "arm_l": by.get("arm_l"), "arm_r": by.get("arm_r"), "legs": legs,
        "segs": sorted([o for n, o in by.items() if n.startswith("seg_")], key=lambda o: o.name),
        "lid": by.get("lid"),
    }


def _clip_keys(clip: str, p: dict) -> tuple[int, dict]:
    """Vrátí (délka ve snímcích, {objekt: [(snímek, Δpozice, Δrotace, měřítko)]}). Rotace v radiánech kolem os X, Y, Z."""
    K: dict = {}

    def key(obj, f, loc=(0, 0, 0), rot=(0, 0, 0), sc=(1, 1, 1)):
        if obj is not None:
            K.setdefault(obj, []).append((f, loc, rot, sc))

    body, head, al, ar, legs, segs, lid = (p[k] for k in ("body", "head", "arm_l", "arm_r", "legs", "segs", "lid"))
    walker = bool(legs) and legs[0].name in ("leg_l", "leg_r")
    humanoid = walker and al is not None
    if clip == "idle":  # dýchání, smyčka 1,6 s
        n = 48
        for f, t in ((0, 0), (24, 1), (48, 0)):
            key(body, f, loc=(0, 0, 0.012 * t), rot=(0, 0, 0.04 * t if not walker else 0))
            key(head, f, rot=(0.06 * t, 0, 0.08 * t))
            key(al, f, rot=(0.06 * t, -0.04 * t, 0))
            key(ar, f, rot=(-0.06 * t, 0.04 * t, 0))
            key(lid, f, rot=(-0.15 * t, 0, 0))
            for i, s in enumerate(segs):
                key(s, f, rot=(0, 0, 0.12 * (t - 0.5) * (-1) ** i))
    elif clip == "walk":  # chůze (nohy) nebo poskok (bez nohou), smyčka
        n = 20
        for f, t in ((0, 1), (5, 0), (10, -1), (15, 0), (20, 1)):
            up = 1 - abs(t)
            if walker:
                key(body, f, loc=(0, 0, 0.03 * up))
                for leg in legs:
                    key(leg, f, rot=(0.5 * t * (1 if leg.name.endswith("l") else -1), 0, 0))
                key(al, f, rot=(-0.4 * t, 0, 0))
                key(ar, f, rot=(0.4 * t, 0, 0))
            else:
                key(body, f, loc=(0, 0, 0.12 * up), sc=(1 + 0.06 * (1 - up), 1 + 0.06 * (1 - up), 1 - 0.1 * (1 - up)))
                for i, leg in enumerate(legs):  # pavoučí nohy kmitají střídavě
                    key(leg, f, rot=(0, 0, 0.25 * t * (-1) ** i))
                for i, s in enumerate(segs):
                    key(s, f, rot=(0, 0, 0.3 * t * (-1) ** i))
            key(head, f, rot=(0.05 * up, 0, 0))
    elif clip == "attack":  # nápřah a úder (hrdinové), výpad / kousnutí (příšery)
        n = 24
        if humanoid:
            for f, arm, lean in ((0, 0, 0), (8, -2.3, -0.08), (13, -1.1, 0.18), (24, 0, 0)):
                key(ar, f, rot=(arm, 0, 0))
                key(al, f, rot=(-0.3 * lean / 0.18 if lean > 0 else 0, 0, 0))
                key(body, f, rot=(lean, 0, 0.25 * lean / 0.18 if lean > 0 else 0))
        else:
            for f, t in ((0, 0), (8, -0.3), (13, 1), (24, 0)):
                key(body, f, loc=(0, -0.15 * max(t, 0), 0.04 * max(t, 0)), rot=(0.25 * t, 0, 0))
                key(head, f, rot=(0.3 * t, 0, 0))
                key(lid, f, rot=(-0.5 * max(-t, 0) * 3 + 0.9 * max(t, 0), 0, 0))
                for i, s in enumerate(segs):
                    key(s, f, rot=(0.15 * t * (i / max(len(segs) - 1, 1)), 0, 0))
    elif clip == "hit":  # zásah: ucuknutí dozadu
        n = 15
        for f, t in ((0, 0), (3, 1), (15, 0)):
            key(body, f, loc=(0, 0.05 * t, 0), rot=(-0.3 * t, 0, 0), sc=(1 + 0.06 * t, 1 + 0.06 * t, 1 - 0.08 * t))
            key(head, f, rot=(-0.3 * t, 0, 0))
            key(al, f, rot=(-0.5 * t, 0, 0.3 * t))
            key(ar, f, rot=(-0.5 * t, 0, -0.3 * t))
            key(lid, f, rot=(0.6 * t, 0, 0))
    elif clip == "death":  # hrdina padne na záda, příšera se sesune a zmenší
        n = 36
        for f, t in ((0, 0), (8, -0.15), (24, 1), (36, 1)):
            if humanoid:
                key(body, f, loc=(0, 0.08 * t, -0.3 * max(t, 0)), rot=(-1.45 * t, 0, 0))
                key(head, f, rot=(-0.4 * t, 0, 0.3 * t))
                key(al, f, rot=(-1.2 * t, 0, 0.5 * t))
                key(ar, f, rot=(-1.2 * t, 0, -0.5 * t))
                for leg in legs:
                    key(leg, f, rot=(0.6 * t, 0, 0))
            else:
                s = 1 - 0.55 * max(t, 0)
                key(body, f, loc=(0, 0, -0.25 * max(t, 0)), rot=(0, 0, 1.2 * t), sc=(s, s, s * (1 - 0.2 * max(t, 0))))
                key(lid, f, rot=(1.0 * max(t, 0), 0, 0))
                for i, leg in enumerate(legs):
                    key(leg, f, rot=(0, -0.9 * max(t, 0), 0), sc=(s, s, s))
                for i, sg in enumerate(segs):
                    key(sg, f, rot=(0, 0.4 * max(t, 0), 0.3 * t * (-1) ** i))
    elif clip == "open":  # truhla: víko se odklopí a lehce dopruží
        n = 20
        for f, t in ((0, 0), (12, 1.15), (20, 1.0)):
            key(lid, f, rot=(-1.5 * t, 0, 0))
    else:
        raise KeyError(clip)
    return n, K


def animate(root, clips=CLIPS) -> list[str]:
    """
    Přidá animace na části s klouby (body, head, arm_*, leg_*, seg_*, lid). Každý klip = NLA stopa se stejným
    jménem na všech animovaných částech → v glTF jedna animace „idle“, „walk“…
    """
    p = _parts(root)
    for clip in clips:
        n, K = _clip_keys(clip, p)
        for obj, keys in K.items():
            rest = (obj.location.copy(), obj.rotation_euler.copy(), obj.scale.copy())
            obj.animation_data_create()
            act = bpy.data.actions.new(f"{clip}_{obj.name}")
            obj.animation_data.action = act
            for f, dl, dr, sc in keys:
                obj.location = rest[0] + Vector(dl)
                obj.rotation_euler = Euler([rest[1][i] + dr[i] for i in range(3)])
                obj.scale = Vector([rest[2][i] * sc[i] for i in range(3)])
                for path in ("location", "rotation_euler", "scale"):
                    obj.keyframe_insert(path, frame=f)
            obj.animation_data.action = None
            track = obj.animation_data.nla_tracks.new()
            track.name = clip
            strip = track.strips.new(clip, 0, act)
            if hasattr(strip, "action_slot") and act.slots:
                strip.action_slot = act.slots[0]
            obj.location, obj.rotation_euler, obj.scale = rest
    return list(clips)


def mute_animations(root) -> None:
    """Po exportu: náhled se renderuje v klidové póze (bez vlivu NLA stop)."""
    for o in [root, *root.children_recursive]:
        if o.animation_data:
            for t in o.animation_data.nla_tracks:
                t.mute = True
