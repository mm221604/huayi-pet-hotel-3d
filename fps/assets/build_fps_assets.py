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


TAN, CREAM = srgb("c67a35"), srgb("f3e2c6")


def fur_mesh(name, blobs, voxel, cream_fn, parent=None, pivot=(0, 0, 0)):
    objs = [ball(l, s, "fabric", r, 24) for l, s, r in blobs]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    r = o.modifiers.new("r", "REMESH")
    r.mode = "VOXEL"
    r.voxel_size = voxel * 1.35
    s = o.modifiers.new("s", "SMOOTH")
    s.factor = 0.5
    s.iterations = 5
    for md in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.shade_smooth()
    ca = o.data.color_attributes.new("Col", "BYTE_COLOR", "POINT")
    for v in o.data.vertices:
        w = cream_fn(v.co)
        ca.data[v.index].color = (*[TAN[i] * (1 - w) + CREAM[i] * w for i in range(3)], 1)
    o.data.color_attributes.active_color = ca
    o.data.materials.clear()
    o.data.materials.append(mat("fur"))
    return part(name, [o], pivot, parent, uv=False)


def chain(a, b, r1, r2, n=8):
    a, b = Vector(a), Vector(b)
    out = []
    for i in range(n):
        t = i / (n - 1)
        r = r1 + (r2 - r1) * t
        out.append((tuple(a.lerp(b, t)), (r, r, r), (0, 0, 0)))
    return out


def sleeve(name, a, b, r, parent):
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    p = [rod(a, b, r, r * 1.25, "fabric", 24)]
    for t in (0.02, 0.12):
        c = a.lerp(b, t)
        p.append(rod(c - d * 0.008, c + d * 0.008, r * 1.13, r * 1.13, "polymer", 24))
    c = a.lerp(b, 0.42)
    q = d.to_track_quat("Y", "Z")
    top = q @ Vector((0, 0, 1))
    e = q.to_euler()
    p.append(box(c + top * r * 1.02, (r * 1.5, 0.15, 0.022), "armor_dark", e, 0.3))
    p.append(box(c + top * (r * 1.02 + 0.012) + d * 0.01, (r * 0.9, 0.09, 0.012), "armor_white", e, 0.3))
    p.append(box(c + top * (r * 1.02 + 0.02) - d * 0.045, (r * 0.7, 0.012, 0.006), "glow_cyan", e, 0))
    return part(name, p, tuple(a), parent)


def paws(root, right, left):
    rx, ry, rz = right
    b = [((rx + 0.014, ry - 0.01, rz), (0.042, 0.052, 0.056), (0.3, 0, 0))]
    for i in range(4):
        b.append(((rx - 0.012 - 0.004 * i, ry + 0.045 - 0.004 * i, rz + 0.032 - i * 0.024), (0.03, 0.024, 0.0165), (0, 0, 0.5)))
    elbow = (rx + 0.13, ry - 0.36, rz - 0.17)
    wrist = (rx + 0.03, ry - 0.05, rz - 0.012)
    b += chain(wrist, elbow, 0.04, 0.05, 9)
    pr = fur_mesh("pawR", b, 0.0045, lambda c: smoothstep(ry - 0.11, ry - 0.03, c.y), root, right)
    sleeve("sleeveR", Vector(wrist).lerp(Vector(elbow), 0.33), elbow, 0.055, pr)
    cl = [cyl((rx - 0.036 - 0.004 * i, ry + 0.066 - 0.004 * i, rz + 0.032 - i * 0.024), 0.0065, 0.001, 0.024, "claw", (-1.2, 0.0, 0.7), 10) for i in range(4)]
    part("clawsR", cl, right, pr)

    lx, ly, lz = left
    b = [((lx - 0.006, ly, lz), (0.05, 0.064, 0.036), (0, 0, 0))]
    for i in range(4):
        b.append(((lx + 0.034, ly - 0.042 + i * 0.03, lz + 0.022), (0.0185, 0.0165, 0.032), (0, -0.25, 0)))
    b.append(((lx - 0.044, ly - 0.02, lz + 0.024), (0.02, 0.026, 0.032), (0, 0.3, 0)))
    elbow = (lx - 0.2, ly - 0.42, lz - 0.17)
    wrist = (lx - 0.022, ly - 0.045, lz - 0.014)
    b += chain(wrist, elbow, 0.04, 0.052, 10)
    pl = fur_mesh("pawL", b, 0.0045, lambda c: smoothstep(ly - 0.13, ly - 0.04, c.y), root, left)
    sleeve("sleeveL", Vector(wrist).lerp(Vector(elbow), 0.33), elbow, 0.055, pl)
    cl = [cyl((lx + 0.038, ly - 0.042 + i * 0.03, lz + 0.055), 0.0065, 0.001, 0.02, "claw", (0, -0.35, 0), 10) for i in range(4)]
    part("clawsL", cl, left, pl)


