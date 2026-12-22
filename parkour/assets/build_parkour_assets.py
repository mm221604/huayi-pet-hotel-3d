import math
import os
import random
import bpy
from mathutils import Vector

OUT_DIR = os.path.dirname(os.path.abspath(__file__))
random.seed(7)


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()


MATS = {}
PALETTE = {
    "gunmetal": ("2b2f36", 0.42, 0.95, None, 0),
    "steel": ("7d848c", 0.3, 1.0, None, 0),
    "polymer": ("15171a", 0.62, 0.05, None, 0),
    "armor_white": ("b9bec4", 0.42, 0.25, None, 0),
    "armor_dark": ("33383f", 0.48, 0.6, None, 0),
    "orange": ("e8641b", 0.45, 0.2, None, 0),
    "fabric": ("1c2126", 0.95, 0.0, None, 0),
    "black_skin": ("0b0909", 0.28, 0.0, None, 0),
    "claw": ("1a1613", 0.3, 0.0, None, 0),
    "glow_cyan": ("08202a", 0.4, 0.0, "2fd8ff", 1),
    "glow_red": ("2a0504", 0.4, 0.0, "ff2a14", 1),
    "glow_amber": ("2a1602", 0.4, 0.0, "ff9a1f", 1),
}


def mat(name):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    if name == "fur":
        b.inputs["Roughness"].default_value = 0.9
        a = m.node_tree.nodes.new("ShaderNodeVertexColor")
        a.layer_name = "Col"
        m.node_tree.links.new(a.outputs["Color"], b.inputs["Base Color"])
    else:
        col, rough, metal, emi, strength = PALETTE[name]
        b.inputs["Base Color"].default_value = (*srgb(col), 1)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        if emi:
            b.inputs["Emission Color"].default_value = (*srgb(emi), 1)
            b.inputs["Emission Strength"].default_value = strength
    MATS[name] = m
    return m


def finish(o, m, smooth=False):
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.data.materials.clear()
    o.data.materials.append(mat(m))
    if smooth:
        bpy.ops.object.shade_smooth()
    return o


def box(loc, size, m, rot=(0, 0, 0), bevel=0.12):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        d = o.modifiers.new("b", "BEVEL")
        d.width = min(size) * bevel
        d.segments = 2
        bpy.ops.object.modifier_apply(modifier=d.name)
    return finish(o, m)


def cyl(loc, r1, r2, depth, m, rot=(0, 0, 0), verts=20):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object
    d = o.modifiers.new("b", "BEVEL")
    d.width = min(max(min(r1, r2), 0.004), depth) * 0.14
    d.segments = 2
    d.limit_method = "ANGLE"
    bpy.ops.object.modifier_apply(modifier=d.name)
    finish(o, m)
    bpy.ops.object.shade_smooth_by_angle(angle=0.6)
    return o


def ball(loc, scale, m, rot=(0, 0, 0), seg=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(8, seg // 2 + 2), location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale if isinstance(scale, tuple) else (scale,) * 3
    return finish(o, m, True)


def rod(a, b, r1, r2, m, verts=16):
    a, b = Vector(a), Vector(b)
    q = (b - a).to_track_quat("Z", "Y").to_euler()
    return cyl((a + b) / 2, r1, r2, (b - a).length, m, q, verts)


def part(name, objs, pivot=(0, 0, 0), parent=None, uv=True):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    bpy.context.scene.cursor.location = pivot
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    if uv:
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.cube_project(cube_size=1.0)
        bpy.ops.object.mode_set(mode="OBJECT")
    if parent:
        bpy.context.view_layer.update()
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o


def export(fn):
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT_DIR, fn), export_format="GLB", export_apply=True,
                              export_animations=False, export_vertex_color="ACTIVE")
    print("EXPORTED", fn, os.path.getsize(os.path.join(OUT_DIR, fn)))


