import math
import os
import bpy
from mathutils import Vector

OUT_3D = r"d:\antigravity_1\3D遊戲\assets\3d"
OUT_2D = r"d:\antigravity_1\3D遊戲\assets\2d"
BLEND_PATH = os.path.join(OUT_3D, "huayi_all_models.blend")


def main():
    bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)
    scene = bpy.context.scene

    cast_names = [
        "ShibaManager",
        "TabbyStaff",
        "PoodleGroomer",
        "RetrieverOffice",
        "RagdollCustomer",
        "HuskySport",
        "PersianVIP",
    ]
    cast_objs = [bpy.data.objects[n] for n in cast_names if n in bpy.data.objects]

    # 隱藏非角色物件
    for obj in bpy.data.objects:
        obj.hide_render = obj not in cast_objs

    # 排排站（確保 7 隻完整入鏡）
    for idx, obj in enumerate(cast_objs):
        obj.location = (idx * 0.72 - 2.16, 0.0, 0.0)
        obj.rotation_euler = (0.0, 0.0, 0.0)

    # 地板與柔和攝影棚燈光
    mat_floor = bpy.data.materials.new("PreviewFloorMat")
    mat_floor.use_nodes = True
    bsdf = mat_floor.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.98, 0.93, 0.84, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.75
    bpy.ops.mesh.primitive_plane_add(size=14.0, location=(0.0, 0.0, 0.0))
    floor = bpy.context.active_object
    floor.name = "PreviewFloor"
    floor.data.materials.append(mat_floor)

    world = bpy.data.worlds.new("SpriteWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.98, 0.94, 0.88, 1.0)
        bg.inputs["Strength"].default_value = 0.95

    def add_light(name, loc, rot_deg, energy):
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.size = 4.5
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.location = loc
        lobj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        bpy.context.collection.objects.link(lobj)

    add_light("Key", (2.8, -5.0, 4.5), (50, 0, 25), 360)
    add_light("Fill", (-3.5, -4.0, 2.8), (65, 0, -35), 200)

    cam_data = bpy.data.cameras.new("SpriteCam")
    cam_obj = bpy.data.objects.new("SpriteCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    avail = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    for candidate in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
        if candidate in avail:
            scene.render.engine = candidate
            break

    # 1. 先算 7 位角色完整合照
    cam_data.lens = 42
    cam_obj.location = (0.0, -7.8, 1.55)
    cam_obj.rotation_euler = (Vector((0.0, 0.0, 0.52)) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.film_transparent = False
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 560
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.filepath = os.path.join(OUT_3D, "anthro_cast_preview.png")
    bpy.ops.render.render(write_still=True)

    # 2. 改為透明背景，逐隻算出 3/4 正面 2D 精靈圖
    floor.hide_render = True
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.resolution_x = 140
    scene.render.resolution_y = 210
    cam_data.lens = 52
    cam_obj.location = (-0.95, -2.55, 0.90)
    cam_obj.rotation_euler = (Vector((0.0, 0.0, 0.52)) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()

    sprite_targets = [
        ("ShibaManager", "staff_manager.png"),
        ("RetrieverOffice", "cust_office.png"),
        ("RagdollCustomer", "cust_cat_lover.png"),
        ("HuskySport", "cust_dog_owner.png"),
    ]

    for obj_name, png_name in sprite_targets:
        for o in cast_objs:
            o.hide_render = True
        target = bpy.data.objects[obj_name]
        target.hide_render = False
        target.location = (0.0, 0.0, 0.0)
        scene.render.filepath = os.path.join(OUT_2D, png_name)
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_SPRITE: {png_name}")


if __name__ == "__main__":
    main()