def holo_sight(p, y, z):
    p.append(box((0, y, z), (0.036, 0.075, 0.014), "polymer"))
    for x in (-1, 1):
        p.append(box((x * 0.0235, y + 0.012, z + 0.032), (0.005, 0.045, 0.054), "gunmetal", bevel=0.25))
    p.append(box((0, y + 0.012, z + 0.06), (0.052, 0.045, 0.005), "gunmetal", bevel=0.25))
    p.append(box((0.021, y - 0.03, z + 0.008), (0.006, 0.012, 0.01), "orange"))


def paw_emblem(p, x, y, z, s, m):
    r = (0, math.pi / 2, 0)
    p.append(cyl((x, y, z - 0.25 * s), 0.6 * s, 0.6 * s, 0.003, m, r, 18))
    for i, (dy, dz) in enumerate([(-0.75, 0.35), (-0.27, 0.72), (0.27, 0.72), (0.75, 0.35)]):
        p.append(cyl((x, y + dy * s, z + dz * s), 0.24 * s, 0.24 * s, 0.003, m, r, 12))


def build_rifle():
    reset()
    p = [box((0, 0, 0.018), (0.05, 0.27, 0.058), "gunmetal"),
         box((0, -0.015, -0.028), (0.042, 0.21, 0.046), "polymer"),
         box((0, 0.27, 0.018), (0.052, 0.27, 0.05), "armor_dark", bevel=0.2),
         box((0, 0.27, 0.05), (0.026, 0.27, 0.01), "polymer"),
         box((0, 0.0, 0.052), (0.028, 0.26, 0.008), "polymer"),
         box((0, -0.09, -0.052), (0.032, 0.07, 0.03), "polymer")]
    for i in range(34):
        p.append(box((0, -0.12 + i * 0.0155, 0.0585), (0.027, 0.008, 0.007), "polymer", bevel=0.2))
    for s in (-1, 1):
        for i in range(5):
            p.append(box((s * 0.0265, 0.175 + i * 0.046, 0.018), (0.004, 0.03, 0.014), "polymer", bevel=0.3))
        p.append(box((s * 0.0262, -0.02, 0.02), (0.004, 0.12, 0.03), "armor_white", bevel=0.3))
        p.append(box((s * 0.0285, 0.055, 0.02), (0.003, 0.012, 0.03), "orange", bevel=0))
        p.append(box((s * 0.027, 0.27, 0.041), (0.003, 0.2, 0.0035), "glow_cyan", bevel=0))
        for y, z in ((-0.1, -0.03), (0.07, -0.03), (-0.1, 0.03)):
            p.append(cyl((s * 0.0225, y, z), 0.005, 0.005, 0.006, "steel", (0, math.pi / 2, 0), 10))
    paw_emblem(p, -0.0288, -0.03, 0.02, 0.0105, "orange")
    p += [rod((0, 0.4, 0.018), (0, 0.53, 0.018), 0.0115, 0.0115, "steel"),
          rod((0, 0.5, 0.018), (0, 0.585, 0.018), 0.019, 0.019, "gunmetal"),
          rod((0, 0.4, -0.004), (0, 0.45, -0.004), 0.012, 0.012, "polymer")]
    for i in range(3):
        p.append(box((0, 0.52 + i * 0.02, 0.018), (0.041, 0.008, 0.012), "polymer", bevel=0))
    p.append(box((0, -0.108, -0.095), (0.034, 0.045, 0.1), "polymer", (-0.3, 0, 0), 0.3))
    p += [box((0, -0.03, -0.078), (0.012, 0.075, 0.005), "gunmetal"), box((0, 0.006, -0.066), (0.012, 0.005, 0.028), "gunmetal")]
    p += [rod((0, -0.13, 0.012), (0, -0.28, 0.012), 0.016, 0.016, "gunmetal"),
          box((0, -0.29, -0.012), (0.038, 0.11, 0.075), "polymer"), box((0, -0.35, -0.02), (0.04, 0.02, 0.115), "armor_dark")]
    p += [rod((0.036, 0.3, 0.014), (0.036, 0.41, 0.014), 0.013, 0.016, "polymer")]
    holo_sight(p, -0.01, 0.068)
    root = part("weapon", p)
    m = []
    for i in range(6):
        t = i / 5
        m.append(box((0, 0.055 + 0.03 * t * t, -0.062 - i * 0.022), (0.029, 0.058, 0.026), "gunmetal" if i % 2 else "polymer", (0.35 * t, 0, 0), 0.1))
    m.append(box((0, 0.088, -0.19), (0.034, 0.066, 0.012), "orange", (0.35, 0, 0)))
    part("mag", m, (0, 0.05, -0.05), root)
    part("bolt", [box((0.031, 0.0, 0.034), (0.02, 0.014, 0.01), "steel"), box((0.0255, 0.03, 0.03), (0.003, 0.05, 0.016), "steel")], (0.03, 0, 0.034), root)
    paws(root, (0.004, -0.112, -0.092), (0, 0.25, -0.036))
    export("weapon_rifle.glb")