def smoothstep(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def ell(p, c, s):
    return 1 - smoothstep(0.85, 1.12, math.sqrt(sum(((p[i] - c[i]) / s[i]) ** 2 for i in range(3))))


def fur(name, blobs, voxel, cream, pivot, parent=None, cones=(), it=16):
    objs = [ball(l, s, "fabric", r, 24) for l, s, r in blobs]
    for l, r1, r2, d, rot, sc in cones:
        bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=r1, radius2=r2, depth=d, location=l, rotation=rot)
        bpy.context.object.scale = sc
        objs.append(bpy.context.object)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    r = o.modifiers.new("r", "REMESH")
    r.mode = "VOXEL"
    r.voxel_size = voxel
    s = o.modifiers.new("s", "SMOOTH")
    s.factor = 0.5
    s.iterations = it
    for md in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.shade_smooth()
    ca = o.data.color_attributes.new("Col", "BYTE_COLOR", "POINT")
    for v in o.data.vertices:
        w, k = cream(v.co)
        ca.data[v.index].color = (w, k, 0, 1)
    o.data.color_attributes.active_color = ca
    o.data.materials.clear()
    o.data.materials.append(mat("fur"))
    return part(name, [o], pivot, parent, uv=False)


def line(pts, r, m):
    return [rod(a, b, r, r, m, 8) for a, b in zip(pts, pts[1:])] + [ball(p, r, m, seg=8) for p in pts]


