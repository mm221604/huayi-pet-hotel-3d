import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_DIR = r"d:\antigravity_1\3D遊戲\badminton\assets"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.5, metallic=0.0):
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
    return mat


def assign_mat(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def make_limb_part(name, loc, scale, mat, verts=16, smooth=True, subsurf=0, rot=(0, 0, 0), taper_bottom=1.0, shape="sphere"):
    if shape == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=verts, ring_count=max(8, verts // 2 + 2), radius=1.0, location=loc, rotation=rot)
    elif shape == "cyl":
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=1.0, radius2=taper_bottom, depth=2.0, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if subsurf > 0:
        mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
        mod.levels = subsurf
        mod.render_levels = subsurf
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    assign_mat(obj, mat)
    return obj


def join_around_pivot(parts, name, pivot_world):
    """將多個網格以世界座標為準合併後，把頂點平移回 pivot_world 原點並設 location=0。"""
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = name
    mw = obj.matrix_world.copy()
    pv = Vector(pivot_world)
    for v in obj.data.vertices:
        v.co = (mw @ v.co) - pv
    obj.matrix_world = Matrix.Identity(4)
    obj.data.update()
    return obj


def parent_keep_local(child, parent, local_offset):
    child.parent = parent
    child.matrix_parent_inverse = Matrix.Identity(4)
    child.location = local_offset


def build_athlete_pro():
    # 所有材質名稱統一，方便 Three.js 動態換上每位選手球衣色
    mat_skin = make_mat("SkinMat", (0.88, 0.68, 0.56), roughness=0.58)
    mat_jersey = make_mat("JerseyPrimary", (0.84, 0.14, 0.18), roughness=0.52)
    mat_accent = make_mat("JerseyAccent", (0.98, 0.98, 0.99), roughness=0.45)
    mat_shorts = make_mat("ShortsMat", (0.10, 0.13, 0.20), roughness=0.66)
    mat_hair = make_mat("HairMat", (0.11, 0.09, 0.08), roughness=0.72)
    mat_sock = make_mat("SockMat", (0.94, 0.95, 0.97), roughness=0.65)
    mat_shoe = make_mat("ShoePrimary", (0.95, 0.96, 0.98), roughness=0.38)
    mat_sole = make_mat("ShoeSole", (0.76, 0.56, 0.30), roughness=0.75)

    # 全身高 ~1.78m，面向 +Y（glTF 匯出後在 Three.js 為 -Z 面向網子）
    # 1. Hips (pivot at 0, 0, 0.90)
    hips_parts = [
        make_limb_part("Pelvis", (0, 0, 0.91), (0.155, 0.105, 0.10), mat_shorts, verts=18, subsurf=1),
        make_limb_part("Waistband", (0, 0, 0.97), (0.152, 0.102, 0.025), mat_accent, verts=18, shape="cyl"),
    ]
    hips = join_around_pivot(hips_parts, "Hips", (0, 0, 0.90))
    hips.location = (0, 0, 0.90)

    # 2. Legs (left/right pivots at (±0.105, 0, 0.86) -> local offset (±0.105, 0, -0.04) under Hips)
    legs = []
    for side_name, sx in [("LegL", -1.0), ("LegR", 1.0)]:
        px = sx * 0.105
        lp = [
            # 短褲褲管＋雕刻大腿＋小腿肚肌肉線條
            make_limb_part(f"{side_name}_Short", (px, 0.0, 0.76), (0.086, 0.084, 0.12), mat_shorts, verts=16, shape="cyl", taper_bottom=1.18),
            make_limb_part(f"{side_name}_Thigh", (px, 0.01, 0.61), (0.068, 0.068, 0.16), mat_skin, verts=14, subsurf=1),
            make_limb_part(f"{side_name}_Knee", (px, 0.02, 0.46), (0.056, 0.058, 0.06), mat_skin, verts=14),
            make_limb_part(f"{side_name}_Calf", (px, 0.0, 0.29), (0.054, 0.056, 0.16), mat_skin, verts=14, subsurf=1),
            make_limb_part(f"{side_name}_Sock", (px, 0.0, 0.12), (0.045, 0.046, 0.06), mat_sock, verts=14, shape="cyl", taper_bottom=1.08),
            # 多段羽毛球專業鞋（鞋身、鞋舌、生膠防滑大底）
            make_limb_part(f"{side_name}_ShoeUpper", (px, 0.045, 0.052), (0.056, 0.132, 0.042), mat_shoe, verts=14, subsurf=1),
            make_limb_part(f"{side_name}_ShoeAccent", (px + sx * 0.015, 0.03, 0.052), (0.044, 0.08, 0.028), mat_jersey, verts=10),
            make_limb_part(f"{side_name}_ShoeSole", (px, 0.048, 0.013), (0.058, 0.138, 0.013), mat_sole, verts=14, shape="box"),
        ]
        leg = join_around_pivot(lp, side_name, (px, 0.0, 0.86))
        parent_keep_local(leg, hips, (px, 0.0, -0.04))
        legs.append(leg)

    # 3. Torso (pivot at 0, 0, 0.98 -> local (0, 0, 0.08) under Hips)
    torso_parts = [
        make_limb_part("LowerWaist", (0, 0, 1.07), (0.145, 0.098, 0.12), mat_jersey, verts=20, subsurf=1),
        make_limb_part("UpperChest", (0, 0.01, 1.28), (0.215, 0.118, 0.175), mat_jersey, verts=20, subsurf=1),
        make_limb_part("Shoulders", (0, 0.0, 1.40), (0.235, 0.095, 0.068), mat_jersey, verts=18, subsurf=1),
        # 競技隊服肩斜紋與 V 領飾邊
        make_limb_part("StripeL", (-0.17, 0.06, 1.31), (0.045, 0.075, 0.14), mat_accent, verts=12, rot=(0, math.radians(-16), 0)),
        make_limb_part("StripeR", (0.17, 0.06, 1.31), (0.045, 0.075, 0.14), mat_accent, verts=12, rot=(0, math.radians(16), 0)),
        make_limb_part("CollarTrim", (0, 0.02, 1.45), (0.082, 0.078, 0.03), mat_accent, verts=16),
    ]
    torso = join_around_pivot(torso_parts, "Torso", (0, 0, 0.98))
    parent_keep_local(torso, hips, (0, 0, 0.08))

    # 4. Head (pivot at 0, 0, 1.50 -> local (0, 0, 0.52) under Torso)
    head_parts = [
        make_limb_part("Neck", (0, 0.0, 1.51), (0.054, 0.054, 0.075), mat_skin, verts=14, shape="cyl", taper_bottom=1.1),
        make_limb_part("Skull", (0, 0.01, 1.66), (0.096, 0.106, 0.118), mat_skin, verts=18, subsurf=1),
        make_limb_part("Nose", (0, 0.112, 1.65), (0.016, 0.022, 0.026), mat_skin, verts=10),
        make_limb_part("EarL", (-0.098, 0.0, 1.655), (0.016, 0.024, 0.034), mat_skin, verts=10),
        make_limb_part("EarR", (0.098, 0.0, 1.655), (0.016, 0.024, 0.034), mat_skin, verts=10),
        # 運動短髮與彈性運動頭帶
        make_limb_part("HairCrown", (0, -0.008, 1.715), (0.104, 0.112, 0.088), mat_hair, verts=16, subsurf=1),
        make_limb_part("HairBack", (0, -0.068, 1.66), (0.088, 0.062, 0.075), mat_hair, verts=14),
        make_limb_part("Sweatband", (0, 0.008, 1.70), (0.105, 0.112, 0.022), mat_accent, verts=18, shape="cyl"),
    ]
    head = join_around_pivot(head_parts, "Head", (0, 0, 1.50))
    parent_keep_local(head, torso, (0, 0, 0.52))

    # 5. Arms (pivots at (±0.235, 0, 1.42) -> local (±0.235, 0, 0.44) under Torso)
    arms = []
    for side_name, sx in [("ArmL", -1.0), ("ArmR", 1.0)]:
        px = sx * 0.235
        ap = [
            make_limb_part(f"{side_name}_Sleeve", (px, 0.0, 1.38), (0.062, 0.062, 0.075), mat_jersey, verts=14, shape="cyl", taper_bottom=1.15),
            make_limb_part(f"{side_name}_Upper", (px + sx * 0.01, 0.02, 1.28), (0.048, 0.048, 0.11), mat_skin, verts=12, subsurf=1),
            make_limb_part(f"{side_name}_Forearm", (px + sx * 0.01, 0.09, 1.11), (0.040, 0.040, 0.11), mat_skin, verts=12, rot=(math.radians(-38), 0, 0), subsurf=1),
            make_limb_part(f"{side_name}_Wrist", (px + sx * 0.01, 0.155, 1.00), (0.044, 0.044, 0.030), mat_accent, verts=12, shape="cyl", rot=(math.radians(-38), 0, 0)),
            make_limb_part(f"{side_name}_Hand", (px + sx * 0.01, 0.18, 0.96), (0.034, 0.042, 0.044), mat_skin, verts=12),
        ]
        arm = join_around_pivot(ap, side_name, (px, 0.0, 1.42))
        parent_keep_local(arm, torso, (px, 0.0, 0.44))
        arms.append(arm)

    # 在持拍右手掌處放一個空的定位節點，讓 Three.js 直接掛上 Blender 球拍！
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(0, 0, 0))
    grip_anchor = bpy.context.active_object
    grip_anchor.name = "RacketGripAnchor"
    parent_keep_local(grip_anchor, arms[1], (0.01, 0.18, -0.46))

    all_objs = [hips, torso, head, legs[0], legs[1], arms[0], arms[1], grip_anchor]
    bpy.ops.object.select_all(action="DESELECT")
    for o in all_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = hips
    filepath = os.path.join(OUT_DIR, "athlete_pro.glb")
    bpy.ops.export_scene.gltf(filepath=filepath, export_format="GLB", use_selection=True, export_apply=True)
    polys = sum(len(o.data.polygons) for o in all_objs if o.type == "MESH")
    print(f"EXPORTED athlete_pro.glb: polys={polys}, nodes={len(all_objs)}")


if __name__ == "__main__":
    clear_scene()
    build_athlete_pro()
