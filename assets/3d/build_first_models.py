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


def add_sphere(name, loc, scale, mat, segs=16, rings=12, rot=(0, 0, 0)):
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


def add_cylinder(name, loc, radius, depth, mat, verts=16, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    assign_mat(obj, mat)
    return obj


def add_cone(name, loc, radius1, radius2, depth, mat, verts=12, rot=(0, 0, 0)):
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

    # Smooth shading with sharp edges preserved via auto/flat as needed
    for poly in obj.data.polygons:
        poly.use_smooth = True

    # Center X/Y and snap bottom min_z strictly to Z = 0 (Pivot at bottom center)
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


def build_shiba():
    mat_fur = make_material("ShibaFur", (0.86, 0.48, 0.14), roughness=0.65)
    mat_cream = make_material("ShibaCream", (0.98, 0.92, 0.80), roughness=0.65)
    mat_dark = make_material("ShibaDark", (0.06, 0.05, 0.05), roughness=0.25)
    mat_pink = make_material("ShibaPink", (0.92, 0.55, 0.58), roughness=0.6)
    mat_collar = make_material("ShibaCollar", (0.82, 0.14, 0.16), roughness=0.4)
    mat_gold = make_material("ShibaGold", (0.95, 0.74, 0.18), roughness=0.25, metallic=0.8)

    parts = []
    # 身體與奶油白胸腹
    parts.append(add_sphere("Body", (0.0, 0.0, 0.30), (0.19, 0.27, 0.17), mat_fur))
    parts.append(add_sphere("Belly", (0.0, -0.05, 0.25), (0.14, 0.21, 0.12), mat_cream))
    parts.append(add_sphere("Chest", (0.0, -0.19, 0.34), (0.13, 0.10, 0.13), mat_cream))

    # 四條小短腿＋白爪
    leg_coords = [(-0.10, -0.15), (0.10, -0.15), (-0.10, 0.15), (0.10, 0.15)]
    for lx, ly in leg_coords:
        parts.append(add_cylinder("Leg", (lx, ly, 0.12), 0.048, 0.18, mat_fur, verts=12))
        parts.append(add_sphere("Paw", (lx, ly - 0.015, 0.035), (0.052, 0.062, 0.035), mat_cream, segs=12, rings=8))

    # 紅色項圈與金色小名牌
    parts.append(add_cylinder("Collar", (0.0, -0.16, 0.42), 0.125, 0.045, mat_collar, verts=16, rot=(math.radians(22), 0, 0)))
    parts.append(add_sphere("Bell", (0.0, -0.275, 0.38), (0.032, 0.032, 0.032), mat_gold, segs=12, rings=8))

    # 圓滾滾頭部與白臉頰
    parts.append(add_sphere("Head", (0.0, -0.20, 0.56), (0.175, 0.165, 0.155), mat_fur))
    parts.append(add_sphere("Cheeks", (0.0, -0.25, 0.50), (0.155, 0.11, 0.085), mat_cream))
    parts.append(add_sphere("Muzzle", (0.0, -0.34, 0.51), (0.075, 0.075, 0.055), mat_cream))

    # 黑鼻子與亮黑眼睛＋可愛白眉點
    parts.append(add_sphere("Nose", (0.0, -0.405, 0.53), (0.025, 0.022, 0.018), mat_dark, segs=10, rings=8))
    for side in (-1, 1):
        parts.append(add_sphere("Eye", (side * 0.072, -0.335, 0.585), (0.024, 0.020, 0.024), mat_dark, segs=10, rings=8))
        parts.append(add_sphere("BrowDot", (side * 0.065, -0.32, 0.625), (0.022, 0.015, 0.014), mat_cream, segs=8, rings=6))

    # 尖耳朵
    for side in (-1, 1):
        parts.append(
            add_cone(
                "EarOuter",
                (side * 0.105, -0.17, 0.72),
                0.058,
                0.008,
                0.13,
                mat_fur,
                verts=10,
                rot=(math.radians(12), side * math.radians(22), 0),
            )
        )
        parts.append(
            add_cone(
                "EarInner",
                (side * 0.105, -0.185, 0.71),
                0.035,
                0.004,
                0.09,
                mat_pink,
                verts=10,
                rot=(math.radians(12), side * math.radians(22), 0),
            )
        )

    # 捲捲翹尾巴
    parts.append(add_sphere("Tail1", (0.0, 0.25, 0.39), (0.055, 0.075, 0.06), mat_fur, segs=12, rings=8))
    parts.append(add_sphere("Tail2", (0.02, 0.26, 0.48), (0.055, 0.065, 0.065), mat_cream, segs=12, rings=8))

    shiba = join_and_ground(parts, "ShibaInu_Mascot")
    return shiba


def build_shelf():
    mat_wood_light = make_material("WoodLight", (0.85, 0.66, 0.42), roughness=0.6)
    mat_wood_dark = make_material("WoodDark", (0.55, 0.34, 0.16), roughness=0.65)
    mat_sign_bg = make_material("SignOrange", (0.88, 0.42, 0.08), roughness=0.45)
    mat_bone = make_material("BoneCream", (0.98, 0.94, 0.85), roughness=0.4)
    mat_bag_1 = make_material("BagAmber", (0.92, 0.56, 0.10), roughness=0.45)
    mat_bag_2 = make_material("BagRed", (0.84, 0.24, 0.18), roughness=0.45)
    mat_bag_3 = make_material("BagTeal", (0.12, 0.62, 0.56), roughness=0.45)
    mat_can = make_material("CanSilver", (0.80, 0.84, 0.88), roughness=0.25, metallic=0.6)
    mat_can_label = make_material("CanLabel", (0.95, 0.76, 0.20), roughness=0.4)

    parts = []
    # 主櫃體底座與兩側木板（寬 1.45, 深 0.62, 高 1.10）
    parts.append(add_cube("Base", (0.0, 0.0, 0.06), (1.45, 0.62, 0.12), mat_wood_dark, bevel=0.01))
    parts.append(add_cube("BackWall", (0.0, 0.27, 0.58), (1.42, 0.06, 1.02), mat_wood_dark, bevel=0.01))
    for side in (-1, 1):
        parts.append(add_cube("SideWall", (side * 0.69, 0.0, 0.58), (0.07, 0.60, 1.02), mat_wood_light, bevel=0.01))

    # 兩層層板
    parts.append(add_cube("ShelfBottom", (0.0, -0.02, 0.38), (1.34, 0.54, 0.05), mat_wood_light, bevel=0.008))
    parts.append(add_cube("ShelfTop", (0.0, -0.02, 0.74), (1.34, 0.54, 0.05), mat_wood_light, bevel=0.008))
    parts.append(add_cube("RoofCap", (0.0, 0.02, 1.08), (1.46, 0.58, 0.06), mat_wood_dark, bevel=0.01))

    # 頂部招牌板＋立體小骨頭
    parts.append(add_cube("TopSign", (0.0, 0.0, 1.24), (1.16, 0.08, 0.26), mat_sign_bg, bevel=0.015))
    parts.append(add_cube("BoneMid", (0.0, -0.06, 1.24), (0.28, 0.04, 0.07), mat_bone, bevel=0.01))
    for bx in (-0.14, 0.14):
        for bz in (1.205, 1.275):
            parts.append(add_sphere("BoneKnob", (bx, -0.06, bz), (0.045, 0.03, 0.045), mat_bone, segs=10, rings=8))

    # 上層擺放 4 大包彩色狗飼料袋
    bag_xs = [-0.45, -0.15, 0.15, 0.45]
    bag_mats = [mat_bag_1, mat_bag_2, mat_bag_1, mat_bag_3]
    for bx, bmat in zip(bag_xs, bag_mats):
        parts.append(add_cube("DogFoodBag", (bx, -0.04, 0.89), (0.20, 0.15, 0.24), bmat, bevel=0.025))

    # 下層擺放 4 個飼料罐頭＋2 包小袋
    for cx in [-0.48, -0.26, -0.04]:
        parts.append(add_cylinder("CanBody", (cx, -0.05, 0.48), 0.07, 0.14, mat_can, verts=14))
        parts.append(add_cylinder("CanLabel", (cx, -0.05, 0.48), 0.072, 0.09, mat_can_label, verts=14))
    for bx in [0.24, 0.48]:
        parts.append(add_cube("SmallBag", (bx, -0.04, 0.50), (0.17, 0.14, 0.18), mat_bag_2, bevel=0.02))

    shelf = join_and_ground(parts, "DogFoodShelf")
    return shelf


def export_selected_glb(obj, filepath):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
    )
    print(f"EXPORTED_GLB: {filepath} | polys={len(obj.data.polygons)}")