def build_shotgun():
    reset()
    p = [box((0, 0, 0.01), (0.058, 0.26, 0.075), "gunmetal"),
         box((0, 0, 0.052), (0.03, 0.24, 0.012), "polymer"),
         rod((0, 0.12, 0.028), (0, 0.55, 0.028), 0.0175, 0.0175, "steel", 24),
         rod((0, 0.12, -0.012), (0, 0.48, -0.012), 0.016, 0.016, "gunmetal", 24),
         box((0, 0.47, 0.008), (0.045, 0.024, 0.07), "gunmetal"),
         rod((0, 0.53, 0.028), (0, 0.6, 0.028), 0.025, 0.025, "gunmetal", 24)]
    for i in range(12):
        p.append(box((0, 0.15 + i * 0.03, 0.05), (0.022, 0.018, 0.006), "polymer", bevel=0.2))
    for s in (-1, 1):
        p.append(box((s * 0.03, 0.0, 0.012), (0.004, 0.17, 0.042), "armor_white", bevel=0.3))
        p.append(box((s * 0.0325, 0.06, 0.012), (0.003, 0.014, 0.042), "orange", bevel=0))
        p.append(box((s * 0.0305, -0.03, -0.018), (0.003, 0.1, 0.004), "glow_amber", bevel=0))
    paw_emblem(p, -0.0328, -0.02, 0.014, 0.013, "orange")
    for i in range(5):
        p.append(rod((0.039, -0.06 + i * 0.026, -0.01), (0.039, -0.06 + i * 0.026, 0.042), 0.0095, 0.0095, "orange", 14))
        p.append(rod((0.039, -0.06 + i * 0.026, -0.018), (0.039, -0.06 + i * 0.026, -0.006), 0.0102, 0.0102, "steel", 14))
    p.append(box((0, -0.115, -0.085), (0.036, 0.048, 0.1), "polymer", (-0.35, 0, 0), 0.3))
    p += [box((0, -0.035, -0.066), (0.012, 0.08, 0.005), "gunmetal"),
          box((0, -0.25, -0.012), (0.036, 0.22, 0.06), "polymer", (0.08, 0, 0)), box((0, -0.36, -0.024), (0.042, 0.02, 0.11), "armor_dark")]
    holo_sight(p, -0.01, 0.068)
    root = part("weapon", p)
    b = [box((0, 0.3, -0.014), (0.05, 0.15, 0.046), "armor_dark", bevel=0.25)]
    for i in range(6):
        b.append(box((0, 0.24 + i * 0.023, -0.014), (0.054, 0.008, 0.05), "polymer", bevel=0.2))
    part("bolt", b, (0, 0.3, -0.014), root)
    part("mag", [box((0, 0.02, -0.045), (0.03, 0.08, 0.02), "polymer")], (0, 0.02, -0.045), root)
    paws(root, (0.004, -0.118, -0.082), (0, 0.29, -0.066))
    export("weapon_shotgun.glb")


