import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_DIR = r"d:\antigravity_1\3D遊戲\racing\assets"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.5, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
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


def add_cyl(name, loc, r1, r2, depth, mat, verts=14, rot=(0, 0, 0), bevel=0.0, smooth=True):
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


def ground_and_export(objs, filename, center_xy=True, ground_z=True, pivots=None):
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
        if pivots and o in pivots:
            px, py, pz = pivots[o]
            for v in o.data.vertices:
                v.co.x -= px
                v.co.y -= py
                v.co.z -= pz
            o.location = (px - cx, py - cy, pz - dz)
        else:
            for v in o.data.vertices:
                v.co.x -= cx
                v.co.y -= cy
                v.co.z -= dz
            o.location = (0.0, 0.0, 0.0)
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
    print(f"EXPORTED {filename}: polys={polys}, nodes={len(objs)}")


def make_named_wheels(tire_mat, hub_mat, rim_mat, radius=0.34, width=0.28):
    """建立 4 個獨立樞軸置中的輪胎物件，讓遊戲內可直接旋轉與轉向。"""
    specs = [
        ("WheelFL", -0.88, 0.92),
        ("WheelFR", 0.88, 0.92),
        ("WheelRL", -0.92, -0.88),
        ("WheelRR", 0.92, -0.88),
    ]
    wheel_objs = []
    pivots = {}
    for wname, wx, wy in specs:
        wparts = [
            add_cyl(f"{wname}_Tire", (wx, wy, radius), radius, radius, width, tire_mat, verts=16, rot=(0, math.radians(90), 0), bevel=0.05),
            add_cyl(f"{wname}_Rim", (wx, wy, radius), radius * 0.56, radius * 0.56, width + 0.02, rim_mat, verts=12, rot=(0, math.radians(90), 0)),
            add_cyl(f"{wname}_Hub", (wx, wy, radius), radius * 0.24, radius * 0.24, width + 0.04, hub_mat, verts=10, rot=(0, math.radians(90), 0)),
            # 十字輪輻條，讓滾動視覺一目瞭然
            add_box(f"{wname}_SpokeA", (wx, wy, radius), (width + 0.03, radius * 0.16, radius * 1.04), hub_mat),
            add_box(f"{wname}_SpokeB", (wx, wy, radius), (width + 0.03, radius * 1.04, radius * 0.16), hub_mat),
        ]
        wobj = join_parts(wparts, wname)
        wheel_objs.append(wobj)
        pivots[wobj] = (wx, wy, radius)
    return wheel_objs, pivots


def build_kart_classic():
    mat_paint = make_mat("BodyPaint", (0.96, 0.42, 0.52), roughness=0.4)
    mat_cream = make_mat("KartCream", (0.99, 0.96, 0.88), roughness=0.45)
    mat_dark = make_mat("KartDark", (0.14, 0.16, 0.22), roughness=0.7)
    mat_chrome = make_mat("KartChrome", (0.88, 0.90, 0.94), roughness=0.25, metallic=0.8)
    mat_gold = make_mat("KartGold", (0.98, 0.78, 0.22), roughness=0.3)

    # 車頭朝 +Y (glTF 輸出後為 -Z 前方)
    parts = [
        add_box("FloorPan", (0, -0.05, 0.24), (1.30, 2.35, 0.16), mat_dark, bevel=0.05, smooth=True),
        add_box("NoseCone", (0, 0.95, 0.44), (0.96, 0.92, 0.38), mat_paint, taper_top=0.82, bevel=0.10, smooth=True),
        add_box("FrontBumper", (0, 1.38, 0.28), (1.42, 0.22, 0.18), mat_cream, bevel=0.06, smooth=True),
        add_box("SidePodL", (-0.70, 0.02, 0.36), (0.34, 1.25, 0.26), mat_paint, bevel=0.07, smooth=True),
        add_box("SidePodR", (0.70, 0.02, 0.36), (0.34, 1.25, 0.26), mat_paint, bevel=0.07, smooth=True),
        add_box("SeatBase", (0, -0.18, 0.38), (0.72, 0.65, 0.14), mat_dark, bevel=0.04, smooth=True),
        add_box("SeatBack", (0, -0.48, 0.62), (0.68, 0.16, 0.46), mat_paint, rot=(math.radians(-16), 0, 0), bevel=0.05, smooth=True),
        # 方向盤柱與卡通方向盤
        add_cyl("SteerCol", (0, 0.48, 0.64), 0.05, 0.05, 0.42, mat_chrome, verts=8, rot=(math.radians(-38), 0, 0)),
        add_cyl("SteerWheel", (0, 0.34, 0.78), 0.18, 0.18, 0.06, mat_dark, verts=16, rot=(math.radians(52), 0, 0), bevel=0.02),
        # 後置雙引擎與排氣管
        add_box("Engine", (0, -0.82, 0.48), (0.64, 0.46, 0.36), mat_chrome, bevel=0.05),
        add_cyl("PipeL", (-0.28, -1.12, 0.64), 0.08, 0.11, 0.42, mat_chrome, verts=10, rot=(math.radians(65), 0, math.radians(-12))),
        add_cyl("PipeR", (0.28, -1.12, 0.64), 0.08, 0.11, 0.42, mat_chrome, verts=10, rot=(math.radians(65), 0, math.radians(12))),
        add_sphere("Headlight", (0, 1.38, 0.48), (0.16, 0.10, 0.14), mat_gold, segs=10, rings=8),
    ]
    body = join_parts(parts, "Body")
    wheels, pivots = make_named_wheels(mat_dark, mat_paint, mat_cream, radius=0.33, width=0.28)
    ground_and_export([body] + wheels, "kart_classic.glb", pivots=pivots)


