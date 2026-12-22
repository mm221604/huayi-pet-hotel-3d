import math
import os
import bpy
from mathutils import Matrix

OUT_DIR = r"d:\antigravity_1\3D遊戲\badminton\assets"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.4, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        if "Base Color" in bsdf.inputs:
            bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        if "Roughness" in bsdf.inputs:
            bsdf.inputs["Roughness"].default_value = roughness
        if "Metallic" in bsdf.inputs:
            bsdf.inputs["Metallic"].default_value = metallic
        if emission is not None and emission_strength > 0:
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def assign_mat(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def add_box(name, loc, size, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    assign_mat(obj, mat)
    return obj


def add_cyl(name, loc, r1, r2, depth, mat, verts=16, rot=(0, 0, 0), smooth=True):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    assign_mat(obj, mat)
    return obj


def add_sphere(name, loc, scale, mat, segs=16, rings=10, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    for p in obj.data.polygons:
        p.use_smooth = True
    assign_mat(obj, mat)
    return obj


def join_and_export(parts, name, filename, ground_z=False, center_xy=False):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = name

    mw = obj.matrix_world.copy()
    pts = []
    for v in obj.data.vertices:
        v.co = mw @ v.co
        pts.append(v.co.copy())
    obj.matrix_world = Matrix.Identity(4)

    if center_xy or ground_z:
        cx = (min(p.x for p in pts) + max(p.x for p in pts)) * 0.5 if center_xy else 0.0
        cy = (min(p.y for p in pts) + max(p.y for p in pts)) * 0.5 if center_xy else 0.0
        dz = min(p.z for p in pts) if ground_z else 0.0
        for v in obj.data.vertices:
            v.co.x -= cx
            v.co.y -= cy
            v.co.z -= dz
    obj.data.update()

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    filepath = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(filepath=filepath, export_format="GLB", use_selection=True, export_apply=True)
    print(f"EXPORTED {filename}: polys={len(obj.data.polygons)}")


def build_shuttlecock():
    # Soft white cork + ribbon tape + 16 angled feathers pointing forward along Blender -Y (= Three.js +Z)
    mat_cork = make_mat("ShuttleCork", (0.96, 0.94, 0.88), roughness=0.55)
    mat_band = make_mat("ShuttleBand", (0.85, 0.14, 0.22), roughness=0.45)
    mat_feather = make_mat("ShuttleFeather", (0.99, 0.99, 1.0), roughness=0.42)
    mat_shaft = make_mat("ShuttleShaft", (0.92, 0.90, 0.84), roughness=0.5)

    parts = [
        add_sphere("CorkTip", (0, -0.016, 0), (0.013, 0.016, 0.013), mat_cork, segs=16, rings=10),
        add_cyl("CorkSkirt", (0, -0.004, 0), 0.013, 0.014, 0.016, mat_band, verts=16, rot=(math.radians(90), 0, 0)),
        add_cyl("ThreadRingA", (0, 0.018, 0), 0.017, 0.018, 0.003, mat_shaft, verts=16, rot=(math.radians(90), 0, 0)),
        add_cyl("ThreadRingB", (0, 0.032, 0), 0.022, 0.023, 0.003, mat_shaft, verts=16, rot=(math.radians(90), 0, 0)),
    ]

    for i in range(16):
        ang = (i / 16.0) * math.pi * 2.0
        flare = math.radians(20.0)
        q = add_cyl("Quill", (0, 0.034, 0), 0.0014, 0.0010, 0.064, mat_shaft, verts=6, rot=(math.radians(-90), 0, 0))
        vane = add_box("Vane", (0, 0.044, 0), (0.011, 0.040, 0.0015), mat_feather)
        rot_spin = Matrix.Rotation(ang, 4, 'Y')
        for p in (q, vane):
            mw = p.matrix_world.copy()
            for v in p.data.vertices:
                pt = mw @ v.co
                pt.z += 0.011 + max(0.0, pt.y) * math.tan(flare)
                v.co = rot_spin @ pt
            p.matrix_world = Matrix.Identity(4)
            p.data.update()
        parts.extend([q, vane])

    join_and_export(parts, "Shuttlecock", "shuttlecock.glb", ground_z=False, center_xy=False)


def build_racket(filename, frame_col, accent_col, metal_accent=0.75):
    # Handle base at (0, 0, 0), shaft & isometric head extending up along Blender +Z (= Three.js +Y)
    mat_grip = make_mat("RacketGrip", (0.12, 0.13, 0.16), roughness=0.72)
    mat_cap = make_mat("RacketCap", accent_col, roughness=0.35, metallic=0.6)
    mat_frame = make_mat("RacketFrame", frame_col, roughness=0.28, metallic=0.45)
    mat_accent = make_mat("RacketAccent", accent_col, roughness=0.24, metallic=metal_accent)
    mat_string = make_mat("RacketStrings", (0.94, 0.96, 0.98), roughness=0.45)

    parts = [
        # Grip + bottom butt cap
        add_cyl("ButtCap", (0, 0, 0.012), 0.016, 0.0145, 0.024, mat_cap, verts=12),
        add_cyl("Grip", (0, 0, 0.105), 0.0135, 0.013, 0.17, mat_grip, verts=12),
        add_cyl("Cone", (0, 0, 0.205), 0.013, 0.006, 0.036, mat_accent, verts=12),
        # Slim stiff carbon shaft
        add_cyl("Shaft", (0, 0, 0.33), 0.0042, 0.0040, 0.23, mat_frame, verts=10),
        add_cyl("TJoint", (0, 0, 0.445), 0.008, 0.011, 0.022, mat_accent, verts=10),
    ]

    # Isometric oval head frame from z=0.445 to z=0.680 (center z=0.562, rx=0.098, rz=0.118)
    segs = 28
    cz = 0.562
    rx = 0.098
    rz = 0.118
    for i in range(segs):
        a0 = (i / segs) * math.pi * 2.0
        a1 = ((i + 1) / segs) * math.pi * 2.0
        x0, z0 = math.cos(a0) * rx, cz + math.sin(a0) * rz
        x1, z1 = math.cos(a1) * rx, cz + math.sin(a1) * rz
        mx, mz = (x0 + x1) * 0.5, (z0 + z1) * 0.5
        seg_len = math.hypot(x1 - x0, z1 - z0) + 0.004
        ang = math.atan2(z1 - z0, x1 - x0)
        seg_mat = mat_accent if (i % 7 < 2) else mat_frame
        parts.append(add_box(f"Rim{i}", (mx, 0, mz), (seg_len, 0.011, 0.010), seg_mat, rot=(0, -ang, 0), bevel=0.0015))

    # Crisp stringbed lattice (vertical mains + horizontal crosses)
    for sx in [-0.072, -0.054, -0.036, -0.018, 0.0, 0.018, 0.036, 0.054, 0.072]:
        u = min(0.96, abs(sx) / rx)
        h_span = 2.0 * rz * math.sqrt(max(0.05, 1.0 - u * u)) - 0.01
        parts.append(add_cyl("MainStr", (sx, 0, cz), 0.0009, 0.0009, h_span, mat_string, verts=6, smooth=False))
    for k in range(-4, 5):
        sz = cz + k * 0.022
        u = min(0.96, abs(sz - cz) / rz)
        w_span = 2.0 * rx * math.sqrt(max(0.05, 1.0 - u * u)) - 0.01
        parts.append(add_cyl("CrossStr", (0, 0, sz), 0.0009, 0.0009, w_span, mat_string, verts=6, rot=(0, math.radians(90), 0), smooth=False))

    join_and_export(parts, "BadmintonRacket", filename, ground_z=True, center_xy=False)


def build_trophy():
    mat_marble = make_mat("TrophyMarble", (0.12, 0.13, 0.16), roughness=0.25, metallic=0.1)
    mat_gold = make_mat("TrophyGold", (0.98, 0.78, 0.24), roughness=0.20, metallic=0.92)
    mat_ribbon = make_mat("TrophyTrim", (0.90, 0.22, 0.28), roughness=0.35, metallic=0.2)

    parts = [
        add_cyl("Base", (0, 0, 0.14), 0.34, 0.30, 0.28, mat_marble, verts=20),
        add_cyl("Plaque", (0, 0, 0.30), 0.28, 0.22, 0.06, mat_gold, verts=20),
        add_cyl("Stem", (0, 0, 0.48), 0.08, 0.12, 0.32, mat_gold, verts=16),
        add_cyl("CupBody", (0, 0, 0.82), 0.14, 0.32, 0.40, mat_gold, verts=24),
        add_cyl("CupLip", (0, 0, 1.03), 0.33, 0.33, 0.04, mat_ribbon, verts=24),
        add_box("HandleL", (-0.31, 0, 0.84), (0.14, 0.05, 0.24), mat_gold, bevel=0.015),
        add_box("HandleR", (0.31, 0, 0.84), (0.14, 0.05, 0.24), mat_gold, bevel=0.015),
    ]
    join_and_export(parts, "OpenTrophy", "trophy_open.glb", ground_z=True, center_xy=True)


if __name__ == "__main__":
    clear_scene()
    build_shuttlecock()
    clear_scene()
    build_racket("racket_carbon.glb", (0.14, 0.16, 0.20), (0.88, 0.16, 0.22), metal_accent=0.45)
    clear_scene()
    build_racket("racket_aero_blue.glb", (0.16, 0.45, 0.86), (0.86, 0.90, 0.96), metal_accent=0.85)
    clear_scene()
    build_racket("racket_pro_gold.glb", (0.10, 0.11, 0.14), (0.98, 0.78, 0.24), metal_accent=0.92)
    clear_scene()
    build_trophy()