def build_dog():
    reset()
    body = [((0, -0.24, 0.62), (0.2, 0.25, 0.2), (0, 0, 0)), ((0, 0.0, 0.62), (0.18, 0.25, 0.185), (0, 0, 0)), ((0, 0.24, 0.65), (0.205, 0.22, 0.225), (0, 0, 0)),
            ((0, 0.38, 0.8), (0.155, 0.16, 0.18), (0.5, 0, 0))]
    for s in (-1, 1):
        body += [((s * 0.125, -0.3, 0.57), (0.105, 0.17, 0.17), (0, 0, 0)), ((s * 0.13, 0.26, 0.58), (0.09, 0.12, 0.15), (0, 0, 0))]

    def cb(p):
        w = max(1 - smoothstep(0.45, 0.55, p.z), ell(p, (0, 0.5, 0.68), (0.15, 0.2, 0.24)), ell(p, (0, -0.52, 0.58), (0.13, 0.13, 0.17)))
        return min(1, w), 0
    root = fur("body", body, 0.016, cb, (0, 0, 0.6))

    head = [((0, 0.5, 1.02), (0.235, 0.215, 0.21), (0, 0, 0)), ((0, 0.69, 0.955), (0.095, 0.12, 0.075), (0, 0, 0))]
    for s in (-1, 1):
        head.append(((s * 0.12, 0.56, 0.95), (0.125, 0.13, 0.11), (0, 0, 0)))
    ears = [((s * 0.145, 0.45, 1.235), 0.095, 0.018, 0.2, (0.05, s * 0.28, 0), (1, 0.55, 1)) for s in (-1, 1)]

    def ch(p):
        w = max(ell(p, (0, 0.76, 0.92), (0.16, 0.2, 0.1)), *[ell(p, (s * 0.15, 0.62, 0.92), (0.13, 0.14, 0.095)) for s in (-1, 1)],
                *[ell(p, (s * 0.085, 0.67, 1.125), (0.036, 0.1, 0.024)) for s in (-1, 1)])
        k = max(ell(p, (s * 0.15, 0.51, 1.225), (0.05, 0.05, 0.075)) for s in (-1, 1))
        return min(1, w), k
    hd = fur("head", head, 0.012, ch, (0, 0.38, 0.88), root, ears)
    dg = bpy.context.evaluated_depsgraph_get()

    def front(x, z):
        inv = hd.matrix_world.inverted()
        ok, l, n, _ = hd.ray_cast(inv @ Vector((x, 3, z)), inv.to_3x3() @ Vector((0, -1, 0)))
        return hd.matrix_world @ l
    f = [ball((0, 0.805, 0.985), (0.036, 0.024, 0.026), "black_skin")]
    for s in (-1, 1):
        q = front(s * 0.092, 1.045)
        f += [ball((q.x, q.y - 0.006, q.z), (0.032, 0.018, 0.039), "black_skin"), ball((q.x + 0.01, q.y + 0.012, q.z + 0.014), (0.01, 0.005, 0.011), "armor_white", seg=10)]
    m = [front(x, z) for x, z in ((-0.05, 0.925), (-0.025, 0.91), (0, 0.925), (0.025, 0.91), (0.05, 0.925))]
    f += line([tuple(p) for p in m], 0.0045, "black_skin")
    f += [ball((0, front(0, 0.895).y, 0.893), (0.022, 0.018, 0.026), "tongue")]
    part("face", f, (0, 0.38, 0.88), hd)
    g = []
    for s in (-1, 1):
        g += [box((s * 0.215, 0.5, 1.12), (0.03, 0.12, 0.05), "polymer", (0, s * -0.3, 0), 0.3)]
    pts = [(0.23 * math.cos(a) * 1.0, 0.49, 1.03 + 0.222 * math.sin(a)) for a in [math.pi * i / 14 for i in range(15)]]
    g += line(pts, 0.013, "polymer")
    g += [ball((s * 0.238, 0.49, 1.03), (0.03, 0.06, 0.065), "orange") for s in (-1, 1)]
    part("headset", g, (0, 0.38, 0.88), hd)

    t1 = [((0, -0.45 - 0.035 * i, 0.75 + 0.045 * i), (0.07 + 0.004 * i,) * 3, (0, 0, 0)) for i in range(4)]
    tail = fur("tail", t1, 0.013, lambda p: (0, 0), (0, -0.44, 0.74), root)
    t2 = []
    for i in range(12):
        a = -0.6 + i * 0.36
        r = 0.115
        t2.append(((0.02 * math.sin(i * 0.4), -0.47 - r * math.cos(a), 0.94 + r * math.sin(a)), (0.075 - 0.003 * i,) * 3, (0, 0, 0)))
    fur("tailTip", t2, 0.013, lambda p: (ell(p, (0, -0.4, 0.94), (0.1, 0.1, 0.13)), 0), (0, -0.55, 0.88), tail)

    for s, n in ((-1, "L"), (1, "R")):
        x = s * 0.125
        up = [((x, 0.27 - 0.01 * i, 0.55 - 0.045 * i), (0.068 - 0.004 * i,) * 3, (0, 0, 0)) for i in range(5)]
        u = fur("fu" + n, up, 0.012, lambda p: (1 - smoothstep(0.42, 0.5, p.z), 0), (x, 0.27, 0.56), root)
        lo = [((x, 0.23 + 0.006 * i, 0.36 - 0.05 * i), (0.05 - 0.001 * i,) * 3, (0, 0, 0)) for i in range(6)] + [((x, 0.285, 0.055), (0.062, 0.085, 0.05), (0, 0, 0))]
        l = fur("fl" + n, lo, 0.011, lambda p: (1, 0), (x, 0.23, 0.36), u)
        part("fb" + n, [cyl((x, 0.245, 0.2), 0.058, 0.058, 0.075, "armor_dark"), box((x, 0.3, 0.2), (0.05, 0.02, 0.05), "glow_cyan", bevel=0.2)], (x, 0.23, 0.36), l)
        up = [((x, -0.31 - 0.012 * i, 0.55 - 0.05 * i), (0.092 - 0.008 * i, 0.105 - 0.01 * i, 0.09 - 0.008 * i), (0, 0, 0)) for i in range(5)]
        u = fur("bu" + n, up, 0.012, lambda p: (1 - smoothstep(0.36, 0.44, p.z), 0), (x, -0.31, 0.56), root)
        lo = [((x, -0.37 + 0.004 * i, 0.33 - 0.045 * i), (0.05 - 0.001 * i,) * 3, (0, 0, 0)) for i in range(6)] + [((x, -0.3, 0.055), (0.062, 0.088, 0.05), (0, 0, 0))]
        fur("bl" + n, lo, 0.011, lambda p: (1, 0), (x, -0.36, 0.34), u)

    h = []
    for y, r in ((0.12, 0.225), (-0.1, 0.205)):
        bpy.ops.mesh.primitive_torus_add(location=(0, y, 0.63), rotation=(math.pi / 2, 0, 0), major_radius=r, minor_radius=0.02, major_segments=40, minor_segments=8)
        o = bpy.context.object
        o.scale = (0.94, 1, 1)
        h.append(finish(o, "fabric", True))
    h += [box((0, 0.0, 0.835), (0.2, 0.34, 0.05), "armor_dark", bevel=0.3), box((0, -0.02, 0.862), (0.13, 0.24, 0.02), "armor_white", bevel=0.3)]
    for s in (-1, 1):
        h += [box((s * 0.2, 0.02, 0.68), (0.05, 0.2, 0.16), "armor_dark", (0, s * 0.12, 0), 0.25), box((s * 0.228, 0.02, 0.69), (0.012, 0.1, 0.02), "orange", (0, s * 0.12, 0), 0),
              cyl((s * 0.1, -0.24, 0.8), 0.045, 0.055, 0.12, "gunmetal", (math.pi / 2 - 0.2, 0, 0)), cyl((s * 0.1, -0.305, 0.812), 0.036, 0.036, 0.012, "glow_cyan", (math.pi / 2 - 0.2, 0, 0))]
    bpy.ops.mesh.primitive_torus_add(location=(0, 0.375, 0.83), rotation=(0.85, 0, 0), major_radius=0.165, minor_radius=0.022, major_segments=40, minor_segments=10)
    h += [finish(bpy.context.object, "orange", True)]
    part("harness", h, (0, 0, 0.6), root)

    base = part("turret", [cyl((0, 0, 0.895), 0.055, 0.05, 0.05, "gunmetal"), ball((0, 0, 0.94), 0.045, "steel")], (0, 0, 0.94), root)
    g = [box((0, 0.02, 0.98), (0.1, 0.26, 0.085), "gunmetal", bevel=0.2), box((0, -0.02, 1.03), (0.05, 0.16, 0.03), "armor_white", bevel=0.3)]
    for s in (-1, 1):
        g += [rod((s * 0.03, 0.14, 0.98), (s * 0.03, 0.4, 0.98), 0.014, 0.012, "steel"), rod((s * 0.03, 0.34, 0.98), (s * 0.03, 0.41, 0.98), 0.02, 0.02, "polymer"),
              box((s * 0.053, 0.02, 0.98), (0.008, 0.16, 0.014), "glow_cyan", bevel=0), cyl((s * 0.078, -0.03, 0.97), 0.045, 0.045, 0.04, "orange", (0, math.pi / 2, 0), 24)]
    part("gun", g, (0, 0, 0.94), base)
    export("dog.glb")