def build_kart_tub():
    mat_tub = make_mat("TubWhite", (0.98, 0.99, 1.0), roughness=0.25)
    mat_aqua = make_mat("TubAqua", (0.28, 0.82, 0.94), roughness=0.35)
    mat_brass = make_mat("TubBrass", (0.96, 0.76, 0.22), roughness=0.25, metallic=0.8)
    mat_foam = make_mat("TubFoam", (0.98, 0.99, 1.0), roughness=0.55)
    mat_dark = make_mat("KartDark", (0.14, 0.16, 0.22), roughness=0.7)

    parts = [
        add_box("Chassis", (0, 0, 0.26), (1.34, 2.30, 0.18), mat_aqua, bevel=0.05),
        add_box("TubBody", (0, -0.04, 0.62), (1.42, 2.25, 0.62), mat_tub, taper_top=1.08, bevel=0.14, segs=2, smooth=True),
        add_box("BathWater", (0, -0.04, 0.78), (1.18, 1.88, 0.18), mat_aqua, bevel=0.04),
        # 車頭金色蓮蓬頭水龍頭飾品
        add_cyl("FaucetStem", (0, 1.02, 0.98), 0.06, 0.05, 0.42, mat_brass, verts=10),
        add_cyl("FaucetSpout", (0, 0.86, 1.16), 0.04, 0.04, 0.28, mat_brass, verts=10, rot=(math.radians(90), 0, 0)),
        add_cyl("ShowerHead", (0, 0.72, 1.12), 0.12, 0.04, 0.12, mat_brass, verts=12, rot=(math.radians(25), 0, 0)),
        add_cyl("SteerWheel", (0, 0.42, 0.92), 0.17, 0.17, 0.05, mat_brass, verts=14, rot=(math.radians(52), 0, 0)),
    ]
    for bx, by, r in [(-0.48, 0.55, 0.16), (0.48, 0.48, 0.15), (-0.42, -0.68, 0.18), (0.46, -0.62, 0.17), (0, -0.92, 0.19)]:
        parts.append(add_sphere("Bubble", (bx, by, 0.92), (r, r, r * 0.85), mat_foam, segs=10, rings=8))
    body = join_parts(parts, "Body")
    wheels, pivots = make_named_wheels(mat_dark, mat_aqua, mat_tub, radius=0.35, width=0.28)
    ground_and_export([body] + wheels, "kart_tub.glb", pivots=pivots)