def build_snout():
    reset()
    b = chain((0, -0.05, 0), (0, 0.1, -0.012), 0.06, 0.037, 8) + [((0, 0.105, -0.026), (0.036, 0.034, 0.026), (0, 0, 0))]
    root = fur_mesh("snout", b, 0.005, lambda c: smoothstep(0.018, 0.042, abs(c.x) + max(0, -c.z) * 0.8))
    n = [ball((0, 0.137, 0.006), (0.024, 0.017, 0.018), "black_skin", seg=28),
         ball((-0.011, 0.147, -0.001), (0.011, 0.01, 0.011), "black_skin"), ball((0.011, 0.147, -0.001), (0.011, 0.01, 0.011), "black_skin")]
    part("nose", n, (0, 0, 0), root)
    export("snout.glb")


def build_bone():
    reset()
    p = [rod((0, -0.05, 0), (0, 0.05, 0), 0.02, 0.02, "armor_white", 20), rod((0, -0.02, 0), (0, 0.02, 0), 0.025, 0.025, "polymer", 20),
         rod((0, -0.006, 0), (0, 0.006, 0), 0.0265, 0.0265, "glow_red", 20)]
    for y in (-1, 1):
        for x in (-1, 1):
            p.append(ball((x * 0.018, y * 0.06, 0), 0.024, "armor_white"))
    part("bone", p)
    export("grenade_bone.glb")


def bolts(p, pts, r=0.02):
    for l in pts:
        p.append(ball(l, r, "steel", seg=10))


