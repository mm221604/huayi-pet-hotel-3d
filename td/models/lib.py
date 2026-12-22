import math
import os
import random
import bpy
from mathutils import Vector

OUT = os.path.dirname(os.path.abspath(__file__))
random.seed(5)
pi = math.pi
MATS = {}
PAL = {
    "stone": ("b9b3a6", .85, 0), "stone_d": ("8a857c", .9, 0), "stone_w": ("e8e1d2", .8, 0), "slate": ("4a5568", .8, 0), "basalt": ("3a3440", .85, 0),
    "wood": ("a86a3a", .75, 0), "wood_d": ("6e4224", .8, 0), "wood_l": ("d9a066", .75, 0), "bark": ("7a5238", .95, 0),
    "red": ("e0483e", .5, 0), "red_d": ("a52a2e", .55, 0), "orange": ("f28c38", .5, 0), "yellow": ("ffc94a", .5, 0), "green": ("4caf5a", .55, 0), "green_d": ("2f7d4a", .6, 0),
    "teal": ("2fb8ac", .5, 0), "blue": ("3f7fe0", .5, 0), "blue_d": ("28418c", .55, 0), "purple": ("8a5ad8", .5, 0), "purple_d": ("4b2f86", .55, 0), "pink": ("f58fb0", .55, 0),
    "white": ("f7f4ee", .55, 0), "cream": ("ffe9c4", .6, 0), "black": ("1b1720", .3, 0), "blush": ("ff8f8f", .8, 0),
    "gold": ("ffc23d", .28, .9), "silver": ("cfd6e0", .28, .9), "iron": ("5a626e", .4, .85), "iron_d": ("2f343d", .45, .8), "copper": ("d0793f", .32, .85),
    "bot": ("e9e4da", .35, .25), "bot_red": ("d23b3b", .35, .3), "bot_teal": ("3fa7a0", .35, .3), "bot_yel": ("f2b632", .35, .3), "bot_dark": ("353a47", .4, .6),
    "leaf": ("63b84e", .85, 0), "leaf_l": ("93d35c", .85, 0), "leaf_d": ("3c8f4a", .85, 0), "pine": ("2f7a58", .85, 0), "rock": ("9b9a98", .92, 0), "ash": ("57505c", .92, 0), "dead": ("5b4038", .95, 0),
    "ice": ("a9e4ff", .12, .1), "ice_d": ("5fb4ee", .15, .1), "carrot": ("ff8a2b", .6, 0),
    "g_cyan": ("1b7fa8", .3, 0, "46d9ff", 1), "g_red": ("7a1512", .3, 0, "ff3b22", 1), "g_amber": ("9a5a10", .3, 0, "ffb02e", 1), "g_purple": ("5a2a9a", .3, 0, "b56bff", 1),
    "g_green": ("1f7a3a", .3, 0, "5dff8a", 1), "g_lava": ("8a2a08", .5, 0, "ff6a1a", 1), "g_warm": ("a87830", .4, 0, "ffc873", .8),
}


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()


def mat(n):
    if n in MATS:
        return MATS[n]
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    if n == "coat":
        b.inputs["Roughness"].default_value = .82
        a = m.node_tree.nodes.new("ShaderNodeVertexColor")
        a.layer_name = "Col"
        m.node_tree.links.new(a.outputs["Color"], b.inputs["Base Color"])
    else:
        p = PAL[n]
        b.inputs["Base Color"].default_value = (*lin(p[0]), 1)
        b.inputs["Roughness"].default_value = p[1]
        b.inputs["Metallic"].default_value = p[2]
        if len(p) > 3:
            b.inputs["Emission Color"].default_value = (*lin(p[3]), 1)
            b.inputs["Emission Strength"].default_value = p[4]
    MATS[n] = m
    return m


def fin(o, m, smooth=None):
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.data.materials.clear()
    o.data.materials.append(mat(m))
    if smooth == "auto":
        bpy.ops.object.shade_smooth_by_angle(angle=.7)
    elif smooth:
        bpy.ops.object.shade_smooth()
    return o


def bev(o, w, seg=2):
    d = o.modifiers.new("b", "BEVEL")
    d.width = w
    d.segments = seg
    d.limit_method = "ANGLE"
    bpy.ops.object.modifier_apply(modifier=d.name)


def box(l, s, m, r=(0, 0, 0), b=.14):
    bpy.ops.mesh.primitive_cube_add(size=1, location=l, rotation=r)
    o = bpy.context.object
    o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if b:
        bev(o, min(s) * b)
    return fin(o, m, "auto")


def cyl(l, r1, r2, d, m, r=(0, 0, 0), v=16, b=.1):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=d, location=l, rotation=r)
    o = bpy.context.object
    if b:
        bev(o, min(max(r1, r2), d) * b)
    return fin(o, m, "auto")