def build_kart_bone():
    mat_gold = make_mat("BoneGold", (0.98, 0.78, 0.20), roughness=0.28, metallic=0.65)
    mat_cream = make_mat("BoneIvory", (0.99, 0.95, 0.84), roughness=0.38)
    mat_ruby = make_mat("BoneRuby", (0.96, 0.22, 0.32), roughness=0.25, emission=(0.96, 0.22, 0.32), emission_strength=0.9)
    mat_dark = make_mat("KartDark", (0.14, 0.16, 0.22), roughness=0.7)

    parts = [
        add_box("BoneShaft", (0, 0, 0.40), (0.92, 2.35, 0.42), mat_gold, bevel=0.14, smooth=True),
        add_sphere("KnobFL", (-0.54, 1.05, 0.42), (0.38, 0.36, 0.30), mat_cream, segs=12, rings=8),
        add_sphere("KnobFR", (0.54, 1.05, 0.42), (0.38, 0.36, 0.30), mat_cream, segs=12, rings=8),
        add_sphere("KnobRL", (-0.56, -1.05, 0.44), (0.40, 0.38, 0.32), mat_cream, segs=12, rings=8),
        add_sphere("KnobRR", (0.56, -1.05, 0.44), (0.40, 0.38, 0.32), mat_cream, segs=12, rings=8),
        add_box("SeatPad", (0, -0.14, 0.56), (0.68, 0.65, 0.16), mat_ruby, bevel=0.05, smooth=True),
        add_box("WingStrut", (0, -1.02, 0.82), (0.16, 0.24, 0.44), mat_gold),
        add_box("GoldWing", (0, -1.10, 1.06), (1.68, 0.42, 0.10), mat_gold, rot=(math.radians(-8), 0, 0), bevel=0.03),
        add_cyl("SteerWheel", (0, 0.44, 0.84), 0.17, 0.17, 0.05, mat_ruby, verts=14, rot=(math.radians(52), 0, 0)),
        add_sphere("TailGlowL", (-0.34, -1.24, 0.54), (0.14, 0.10, 0.12), mat_ruby, segs=10, rings=8),
        add_sphere("TailGlowR", (0.34, -1.24, 0.54), (0.14, 0.10, 0.12), mat_ruby, segs=10, rings=8),
    ]
    body = join_parts(parts, "Body")
    wheels, pivots = make_named_wheels(mat_dark, mat_ruby, mat_gold, radius=0.35, width=0.28)
    ground_and_export([body] + wheels, "kart_bone.glb", pivots=pivots)


def build_start_arch():
    mat_wood = make_mat("ArchWood", (0.86, 0.64, 0.38), roughness=0.6)
    mat_bone = make_mat("ArchBone", (0.99, 0.96, 0.88), roughness=0.45)
    mat_red = make_mat("ArchRed", (0.94, 0.28, 0.36), roughness=0.45)
    mat_teal = make_mat("ArchTeal", (0.18, 0.78, 0.72), roughness=0.45)
    mat_gold = make_mat("ArchGold", (0.98, 0.78, 0.22), roughness=0.35)

    # 橫跨 16m 跑道的大骨頭起點拱門
    parts = [
        add_cyl("PostL", (-8.8, 0, 3.6), 0.55, 0.48, 7.2, mat_wood, verts=12, bevel=0.05),
        add_cyl("PostR", (8.8, 0, 3.6), 0.55, 0.48, 7.2, mat_wood, verts=12, bevel=0.05),
        add_box("BaseL", (-8.8, 0, 0.4), (1.5, 1.5, 0.8), mat_red, bevel=0.08),
        add_box("BaseR", (8.8, 0, 0.4), (1.5, 1.5, 0.8), mat_red, bevel=0.08),
        # 頂部巨大骨頭橫樑
        add_box("BoneBar", (0, 0, 7.4), (18.4, 1.1, 1.4), mat_bone, bevel=0.25, smooth=True),
        add_sphere("BoneKnobL1", (-9.3, 0, 8.2), (1.0, 0.85, 0.9), mat_bone, segs=12, rings=8),
        add_sphere("BoneKnobL2", (-9.3, 0, 6.7), (1.0, 0.85, 0.9), mat_bone, segs=12, rings=8),
        add_sphere("BoneKnobR1", (9.3, 0, 8.2), (1.0, 0.85, 0.9), mat_bone, segs=12, rings=8),
        add_sphere("BoneKnobR2", (9.3, 0, 6.7), (1.0, 0.85, 0.9), mat_bone, segs=12, rings=8),
    ]
    for i in range(9):
        fx = -6.4 + i * 1.6
        fc = mat_red if i % 3 == 0 else (mat_gold if i % 3 == 1 else mat_teal)
        parts.append(add_cyl(f"Flag{i}", (fx, 0, 6.2), 0.42, 0.02, 0.9, fc, verts=3, rot=(math.radians(180), 0, 0)))
    ground_and_export(join_parts(parts, "StartArch"), "start_arch.glb")


def build_item_box():
    mat_box = make_mat("ItemGlass", (0.38, 0.86, 0.98), roughness=0.2, emission=(0.38, 0.86, 0.98), emission_strength=0.45, alpha=0.82)
    mat_frame = make_mat("ItemFrame", (0.98, 0.78, 0.22), roughness=0.35)
    mat_paw = make_mat("ItemPink", (0.98, 0.42, 0.65), roughness=0.35)

    parts = [
        add_box("Cube", (0, 0, 0.65), (1.15, 1.15, 1.15), mat_box, bevel=0.14, segs=2, smooth=True),
        add_box("BandX", (0, 0, 0.65), (1.22, 0.22, 1.22), mat_frame, bevel=0.04),
        add_box("BandY", (0, 0, 0.65), (0.22, 1.22, 1.22), mat_frame, bevel=0.04),
        add_sphere("PawCenter", (0, 0.60, 0.65), (0.20, 0.06, 0.20), mat_paw, segs=10, rings=6),
    ]
    ground_and_export(join_parts(parts, "ItemBox"), "item_box.glb")