def build_trooper():
    reset()
    t = [box((0, 0.0, 1.12), (0.46, 0.27, 0.3), "armor_dark", bevel=0.2), box((0, -0.13, 1.17), (0.4, 0.09, 0.22), "armor_white", (0.12, 0, 0), 0.3),
         cyl((0, -0.185, 1.16), 0.05, 0.042, 0.03, "gunmetal", (math.pi / 2, 0, 0)), cyl((0, -0.2, 1.16), 0.032, 0.032, 0.02, "glow_red", (math.pi / 2, 0, 0)),
         cyl((0, 0, 0.93), 0.1, 0.13, 0.14, "polymer"), box((0, 0, 0.83), (0.32, 0.22, 0.11), "armor_white", bevel=0.3),
         box((0, 0.17, 1.14), (0.32, 0.13, 0.32), "gunmetal", bevel=0.2), cyl((0, 0, 1.3), 0.06, 0.05, 0.08, "steel")]
    for s in (-1, 1):
        t += [ball((s * 0.27, 0, 1.2), 0.075, "gunmetal"), cyl((s * 0.09, 0.24, 1.22), 0.035, 0.028, 0.14, "steel"),
              box((s * 0.15, -0.165, 1.06), (0.06, 0.03, 0.05), "orange"), box((s * 0.1, 0.235, 1.05), (0.1, 0.02, 0.014), "glow_amber", bevel=0)]
    for i in range(4):
        t.append(box((0, 0.235, 0.99 + i * 0.022), (0.24, 0.015, 0.01), "polymer", bevel=0))
    bolts(t, [(s * 0.17, -0.18, 1.25) for s in (-1, 1)], 0.012)
    pts = [Vector((0, 0.14, 0.85)), Vector((0, 0.32, 0.78)), Vector((0, 0.46, 0.88)), Vector((0, 0.53, 1.05)), Vector((0, 0.5, 1.2))]
    for a, b in zip(pts, pts[1:]):
        t += [rod(a, b, 0.026, 0.022, "polymer", 12), ball(tuple(b), 0.03, "steel", seg=12)]
    root = part("body", t)
    h = [ball((0, -0.01, 1.46), (0.17, 0.16, 0.145), "armor_white", seg=28), box((0, -0.125, 1.45), (0.27, 0.09, 0.1), "black_skin", (0.1, 0, 0), 0.4),
         box((0, -0.15, 1.375), (0.13, 0.07, 0.06), "armor_dark", bevel=0.35), cyl((0.13, 0.05, 1.42), 0.05, 0.05, 0.1, "gunmetal", (0, math.pi / 2, 0)),
         cyl((-0.13, 0.05, 1.42), 0.05, 0.05, 0.1, "gunmetal", (0, math.pi / 2, 0)), rod((0.15, 0.07, 1.48), (0.17, 0.1, 1.72), 0.008, 0.004, "steel", 8)]
    for s in (-1, 1):
        h += [box((s * 0.07, -0.172, 1.462), (0.075, 0.014, 0.024), "glow_red", (0, s * 0.35, 0), 0.3),
              cyl((s * 0.1, 0, 1.63), 0.065, 0.008, 0.15, "armor_dark", (0, s * 0.25, math.pi / 4), 4), cyl((s * 0.1, -0.022, 1.62), 0.04, 0.005, 0.11, "orange", (0, s * 0.25, math.pi / 4), 4)]
        for i in (-1, 1):
            h.append(rod((s * 0.06, -0.18, 1.375 + i * 0.012), (s * 0.19, -0.2, 1.38 + i * 0.03), 0.004, 0.002, "steel", 6))
    part("head", h, (0, 0, 1.33), root)
    for s, n in ((-1, "R"), (1, "L")):
        x = s * 0.31
        a = [box((x + s * 0.02, 0, 1.235), (0.17, 0.2, 0.12), "armor_white", (0, s * 0.25, 0), 0.35), rod((x, 0, 1.18), (x, -0.02, 0.97), 0.045, 0.04, "gunmetal"),
             ball((x, -0.02, 0.96), 0.055, "steel"), rod((x, -0.02, 0.96), (x * 0.75, -0.24, 1.0), 0.04, 0.05, "armor_dark"),
             box((x * 0.86, -0.13, 1.02), (0.09, 0.16, 0.06), "armor_white", (0, 0, s * -0.3), 0.35), box((x * 0.72, -0.28, 1.0), (0.075, 0.08, 0.07), "polymer", bevel=0.3)]
        if n == "R":
            gx = x * 0.72
            a += [box((gx, -0.36, 1.04), (0.06, 0.34, 0.09), "gunmetal"), rod((gx, -0.5, 1.05), (gx, -0.74, 1.05), 0.02, 0.018, "steel"),
                  rod((gx, -0.68, 1.05), (gx, -0.75, 1.05), 0.03, 0.03, "polymer"), box((gx, -0.35, 0.96), (0.035, 0.07, 0.13), "polymer"),
                  box((gx, -0.36, 1.095), (0.02, 0.22, 0.02), "polymer"), box((gx - 0.032, -0.4, 1.04), (0.006, 0.16, 0.014), "glow_red", bevel=0)]
        part("arm" + n, a, (x, 0, 1.2), root)
        lx = s * 0.12
        up = [ball((lx, 0, 0.8), 0.07, "steel"), rod((lx, 0, 0.8), (lx, -0.05, 0.45), 0.06, 0.05, "gunmetal"), box((lx, -0.075, 0.62), (0.13, 0.07, 0.25), "armor_white", (0.13, 0, 0), 0.35)]
        leg = part("leg" + n, up, (lx, 0, 0.8), root)
        lo = [cyl((lx, -0.05, 0.44), 0.06, 0.06, 0.12, "steel", (0, math.pi / 2, 0)), rod((lx, -0.05, 0.44), (lx, 0.05, 0.1), 0.045, 0.035, "gunmetal"),
              box((lx, -0.04, 0.28), (0.11, 0.06, 0.24), "armor_white", (-0.28, 0, 0), 0.35), box((lx, -0.02, 0.05), (0.13, 0.27, 0.09), "polymer", bevel=0.3), box((lx, -0.09, 0.075), (0.11, 0.1, 0.07), "armor_dark", bevel=0.35)]
        for i in (-1, 0, 1):
            lo.append(cyl((lx + i * 0.038, -0.17, 0.03), 0.014, 0.003, 0.06, "steel", (math.pi / 2, 0, 0), 8))
        part("shin" + n, lo, (lx, -0.05, 0.44), leg)
    export("enemy_trooper.glb")


