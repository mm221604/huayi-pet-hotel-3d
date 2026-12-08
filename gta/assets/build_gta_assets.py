import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_DIR = r"d:\antigravity_1\3D遊戲\gta\assets"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.45, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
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
        if "Alpha" in bsdf.inputs and alpha < 1.0:
            bsdf.inputs["Alpha"].default_value = alpha
        if emission is not None and emission_strength > 0:
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0 and hasattr(mat, "blend_method"):
        mat.blend_method = "BLEND"
    return mat


def assign_mat(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def add_box(name, loc, size, mat, rot=(0, 0, 0), bevel=0.0, segs=2, taper_top=1.0, smooth=False):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if taper_top != 1.0:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        max_z = max(v.co.z for v in bm.verts)
        for v in bm.verts:
            if v.co.z > max_z - 0.05:
                v.co.x *= taper_top
                v.co.y *= taper_top
        bm.to_mesh(obj.data)
        bm.free()
    if bevel > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = segs
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    assign_mat(obj, mat)
    return obj


def add_cyl(name, loc, r1, r2, depth, mat, verts=16, rot=(0, 0, 0), bevel=0.0, smooth=True):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = 1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    assign_mat(obj, mat)
    return obj


def add_sphere(name, loc, scale, mat, segs=14, rings=10, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    for p in obj.data.polygons:
        p.use_smooth = True
    assign_mat(obj, mat)
    return obj


def add_uv_screen_quad(name, center, width, height, tilt_x_deg, mat):
    bm = bmesh.new()
    v0 = bm.verts.new((-width * 0.5, 0.0, -height * 0.5))
    v1 = bm.verts.new((width * 0.5, 0.0, -height * 0.5))
    v2 = bm.verts.new((width * 0.5, 0.0, height * 0.5))
    v3 = bm.verts.new((-width * 0.5, 0.0, height * 0.5))
    face = bm.faces.new((v0, v1, v2, v3))
    uv_layer = bm.loops.layers.uv.verify()
    for loop, uv in zip(face.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        loop[uv_layer].uv = uv
    mesh = bpy.data.meshes.new(name + "Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = center
    obj.rotation_euler = (math.radians(tilt_x_deg), 0.0, 0.0)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.select_set(False)
    assign_mat(obj, mat)
    return obj


def loft_car_shell(name, sections, mat, subsurf_levels=1):
    """
    沿著 +Y 車身縱軸建立平滑曲面的多斷面跑車車殼
    sections: list of (y, half_w_bot, z_bot, half_w_mid, z_mid, half_w_top, z_top)
    """
    bm = bmesh.new()
    rings = []
    for (y, wb, zb, wm, zm, wt, zt) in sections:
        ring = [
            bm.verts.new((-wb, y, zb)),
            bm.verts.new((-wm, y, zm)),
            bm.verts.new((-wt, y, zt)),
            bm.verts.new((0.0, y, zt + 0.03)),
            bm.verts.new((wt, y, zt)),
            bm.verts.new((wm, y, zm)),
            bm.verts.new((wb, y, zb)),
        ]
        rings.append(ring)

    n = len(rings[0])
    for i in range(len(rings) - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        for j in range(n):
            jn = (j + 1) % n
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))

    # 封閉前後端蓋
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(name + "Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    if subsurf_levels > 0:
        mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
        mod.levels = subsurf_levels
        mod.render_levels = subsurf_levels
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.modifier_apply(modifier=mod.name)
        obj.select_set(False)

    for p in obj.data.polygons:
        p.use_smooth = True
    assign_mat(obj, mat)
    return obj


def loft_cabin(name, sections, mat_glass, mat_roof_cap, roof_center, roof_size):
    glass_obj = loft_car_shell(name + "Glass", sections, mat_glass, subsurf_levels=1)
    cap_obj = add_box(name + "Cap", roof_center, roof_size, mat_roof_cap, bevel=0.04, segs=2, smooth=True)
    return [glass_obj, cap_obj]


def join_parts(parts, name):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = name
    return obj


def ground_and_export(objs, filename, center_xy=True, ground_z=True):
    if not isinstance(objs, list):
        objs = [objs]
    all_pts = []
    for o in objs:
        mw = o.matrix_world.copy()
        for v in o.data.vertices:
            v.co = mw @ v.co
            all_pts.append(v.co.copy())
        o.matrix_world = Matrix.Identity(4)
        o.data.update()

    min_x = min(p.x for p in all_pts)
    max_x = max(p.x for p in all_pts)
    min_y = min(p.y for p in all_pts)
    max_y = max(p.y for p in all_pts)
    min_z = min(p.z for p in all_pts)
    cx = (min_x + max_x) * 0.5 if center_xy else 0.0
    cy = (min_y + max_y) * 0.5 if center_xy else 0.0
    dz = min_z if ground_z else 0.0

    for o in objs:
        for v in o.data.vertices:
            v.co.x -= cx
            v.co.y -= cy
            v.co.z -= dz
        o.data.update()

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    filepath = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
    )
    polys = sum(len(o.data.polygons) for o in objs)
    print(f"EXPORTED {filename}: polys={polys}")


def add_sport_wheel(x, y, r, width, tire_mat, rim_mat, caliper_mat):
    parts = [
        add_cyl("Tire", (x, y, r), r, r, width, tire_mat, verts=20, rot=(0, math.radians(90), 0), bevel=0.04),
        add_cyl("RimBarrel", (x, y, r), r * 0.68, r * 0.68, width - 0.02, rim_mat, verts=14, rot=(0, math.radians(90), 0)),
        add_cyl("Hub", (x, y, r), r * 0.22, r * 0.22, width + 0.03, rim_mat, verts=10, rot=(0, math.radians(90), 0)),
        add_box("Caliper", (x * 0.94, y - r * 0.35, r + 0.04), (width * 0.5, 0.14, 0.16), caliper_mat, bevel=0.02),
    ]
    side_x = x + (width * 0.45 if x > 0 else -width * 0.45)
    for i in range(5):
        ang = (i / 5) * math.pi * 2
        sy = y + math.cos(ang) * (r * 0.36)
        sz = r + math.sin(ang) * (r * 0.36)
        parts.append(add_box("Spoke", (side_x, sy, sz), (0.04, 0.055, r * 0.62), rim_mat, rot=(ang + math.pi * 0.5, 0, 0)))
    return parts


def build_car_viper():
    mat_body = make_mat("ViperPink", (0.92, 0.22, 0.56), roughness=0.18, metallic=0.55)
    mat_accent = make_mat("ViperCyan", (0.12, 0.86, 0.95), roughness=0.22, emission=(0.12, 0.86, 0.95), emission_strength=1.1)
    mat_dark = make_mat("ViperCarbon", (0.06, 0.08, 0.12), roughness=0.45, metallic=0.2)
    mat_tire = make_mat("Tire", (0.07, 0.07, 0.09), roughness=0.85)
    mat_rim = make_mat("Alloy", (0.86, 0.89, 0.94), roughness=0.18, metallic=0.92)
    mat_caliper = make_mat("Caliper", (0.95, 0.2, 0.25), roughness=0.3)
    mat_glass = make_mat("Glass", (0.15, 0.25, 0.38), roughness=0.06, metallic=0.4, alpha=0.68)
    mat_head = make_mat("HeadLight", (1.0, 0.98, 0.85), emission=(1.0, 0.98, 0.85), emission_strength=2.6)
    mat_tail = make_mat("TailLight", (1.0, 0.14, 0.22), emission=(1.0, 0.14, 0.22), emission_strength=2.4)

    shell_sections = [
        (-2.22, 0.78, 0.26, 0.92, 0.52, 0.84, 0.76),
        (-1.85, 0.86, 0.22, 1.02, 0.54, 0.90, 0.80),
        (-1.15, 0.88, 0.20, 1.01, 0.52, 0.91, 0.78),
        (0.00,  0.84, 0.20, 0.96, 0.48, 0.88, 0.74),
        (0.85,  0.86, 0.20, 0.98, 0.48, 0.86, 0.74),
        (1.55,  0.84, 0.20, 0.97, 0.46, 0.82, 0.64),
        (2.05,  0.76, 0.22, 0.88, 0.38, 0.72, 0.48),
        (2.26,  0.64, 0.24, 0.76, 0.34, 0.60, 0.40),
    ]
    body = [
        loft_car_shell("ViperShell", shell_sections, mat_body, subsurf_levels=1),
        add_box("FrontSplitter", (0, 2.24, 0.20), (1.76, 0.38, 0.08), mat_dark, bevel=0.02),
        add_box("Grille", (0, 2.26, 0.32), (1.08, 0.08, 0.16), mat_dark),
        add_box("RearDiffuser", (0, -2.22, 0.26), (1.56, 0.22, 0.16), mat_dark, bevel=0.02),
        add_box("HoodStripe", (0, 1.38, 0.68), (0.34, 1.55, 0.03), mat_accent, rot=(math.radians(9), 0, 0)),
        # 後視鏡
        add_box("MirrorL", (-0.96, 0.72, 0.80), (0.20, 0.14, 0.08), mat_body, bevel=0.02, smooth=True),
        add_box("MirrorR", (0.96, 0.72, 0.80), (0.20, 0.14, 0.08), mat_body, bevel=0.02, smooth=True),
        # 尾翼與四出排氣管
        add_box("WingStrutL", (-0.56, -1.96, 0.85), (0.06, 0.22, 0.24), mat_dark),
        add_box("WingStrutR", (0.56, -1.96, 0.85), (0.06, 0.22, 0.24), mat_dark),
        add_box("WingBlade", (0, -2.04, 0.99), (1.88, 0.36, 0.06), mat_dark, rot=(math.radians(-6), 0, 0), bevel=0.02),
        add_box("WingTip", (0, -2.18, 0.98), (1.90, 0.05, 0.04), mat_accent),
    ]
    for ex in (-0.52, -0.36, 0.36, 0.52):
        body.append(add_cyl("Exhaust", (ex, -2.28, 0.24), 0.055, 0.055, 0.18, mat_rim, verts=10, rot=(math.radians(90), 0, 0)))
    for sx in (-0.64, 0.64):
        body.append(add_box("HL", (sx, 2.10, 0.44), (0.34, 0.12, 0.10), mat_head, rot=(0, 0, math.radians(10 if sx < 0 else -10)), bevel=0.02))
        body.append(add_box("TL", (sx, -2.23, 0.58), (0.48, 0.08, 0.10), mat_tail, bevel=0.02))
    for wx, wy in [(-0.94, 1.38), (0.94, 1.38), (-0.96, -1.36), (0.96, -1.36)]:
        body.extend(add_sport_wheel(wx, wy, 0.34, 0.28, mat_tire, mat_rim, mat_caliper))

    cabin_sections = [
        (-1.35, 0.78, 0.74, 0.74, 0.88, 0.62, 0.96),
        (-0.55, 0.80, 0.74, 0.74, 0.98, 0.64, 1.13),
        (0.25,  0.80, 0.72, 0.74, 0.96, 0.64, 1.10),
        (0.92,  0.76, 0.68, 0.68, 0.76, 0.56, 0.76),
    ]
    roof = loft_cabin("ViperCabin", cabin_sections, mat_glass, mat_body, (0, -0.22, 1.14), (1.16, 1.05, 0.06))
    ground_and_export([join_parts(body, "Body"), join_parts(roof, "Roof")], "car_viper.glb")


def build_car_muscle():
    mat_body = make_mat("MuscleOrange", (0.94, 0.40, 0.08), roughness=0.22, metallic=0.42)
    mat_stripe = make_mat("MuscleCream", (0.99, 0.94, 0.74), roughness=0.3)
    mat_chrome = make_mat("Chrome", (0.88, 0.90, 0.94), roughness=0.14, metallic=0.92)
    mat_dark = make_mat("Dark", (0.07, 0.08, 0.10), roughness=0.55)
    mat_caliper = make_mat("Caliper", (0.95, 0.55, 0.1), roughness=0.3)
    mat_glass = make_mat("Glass", (0.16, 0.24, 0.36), roughness=0.08, metallic=0.35, alpha=0.68)
    mat_head = make_mat("Head", (1.0, 0.96, 0.76), emission=(1.0, 0.96, 0.76), emission_strength=2.4)
    mat_tail = make_mat("Tail", (1.0, 0.15, 0.15), emission=(1.0, 0.15, 0.15), emission_strength=2.2)

    shell_sections = [
        (-2.30, 0.88, 0.28, 1.00, 0.58, 0.94, 0.84),
        (-1.60, 0.92, 0.24, 1.05, 0.60, 0.96, 0.88),
        (0.00,  0.88, 0.24, 0.98, 0.56, 0.92, 0.82),
        (1.40,  0.90, 0.24, 1.02, 0.58, 0.92, 0.82),
        (2.15,  0.86, 0.26, 0.96, 0.54, 0.86, 0.72),
        (2.34,  0.80, 0.28, 0.90, 0.50, 0.80, 0.64),
    ]
    body = [
        loft_car_shell("MuscleShell", shell_sections, mat_body, subsurf_levels=1),
        add_box("Blower", (0, 1.25, 0.90), (0.50, 0.72, 0.22), mat_chrome, bevel=0.03),
        add_box("StripeL", (-0.26, 0.15, 0.84), (0.18, 4.35, 0.03), mat_stripe),
        add_box("StripeR", (0.26, 0.15, 0.84), (0.18, 4.35, 0.03), mat_stripe),
        add_box("BumperF", (0, 2.38, 0.34), (1.88, 0.16, 0.16), mat_chrome, bevel=0.03),
        add_box("BumperR", (0, -2.35, 0.36), (1.90, 0.16, 0.16), mat_chrome, bevel=0.03),
        add_box("MirrorL", (-0.98, 0.68, 0.88), (0.18, 0.12, 0.09), mat_chrome, bevel=0.02),
        add_box("MirrorR", (0.98, 0.68, 0.88), (0.18, 0.12, 0.09), mat_chrome, bevel=0.02),
    ]
    for sx in (-0.68, 0.68):
        body.append(add_cyl("HL", (sx, 2.34, 0.56), 0.13, 0.13, 0.08, mat_head, verts=14, rot=(math.radians(90), 0, 0)))
        body.append(add_box("TL", (sx, -2.32, 0.62), (0.44, 0.08, 0.14), mat_tail, bevel=0.02))
    for wx, wy in [(-0.98, 1.44), (0.98, 1.44), (-1.00, -1.44), (1.00, -1.44)]:
        body.extend(add_sport_wheel(wx, wy, 0.36, 0.30, mat_dark, mat_chrome, mat_caliper))

    cabin_sections = [
        (-1.40, 0.84, 0.84, 0.78, 1.00, 0.68, 1.12),
        (-0.35, 0.84, 0.82, 0.78, 1.06, 0.68, 1.24),
        (0.45,  0.84, 0.82, 0.78, 1.04, 0.66, 1.20),
        (0.95,  0.82, 0.80, 0.74, 0.86, 0.62, 0.86),
    ]
    roof = loft_cabin("MuscleCabin", cabin_sections, mat_glass, mat_body, (0, -0.35, 1.25), (1.28, 1.28, 0.07))
    ground_and_export([join_parts(body, "Body"), join_parts(roof, "Roof")], "car_muscle.glb")


def build_car_suv():
    mat_body = make_mat("Teal", (0.08, 0.70, 0.64), roughness=0.24, metallic=0.35)
    mat_white = make_mat("White", (0.95, 0.97, 0.98), roughness=0.3)
    mat_dark = make_mat("Dark", (0.09, 0.11, 0.14), roughness=0.65)
    mat_alloy = make_mat("Alloy", (0.86, 0.88, 0.92), roughness=0.2, metallic=0.88)
    mat_caliper = make_mat("Caliper", (0.2, 0.8, 0.7), roughness=0.3)
    mat_glass = make_mat("Glass", (0.16, 0.25, 0.38), roughness=0.08, metallic=0.35, alpha=0.68)
    mat_head = make_mat("Head", (1.0, 0.98, 0.85), emission=(1.0, 0.98, 0.85), emission_strength=2.2)
    mat_tail = make_mat("Tail", (1.0, 0.18, 0.18), emission=(1.0, 0.18, 0.18), emission_strength=2.0)

    shell_sections = [
        (-2.35, 0.92, 0.34, 1.06, 0.68, 0.98, 1.00),
        (-1.00, 0.96, 0.32, 1.08, 0.68, 1.00, 1.00),
        (0.95,  0.96, 0.32, 1.06, 0.68, 0.98, 0.98),
        (1.95,  0.92, 0.32, 1.02, 0.66, 0.92, 0.88),
        (2.36,  0.86, 0.36, 0.94, 0.60, 0.86, 0.78),
    ]
    body = [
        loft_car_shell("SuvShell", shell_sections, mat_body, subsurf_levels=1),
        add_box("Grille", (0, 2.38, 0.64), (1.14, 0.08, 0.34), mat_dark, bevel=0.02),
        add_box("SkidF", (0, 2.32, 0.32), (1.56, 0.18, 0.14), mat_alloy, bevel=0.02),
        add_box("MirrorL", (-1.06, 0.82, 1.06), (0.20, 0.14, 0.11), mat_body, bevel=0.02),
        add_box("MirrorR", (1.06, 0.82, 1.06), (0.20, 0.14, 0.11), mat_body, bevel=0.02),
    ]
    for sx in (-0.74, 0.74):
        body.append(add_box("HL", (sx, 2.36, 0.74), (0.34, 0.10, 0.18), mat_head, bevel=0.02))
        body.append(add_box("TL", (sx, -2.36, 0.78), (0.28, 0.08, 0.30), mat_tail, bevel=0.02))
    for wx, wy in [(-1.02, 1.46), (1.02, 1.46), (-1.02, -1.46), (1.02, -1.46)]:
        body.extend(add_sport_wheel(wx, wy, 0.40, 0.30, mat_dark, mat_alloy, mat_caliper))

    cabin_sections = [
        (-2.05, 0.92, 0.98, 0.88, 1.28, 0.80, 1.54),
        (-0.45, 0.94, 0.98, 0.88, 1.32, 0.80, 1.58),
        (0.65,  0.94, 0.98, 0.88, 1.30, 0.78, 1.54),
        (1.18,  0.90, 0.94, 0.82, 1.02, 0.74, 1.02),
    ]
    roof = loft_cabin("SuvCabin", cabin_sections, mat_glass, mat_white, (0, -0.58, 1.60), (1.52, 2.35, 0.08))
    roof.extend([
        add_box("RailL", (-0.64, -0.58, 1.67), (0.06, 2.10, 0.07), mat_dark),
        add_box("RailR", (0.64, -0.58, 1.67), (0.06, 2.10, 0.07), mat_dark),
    ])
    ground_and_export([join_parts(body, "Body"), join_parts(roof, "Roof")], "car_suv.glb")


def build_car_police():
    mat_black = make_mat("PolBlack", (0.08, 0.11, 0.18), roughness=0.22, metallic=0.45)
    mat_white = make_mat("PolWhite", (0.96, 0.97, 0.99), roughness=0.22, metallic=0.25)
    mat_chrome = make_mat("Chrome", (0.86, 0.89, 0.93), roughness=0.18, metallic=0.9)
    mat_dark = make_mat("Dark", (0.08, 0.09, 0.12), roughness=0.7)
    mat_caliper = make_mat("Caliper", (0.2, 0.65, 1.0), roughness=0.3)
    mat_glass = make_mat("Glass", (0.16, 0.25, 0.38), roughness=0.08, metallic=0.35, alpha=0.68)
    mat_head = make_mat("Head", (1.0, 0.98, 0.85), emission=(1.0, 0.98, 0.85), emission_strength=2.5)
    mat_tail = make_mat("Tail", (1.0, 0.15, 0.15), emission=(1.0, 0.15, 0.15), emission_strength=2.2)
    mat_red = make_mat("SirenRed", (1.0, 0.15, 0.2), emission=(1.0, 0.15, 0.2), emission_strength=2.8)
    mat_blue = make_mat("SirenBlue", (0.15, 0.68, 1.0), emission=(0.15, 0.68, 1.0), emission_strength=2.8)

    shell_sections = [
        (-2.28, 0.86, 0.26, 0.98, 0.56, 0.92, 0.82),
        (-1.40, 0.90, 0.24, 1.02, 0.56, 0.94, 0.82),
        (0.40,  0.90, 0.24, 1.00, 0.54, 0.92, 0.80),
        (1.65,  0.88, 0.24, 0.98, 0.52, 0.88, 0.72),
        (2.26,  0.80, 0.26, 0.90, 0.46, 0.78, 0.58),
    ]
    body = [
        loft_car_shell("PoliceShell", shell_sections, mat_black, subsurf_levels=1),
        add_box("DoorWhite", (0, -0.15, 0.55), (1.96, 1.75, 0.42), mat_white, bevel=0.04),
        add_box("PushBarL", (-0.42, 2.34, 0.46), (0.09, 0.14, 0.40), mat_chrome, bevel=0.02),
        add_box("PushBarR", (0.42, 2.34, 0.46), (0.09, 0.14, 0.40), mat_chrome, bevel=0.02),
        add_box("PushBarH", (0, 2.36, 0.58), (0.94, 0.09, 0.09), mat_chrome),
    ]
    for sx in (-0.68, 0.68):
        body.append(add_box("HL", (sx, 2.26, 0.54), (0.34, 0.10, 0.14), mat_head, bevel=0.02))
        body.append(add_box("TL", (sx, -2.28, 0.62), (0.40, 0.08, 0.14), mat_tail, bevel=0.02))
    for wx, wy in [(-0.98, 1.42), (0.98, 1.42), (-0.98, -1.42), (0.98, -1.42)]:
        body.extend(add_sport_wheel(wx, wy, 0.35, 0.28, mat_dark, mat_chrome, mat_caliper))

    cabin_sections = [
        (-1.45, 0.82, 0.80, 0.78, 0.98, 0.68, 1.12),
        (-0.30, 0.84, 0.80, 0.78, 1.04, 0.68, 1.24),
        (0.55,  0.84, 0.80, 0.78, 1.02, 0.66, 1.20),
        (1.05,  0.80, 0.76, 0.74, 0.84, 0.60, 0.84),
    ]
    roof = loft_cabin("PoliceCabin", cabin_sections, mat_glass, mat_white, (0, -0.25, 1.25), (1.28, 1.38, 0.07))
    roof.extend([
        add_box("BarMid", (0, -0.08, 1.34), (0.28, 0.30, 0.11), mat_dark),
        add_box("SirenRedMesh", (-0.36, -0.08, 1.35), (0.44, 0.32, 0.13), mat_red, bevel=0.02),
        add_box("SirenBlueMesh", (0.36, -0.08, 1.35), (0.44, 0.32, 0.13), mat_blue, bevel=0.02),
    ])
    ground_and_export([join_parts(body, "Body"), join_parts(roof, "Roof")], "car_police.glb")


def build_moto_turbo():
    mat_body = make_mat("MotoPurple", (0.64, 0.26, 0.94), roughness=0.2, metallic=0.5)
    mat_cyan = make_mat("MotoCyan", (0.14, 0.86, 0.96), emission=(0.14, 0.86, 0.96), emission_strength=1.1)
    mat_dark = make_mat("MotoDark", (0.07, 0.09, 0.13), roughness=0.65)
    mat_chrome = make_mat("Chrome", (0.86, 0.89, 0.93), roughness=0.18, metallic=0.9)
    mat_caliper = make_mat("Caliper", (0.95, 0.25, 0.65), roughness=0.3)
    mat_head = make_mat("Head", (1.0, 0.98, 0.85), emission=(1.0, 0.98, 0.85), emission_strength=2.5)
    mat_tail = make_mat("Tail", (1.0, 0.15, 0.2), emission=(1.0, 0.15, 0.2), emission_strength=2.2)

    parts = [
        add_box("Frame", (0, 0, 0.56), (0.36, 1.48, 0.34), mat_dark, bevel=0.07, smooth=True),
        add_sphere("Tank", (0, 0.24, 0.84), (0.23, 0.38, 0.16), mat_body, segs=12, rings=8),
        add_box("Seat", (0, -0.36, 0.76), (0.32, 0.65, 0.11), mat_dark, bevel=0.04, smooth=True),
        add_box("Fairing", (0, 0.72, 0.78), (0.46, 0.52, 0.36), mat_body, rot=(math.radians(-24), 0, 0), bevel=0.08, smooth=True),
        add_box("Windscreen", (0, 0.70, 0.98), (0.36, 0.28, 0.05), mat_cyan, rot=(math.radians(-38), 0, 0), bevel=0.02),
        add_cyl("ForkL", (-0.11, 0.72, 0.58), 0.032, 0.032, 0.68, mat_chrome, verts=10, rot=(math.radians(20), 0, 0)),
        add_cyl("ForkR", (0.11, 0.72, 0.58), 0.032, 0.032, 0.68, mat_chrome, verts=10, rot=(math.radians(20), 0, 0)),
        add_cyl("Handlebar", (0, 0.52, 0.98), 0.024, 0.024, 0.72, mat_chrome, verts=10, rot=(0, math.radians(90), 0)),
        add_cyl("Exhaust", (0.20, -0.58, 0.42), 0.045, 0.055, 0.62, mat_chrome, verts=10, rot=(math.radians(78), 0, 0)),
        add_box("HL", (0, 0.96, 0.76), (0.22, 0.08, 0.12), mat_head, bevel=0.02),
        add_box("TL", (0, -0.78, 0.78), (0.20, 0.08, 0.10), mat_tail, bevel=0.02),
    ]
    for wy in (0.78, -0.78):
        parts.extend(add_sport_wheel(0, wy, 0.32, 0.18, mat_dark, mat_chrome, mat_caliper))
    ground_and_export(join_parts(parts, "TurboMoto"), "moto_turbo.glb")


def build_cockpit_dash():
    mat_leather = make_mat("DashLeather", (0.08, 0.10, 0.14), roughness=0.45)
    mat_trim = make_mat("DashTrim", (0.24, 0.28, 0.36), roughness=0.25, metallic=0.75)
    mat_cyan = make_mat("DashNeon", (0.12, 0.85, 0.96), emission=(0.12, 0.85, 0.96), emission_strength=1.2)
    mat_screen_a = make_mat("SpeedoScreenMat", (1.0, 1.0, 1.0), roughness=0.2, emission=(1.0, 1.0, 1.0), emission_strength=0.95)
    mat_screen_b = make_mat("CenterScreenMat", (1.0, 1.0, 1.0), roughness=0.2, emission=(1.0, 1.0, 1.0), emission_strength=0.9)

    dash_parts = [
        add_box("MainDash", (0, 0, 0), (1.08, 0.28, 0.12), mat_leather, bevel=0.035, smooth=True),
        add_box("BinnacleHood", (-0.11, 0.02, 0.085), (0.31, 0.16, 0.095), mat_leather, bevel=0.03, smooth=True),
        add_box("DashStrip", (0, -0.135, 0.015), (0.96, 0.018, 0.014), mat_cyan),
        add_box("VentL", (-0.36, -0.132, 0.02), (0.09, 0.016, 0.038), mat_trim, bevel=0.005),
        add_box("VentR", (0.36, -0.132, 0.02), (0.09, 0.016, 0.038), mat_trim, bevel=0.005),
        # 纖細左右 A 柱＋車內後照鏡
        add_box("PillarL", (-0.52, 0.06, 0.28), (0.032, 0.038, 0.56), mat_leather, rot=(math.radians(-18), math.radians(-14), 0), bevel=0.008),
        add_box("PillarR", (0.52, 0.06, 0.28), (0.032, 0.038, 0.56), mat_leather, rot=(math.radians(-18), math.radians(14), 0), bevel=0.008),
    ]
    dash_body = join_parts(dash_parts, "DashBody")

    # 兩塊面向駕駛者 (-Y in Blender = +Z in Three.js) 的 UV 貼圖螢幕，供即時畫出時速轉速表與導航
    speedo_screen = add_uv_screen_quad("SpeedoScreen", (-0.11, -0.062, 0.072), 0.23, 0.105, -8, mat_screen_a)
    center_screen = add_uv_screen_quad("CenterScreen", (0.16, -0.118, 0.036), 0.17, 0.088, -14, mat_screen_b)

    ground_and_export([dash_body, speedo_screen, center_screen], "cockpit_dash.glb", center_xy=False, ground_z=False)


def build_cockpit_wheel():
    mat_grip = make_mat("WheelGrip", (0.09, 0.10, 0.14), roughness=0.38)
    mat_metal = make_mat("WheelMetal", (0.68, 0.72, 0.78), roughness=0.22, metallic=0.88)
    mat_pink = make_mat("WheelPink", (0.96, 0.26, 0.60), emission=(0.96, 0.26, 0.60), emission_strength=1.2)
    mat_cyan = make_mat("WheelCyan", (0.14, 0.86, 0.96), emission=(0.14, 0.86, 0.96), emission_strength=1.0)

    # 纖細跑車三幅方向盤（中心固定 (0,0,0)）
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.088, minor_radius=0.011, major_segments=32, minor_segments=12,
        location=(0, 0, 0), rotation=(math.radians(90), 0, 0)
    )
    rim = bpy.context.active_object
    rim.name = "WheelRim"
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    for p in rim.data.polygons:
        p.use_smooth = True
    assign_mat(rim, mat_grip)

    parts = [
        rim,
        add_box("TopStripe", (0, 0, 0.088), (0.016, 0.025, 0.018), mat_pink, bevel=0.003),
        add_box("SpokeL", (-0.044, 0, 0), (0.072, 0.010, 0.016), mat_metal, bevel=0.003),
        add_box("SpokeR", (0.044, 0, 0), (0.072, 0.010, 0.016), mat_metal, bevel=0.003),
        add_box("SpokeB", (0, 0, -0.042), (0.020, 0.010, 0.070), mat_metal, bevel=0.003),
        add_cyl("Hub", (0, 0, 0), 0.025, 0.023, 0.022, mat_grip, verts=16, rot=(math.radians(90), 0, 0), bevel=0.003),
        add_cyl("HubRing", (0, -0.011, 0), 0.017, 0.017, 0.005, mat_cyan, verts=16, rot=(math.radians(90), 0, 0)),
    ]
    ground_and_export(join_parts(parts, "CockpitWheel"), "cockpit_wheel.glb", center_xy=False, ground_z=False)


def build_palm_tree():
    mat_bark = make_mat("PalmBark", (0.50, 0.30, 0.16), roughness=0.88)
    mat_leaf = make_mat("PalmLeaf", (0.14, 0.68, 0.30), roughness=0.52)
    mat_leaf2 = make_mat("PalmLeafLight", (0.24, 0.78, 0.36), roughness=0.52)
    mat_coco = make_mat("Coconut", (0.32, 0.18, 0.08), roughness=0.75)

    parts = []
    segs = 12
    for i in range(segs):
        t = i / segs
        x = math.sin(t * 1.55) * 0.65
        z = i * 0.68 + 0.34
        r1 = 0.33 - t * 0.15
        r2 = 0.30 - t * 0.15
        tilt = math.cos(t * 1.55) * 0.14
        parts.append(add_cyl(f"Trunk{i}", (x, 0, z), r1, r2, 0.76, mat_bark, verts=10, rot=(0, tilt, 0)))

    top_x = math.sin(1.55) * 0.65
    top_z = segs * 0.68 + 0.12
    for ang in (0, 1.5, 3.1, 4.7):
        parts.append(add_sphere("Coco", (top_x + math.cos(ang) * 0.24, math.sin(ang) * 0.24, top_z - 0.18), (0.17, 0.17, 0.19), mat_coco, segs=8, rings=6))

    # 11 片自然三段弧形下垂椰子葉
    for i in range(11):
        ang = (i / 11) * math.pi * 2 + (i % 2) * 0.12
        dx = math.cos(ang)
        dy = math.sin(ang)
        lm = mat_leaf if i % 2 == 0 else mat_leaf2
        p1 = add_box(f"FA{i}", (top_x + dx * 0.95, dy * 0.95, top_z + 0.35), (1.7, 0.52, 0.08), lm, rot=(0, math.radians(-18), ang), bevel=0.02)
        p2 = add_box(f"FB{i}", (top_x + dx * 2.35, dy * 2.35, top_z + 0.36), (1.4, 0.42, 0.07), lm, rot=(0, math.radians(10), ang), bevel=0.02)
        p3 = add_box(f"FC{i}", (top_x + dx * 3.45, dy * 3.45, top_z - 0.02), (1.1, 0.26, 0.05), lm, rot=(0, math.radians(38), ang), bevel=0.015)
        parts.extend([p1, p2, p3])

    ground_and_export(join_parts(parts, "PalmTree"), "palm_tree.glb")


def build_street_lamp():
    mat_iron = make_mat("LampIron", (0.18, 0.22, 0.30), roughness=0.35, metallic=0.72)
    mat_bulb = make_mat("LampGlow", (1.0, 0.94, 0.72), emission=(1.0, 0.84, 0.40), emission_strength=2.2)

    parts = [
        add_cyl("Base", (0, 0, 0.28), 0.34, 0.20, 0.56, mat_iron, verts=12, bevel=0.03),
        add_cyl("Pole", (0, 0, 3.2), 0.14, 0.09, 5.6, mat_iron, verts=10),
        add_box("Arm", (0.58, 0, 6.02), (1.30, 0.11, 0.11), mat_iron, rot=(0, math.radians(-10), 0), bevel=0.02),
        add_cyl("Cap", (1.16, 0, 6.18), 0.36, 0.12, 0.22, mat_iron, verts=10),
        add_sphere("Bulb", (1.16, 0, 5.96), (0.24, 0.24, 0.26), mat_bulb, segs=10, rings=8),
    ]
    ground_and_export(join_parts(parts, "StreetLamp"), "street_lamp.glb", center_xy=False)


def build_traffic_light():
    mat_pole = make_mat("TrafficPole", (0.24, 0.28, 0.34), roughness=0.4, metallic=0.65)
    mat_box = make_mat("SignalBox", (0.09, 0.10, 0.12), roughness=0.5)
    mat_red = make_mat("SigRed", (1.0, 0.16, 0.18), emission=(1.0, 0.16, 0.18), emission_strength=2.0)
    mat_amber = make_mat("SigAmber", (0.35, 0.24, 0.05), roughness=0.4)
    mat_green = make_mat("SigGreen", (0.14, 0.94, 0.45), emission=(0.14, 0.94, 0.45), emission_strength=2.0)

    parts = [
        add_cyl("Base", (0, 0, 0.25), 0.30, 0.22, 0.50, mat_pole, verts=12),
        add_cyl("Post", (0, 0, 2.8), 0.12, 0.09, 5.0, mat_pole, verts=10),
        add_cyl("Arm", (1.4, 0, 5.1), 0.08, 0.06, 2.8, mat_pole, verts=10, rot=(0, math.radians(90), 0)),
        add_box("Housing", (2.1, 0, 4.95), (0.42, 0.36, 1.10), mat_box, bevel=0.03),
        add_sphere("RedLamp", (2.1, -0.18, 5.30), (0.12, 0.06, 0.12), mat_red, segs=10, rings=8),
        add_sphere("AmberLamp", (2.1, -0.18, 4.95), (0.12, 0.06, 0.12), mat_amber, segs=10, rings=8),
        add_sphere("GreenLamp", (2.1, -0.18, 4.60), (0.12, 0.06, 0.12), mat_green, segs=10, rings=8),
    ]
    ground_and_export(join_parts(parts, "TrafficLight"), "traffic_light.glb", center_xy=False)


def build_street_prop_hydrant():
    mat_red = make_mat("HydrantRed", (0.88, 0.16, 0.18), roughness=0.38, metallic=0.2)
    mat_silver = make_mat("HydrantCap", (0.82, 0.85, 0.90), roughness=0.25, metallic=0.8)
    mat_yellow = make_mat("BollardYellow", (0.96, 0.74, 0.14), roughness=0.45)

    parts = [
        add_cyl("HydBase", (0, 0, 0.10), 0.22, 0.18, 0.20, mat_red, verts=12),
        add_cyl("HydBody", (0, 0, 0.44), 0.16, 0.15, 0.56, mat_red, verts=12),
        add_sphere("HydDome", (0, 0, 0.72), (0.16, 0.16, 0.12), mat_red, segs=12, rings=8),
        add_cyl("HydNut", (0, 0, 0.84), 0.05, 0.05, 0.08, mat_silver, verts=6),
        add_cyl("NozzleL", (-0.18, 0, 0.52), 0.06, 0.06, 0.10, mat_silver, verts=8, rot=(0, math.radians(90), 0)),
        add_cyl("NozzleR", (0.18, 0, 0.52), 0.06, 0.06, 0.10, mat_silver, verts=8, rot=(0, math.radians(90), 0)),
        # 旁邊一隻黃色護柱
        add_cyl("Bollard", (0.95, 0, 0.44), 0.09, 0.09, 0.88, mat_yellow, verts=12, bevel=0.02),
    ]
    ground_and_export(join_parts(parts, "StreetProp"), "street_prop_hydrant.glb", center_xy=False)


def build_building_artdeco():
    mat_wall = make_mat("DecoWall", (0.98, 0.86, 0.90), roughness=0.62)
    mat_trim = make_mat("DecoMint", (0.48, 0.92, 0.82), roughness=0.45)
    mat_win = make_mat("DecoWin", (0.14, 0.20, 0.35), roughness=0.15, metallic=0.3, emission=(0.45, 0.82, 0.95), emission_strength=0.45)
    mat_neon = make_mat("DecoNeon", (0.96, 0.28, 0.68), emission=(0.96, 0.28, 0.68), emission_strength=1.5)

    parts = [
        add_box("BaseTier", (0, 0, 0.5), (1.0, 1.0, 1.0), mat_wall, bevel=0.02),
        add_box("MidStep", (0, 0, 1.12), (0.82, 0.82, 0.26), mat_trim, bevel=0.02),
        add_box("CrownNeon", (0, 0, 1.28), (0.86, 0.86, 0.06), mat_neon),
        add_box("Spire", (0, 0, 1.48), (0.10, 0.10, 0.38), mat_neon),
    ]
    for lvl in (0.28, 0.54, 0.80):
        parts.append(add_box(f"Ledge{lvl}", (0, 0, lvl), (1.04, 1.04, 0.045), mat_trim, bevel=0.01))
        parts.append(add_box(f"WinBand{lvl}", (0, 0, lvl + 0.11), (1.01, 0.90, 0.12), mat_win))
        parts.append(add_box(f"WinBandB{lvl}", (0, 0, lvl + 0.11), (0.90, 1.01, 0.12), mat_win))

    ground_and_export(join_parts(parts, "ArtDecoHotel"), "building_artdeco.glb")


def build_building_skyscraper():
    mat_glass = make_mat("SkyGlass", (0.12, 0.16, 0.34), roughness=0.18, metallic=0.55, emission=(0.25, 0.55, 0.85), emission_strength=0.42)
    mat_frame = make_mat("SkyFrame", (0.20, 0.24, 0.38), roughness=0.45, metallic=0.4)
    mat_neon_c = make_mat("SkyNeonCyan", (0.12, 0.86, 0.96), emission=(0.12, 0.86, 0.96), emission_strength=1.5)
    mat_neon_p = make_mat("SkyNeonPink", (0.96, 0.30, 0.68), emission=(0.96, 0.30, 0.68), emission_strength=1.5)

    parts = [
        add_box("Lower", (0, 0, 0.35), (1.0, 1.0, 0.70), mat_glass, bevel=0.02),
        add_box("Upper", (0, 0, 0.90), (0.78, 0.78, 0.44), mat_glass, bevel=0.02),
        add_box("TopCap", (0, 0, 1.15), (0.58, 0.58, 0.08), mat_frame, bevel=0.015),
        add_box("CrownNeon", (0, 0, 1.20), (0.62, 0.62, 0.05), mat_neon_c),
        add_cyl("Spire", (0, 0, 1.38), 0.04, 0.008, 0.38, mat_neon_p, verts=8),
    ]
    for sx, sy in [(-0.50, -0.50), (0.50, -0.50), (-0.50, 0.50), (0.50, 0.50)]:
        parts.append(add_box("CornerStrip", (sx, sy, 0.36), (0.04, 0.04, 0.72), mat_neon_p))
    ground_and_export(join_parts(parts, "Skyscraper"), "building_skyscraper.glb")


def build_beach_umbrella():
    mat_wood = make_mat("Wood", (0.72, 0.46, 0.24), roughness=0.75)
    mat_cloth_a = make_mat("UmbrellaPink", (0.96, 0.34, 0.58), roughness=0.6)
    mat_cloth_b = make_mat("UmbrellaCream", (0.99, 0.96, 0.88), roughness=0.6)
    mat_towel = make_mat("TowelCyan", (0.14, 0.80, 0.88), roughness=0.75)

    parts = [
        add_cyl("Pole", (0, 0, 1.35), 0.045, 0.045, 2.7, mat_wood, verts=10),
        add_cyl("CanopyA", (0, 0, 2.65), 1.48, 0.08, 0.45, mat_cloth_a, verts=8),
        add_cyl("CanopyB", (0, 0, 2.66), 1.44, 0.07, 0.44, mat_cloth_b, verts=8, rot=(0, 0, math.radians(22.5))),
        add_box("LoungerBase", (1.25, 0, 0.24), (0.85, 1.95, 0.14), mat_wood, bevel=0.02),
        add_box("LoungerPad", (1.25, -0.1, 0.34), (0.76, 1.40, 0.08), mat_towel, bevel=0.02),
        add_box("LoungerBack", (1.25, 0.72, 0.50), (0.76, 0.65, 0.09), mat_towel, rot=(math.radians(32), 0, 0), bevel=0.02),
    ]
    ground_and_export(join_parts(parts, "BeachUmbrella"), "beach_umbrella.glb")


def build_lifeguard_tower():
    mat_wood = make_mat("DeckWood", (0.82, 0.62, 0.40), roughness=0.75)
    mat_teal = make_mat("MiamiTeal", (0.18, 0.82, 0.78), roughness=0.45)
    mat_coral = make_mat("MiamiCoral", (0.98, 0.46, 0.42), roughness=0.45)
    mat_white = make_mat("White", (0.98, 0.98, 0.98), roughness=0.5)

    parts = []
    for sx in (-1.35, 1.35):
        for sy in (-1.35, 1.35):
            parts.append(add_box("Stilt", (sx, sy, 1.15), (0.22, 0.22, 2.3), mat_wood, bevel=0.02))
    parts.extend([
        add_box("Deck", (0, 0, 2.32), (3.4, 3.4, 0.20), mat_wood, bevel=0.03),
        add_box("Booth", (0, 0.2, 3.35), (2.4, 2.3, 1.9), mat_teal, bevel=0.04),
        add_box("WindowBand", (0, 0.22, 3.65), (2.46, 2.36, 0.55), mat_white),
        add_box("Roof", (0, 0.2, 4.55), (2.8, 2.8, 0.42), mat_coral, taper_top=0.45, bevel=0.03),
        add_box("Stairs", (0, -2.05, 1.15), (1.35, 1.5, 0.16), mat_wood, rot=(math.radians(48), 0, 0)),
    ])
    ground_and_export(join_parts(parts, "LifeguardTower"), "lifeguard_tower.glb")


def build_stunt_ramp():
    mat_deck = make_mat("RampDeck", (0.14, 0.16, 0.28), roughness=0.38)
    mat_neon = make_mat("RampNeon", (0.72, 0.28, 0.98), emission=(0.72, 0.28, 0.98), emission_strength=1.5)
    mat_frame = make_mat("RampFrame", (0.30, 0.36, 0.48), roughness=0.5, metallic=0.5)

    bm = bmesh.new()
    v0 = bm.verts.new((-0.5, -0.5, 0.0))
    v1 = bm.verts.new((0.5, -0.5, 0.0))
    v2 = bm.verts.new((0.5, 0.5, 0.0))
    v3 = bm.verts.new((-0.5, 0.5, 0.0))
    v4 = bm.verts.new((-0.5, 0.5, 1.0))
    v5 = bm.verts.new((0.5, 0.5, 1.0))
    bm.faces.new((v3, v2, v1, v0))
    bm.faces.new((v0, v1, v5, v4))
    bm.faces.new((v4, v5, v2, v3))
    bm.faces.new((v0, v4, v3))
    bm.faces.new((v1, v2, v5))
    mesh = bpy.data.meshes.new("RampWedgeMesh")
    bm.to_mesh(mesh)
    bm.free()
    wedge = bpy.data.objects.new("RampWedge", mesh)
    bpy.context.collection.objects.link(wedge)
    assign_mat(wedge, mat_deck)

    hyp = math.hypot(1.0, 1.0)
    ang = math.atan2(1.0, 1.0)
    parts = [
        wedge,
        add_box("RailL", (-0.48, 0, 0.54), (0.05, hyp, 0.08), mat_neon, rot=(ang, 0, 0)),
        add_box("RailR", (0.48, 0, 0.54), (0.05, hyp, 0.08), mat_neon, rot=(ang, 0, 0)),
        add_box("Chevron", (0, 0.15, 0.66), (0.45, 0.14, 0.03), mat_neon, rot=(ang, 0, 0)),
        add_box("BackBrace", (0, 0.47, 0.50), (0.96, 0.06, 0.96), mat_frame),
    ]
    ground_and_export(join_parts(parts, "StuntRamp"), "stunt_ramp.glb")


def build_player_avatar():
    mat_jacket = make_mat("JacketPink", (0.94, 0.28, 0.58), roughness=0.45)
    mat_shirt = make_mat("ShirtCyan", (0.14, 0.85, 0.92), roughness=0.5)
    mat_pants = make_mat("Pants", (0.12, 0.16, 0.25), roughness=0.65)
    mat_skin = make_mat("Skin", (0.96, 0.78, 0.64), roughness=0.6)
    mat_hair = make_mat("Hair", (0.18, 0.12, 0.10), roughness=0.7)
    mat_shades = make_mat("Shades", (0.04, 0.05, 0.08), roughness=0.15, metallic=0.5)
    mat_shoe = make_mat("Shoe", (0.95, 0.97, 0.99), roughness=0.4)

    parts = [
        add_cyl("LegL", (-0.11, 0, 0.42), 0.085, 0.10, 0.74, mat_pants, verts=10),
        add_cyl("LegR", (0.11, 0, 0.42), 0.085, 0.10, 0.74, mat_pants, verts=10),
        add_box("ShoeL", (-0.11, 0.04, 0.06), (0.16, 0.26, 0.12), mat_shoe, bevel=0.03),
        add_box("ShoeR", (0.11, 0.04, 0.06), (0.16, 0.26, 0.12), mat_shoe, bevel=0.03),
        add_box("Torso", (0, 0, 1.06), (0.44, 0.24, 0.62), mat_jacket, bevel=0.05, smooth=True),
        add_box("Tee", (0, 0.09, 1.08), (0.18, 0.10, 0.52), mat_shirt),
        add_cyl("ArmL", (-0.29, 0, 1.05), 0.07, 0.08, 0.58, mat_jacket, verts=10, rot=(0, math.radians(-8), 0)),
        add_cyl("ArmR", (0.29, 0, 1.05), 0.07, 0.08, 0.58, mat_jacket, verts=10, rot=(0, math.radians(8), 0)),
        add_sphere("Head", (0, 0, 1.56), (0.16, 0.17, 0.18), mat_skin, segs=14, rings=10),
        add_sphere("Hair", (0, -0.02, 1.64), (0.17, 0.18, 0.14), mat_hair, segs=12, rings=8),
        add_box("Shades", (0, 0.16, 1.58), (0.26, 0.05, 0.07), mat_shades, bevel=0.01),
    ]
    ground_and_export(join_parts(parts, "PlayerAvatar"), "player_avatar.glb")


def main():
    builders = [
        build_car_viper,
        build_car_muscle,
        build_car_suv,
        build_car_police,
        build_moto_turbo,
        build_cockpit_dash,
        build_cockpit_wheel,
        build_palm_tree,
        build_street_lamp,
        build_traffic_light,
        build_street_prop_hydrant,
        build_building_artdeco,
        build_building_skyscraper,
        build_beach_umbrella,
        build_lifeguard_tower,
        build_stunt_ramp,
        build_player_avatar,
    ]
    for fn in builders:
        clear_scene()
        fn()
    print("ALL_GTA_HIGH_DETAIL_ASSETS_DONE")


if __name__ == "__main__":
    main()