def build_tree_park():
    mat_bark = make_mat("ParkBark", (0.64, 0.40, 0.22), roughness=0.82)
    mat_leaf_a = make_mat("ParkLeafA", (0.28, 0.82, 0.40), roughness=0.65)
    mat_leaf_b = make_mat("ParkLeafB", (0.20, 0.72, 0.34), roughness=0.65)
    mat_fruit = make_mat("ParkApple", (0.96, 0.28, 0.32), roughness=0.45)

    parts = [
        add_cyl("Trunk", (0, 0, 1.4), 0.42, 0.28, 2.8, mat_bark, verts=12),
        add_sphere("CrownA", (0, 0, 3.4), (1.85, 1.85, 1.55), mat_leaf_a, segs=14, rings=10),
        add_sphere("CrownB", (0.75, 0.55, 4.1), (1.15, 1.15, 1.0), mat_leaf_b, segs=12, rings=8),
        add_sphere("CrownC", (-0.65, -0.45, 4.3), (1.05, 1.05, 0.95), mat_leaf_a, segs=12, rings=8),
        add_sphere("Apple1", (1.2, 0.9, 3.2), (0.22, 0.22, 0.22), mat_fruit, segs=8, rings=6),
        add_sphere("Apple2", (-1.1, 0.8, 3.6), (0.22, 0.22, 0.22), mat_fruit, segs=8, rings=6),
    ]
    ground_and_export(join_parts(parts, "ParkTree"), "tree_park.glb")


def build_tree_sakura():
    mat_bark = make_mat("SakuraBark", (0.42, 0.26, 0.22), roughness=0.82)
    mat_p1 = make_mat("SakuraPinkA", (0.99, 0.68, 0.82), roughness=0.65)
    mat_p2 = make_mat("SakuraPinkB", (0.98, 0.54, 0.72), roughness=0.65)

    parts = [
        add_cyl("Trunk", (0, 0, 1.5), 0.40, 0.24, 3.0, mat_bark, verts=12, rot=(0, math.radians(8), 0)),
        add_cyl("Branch", (-0.55, 0, 2.7), 0.16, 0.10, 1.4, mat_bark, verts=8, rot=(0, math.radians(-38), 0)),
        add_sphere("BlossomA", (0.25, 0, 3.6), (2.05, 2.05, 1.45), mat_p1, segs=14, rings=10),
        add_sphere("BlossomB", (-1.05, 0.45, 3.4), (1.35, 1.35, 1.05), mat_p2, segs=12, rings=8),
        add_sphere("BlossomC", (0.85, -0.65, 4.2), (1.25, 1.25, 1.0), mat_p1, segs=12, rings=8),
    ]
    ground_and_export(join_parts(parts, "SakuraTree"), "tree_sakura.glb")


def build_coin_paw():
    mat_gold = make_mat("CoinGold", (0.99, 0.80, 0.18), roughness=0.25, metallic=0.65, emission=(0.95, 0.72, 0.1), emission_strength=0.35)
    mat_rim = make_mat("CoinAmber", (0.92, 0.56, 0.08), roughness=0.35)

    parts = [
        add_cyl("Disc", (0, 0, 0.48), 0.48, 0.48, 0.14, mat_gold, verts=18, rot=(math.radians(90), 0, 0), bevel=0.03),
        add_sphere("Pad", (0, 0.08, 0.46), (0.14, 0.04, 0.12), mat_rim, segs=8, rings=6),
        add_sphere("Toe1", (-0.14, 0.08, 0.62), (0.05, 0.03, 0.06), mat_rim, segs=8, rings=6),
        add_sphere("Toe2", (0.0, 0.08, 0.66), (0.05, 0.03, 0.06), mat_rim, segs=8, rings=6),
        add_sphere("Toe3", (0.14, 0.08, 0.62), (0.05, 0.03, 0.06), mat_rim, segs=8, rings=6),
    ]
    ground_and_export(join_parts(parts, "CoinPaw"), "coin_paw.glb")


def main():
    builders = [
        build_kart_classic,
        build_kart_tub,
        build_kart_bone,
        build_start_arch,
        build_item_box,
        build_tree_park,
        build_tree_sakura,
        build_coin_paw,
    ]
    for fn in builders:
        clear_scene()
        fn()
    print("ALL_RACING_BLENDER_ASSETS_DONE")


if __name__ == "__main__":
    main()