def build_mouse():
    reset()
    b = [ball((0, 0, 0.24), (0.19, 0.27, 0.17), "armor_dark", seg=28), ball((0, -0.02, 0.3), (0.16, 0.2, 0.13), "armor_white", seg=28),
         cyl((0, -0.29, 0.22), 0.07, 0.03, 0.12, "gunmetal", (math.pi / 2, 0, 0)), ball((0, -0.36, 0.22), 0.025, "glow_red"),
         cyl((0, 0.08, 0.42), 0.085, 0.07, 0.1, "glow_red"), cyl((0, 0.08, 0.38), 0.1, 0.1, 0.03, "gunmetal"), cyl((0, 0.08, 0.475), 0.075, 0.06, 0.025, "gunmetal")]
    for s in (-1, 1):
        b += [cyl((s * 0.13, -0.1, 0.43), 0.085, 0.085, 0.025, "armor_dark", (math.pi / 2, 0, s * 0.3), 24), cyl((s * 0.13, -0.115, 0.43), 0.06, 0.06, 0.02, "orange", (math.pi / 2, 0, s * 0.3), 24),
              ball((s * 0.08, -0.215, 0.3), 0.03, "glow_red", seg=14)]
    pts = [Vector((0, 0.25, 0.2)), Vector((0, 0.38, 0.26)), Vector((0, 0.5, 0.4)), Vector((0, 0.52, 0.55))]
    for a, c in zip(pts, pts[1:]):
        b.append(rod(a, c, 0.016, 0.012, "steel", 8))
    b.append(ball((0, 0.52, 0.57), 0.025, "glow_amber", seg=12))
    root = part("body", b)
    for s, n in ((-1, "R"), (1, "L")):
        for y, q in ((-0.14, "F"), (0.15, "B")):
            w = [cyl((s * 0.19, y, 0.11), 0.11, 0.11, 0.07, "polymer", (0, math.pi / 2, 0), 24), cyl((s * 0.225, y, 0.11), 0.06, 0.06, 0.02, "steel", (0, math.pi / 2, 0), 8)]
            for i in range(8):
                a = i * math.pi / 4
                w.append(box((s * 0.19, y + math.cos(a) * 0.11, 0.11 + math.sin(a) * 0.11), (0.07, 0.025, 0.02), "gunmetal", (a, 0, 0), 0))
            part("wheel" + q + n, w, (s * 0.19, y, 0.11), root)
    export("enemy_mouse.glb")


