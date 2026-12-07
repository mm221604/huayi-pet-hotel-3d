import math
import os
import bpy
from mathutils import Vector

OUT_DIR = r"d:\antigravity_1\3D遊戲\assets\3d"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name, color, roughness=0.55, metallic=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
    return mat


def assign_mat(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def add_sphere(name, loc, scale, mat, segs=14, rings=10, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    assign_mat(obj, mat)
    return obj


def add_cube(name, loc, scale, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    assign_mat(obj, mat)
    return obj


def add_cylinder(name, loc, radius, depth, mat, verts=14, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (1.0, 1.0, 1.0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    assign_mat(obj, mat)
    return obj


def add_cone(name, loc, radius1, radius2, depth, mat, verts=10, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=radius1, radius2=radius2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    assign_mat(obj, mat)
    return obj


def join_and_ground(parts, final_name):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = final_name

    for poly in obj.data.polygons:
        poly.use_smooth = True

    bbox = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    min_x = min(v.x for v in bbox)
    max_x = max(v.x for v in bbox)
    min_y = min(v.y for v in bbox)
    max_y = max(v.y for v in bbox)
    min_z = min(v.z for v in bbox)
    cx = (min_x + max_x) * 0.5
    cy = (min_y + max_y) * 0.5

    for v in obj.data.vertices:
        v.co.x -= cx
        v.co.y -= cy
        v.co.z -= min_z

    obj.location = (0.0, 0.0, 0.0)
    obj.data.update()
    return obj


def export_selected_glb(obj, filename):
    filepath = os.path.join(OUT_DIR, filename)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
    )
    print(f"EXPORTED: {filename} | polys={len(obj.data.polygons)}")


def build_dog_food_shelf():
    mat_wood_l = make_material("DogWoodLight", (0.86, 0.67, 0.42), 0.6)
    mat_wood_d = make_material("DogWoodDark", (0.56, 0.34, 0.16), 0.65)
    mat_sign = make_material("DogSignAmber", (0.86, 0.44, 0.06), 0.45)
    mat_bone = make_material("DogBoneCream", (0.98, 0.94, 0.85), 0.4)
    mat_bag1 = make_material("DogBagAmber", (0.92, 0.55, 0.10), 0.45)
    mat_bag2 = make_material("DogBagRed", (0.84, 0.24, 0.18), 0.45)
    mat_bag3 = make_material("DogBagTeal", (0.14, 0.62, 0.56), 0.45)
    mat_can = make_material("DogCanSilver", (0.82, 0.85, 0.88), 0.25, 0.6)
    mat_label = make_material("DogCanLabel", (0.96, 0.76, 0.20), 0.4)

    parts = [
        add_cube("Base", (0.0, 0.0, 0.06), (1.72, 0.72, 0.12), mat_wood_d, bevel=0.012),
        add_cube("Back", (0.0, 0.31, 0.58), (1.68, 0.07, 1.02), mat_wood_d, bevel=0.01),
        add_cube("SideL", (-0.82, 0.0, 0.58), (0.08, 0.68, 1.02), mat_wood_l, bevel=0.01),
        add_cube("SideR", (0.82, 0.0, 0.58), (0.08, 0.68, 1.02), mat_wood_l, bevel=0.01),
        add_cube("Shelf1", (0.0, -0.02, 0.38), (1.60, 0.62, 0.05), mat_wood_l, bevel=0.008),
        add_cube("Shelf2", (0.0, -0.02, 0.74), (1.60, 0.62, 0.05), mat_wood_l, bevel=0.008),
        add_cube("Roof", (0.0, 0.02, 1.08), (1.74, 0.68, 0.06), mat_wood_d, bevel=0.01),
        add_cube("Sign", (0.0, 0.0, 1.24), (1.30, 0.08, 0.26), mat_sign, bevel=0.015),
        add_cube("BoneMid", (0.0, -0.06, 1.24), (0.30, 0.04, 0.07), mat_bone, bevel=0.01),
    ]
    for bx in (-0.15, 0.15):
        for bz in (1.205, 1.275):
            parts.append(add_sphere("BoneKnob", (bx, -0.06, bz), (0.045, 0.03, 0.045), mat_bone, segs=10, rings=8))

    for bx, m in zip([-0.54, -0.18, 0.18, 0.54], [mat_bag1, mat_bag2, mat_bag1, mat_bag3]):
        parts.append(add_cube("Bag", (bx, -0.04, 0.89), (0.24, 0.18, 0.25), m, bevel=0.025))

    for cx in [-0.56, -0.32, -0.08]:
        parts.append(add_cylinder("Can", (cx, -0.05, 0.48), 0.075, 0.15, mat_can, verts=14))
        parts.append(add_cylinder("CanL", (cx, -0.05, 0.48), 0.077, 0.09, mat_label, verts=14))
    for bx in [0.26, 0.54]:
        parts.append(add_cube("SBag", (bx, -0.04, 0.50), (0.20, 0.16, 0.19), mat_bag2, bevel=0.02))

    return join_and_ground(parts, "DogFoodShelf")


def build_cat_food_shelf():
    mat_birch = make_material("CatBirch", (0.96, 0.89, 0.86), 0.55)
    mat_rose = make_material("CatRose", (0.86, 0.28, 0.52), 0.45)
    mat_plum = make_material("CatPlum", (0.58, 0.20, 0.46), 0.5)
    mat_cream = make_material("CatCream", (0.99, 0.94, 0.88), 0.45)
    mat_pink_bag = make_material("CatBagPink", (0.94, 0.44, 0.66), 0.45)
    mat_lav_bag = make_material("CatBagLav", (0.62, 0.45, 0.88), 0.45)
    mat_tuna = make_material("CatTunaCan", (0.82, 0.86, 0.90), 0.25, 0.6)
    mat_tuna_lbl = make_material("CatTunaLbl", (0.96, 0.48, 0.62), 0.4)

    parts = [
        add_cube("Base", (0.0, 0.0, 0.06), (1.72, 0.72, 0.12), mat_plum, bevel=0.012),
        add_cube("Back", (0.0, 0.31, 0.58), (1.68, 0.07, 1.02), mat_plum, bevel=0.01),
        add_cube("SideL", (-0.82, 0.0, 0.58), (0.08, 0.68, 1.02), mat_birch, bevel=0.01),
        add_cube("SideR", (0.82, 0.0, 0.58), (0.08, 0.68, 1.02), mat_birch, bevel=0.01),
        add_cube("Shelf1", (0.0, -0.02, 0.38), (1.60, 0.62, 0.05), mat_birch, bevel=0.008),
        add_cube("Shelf2", (0.0, -0.02, 0.74), (1.60, 0.62, 0.05), mat_birch, bevel=0.008),
        add_cube("Roof", (0.0, 0.02, 1.08), (1.74, 0.68, 0.06), mat_plum, bevel=0.01),
        add_cube("Sign", (0.0, 0.0, 1.23), (1.24, 0.08, 0.24), mat_rose, bevel=0.015),
        # 招牌上的可愛小貓臉輪廓
        add_sphere("CatFace", (0.0, -0.06, 1.22), (0.09, 0.03, 0.08), mat_cream, segs=12, rings=8),
        add_cone("CatEarL", (-0.06, -0.06, 1.31), 0.035, 0.005, 0.08, mat_cream, verts=8),
        add_cone("CatEarR", (0.06, -0.06, 1.31), 0.035, 0.005, 0.08, mat_cream, verts=8),
    ]
    for bx, m in zip([-0.54, -0.18, 0.18, 0.54], [mat_pink_bag, mat_lav_bag, mat_pink_bag, mat_cream]):
        parts.append(add_cube("CatBag", (bx, -0.04, 0.89), (0.24, 0.18, 0.25), m, bevel=0.025))

    for cx in [-0.54, -0.32, -0.10, 0.12]:
        parts.append(add_cylinder("Tuna", (cx, -0.05, 0.46), 0.08, 0.10, mat_tuna, verts=14))
        parts.append(add_cylinder("TunaL", (cx, -0.05, 0.46), 0.082, 0.06, mat_tuna_lbl, verts=14))
    parts.append(add_cube("CatLitter", (0.48, -0.04, 0.53), (0.28, 0.22, 0.24), mat_lav_bag, bevel=0.02))

    return join_and_ground(parts, "CatFoodShelf")


def build_snack_shelf():
    mat_mint = make_material("SnackMint", (0.10, 0.65, 0.46), 0.5)
    mat_cream = make_material("SnackCream", (0.96, 0.96, 0.90), 0.55)
    mat_treat1 = make_material("TreatYellow", (0.96, 0.78, 0.18), 0.45)
    mat_treat2 = make_material("TreatCoral", (0.95, 0.42, 0.36), 0.45)
    mat_toy_blue = make_material("ToyBlue", (0.22, 0.64, 0.94), 0.4)

    parts = [
        add_cube("Base", (0.0, 0.0, 0.06), (0.78, 0.72, 0.12), mat_mint, bevel=0.012),
        add_cube("Back", (0.0, 0.30, 0.56), (0.74, 0.07, 0.96), mat_mint, bevel=0.01),
        add_cube("SideL", (-0.35, 0.0, 0.56), (0.07, 0.66, 0.96), mat_cream, bevel=0.01),
        add_cube("SideR", (0.35, 0.0, 0.56), (0.07, 0.66, 0.96), mat_cream, bevel=0.01),
        add_cube("Shelf1", (0.0, -0.02, 0.38), (0.64, 0.58, 0.05), mat_cream, bevel=0.008),
        add_cube("Shelf2", (0.0, -0.02, 0.72), (0.64, 0.58, 0.05), mat_cream, bevel=0.008),
        add_cube("Roof", (0.0, 0.02, 1.04), (0.78, 0.68, 0.06), mat_mint, bevel=0.01),
        add_cube("Sign", (0.0, 0.0, 1.18), (0.62, 0.07, 0.20), mat_treat1, bevel=0.015),
        # 零食袋與小玩具球
        add_cube("TreatA", (-0.16, -0.04, 0.85), (0.16, 0.14, 0.20), mat_treat2, bevel=0.02),
        add_cube("TreatB", (0.14, -0.04, 0.85), (0.16, 0.14, 0.20), mat_treat1, bevel=0.02),
        add_sphere("Yarn1", (-0.16, -0.05, 0.49), (0.09, 0.09, 0.09), mat_toy_blue, segs=12, rings=8),
        add_sphere("Yarn2", (0.04, -0.05, 0.49), (0.085, 0.085, 0.085), mat_treat2, segs=12, rings=8),
        add_cube("TreatJar", (0.20, -0.04, 0.49), (0.12, 0.12, 0.16), mat_treat1, bevel=0.015),
    ]
    return join_and_ground(parts, "SnackShelf")


def build_checkout_counter():
    mat_oak = make_material("CounterOak", (0.58, 0.36, 0.18), 0.55)
    mat_top = make_material("CounterTop", (0.96, 0.86, 0.72), 0.45)
    mat_dark = make_material("PosBody", (0.18, 0.22, 0.28), 0.35)
    mat_screen = make_material("PosScreen", (0.22, 0.74, 0.96), 0.2)
    mat_stripe = make_material("CounterAccent", (0.94, 0.56, 0.12), 0.45)

    parts = [
        add_cube("Body", (0.0, 0.0, 0.40), (1.76, 0.76, 0.80), mat_oak, bevel=0.015),
        add_cube("FrontStripe", (0.0, -0.39, 0.58), (1.68, 0.03, 0.12), mat_stripe, bevel=0.008),
        add_cube("DeskTop", (0.0, 0.0, 0.83), (1.84, 0.84, 0.07), mat_top, bevel=0.012),
        # 收銀機主機與螢幕（面對員工與側邊）
        add_cube("PosBase", (0.42, -0.05, 0.91), (0.34, 0.28, 0.10), mat_dark, bevel=0.01),
        add_cube("PosStand", (0.42, -0.02, 1.04), (0.08, 0.06, 0.18), mat_dark),
        add_cube("PosMonitor", (0.42, -0.02, 1.16), (0.36, 0.05, 0.24), mat_dark, rot=(math.radians(-15), 0, 0), bevel=0.01),
        add_cube("PosGlow", (0.42, 0.01, 1.16), (0.31, 0.02, 0.19), mat_screen, rot=(math.radians(-15), 0, 0)),
        # 結帳籃小裝飾
        add_cube("Mat", (-0.36, -0.04, 0.875), (0.42, 0.30, 0.02), mat_stripe, bevel=0.005),
    ]
    return join_and_ground(parts, "CheckoutCounter")


def build_shiba():
    mat_fur = make_material("ShibaFur", (0.88, 0.48, 0.14), 0.65)
    mat_cream = make_material("ShibaCream", (0.98, 0.92, 0.80), 0.65)
    mat_dark = make_material("ShibaDark", (0.06, 0.05, 0.05), 0.25)
    mat_pink = make_material("ShibaPink", (0.92, 0.55, 0.58), 0.6)
    mat_collar = make_material("ShibaCollar", (0.84, 0.14, 0.16), 0.4)
    mat_gold = make_material("ShibaGold", (0.95, 0.74, 0.18), 0.25, 0.8)

    parts = [
        add_sphere("Body", (0.0, 0.02, 0.34), (0.17, 0.24, 0.15), mat_fur),
        add_sphere("Belly", (0.0, -0.02, 0.29), (0.12, 0.18, 0.10), mat_cream),
        add_sphere("Chest", (0.0, -0.15, 0.38), (0.12, 0.10, 0.12), mat_cream),
    ]
    for lx, ly in [(-0.09, -0.12), (0.09, -0.12), (-0.09, 0.14), (0.09, 0.14)]:
        parts.append(add_cylinder("Leg", (lx, ly, 0.14), 0.044, 0.22, mat_fur, verts=10))
        parts.append(add_sphere("Paw", (lx, ly - 0.015, 0.032), (0.048, 0.058, 0.032), mat_cream, segs=10, rings=6))

    parts.append(add_cylinder("Collar", (0.0, -0.13, 0.46), 0.115, 0.042, mat_collar, verts=14, rot=(math.radians(22), 0, 0)))
    parts.append(add_sphere("Bell", (0.0, -0.24, 0.42), (0.03, 0.03, 0.03), mat_gold, segs=10, rings=6))
    parts.append(add_sphere("Head", (0.0, -0.17, 0.58), (0.165, 0.155, 0.145), mat_fur))
    parts.append(add_sphere("Cheeks", (0.0, -0.22, 0.52), (0.145, 0.10, 0.08), mat_cream))
    parts.append(add_sphere("Muzzle", (0.0, -0.31, 0.53), (0.07, 0.07, 0.05), mat_cream))
    parts.append(add_sphere("Nose", (0.0, -0.37, 0.55), (0.024, 0.02, 0.018), mat_dark, segs=8, rings=6))

    for side in (-1, 1):
        parts.append(add_sphere("Eye", (side * 0.068, -0.30, 0.605), (0.022, 0.018, 0.022), mat_dark, segs=8, rings=6))
        parts.append(add_sphere("Brow", (side * 0.06, -0.29, 0.64), (0.02, 0.014, 0.012), mat_cream, segs=8, rings=6))
        parts.append(add_cone("EarO", (side * 0.098, -0.14, 0.73), 0.055, 0.008, 0.12, mat_fur, verts=8, rot=(math.radians(12), side * math.radians(20), 0)))
        parts.append(add_cone("EarI", (side * 0.098, -0.155, 0.72), 0.032, 0.004, 0.085, mat_pink, verts=8, rot=(math.radians(12), side * math.radians(20), 0)))

    parts.append(add_sphere("Tail1", (0.0, 0.23, 0.42), (0.05, 0.07, 0.055), mat_fur, segs=10, rings=6))
    parts.append(add_sphere("Tail2", (0.02, 0.24, 0.50), (0.05, 0.06, 0.06), mat_cream, segs=10, rings=6))
    return join_and_ground(parts, "ShibaInu")


def build_orange_cat():
    mat_orange = make_material("CatOrange", (0.94, 0.58, 0.22), 0.65)
    mat_stripe = make_material("CatStripe", (0.76, 0.36, 0.10), 0.65)
    mat_cream = make_material("CatWhite", (0.99, 0.95, 0.88), 0.65)
    mat_dark = make_material("CatDark", (0.08, 0.06, 0.05), 0.25)
    mat_pink = make_material("CatPink", (0.94, 0.56, 0.60), 0.6)

    parts = [
        add_sphere("Body", (0.0, 0.02, 0.29), (0.16, 0.22, 0.145), mat_orange),
        add_sphere("Belly", (0.0, -0.02, 0.24), (0.12, 0.17, 0.10), mat_cream),
        add_sphere("BackStripe", (0.0, 0.05, 0.42), (0.11, 0.05, 0.02), mat_stripe, segs=10, rings=6),
    ]
    for lx, ly in [(-0.08, -0.10), (0.08, -0.10), (-0.08, 0.12), (0.08, 0.12)]:
        parts.append(add_cylinder("Leg", (lx, ly, 0.12), 0.04, 0.18, mat_orange, verts=10))
        parts.append(add_sphere("Paw", (lx, ly - 0.01, 0.03), (0.044, 0.05, 0.03), mat_cream, segs=10, rings=6))

    parts.append(add_sphere("Head", (0.0, -0.15, 0.49), (0.16, 0.145, 0.14), mat_orange))
    parts.append(add_sphere("Cheek", (0.0, -0.22, 0.44), (0.13, 0.08, 0.07), mat_cream))
    parts.append(add_sphere("Nose", (0.0, -0.295, 0.465), (0.02, 0.015, 0.014), mat_pink, segs=8, rings=6))
    for side in (-1, 1):
        parts.append(add_sphere("Eye", (side * 0.062, -0.275, 0.505), (0.022, 0.016, 0.024), mat_dark, segs=8, rings=6))
        parts.append(add_cone("EarO", (side * 0.095, -0.13, 0.63), 0.055, 0.008, 0.11, mat_orange, verts=8, rot=(math.radians(8), side * math.radians(24), 0)))
        parts.append(add_cone("EarI", (side * 0.095, -0.145, 0.625), 0.03, 0.004, 0.075, mat_pink, verts=8, rot=(math.radians(8), side * math.radians(24), 0)))

    # 翹起來的蓬鬆尾巴
    parts.append(add_cylinder("TailA", (0.0, 0.24, 0.36), 0.035, 0.22, mat_orange, verts=10, rot=(math.radians(-30), 0, 0)))
    parts.append(add_sphere("TailTip", (0.0, 0.30, 0.46), (0.042, 0.042, 0.042), mat_cream, segs=10, rings=6))
    return join_and_ground(parts, "OrangeCat")


def build_anthro_pet(
    name,
    fur_col,
    muzzle_col,
    ear_col,
    shirt_col,
    pants_col,
    ear_style="upright",  # 'upright' | 'floppy' | 'poodle'
    tail_style="curl",    # 'curl' | 'up' | 'puff'
    nose_col=(0.08, 0.06, 0.05),
    apron_col=None,
    has_clipboard=False,
    has_bag=False,
    has_brows=False,
    has_stripes=False,
    has_bow=False,
    has_vip_hat=False,
):
    mat_fur = make_material(f"{name}_Fur", fur_col, 0.65)
    mat_muzzle = make_material(f"{name}_Muzzle", muzzle_col, 0.65)
    mat_ear = make_material(f"{name}_Ear", ear_col, 0.65)
    mat_pink = make_material(f"{name}_Pink", (0.94, 0.56, 0.62), 0.6)
    mat_shirt = make_material(f"{name}_Shirt", shirt_col, 0.6)
    mat_pants = make_material(f"{name}_Pants", pants_col, 0.68)
    mat_shoe = make_material(f"{name}_Shoe", (0.30, 0.20, 0.14), 0.6)
    mat_dark = make_material(f"{name}_Dark", (0.06, 0.05, 0.05), 0.22)
    mat_nose = make_material(f"{name}_Nose", nose_col, 0.25)

    parts = [
        # 雙腳與褲子
        add_sphere("ShoeL", (-0.075, -0.02, 0.045), (0.055, 0.08, 0.045), mat_shoe, segs=10, rings=6),
        add_sphere("ShoeR", (0.075, -0.02, 0.045), (0.055, 0.08, 0.045), mat_shoe, segs=10, rings=6),
        add_cylinder("LegL", (-0.075, 0.0, 0.18), 0.052, 0.22, mat_pants, verts=10),
        add_cylinder("LegR", (0.075, 0.0, 0.18), 0.052, 0.22, mat_pants, verts=10),
        # 身體與毛茸茸小手爪
        add_cylinder("Torso", (0.0, 0.0, 0.43), 0.155, 0.33, mat_shirt, verts=14),
        add_cylinder("ArmL", (-0.195, 0.0, 0.43), 0.048, 0.25, mat_shirt, verts=10, rot=(0, math.radians(-15), 0)),
        add_cylinder("ArmR", (0.195, 0.0, 0.43), 0.048, 0.25, mat_shirt, verts=10, rot=(0, math.radians(15), 0)),
        add_sphere("PawL", (-0.225, -0.01, 0.295), (0.045, 0.045, 0.045), mat_muzzle, segs=8, rings=6),
        add_sphere("PawR", (0.225, -0.01, 0.295), (0.045, 0.045, 0.045), mat_muzzle, segs=8, rings=6),
        # 圓滾滾貓狗頭部＋可愛吻部／臉頰＋鼻子＋眼睛
        add_sphere("Head", (0.0, 0.0, 0.77), (0.215, 0.195, 0.19), mat_fur, segs=16, rings=12),
        add_sphere("Cheeks", (0.0, -0.09, 0.72), (0.175, 0.12, 0.095), mat_muzzle, segs=14, rings=10),
        add_sphere("Muzzle", (0.0, -0.19, 0.73), (0.085, 0.075, 0.06), mat_muzzle, segs=12, rings=8),
        add_sphere("Nose", (0.0, -0.255, 0.755), (0.028, 0.022, 0.02), mat_nose, segs=8, rings=6),
        add_sphere("EyeL", (-0.075, -0.185, 0.805), (0.026, 0.02, 0.028), mat_dark, segs=8, rings=6),
        add_sphere("EyeR", (0.075, -0.185, 0.805), (0.026, 0.02, 0.028), mat_dark, segs=8, rings=6),
    ]

    if ear_style == "upright":
        for side in (-1, 1):
            parts.append(add_cone("EarO", (side * 0.13, 0.01, 0.96), 0.068, 0.01, 0.14, mat_ear, verts=10, rot=(math.radians(8), side * math.radians(22), 0)))
            parts.append(add_cone("EarI", (side * 0.13, -0.01, 0.955), 0.038, 0.005, 0.095, mat_pink, verts=10, rot=(math.radians(8), side * math.radians(22), 0)))
    elif ear_style == "floppy":
        for side in (-1, 1):
            parts.append(add_sphere("FlopEar", (side * 0.21, 0.01, 0.72), (0.06, 0.085, 0.14), mat_ear, segs=10, rings=8, rot=(0, side * math.radians(15), 0)))
    elif ear_style == "poodle":
        for side in (-1, 1):
            parts.append(add_sphere("PoodleEar", (side * 0.20, 0.0, 0.71), (0.075, 0.08, 0.15), mat_ear, segs=10, rings=8))
        parts.append(add_sphere("HeadPuff", (0.0, 0.0, 0.94), (0.14, 0.13, 0.09), mat_fur, segs=12, rings=8))

    if tail_style == "curl":
        parts.append(add_sphere("TailA", (0.0, 0.18, 0.30), (0.06, 0.085, 0.065), mat_fur, segs=10, rings=6))
        parts.append(add_sphere("TailB", (0.02, 0.21, 0.39), (0.055, 0.065, 0.065), mat_muzzle, segs=10, rings=6))
    elif tail_style == "up":
        parts.append(add_cylinder("TailUp", (0.0, 0.20, 0.35), 0.038, 0.24, mat_fur, verts=10, rot=(math.radians(-32), 0, 0)))
        parts.append(add_sphere("TailTip", (0.0, 0.26, 0.45), (0.045, 0.045, 0.045), mat_ear, segs=8, rings=6))
    elif tail_style == "puff":
        parts.append(add_sphere("TailPuff", (0.0, 0.19, 0.30), (0.075, 0.075, 0.075), mat_fur, segs=10, rings=8))

    if has_brows:
        for side in (-1, 1):
            parts.append(add_sphere("BrowDot", (side * 0.072, -0.175, 0.85), (0.022, 0.014, 0.014), mat_muzzle, segs=8, rings=6))

    if has_stripes:
        mat_st = make_material(f"{name}_Stripe", (0.76, 0.36, 0.10), 0.65)
        parts.append(add_cube("ForeheadStripe", (0.0, -0.13, 0.91), (0.04, 0.06, 0.06), mat_st))

    if has_bow:
        mat_bow = make_material(f"{name}_Bow", (0.94, 0.26, 0.56), 0.4)
        parts.append(add_sphere("Bow", (0.0, -0.05, 1.03), (0.055, 0.035, 0.04), mat_bow, segs=8, rings=6))

    if apron_col:
        mat_apron = make_material(f"{name}_Apron", apron_col, 0.55)
        parts.append(add_cube("Apron", (0.0, -0.135, 0.37), (0.23, 0.06, 0.32), mat_apron, bevel=0.01))

    if has_clipboard:
        mat_board = make_material(f"{name}_Board", (0.62, 0.38, 0.18), 0.5)
        parts.append(add_cube("Clipboard", (0.18, -0.15, 0.39), (0.14, 0.03, 0.18), mat_board, rot=(math.radians(20), 0, math.radians(-15)), bevel=0.005))

    if has_bag:
        mat_bag = make_material(f"{name}_Bag", (0.96, 0.90, 0.76), 0.6)
        parts.append(add_cube("ToteBag", (-0.255, -0.02, 0.24), (0.07, 0.18, 0.20), mat_bag, bevel=0.01))

    if has_vip_hat:
        mat_glasses = make_material(f"{name}_Glasses", (0.05, 0.05, 0.06), 0.15, 0.3)
        mat_hat = make_material(f"{name}_Hat", (0.96, 0.86, 0.54), 0.55)
        parts.append(add_cylinder("HatBrim", (0.0, 0.0, 0.94), 0.27, 0.03, mat_hat, verts=16))
        parts.append(add_cube("Sunglasses", (0.0, -0.195, 0.80), (0.22, 0.04, 0.06), mat_glasses, bevel=0.008))

    return join_and_ground(parts, name)


def build_fridge_shelf():
    mat_body = make_material("FridgeBody", (0.92, 0.96, 0.99), 0.35)
    mat_ice = make_material("FridgeIce", (0.56, 0.85, 0.98), 0.2)
    mat_trim = make_material("FridgeTrim", (0.14, 0.52, 0.78), 0.35, 0.3)
    mat_meal1 = make_material("MealGreen", (0.34, 0.74, 0.42), 0.45)
    mat_meal2 = make_material("MealCoral", (0.94, 0.46, 0.36), 0.45)
    mat_milk = make_material("MilkWhite", (0.98, 0.98, 0.96), 0.4)

    parts = [
        add_cube("Base", (0.0, 0.0, 0.08), (1.74, 0.72, 0.16), mat_trim, bevel=0.012),
        add_cube("Back", (0.0, 0.30, 0.72), (1.70, 0.08, 1.24), mat_body, bevel=0.01),
        add_cube("SideL", (-0.82, 0.0, 0.72), (0.08, 0.68, 1.24), mat_body, bevel=0.01),
        add_cube("SideR", (0.82, 0.0, 0.72), (0.08, 0.68, 1.24), mat_body, bevel=0.01),
        add_cube("Roof", (0.0, 0.0, 1.36), (1.74, 0.72, 0.09), mat_trim, bevel=0.012),
        add_cube("Sign", (0.0, -0.04, 1.48), (1.30, 0.07, 0.18), mat_ice, bevel=0.01),
        add_cube("Shelf1", (0.0, -0.02, 0.50), (1.58, 0.56, 0.04), mat_ice),
        add_cube("Shelf2", (0.0, -0.02, 0.92), (1.58, 0.56, 0.04), mat_ice),
    ]
    for mx, mm in zip([-0.50, -0.18, 0.18, 0.50], [mat_meal1, mat_meal2, mat_meal1, mat_meal2]):
        parts.append(add_cube("MealBox", (mx, -0.04, 1.03), (0.24, 0.22, 0.12), mm, bevel=0.015))
    for mx in [-0.46, -0.22, 0.02, 0.34, 0.56]:
        parts.append(add_cylinder("Milk", (mx, -0.04, 0.64), 0.065, 0.22, mat_milk, verts=12))
    return join_and_ground(parts, "FridgeShelf")


def build_boutique_shelf():
    mat_white = make_material("BoutiqueWhite", (0.98, 0.95, 0.92), 0.4)
    mat_gold = make_material("BoutiqueGold", (0.90, 0.70, 0.22), 0.25, 0.7)
    mat_velvet = make_material("BoutiqueVelvet", (0.58, 0.16, 0.42), 0.6)
    mat_blue = make_material("HarnessBlue", (0.22, 0.48, 0.88), 0.45)
    mat_red = make_material("HarnessRed", (0.86, 0.22, 0.30), 0.45)

    parts = [
        add_cube("Pedestal", (0.0, 0.0, 0.36), (0.76, 0.76, 0.72), mat_white, bevel=0.02),
        add_cube("GoldBand", (0.0, 0.0, 0.74), (0.80, 0.80, 0.06), mat_gold, bevel=0.01),
        add_cube("Pillow", (0.0, 0.0, 0.80), (0.64, 0.64, 0.06), mat_velvet, bevel=0.015),
        add_cylinder("Ring1", (-0.16, 0.0, 0.92), 0.12, 0.08, mat_blue, verts=14, rot=(math.radians(75), 0, 0)),
        add_cylinder("Ring2", (0.16, 0.0, 0.92), 0.12, 0.08, mat_red, verts=14, rot=(math.radians(75), 0, 0)),
        add_sphere("GoldTag", (0.0, -0.18, 0.88), (0.045, 0.045, 0.045), mat_gold, segs=10, rings=6),
    ]
    return join_and_ground(parts, "BoutiqueShelf")


def build_warehouse_rack():
    mat_steel = make_material("RackSteel", (0.34, 0.40, 0.48), 0.4, 0.6)
    mat_plank = make_material("RackPlank", (0.78, 0.58, 0.34), 0.65)
    mat_box1 = make_material("BoxKraft", (0.82, 0.64, 0.40), 0.7)
    mat_box2 = make_material("BoxTape", (0.94, 0.84, 0.64), 0.6)

    parts = []
    for px in (-0.82, 0.82):
        for py in (-0.82, 0.82):
            parts.append(add_cylinder("Post", (px, py, 0.70), 0.045, 1.40, mat_steel, verts=8))
    for pz in (0.14, 0.72, 1.28):
        parts.append(add_cube("Tier", (0.0, 0.0, pz), (1.72, 1.72, 0.06), mat_plank, bevel=0.01))

    # 堆疊批發紙箱
    boxes = [
        (-0.42, -0.40, 0.34, 0.56, 0.56, 0.34, mat_box1),
        (0.38, -0.35, 0.38, 0.60, 0.58, 0.42, mat_box2),
        (-0.35, 0.42, 0.36, 0.58, 0.52, 0.38, mat_box2),
        (0.42, 0.40, 0.34, 0.52, 0.52, 0.34, mat_box1),
        (-0.36, -0.22, 0.93, 0.54, 0.54, 0.36, mat_box2),
        (0.36, 0.25, 0.91, 0.56, 0.52, 0.32, mat_box1),
        (0.0, 0.0, 1.48, 0.64, 0.56, 0.34, mat_box1),
    ]
    for bx, by, bz, sx, sy, sz, bm in boxes:
        parts.append(add_cube("CargoBox", (bx, by, bz), (sx, sy, sz), bm, bevel=0.015))
    return join_and_ground(parts, "WarehouseRack")


def build_trash_bin():
    mat_teal = make_material("BinTeal", (0.20, 0.62, 0.66), 0.45)
    mat_lid = make_material("BinLid", (0.88, 0.92, 0.95), 0.35)
    mat_wood = make_material("BroomStick", (0.72, 0.50, 0.26), 0.6)
    mat_straw = make_material("BroomStraw", (0.94, 0.78, 0.34), 0.75)

    parts = [
        add_cylinder("BinBody", (-0.06, 0.0, 0.26), 0.20, 0.52, mat_teal, verts=16),
        add_cylinder("BinRim", (-0.06, 0.0, 0.53), 0.22, 0.06, mat_lid, verts=16),
        add_sphere("BinDome", (-0.06, 0.0, 0.56), (0.20, 0.20, 0.12), mat_lid, segs=14, rings=8),
        # 靠在旁邊的小掃把
        add_cylinder("BroomHandle", (0.22, 0.04, 0.42), 0.024, 0.76, mat_wood, verts=8, rot=(0, math.radians(-10), 0)),
        add_cone("BroomHead", (0.28, 0.04, 0.09), 0.10, 0.04, 0.18, mat_straw, verts=10, rot=(0, math.radians(-10), 0)),
    ]
    return join_and_ground(parts, "TrashBin")


def build_cat_tree():
    mat_beige = make_material("TreePlush", (0.96, 0.90, 0.80), 0.85)
    mat_rope = make_material("TreeRope", (0.76, 0.58, 0.36), 0.8)
    mat_pink = make_material("TreePink", (0.95, 0.58, 0.68), 0.7)

    parts = [
        add_cube("BasePad", (0.0, 0.0, 0.04), (0.76, 0.76, 0.08), mat_beige, bevel=0.015),
        add_cylinder("Pillar1", (-0.16, 0.0, 0.34), 0.065, 0.56, mat_rope, verts=12),
        add_cylinder("Pillar2", (0.18, 0.08, 0.52), 0.065, 0.92, mat_rope, verts=12),
        add_cube("CondoBox", (-0.16, 0.0, 0.68), (0.36, 0.36, 0.28), mat_pink, bevel=0.02),
        add_cylinder("TopPerch", (0.18, 0.08, 1.02), 0.22, 0.08, mat_beige, verts=16),
        add_sphere("ToyBall", (0.26, -0.10, 0.84), (0.055, 0.055, 0.055), mat_pink, segs=10, rings=6),
    ]
    return join_and_ground(parts, "CatTree")


def build_groom_desk():
    mat_white = make_material("GroomDeskWhite", (0.98, 0.96, 0.94), 0.45)
    mat_pink = make_material("GroomDeskPink", (0.94, 0.52, 0.68), 0.45)
    mat_gold = make_material("GroomDeskGold", (0.94, 0.76, 0.22), 0.3, 0.6)

    parts = [
        add_cube("Base", (0.0, 0.0, 0.42), (0.84, 0.74, 0.84), mat_white, bevel=0.015),
        add_cube("FrontPanel", (0.0, -0.38, 0.46), (0.72, 0.04, 0.54), mat_pink, bevel=0.01),
        add_cube("DeskTop", (0.0, 0.0, 0.87), (0.90, 0.80, 0.07), mat_pink, bevel=0.012),
        add_sphere("HeartL", (-0.06, -0.41, 0.52), (0.07, 0.03, 0.07), mat_gold, segs=10, rings=6),
        add_sphere("HeartR", (0.06, -0.41, 0.52), (0.07, 0.03, 0.07), mat_gold, segs=10, rings=6),
        add_cube("Bell", (-0.22, -0.15, 0.93), (0.12, 0.12, 0.06), mat_gold, bevel=0.01),
        add_cube("Book", (0.14, -0.10, 0.92), (0.26, 0.20, 0.04), mat_white, bevel=0.005),
    ]
    return join_and_ground(parts, "GroomDesk")


def build_bath_tub():
    mat_tub = make_material("TubCeramic", (0.96, 0.98, 1.0), 0.2)
    mat_aqua = make_material("TubAqua", (0.36, 0.78, 0.92), 0.35)
    mat_chrome = make_material("TubChrome", (0.82, 0.86, 0.90), 0.2, 0.8)
    mat_foam = make_material("TubFoam", (0.98, 0.99, 1.0), 0.45)

    parts = [
        add_cube("Stand", (0.0, 0.0, 0.22), (1.56, 0.68, 0.44), mat_aqua, bevel=0.02),
        add_cube("TubOuter", (0.0, 0.0, 0.58), (1.66, 0.76, 0.34), mat_tub, bevel=0.03),
        add_cube("Water", (0.0, 0.0, 0.64), (1.46, 0.58, 0.16), mat_aqua),
        # 蓮蓬頭支架
        add_cylinder("Pipe", (-0.72, 0.24, 0.96), 0.03, 0.58, mat_chrome, verts=10),
        add_cylinder("PipeArm", (-0.60, 0.24, 1.24), 0.025, 0.28, mat_chrome, verts=10, rot=(0, math.radians(90), 0)),
        add_cone("ShowerHead", (-0.46, 0.24, 1.18), 0.07, 0.02, 0.10, mat_chrome, verts=12),
    ]
    # 可愛泡泡團
    for bx, by, r in [(-0.4, -0.1, 0.11), (-0.15, 0.1, 0.13), (0.15, -0.05, 0.12), (0.42, 0.08, 0.10)]:
        parts.append(add_sphere("Bubble", (bx, by, 0.74), (r, r, r * 0.8), mat_foam, segs=10, rings=6))
    return join_and_ground(parts, "BathTub")


def build_groom_table():
    mat_chrome = make_material("TableChrome", (0.80, 0.84, 0.88), 0.25, 0.8)
    mat_pink = make_material("TablePink", (0.96, 0.60, 0.74), 0.45)
    mat_purple = make_material("DryerPurple", (0.56, 0.36, 0.84), 0.4)

    parts = [
        add_cube("Foot", (0.0, 0.0, 0.04), (1.30, 0.64, 0.08), mat_chrome, bevel=0.01),
        add_cylinder("LegL", (-0.48, 0.0, 0.38), 0.05, 0.64, mat_chrome, verts=12),
        add_cylinder("LegR", (0.48, 0.0, 0.38), 0.05, 0.64, mat_chrome, verts=12),
        add_cube("TableTop", (0.0, 0.0, 0.73), (1.60, 0.76, 0.08), mat_pink, bevel=0.018),
        # 保定吊臂
        add_cylinder("ArmV", (-0.72, 0.28, 1.15), 0.025, 0.82, mat_chrome, verts=10),
        add_cylinder("ArmH", (-0.34, 0.28, 1.54), 0.025, 0.78, mat_chrome, verts=10, rot=(0, math.radians(90), 0)),
        # 小吹風機擺檯邊
        add_cylinder("DryerBody", (0.56, -0.18, 0.84), 0.055, 0.18, mat_purple, verts=12, rot=(0, math.radians(90), 0)),
        add_cylinder("DryerHandle", (0.52, -0.18, 0.79), 0.028, 0.12, mat_purple, verts=10),
    ]
    return join_and_ground(parts, "GroomTable")


def build_pet_hotel_room():
    mat_oak = make_material("HotelOak", (0.76, 0.54, 0.32), 0.55)
    mat_roof = make_material("HotelRoof", (0.86, 0.36, 0.24), 0.5)
    mat_cream = make_material("HotelCream", (0.98, 0.94, 0.86), 0.65)
    mat_cushion = make_material("HotelCushion", (0.28, 0.68, 0.86), 0.7)
    mat_gold = make_material("HotelGold", (0.94, 0.76, 0.24), 0.3, 0.7)

    parts = [
        add_cube("Floor", (0.0, 0.0, 0.05), (1.74, 0.78, 0.10), mat_oak, bevel=0.012),
        add_cube("BackWall", (0.0, 0.34, 0.62), (1.70, 0.08, 1.10), mat_cream, bevel=0.01),
        add_cube("SideL", (-0.82, 0.0, 0.62), (0.08, 0.74, 1.10), mat_oak, bevel=0.01),
        add_cube("SideR", (0.82, 0.0, 0.62), (0.08, 0.74, 1.10), mat_oak, bevel=0.01),
        # 前面矮欄杆
        add_cube("FenceBot", (0.0, -0.35, 0.20), (1.58, 0.05, 0.22), mat_oak, bevel=0.008),
        # 溫馨斜屋頂＋VIP 門牌
        add_cube("RoofL", (-0.44, 0.0, 1.24), (0.96, 0.84, 0.08), mat_roof, rot=(0, math.radians(14), 0), bevel=0.01),
        add_cube("RoofR", (0.44, 0.0, 1.24), (0.96, 0.84, 0.08), mat_roof, rot=(0, math.radians(-14), 0), bevel=0.01),
        add_cube("RoomPlaque", (0.0, -0.38, 0.24), (0.36, 0.04, 0.12), mat_gold, bevel=0.01),
        # 裡面軟綿綿寵物睡墊＋食碗
        add_cylinder("Cushion", (-0.28, 0.02, 0.15), 0.34, 0.12, mat_cushion, verts=16),
        add_cylinder("Bowl", (0.42, -0.06, 0.14), 0.12, 0.08, mat_gold, verts=14),
    ]
    return join_and_ground(parts, "PetHotelRoom")


def build_poodle():
    mat_wool = make_material("PoodleWhite", (0.98, 0.96, 0.94), 0.8)
    mat_bow = make_material("PoodleBow", (0.92, 0.24, 0.56), 0.45)
    mat_dark = make_material("PoodleDark", (0.08, 0.06, 0.05), 0.25)

    parts = [
        add_sphere("Body", (0.0, 0.02, 0.30), (0.16, 0.22, 0.15), mat_wool),
        add_sphere("Head", (0.0, -0.15, 0.52), (0.15, 0.14, 0.14), mat_wool),
        add_sphere("EarL", (-0.15, -0.14, 0.48), (0.06, 0.06, 0.12), mat_wool, segs=10, rings=8),
        add_sphere("EarR", (0.15, -0.14, 0.48), (0.06, 0.06, 0.12), mat_wool, segs=10, rings=8),
        add_sphere("TopPuff", (0.0, -0.14, 0.66), (0.10, 0.10, 0.07), mat_wool, segs=12, rings=8),
        add_sphere("Bow", (0.0, -0.18, 0.72), (0.045, 0.03, 0.035), mat_bow, segs=8, rings=6),
        add_sphere("Nose", (0.0, -0.29, 0.51), (0.024, 0.02, 0.018), mat_dark, segs=8, rings=6),
        add_sphere("EyeL", (-0.06, -0.26, 0.55), (0.022, 0.018, 0.022), mat_dark, segs=8, rings=6),
        add_sphere("EyeR", (0.06, -0.26, 0.55), (0.022, 0.018, 0.022), mat_dark, segs=8, rings=6),
        add_sphere("TailPuff", (0.0, 0.25, 0.42), (0.065, 0.065, 0.065), mat_wool, segs=10, rings=8),
    ]
    for lx, ly in [(-0.08, -0.10), (0.08, -0.10), (-0.08, 0.13), (0.08, 0.13)]:
        parts.append(add_cylinder("Leg", (lx, ly, 0.12), 0.04, 0.18, mat_wool, verts=10))
        parts.append(add_sphere("AnklePuff", (lx, ly, 0.06), (0.055, 0.055, 0.05), mat_wool, segs=10, rings=6))
    return join_and_ground(parts, "PoodleDog")


def render_anthro_lineup(cast_objs):
    # 把所有其他非角色設施先隱藏，7 位貓狗擬人化角色排排站拍合照
    for obj in list(bpy.data.objects):
        if obj not in cast_objs:
            obj.hide_render = True

    for idx, obj in enumerate(cast_objs):
        obj.location = (idx * 0.78 - 2.34, 0.0, 0.0)
        obj.rotation_euler = (0.0, 0.0, 0.0)

    mat_floor = make_material("CastFloor", (0.98, 0.93, 0.84), 0.75)
    bpy.ops.mesh.primitive_plane_add(size=12.0, location=(0.0, 0.0, 0.0))
    floor = bpy.context.active_object
    assign_mat(floor, mat_floor)

    world = bpy.data.worlds.new("CastWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.97, 0.93, 0.87, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    def add_light(name, loc, rot_deg, energy):
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.size = 4.0
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.location = loc
        lobj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        bpy.context.collection.objects.link(lobj)

    add_light("Key", (2.5, -4.5, 4.0), (50, 0, 25), 320)
    add_light("Fill", (-3.5, -3.5, 2.5), (65, 0, -35), 160)

    cam_data = bpy.data.cameras.new("CastCam")
    cam_data.lens = 48
    cam_obj = bpy.data.objects.new("CastCam", cam_data)
    cam_obj.location = (0.0, -5.6, 1.55)
    direction = Vector((0.0, 0.0, 0.55)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj

    scene = bpy.context.scene
    avail = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    for candidate in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
        if candidate in avail:
            scene.render.engine = candidate
            break
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 560
    scene.render.image_settings.file_format = "PNG"
    render_path = os.path.join(OUT_DIR, "anthro_cast_preview.png")
    scene.render.filepath = render_path
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED_CAST: {render_path}")


def build_and_export_all():
    clear_scene()
    builders = [
        ("dog_food_shelf.glb", build_dog_food_shelf),
        ("cat_food_shelf.glb", build_cat_food_shelf),
        ("snack_shelf.glb", build_snack_shelf),
        ("checkout_counter.glb", build_checkout_counter),
        ("fridge_shelf.glb", build_fridge_shelf),
        ("boutique_shelf.glb", build_boutique_shelf),
        ("warehouse_rack.glb", build_warehouse_rack),
        ("trash_bin.glb", build_trash_bin),
        ("cat_tree.glb", build_cat_tree),
        ("groom_desk.glb", build_groom_desk),
        ("bath_tub.glb", build_bath_tub),
        ("groom_table.glb", build_groom_table),
        ("pet_hotel_room.glb", build_pet_hotel_room),
        ("shiba_dog.glb", build_shiba),
        ("orange_cat.glb", build_orange_cat),
        ("poodle_dog.glb", build_poodle),
        ("char_manager.glb", lambda: build_anthro_pet("ShibaManager", (0.88, 0.48, 0.14), (0.98, 0.92, 0.80), (0.88, 0.48, 0.14), (0.98, 0.94, 0.84), (0.42, 0.30, 0.20), ear_style="upright", tail_style="curl", apron_col=(0.94, 0.48, 0.12), has_clipboard=True, has_brows=True)),
        ("char_staff.glb", lambda: build_anthro_pet("TabbyStaff", (0.94, 0.58, 0.22), (0.99, 0.94, 0.86), (0.94, 0.58, 0.22), (0.98, 0.80, 0.22), (0.26, 0.30, 0.38), ear_style="upright", tail_style="up", nose_col=(0.92, 0.52, 0.58), has_stripes=True)),
        ("char_groomer.glb", lambda: build_anthro_pet("PoodleGroomer", (0.98, 0.96, 0.94), (0.99, 0.97, 0.95), (0.98, 0.96, 0.94), (0.56, 0.84, 0.96), (0.26, 0.34, 0.44), ear_style="poodle", tail_style="puff", apron_col=(0.96, 0.62, 0.76), has_bow=True)),
        ("char_office.glb", lambda: build_anthro_pet("RetrieverOffice", (0.90, 0.68, 0.26), (0.98, 0.88, 0.62), (0.76, 0.50, 0.14), (0.28, 0.56, 0.92), (0.24, 0.24, 0.28), ear_style="floppy", tail_style="up", has_bag=True)),
        ("char_cat_lover.glb", lambda: build_anthro_pet("RagdollCustomer", (0.98, 0.95, 0.90), (0.52, 0.36, 0.28), (0.48, 0.32, 0.24), (0.96, 0.58, 0.72), (0.24, 0.24, 0.28), ear_style="upright", tail_style="up", nose_col=(0.40, 0.26, 0.20))),
        ("char_dog_owner.glb", lambda: build_anthro_pet("HuskySport", (0.46, 0.52, 0.58), (0.97, 0.98, 0.99), (0.42, 0.48, 0.54), (0.14, 0.72, 0.52), (0.76, 0.68, 0.52), ear_style="upright", tail_style="curl", has_brows=True)),
        ("char_vip.glb", lambda: build_anthro_pet("PersianVIP", (0.99, 0.97, 0.95), (0.99, 0.97, 0.95), (0.99, 0.97, 0.95), (0.72, 0.16, 0.48), (0.18, 0.14, 0.18), ear_style="upright", tail_style="puff", nose_col=(0.94, 0.56, 0.62), has_vip_hat=True)),
    ]

    exported = []
    cast_objs = []
    for i, (fname, fn) in enumerate(builders):
        obj = fn()
        export_selected_glb(obj, fname)
        obj.location = ((i % 6) * 2.4 - 6.0, -(i // 6) * 2.4 + 3.0, 0.0)
        exported.append(obj)
        if fname.startswith("char_"):
            cast_objs.append(obj)

    blend_path = os.path.join(OUT_DIR, "huayi_all_models.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"SAVED_BLEND: {blend_path} | total_models={len(exported)}")

    render_anthro_lineup(cast_objs)


if __name__ == "__main__":
    build_and_export_all()