def build_props():
    reset()
    c = [box((0, 0, 0.62), (1.7, 1.1, 1.0), "paint", bevel=0.05), box((0, 0, 0.06), (1.6, 1.0, 0.12), "polymer")]
    for i in range(9):
        c.append(box((-0.68 + i * 0.17, -0.556, 0.62), (0.05, 0.02, 0.8), "gunmetal", bevel=0))
        c.append(box((-0.68 + i * 0.17, 0.556, 0.62), (0.05, 0.02, 0.8), "gunmetal", bevel=0))
    for x in (-0.42, 0.42):
        c += [cyl((x, 0, 1.14), 0.33, 0.33, 0.06, "gunmetal", verts=32), cyl((x, 0, 1.175), 0.07, 0.07, 0.04, "steel")]
        for i in range(6):
            c.append(box((x, 0, 1.172), (0.6, 0.02, 0.01), "steel", (0, 0, i * math.pi / 6), 0))
    c.append(box((0, -0.57, 0.2), (1.5, 0.02, 0.06), "orange", bevel=0))
    part("ac", c)
    export("prop_ac.glb")
    reset()
    c = [box((0, 0, 1.3), (2.1, 5.8, 2.4), "paint", bevel=0.01)]
    for s in (-1, 1):
        for i in range(24):
            c.append(box((s * 1.06, -2.65 + i * 0.23, 1.3), (0.05, 0.11, 2.2), "paint", bevel=0.15))
        for y in (-1, 1):
            c += [box((s * 1.03, y * 2.86, 1.3), (0.14, 0.14, 2.6), "gunmetal", bevel=0.1)]
        c += [box((s * 1.03, 0, 0.08), (0.14, 5.8, 0.16), "gunmetal"), box((s * 1.03, 0, 2.52), (0.14, 5.8, 0.16), "gunmetal"),
              rod((s * 0.35, -2.95, 0.2), (s * 0.35, -2.95, 2.4), 0.03, 0.03, "steel", 10), rod((s * 0.35, 2.95, 0.2), (s * 0.35, 2.95, 2.4), 0.03, 0.03, "steel", 10)]
    for y in (-1, 1):
        c += [box((0, y * 2.86, 0.08), (2.0, 0.14, 0.16), "gunmetal"), box((0, y * 2.86, 2.52), (2.0, 0.14, 0.16), "gunmetal"), box((0, y * 2.925, 1.3), (0.04, 0.03, 2.2), "polymer", bevel=0)]
    part("container", c)
    export("prop_container.glb")
    reset()
    c = [cyl((0, 0, 0.5), 0.36, 0.36, 0.98, "hazard", verts=28)]
    for z in (0.04, 0.34, 0.66, 0.97):
        bpy.ops.mesh.primitive_torus_add(location=(0, 0, z), major_radius=0.365, minor_radius=0.022, major_segments=28, minor_segments=8)
        c.append(finish(bpy.context.object, "gunmetal", True))
    c += [box((0, -0.36, 0.5), (0.3, 0.03, 0.2), "polymer"), box((0, -0.38, 0.5), (0.22, 0.02, 0.05), "glow_amber", bevel=0), cyl((0.14, 0, 1.0), 0.05, 0.05, 0.05, "steel")]
    part("barrel", c)
    export("prop_barrel.glb")
    reset()
    c = [cyl((0, 0, 3.4), 1.3, 1.3, 2.4, "wood", verts=28), cyl((0, 0, 4.95), 1.45, 0.1, 0.8, "gunmetal", verts=28)]
    for z in (2.4, 3.1, 3.8, 4.45):
        bpy.ops.mesh.primitive_torus_add(location=(0, 0, z), major_radius=1.31, minor_radius=0.035, major_segments=36, minor_segments=6)
        c.append(finish(bpy.context.object, "gunmetal", True))
    for x in (-1, 1):
        for y in (-1, 1):
            c.append(rod((x * 1.05, y * 1.05, 0), (x * 0.85, y * 0.85, 2.25), 0.07, 0.07, "gunmetal", 8))
        c += [rod((x * 1.05, -1.05, 0.1), (x * 0.87, 0.87, 2.1), 0.03, 0.03, "gunmetal", 6), rod((-1.05, x * 1.05, 0.1), (0.87, x * 0.87, 2.1), 0.03, 0.03, "gunmetal", 6)]
    part("tank", c)
    export("prop_tank.glb")


PALETTE.update({"tongue": ("ef6f7c", 0.45, 0, None, 0), "paint": ("d9dde0", 0.5, 0.35, None, 0), "hazard": ("d8281c", 0.4, 0.3, None, 0), "wood": ("6b4630", 0.85, 0, None, 0)})

if __name__ == "__main__":
    build_dog()
    build_props()