def build_drone():
    reset()
    b = [ball((0, 0, 0), (0.2, 0.24, 0.13), "armor_white", seg=28), box((0, 0.02, 0.06), (0.24, 0.3, 0.09), "armor_dark", bevel=0.35),
         cyl((0, -0.22, -0.01), 0.1, 0.085, 0.08, "gunmetal", (math.pi / 2, 0, 0), 28), cyl((0, -0.262, -0.01), 0.062, 0.062, 0.02, "glow_red", (math.pi / 2, 0, 0), 28),
         box((0, 0.24, 0.04), (0.06, 0.16, 0.05), "gunmetal")]
    for s in (-1, 1):
        b += [cyl((s * 0.09, -0.04, 0.15), 0.05, 0.006, 0.11, "armor_dark", (0, s * 0.2, math.pi / 4), 4), rod((s * 0.09, -0.1, -0.13), (s * 0.09, -0.38, -0.13), 0.022, 0.018, "steel"),
              box((s * 0.09, -0.06, -0.12), (0.06, 0.16, 0.07), "gunmetal")]
        for f in (-1, 1):
            c = (s * 0.42, f * 0.3, 0.06)
            b.append(rod((s * 0.14, f * 0.1, 0.03), c, 0.026, 0.02, "polymer"))
            bpy.ops.mesh.primitive_torus_add(location=c, major_radius=0.19, minor_radius=0.016, major_segments=32, minor_segments=8)
            b.append(finish(bpy.context.object, "armor_dark", True))
            b += [cyl((c[0], c[1], 0.05), 0.035, 0.035, 0.07, "steel"), box((c[0] + s * 0.19, c[1], 0.06), (0.012, 0.05, 0.02), "glow_red", bevel=0)]
    root = part("body", b)
    k = 0
    for s in (-1, 1):
        for f in (-1, 1):
            c = (s * 0.42, f * 0.3, 0.09)
            part(f"rotor{k}", [box(c, (0.34, 0.028, 0.006), "polymer", (0.12, 0, 0), 0), box(c, (0.028, 0.34, 0.006), "polymer", (0, 0.12, 0), 0)], c, root)
            k += 1
    export("enemy_drone.glb")