def cone(l, r, d, m, rot=(0, 0, 0), v=16, tip=.02):
    return cyl(l, r, tip, d, m, rot, v, 0)


def ball(l, s, m, r=(0, 0, 0), seg=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(6, seg // 2 + 1), location=l, rotation=r)
    o = bpy.context.object
    o.scale = s if isinstance(s, tuple) else (s,) * 3
    return fin(o, m, True)


def tor(l, R, r, m, rot=(0, 0, 0), a=24, b=8):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=a, minor_segments=b, location=l, rotation=rot)
    return fin(bpy.context.object, m, True)


def rod(a, b, r1, r2, m, v=10):
    a, b = Vector(a), Vector(b)
    return cyl((a + b) / 2, r1, r2, (b - a).length, m, (b - a).to_track_quat("Z", "Y").to_euler(), v, 0)


def gem(l, r, h, m, rot=(0, 0, 0), v=6):
    x = cyl((0, 0, h * .3), r, .01, h * .6, m, v=v, b=0)
    y = cyl((0, 0, -h * .2), .01, r, h * .4, m, v=v, b=0)
    o = join([x, y])
    bpy.ops.object.shade_flat()
    o.rotation_euler = rot
    o.location = l
    bpy.ops.object.transform_apply(location=True, rotation=True)
    return o


def ico(l, s, m, sub=2, jag=0.0, r=(0, 0, 0), flat=True):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, location=l, rotation=r)
    o = bpy.context.object
    for v in o.data.vertices:
        v.co *= 1 + random.uniform(-jag, jag)
    o.scale = s if isinstance(s, tuple) else (s,) * 3
    return fin(o, m, not flat)


def gear(l, R, t, m, n=10, rot=(0, 0, 0), hub="iron_d"):
    o = [cyl((0, 0, 0), R * .82, R * .82, t, m, v=24, b=.08), cyl((0, 0, 0), R * .3, R * .3, t * 1.5, hub, v=14)]
    for i in range(n):
        a = 2 * pi * i / n
        o.append(box((math.cos(a) * R * .88, math.sin(a) * R * .88, 0), (R * .3, R * .26, t * .92), m, (0, 0, a)))
    o = join(o)
    o.rotation_euler = rot
    o.location = l
    bpy.ops.object.transform_apply(location=True, rotation=True)
    return o


def bone(l, s, m="white", r=(0, 0, 0)):
    o = [rod((-.32, 0, 0), (.32, 0, 0), .1, .1, m)]
    for x in (-1, 1):
        for z in (-1, 1):
            o.append(ball((x * .38, 0, z * .1), .14, m, seg=10))
    o = join(o)
    o.scale = (s,) * 3
    o.rotation_euler = r
    o.location = l
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def join(os_):
    bpy.ops.object.select_all(action="DESELECT")
    for o in os_:
        o.select_set(True)
    bpy.context.view_layer.objects.active = os_[0]
    if len(os_) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def part(name, os_, pivot=(0, 0, 0), parent=None):
    if any("Col" in o.data.color_attributes for o in os_):
        for o in os_:
            if "Col" not in o.data.color_attributes:
                ca = o.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
                for d in ca.data:
                    d.color = (1, 1, 1, 1)
    o = join(os_)
    o.name = name
    bpy.context.scene.cursor.location = pivot
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    if parent:
        bpy.context.view_layer.update()
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o


def ss(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def ell(p, c, s):
    return 1 - ss(.86, 1.1, math.sqrt(sum(((p[i] - c[i]) / s[i]) ** 2 for i in range(3))))


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def coat(blobs, color, voxel=.021, it=8, cones=()):
    os_ = [ball(l, s, "white", r, 20) for l, s, r in blobs] + [cone(l, r, d, "white", rot, 20, t) for l, r, t, d, rot in cones]
    o = join(os_)
    r = o.modifiers.new("r", "REMESH")
    r.mode = "VOXEL"
    r.voxel_size = voxel
    s = o.modifiers.new("s", "SMOOTH")
    s.factor = .5
    s.iterations = it
    for md in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.shade_smooth()
    ca = o.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    for v in o.data.vertices:
        ca.data[v.index].color = (*color(v.co), 1)
    o.data.color_attributes.active_color = ca
    o.data.materials.clear()
    o.data.materials.append(mat("coat"))
    return o


def export(fn):
    p = os.path.join(OUT, fn)
    bpy.ops.export_scene.gltf(filepath=p, export_format="GLB", export_apply=True, export_animations=False, export_texcoords=False,
                              export_vertex_color="ACTIVE")
    print("EXPORTED", fn, os.path.getsize(p))