def setup_studio_and_render(shelf, shiba):
    # 擺開位置拍合照
    shelf.location = (-0.35, 0.0, 0.0)
    shiba.location = (0.78, -0.45, 0.0)
    shiba.rotation_euler = (0.0, 0.0, math.radians(-22))

    # 溫馨奶油地板
    mat_floor = make_material("StudioFloor", (0.98, 0.93, 0.84), roughness=0.75)
    bpy.ops.mesh.primitive_plane_add(size=10.0, location=(0.0, 0.0, 0.0))
    floor = bpy.context.active_object
    floor.name = "StudioFloor"
    assign_mat(floor, mat_floor)

    # 世界背景光
    world = bpy.data.worlds.new("StudioWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.97, 0.93, 0.87, 1.0)
        bg.inputs["Strength"].default_value = 0.8

    # 三點柔和燈光
    def add_light(name, ltype, loc, rot_deg, energy, color=(1.0, 0.98, 0.94), size=3.0):
        ldata = bpy.data.lights.new(name=name, type=ltype)
        ldata.energy = energy
        ldata.color = color
        if ltype == "AREA":
            ldata.size = size
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.location = loc
        lobj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        bpy.context.collection.objects.link(lobj)

    add_light("KeyLight", "AREA", (2.8, -3.2, 3.6), (52, 0, 38), 260, (1.0, 0.97, 0.91), 3.0)
    add_light("FillLight", "AREA", (-3.0, -2.5, 2.2), (65, 0, -45), 110, (0.90, 0.95, 1.0), 4.0)
    add_light("RimLight", "AREA", (0.5, 3.2, 2.8), (-55, 0, 180), 140, (1.0, 0.93, 0.82), 3.0)

    # 相機對準中央偏下
    cam_data = bpy.data.cameras.new("MainCamera")
    cam_data.lens = 42
    cam_obj = bpy.data.objects.new("MainCamera", cam_data)
    cam_obj.location = (1.65, -2.95, 1.55)
    direction = Vector((0.15, -0.10, 0.55)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj

    # 儲存工程檔給使用者用 Blender 開啟
    blend_path = os.path.join(OUT_DIR, "huayi_shiba_and_shelf.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"SAVED_BLEND: {blend_path}")

    # 動態選擇可用渲染引擎並輸出預覽圖
    scene = bpy.context.scene
    avail = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    for candidate in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
        if candidate in avail:
            scene.render.engine = candidate
            break
    print(f"USING_ENGINE: {scene.render.engine}")

    if scene.render.engine == "CYCLES":
        scene.cycles.samples = 32
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 768
    scene.render.image_settings.file_format = "PNG"
    render_path = os.path.join(OUT_DIR, "preview_render.png")
    scene.render.filepath = render_path
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED_PNG: {render_path}")


def main():
    clear_scene()
    shiba = build_shiba()
    export_selected_glb(shiba, os.path.join(OUT_DIR, "shiba_dog.glb"))

    shelf = build_shelf()
    export_selected_glb(shelf, os.path.join(OUT_DIR, "dog_food_shelf.glb"))

    setup_studio_and_render(shelf, shiba)


if __name__ == "__main__":
    main()