def build_boss():
    reset()
    b = [box((0, 0.05, 2.9), (1.5, 1.2, 1.0), "armor_dark", bevel=0.2), box((0, -0.5, 2.95), (1.2, 0.35, 0.75), "armor_white", (0.18, 0, 0), 0.3),
         cyl((0, -0.72, 2.85), 0.22, 0.18, 0.12, "gunmetal", (math.pi / 2, 0, 0), 28), cyl((0, -0.78, 2.85), 0.15, 0.15, 0.06, "glow_red", (math.pi / 2, 0, 0), 28),
         cyl((0, 0, 2.25), 0.42, 0.5, 0.4, "gunmetal"), box((0, 0, 2.0), (0.95, 0.7, 0.3), "armor_white", bevel=0.3), box((0, 0.7, 3.05), (1.0, 0.5, 0.9), "gunmetal", bevel=0.2)]
    for s in (-1, 1):
        b += [cyl((s * 0.32, 0.95, 3.55), 0.12, 0.09, 0.5, "steel"), cyl((s * 0.32, 0.95, 3.8), 0.075, 0.075, 0.03, "glow_amber"),
              ball((s * 0.85, 0.05, 3.1), 0.27, "steel"), box((s * 0.45, -0.7, 2.6), (0.24, 0.1, 0.12), "orange"),
              box((s * 0.62, 0.05, 3.72), (0.52, 0.7, 0.42), "armor_dark", bevel=0.2), box((s * 0.62, -0.29, 3.72), (0.44, 0.04, 0.34), "polymer")]
        for i in range(3):
            for j in range(2):
                b.append(cyl((s * 0.62 + (i - 1) * 0.14, -0.32, 3.64 + j * 0.16), 0.052, 0.052, 0.05, "glow_amber", (math.pi / 2, 0, 0), 14))
        for i in range(5):
            b.append(box((s * 0.77, 0.1 + (i - 2) * 0.16, 2.72), (0.03, 0.07, 0.3), "polymer", bevel=0))
        bolts(b, [(s * 0.52, -0.68, 3.22), (s * 0.7, -0.56, 2.5), (s * 0.7, -0.56, 3.3)], 0.035)
    root = part("body", b)
    h = [ball((0, -0.25, 3.95), (0.5, 0.46, 0.38), "armor_white", seg=32), box((0, -0.6, 3.93), (0.76, 0.22, 0.26), "black_skin", (0.12, 0, 0), 0.4), box((0, -0.64, 3.7), (0.42, 0.25, 0.17), "armor_dark", bevel=0.35)]
    for i in range(6):
        h.append(cyl((-0.15 + i * 0.06, -0.76, 3.66), 0.022, 0.003, 0.1, "steel", (math.pi, 0, 0), 8))
    for s in (-1, 1):
        h += [box((s * 0.2, -0.715, 3.96), (0.22, 0.03, 0.06), "glow_red", (0, s * 0.35, 0), 0.3), cyl((s * 0.3, -0.2, 4.4), 0.2, 0.02, 0.48, "armor_dark", (0, s * 0.25, math.pi / 4), 4),
              cyl((s * 0.3, -0.27, 4.37), 0.12, 0.01, 0.34, "orange", (0, s * 0.25, math.pi / 4), 4)]
    crown = [box((math.cos(a) * 0.2, -0.22 + math.sin(a) * 0.2, 4.36), (0.07, 0.07, 0.16), "glow_amber", (0, 0, a), 0.2) for a in [i * math.pi / 3 for i in range(6)]]
    part("head", h + crown, (0, -0.1, 3.6), root)
    for s, n in ((-1, "R"), (1, "L")):
        x = s * 1.12
        a = [box((x, 0.05, 3.25), (0.55, 0.75, 0.42), "armor_white", (0, s * 0.2, 0), 0.35), rod((x, 0, 3.05), (x, -0.05, 2.5), 0.17, 0.15, "gunmetal"), ball((x, -0.05, 2.45), 0.21, "steel"),
             rod((x, 0.1, 2.42), (x, -0.75, 2.42), 0.24, 0.28, "armor_dark", 24), box((x, -0.3, 2.68), (0.4, 0.7, 0.12), "armor_white", bevel=0.35), box((x + s * 0.27, -0.3, 2.42), (0.03, 0.5, 0.05), "glow_red", bevel=0)]
        for i in range(6):
            t = i * math.pi / 3
            a.append(rod((x + math.cos(t) * 0.14, -0.7, 2.42 + math.sin(t) * 0.14), (x + math.cos(t) * 0.14, -1.45, 2.42 + math.sin(t) * 0.14), 0.045, 0.04, "steel", 12))
        a += [rod((x, -1.0, 2.42), (x, -1.08, 2.42), 0.22, 0.22, "gunmetal", 24), rod((x, -1.34, 2.42), (x, -1.4, 2.42), 0.22, 0.22, "gunmetal", 24)]
        part("arm" + n, a, (x, 0, 3.1), root)
        lx = s * 0.5
        up = [ball((lx, 0, 1.95), 0.24, "steel"), rod((lx, 0, 1.95), (lx, -0.4, 1.15), 0.2, 0.16, "gunmetal"), box((lx, -0.32, 1.6), (0.42, 0.24, 0.65), "armor_white", (0.46, 0, 0), 0.35)]
        leg = part("leg" + n, up, (lx, 0, 1.95), root)
        lo = [cyl((lx, -0.4, 1.12), 0.21, 0.21, 0.42, "steel", (0, math.pi / 2, 0), 24), rod((lx, -0.4, 1.12), (lx, 0.15, 0.3), 0.15, 0.12, "gunmetal"),
              box((lx, -0.27, 0.72), (0.36, 0.2, 0.65), "armor_dark", (-0.58, 0, 0), 0.35), box((lx, 0, 0.14), (0.5, 0.95, 0.24), "polymer", bevel=0.3), box((lx, -0.18, 0.25), (0.42, 0.45, 0.2), "armor_white", bevel=0.35)]
        for i in (-1, 0, 1):
            lo.append(cyl((lx + i * 0.15, -0.56, 0.1), 0.06, 0.008, 0.24, "steel", (math.pi / 2, 0, 0), 10))
        part("shin" + n, lo, (lx, -0.4, 1.12), leg)
    export("enemy_boss.glb")


if __name__ == "__main__":
    for fn in (build_rifle, build_shotgun, build_snout, build_bone, build_trooper, build_mouse, build_drone, build_boss):
        fn()
