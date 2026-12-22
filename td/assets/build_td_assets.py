import math
import os
import bpy
from mathutils import Matrix

OUT_DIR = r"d:\antigravity_1\3D遊戲\td\assets"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.45, metallic=0.0, emission=None, emission_strength=0.0):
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


def add_box(name, loc, size, mat, rot=(0, 0, 0), bevel=0.015):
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


def join_parts(parts, name):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = name
    mw = obj.matrix_world.copy()
    for v in obj.data.vertices:
        v.co = mw @ v.co
    obj.matrix_world = Matrix.Identity(4)
    obj.data.update()
    return obj


def ground_and_center(objs, center_xy=True, ground_z=True):
    pts = []
    for obj in objs:
        for v in obj.data.vertices:
            pts.append(v.co.copy())
    cx = (min(p.x for p in pts) + max(p.x for p in pts)) * 0.5 if center_xy else 0.0
    cy = (min(p.y for p in pts) + max(p.y for p in pts)) * 0.5 if center_xy else 0.0
    dz = min(p.z for p in pts) if ground_z else 0.0
    for obj in objs:
        for v in obj.data.vertices:
            v.co.x -= cx
            v.co.y -= cy
            v.co.z -= dz
        obj.data.update()


def export_glb(objs, filename):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    filepath = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(filepath=filepath, export_format="GLB", use_selection=True, export_apply=True)
    polys = sum(len(o.data.polygons) for o in objs)
    print(f"EXPORTED {filename}: objects={len(objs)}, polys={polys}")


def add_bone_emblem(parts, center, scale, mat, rot=(0, 0, 0)):
    sx, sy, sz = scale
    parts.append(add_box("BoneBar", center, (sx, sy, sz * 0.45), mat, rot=rot, bevel=0.005))
    for dx in (-sx * 0.48, sx * 0.48):
        for dz in (-sz * 0.28, sz * 0.28):
            parts.append(add_sphere("BoneKnob", (center[0] + dx, center[1], center[2] + dz), (sy * 0.55, sy * 0.55, sy * 0.55), mat, segs=10, rings=6))


def build_castle_keep():
    m_stone = make_mat("CastleStone", (0.92, 0.87, 0.78), roughness=0.72)
    m_trim = make_mat("CastleTrim", (0.68, 0.62, 0.54), roughness=0.68)
    m_roof = make_mat("CastleRoof", (0.85, 0.26, 0.24), roughness=0.45)
    m_wood = make_mat("CastleWood", (0.48, 0.29, 0.16), roughness=0.62)
    m_gold = make_mat("CastleGold", (0.98, 0.78, 0.22), roughness=0.25, metallic=0.88)
    m_glow = make_mat("CastleGlow", (1.0, 0.86, 0.45), roughness=0.3, emission=(1.0, 0.82, 0.35), emission_strength=1.4)

    parts = [
        add_box("Plinth", (0, 0, 0.12), (2.25, 2.05, 0.24), m_trim, bevel=0.03),
        add_box("KeepBody", (0, 0.08, 0.72), (1.52, 1.32, 1.05), m_stone, bevel=0.03),
        add_box("GateFrame", (0, -0.60, 0.54), (0.64, 0.16, 0.66), m_trim, bevel=0.02),
        add_box("GateDoor", (0, -0.63, 0.50), (0.46, 0.10, 0.58), m_wood, bevel=0.015),
        add_cyl("MainRoof", (0, 0.08, 1.62), 1.08, 0.05, 0.84, m_roof, verts=4, rot=(0, 0, math.radians(45)), smooth=False),
        add_box("WindowL", (-0.42, -0.59, 0.96), (0.16, 0.06, 0.20), m_glow, bevel=0.01),
        add_box("WindowR", (0.42, -0.59, 0.96), (0.16, 0.06, 0.20), m_glow, bevel=0.01),
    ]
    for sx in (-0.78, 0.78):
        for sy in (-0.54, 0.62):
            parts.append(add_cyl("CornerTower", (sx, sy, 0.82), 0.26, 0.23, 1.24, m_stone, verts=12))
            parts.append(add_cyl("TowerCap", (sx, sy, 1.62), 0.34, 0.02, 0.44, m_roof, verts=12))
            parts.append(add_sphere("Finial", (sx, sy, 1.86), (0.06, 0.06, 0.06), m_gold))

    parts.append(add_cyl("FlagPole", (0, 0.08, 2.22), 0.03, 0.025, 0.56, m_gold, verts=10))
    parts.append(add_box("FlagCloth", (0.20, 0.08, 2.38), (0.38, 0.03, 0.22), m_roof, bevel=0.005))
    add_bone_emblem(parts, (0, -0.68, 0.92), (0.36, 0.07, 0.14), m_gold)

    keep = join_parts(parts, "CastleKeep")
    ground_and_center([keep], center_xy=True, ground_z=True)
    export_glb([keep], "castle_keep.glb")


def build_enemy_portal():
    m_obsidian = make_mat("PortalStone", (0.20, 0.22, 0.28), roughness=0.65)
    m_brass = make_mat("PortalBrass", (0.76, 0.54, 0.22), roughness=0.35, metallic=0.82)
    m_core = make_mat("PortalCore", (0.95, 0.20, 0.55), roughness=0.2, emission=(0.95, 0.18, 0.52), emission_strength=2.4)

    parts = [
        add_box("Base", (0, 0, 0.12), (2.15, 1.10, 0.24), m_obsidian, bevel=0.03),
        add_box("PillarL", (-0.72, 0, 0.90), (0.36, 0.48, 1.38), m_obsidian, bevel=0.025),
        add_box("PillarR", (0.72, 0, 0.90), (0.36, 0.48, 1.38), m_obsidian, bevel=0.025),
        add_box("ArchTop", (0, 0, 1.66), (1.88, 0.52, 0.34), m_obsidian, bevel=0.03),
        add_cyl("GearBack", (0, 0.18, 1.02), 0.72, 0.72, 0.12, m_brass, verts=16, rot=(math.radians(90), 0, 0)),
        add_cyl("CoreDisc", (0, -0.02, 0.96), 0.54, 0.54, 0.10, m_core, verts=20, rot=(math.radians(90), 0, 0)),
    ]
    for i in range(8):
        ang = i * math.pi / 4.0
        parts.append(add_box(f"Tooth{i}", (math.cos(ang) * 0.76, 0.18, 1.02 + math.sin(ang) * 0.76), (0.16, 0.14, 0.16), m_brass, rot=(0, ang, 0), bevel=0.01))

    portal = join_parts(parts, "EnemyPortal")
    ground_and_center([portal], center_xy=True, ground_z=True)
    export_glb([portal], "enemy_portal.glb")


def add_cute_shiba(parts, offset_z, fur_color, cream_color, hat_mat=None):
    m_fur = make_mat("ShibaFur", fur_color, roughness=0.58)
    m_cream = make_mat("ShibaCream", cream_color, roughness=0.58)
    m_dark = make_mat("ShibaDark", (0.12, 0.10, 0.10), roughness=0.35)

    parts.append(add_sphere("Torso", (0, 0.02, offset_z + 0.18), (0.20, 0.22, 0.22), m_fur))
    parts.append(add_sphere("Belly", (0, -0.10, offset_z + 0.17), (0.14, 0.13, 0.16), m_cream))
    parts.append(add_sphere("Head", (0, -0.02, offset_z + 0.44), (0.22, 0.22, 0.20), m_fur))
    parts.append(add_sphere("Cheeks", (0, -0.13, offset_z + 0.39), (0.18, 0.13, 0.12), m_cream))
    parts.append(add_sphere("Muzzle", (0, -0.22, offset_z + 0.40), (0.09, 0.09, 0.07), m_cream))
    parts.append(add_sphere("Nose", (0, -0.29, offset_z + 0.42), (0.032, 0.025, 0.025), m_dark))
    for sx in (-0.08, 0.08):
        parts.append(add_sphere("Eye", (sx, -0.20, offset_z + 0.47), (0.026, 0.022, 0.028), m_dark))
        parts.append(add_cyl("Ear", (sx * 1.55, 0.0, offset_z + 0.62), 0.065, 0.01, 0.14, m_fur, verts=8, rot=(0, sx * 1.4, 0)))
    parts.append(add_sphere("Tail", (0, 0.22, offset_z + 0.25), (0.07, 0.09, 0.09), m_fur))
    if hat_mat is not None:
        parts.append(add_cyl("Hat", (0, -0.02, offset_z + 0.64), 0.16, 0.09, 0.14, hat_mat, verts=12))


def add_cute_cat(parts, offset_z, fur_color, cream_color, hat_mat=None):
    m_fur = make_mat("CatFur", fur_color, roughness=0.55)
    m_cream = make_mat("CatCream", cream_color, roughness=0.55)
    m_dark = make_mat("CatDark", (0.12, 0.11, 0.14), roughness=0.35)
    m_pink = make_mat("CatPink", (0.96, 0.56, 0.62), roughness=0.45)

    parts.append(add_sphere("Torso", (0, 0.02, offset_z + 0.18), (0.18, 0.19, 0.21), m_fur))
    parts.append(add_sphere("Chest", (0, -0.09, offset_z + 0.18), (0.12, 0.12, 0.15), m_cream))
    parts.append(add_sphere("Head", (0, -0.02, offset_z + 0.43), (0.21, 0.20, 0.19), m_fur))
    parts.append(add_sphere("Muzzle", (0, -0.18, offset_z + 0.39), (0.11, 0.08, 0.08), m_cream))
    parts.append(add_sphere("Nose", (0, -0.24, offset_z + 0.41), (0.026, 0.020, 0.020), m_pink))
    for sx in (-0.08, 0.08):
        parts.append(add_sphere("Eye", (sx, -0.18, offset_z + 0.46), (0.028, 0.022, 0.032), m_dark))
        parts.append(add_cyl("Ear", (sx * 1.45, -0.01, offset_z + 0.61), 0.06, 0.008, 0.13, m_fur, verts=6, rot=(0, sx * 1.3, 0)))
    parts.append(add_cyl("Tail", (0, 0.20, offset_z + 0.24), 0.04, 0.03, 0.28, m_fur, verts=10, rot=(math.radians(-42), 0, 0)))
    if hat_mat is not None:
        parts.append(add_cyl("WizBrim", (0, -0.02, offset_z + 0.59), 0.28, 0.26, 0.04, hat_mat, verts=16))
        parts.append(add_cyl("WizCone", (0, 0.0, offset_z + 0.78), 0.18, 0.02, 0.36, hat_mat, verts=14, rot=(math.radians(10), 0, 0)))


def build_tower_shiba_archer():
    m_stone = make_mat("ArchStone", (0.76, 0.74, 0.70), roughness=0.72)
    m_wood = make_mat("ArchWood", (0.56, 0.36, 0.20), roughness=0.60)
    m_leaf = make_mat("ArchGreen", (0.20, 0.62, 0.32), roughness=0.50)
    m_bow = make_mat("ArchBow", (0.78, 0.48, 0.18), roughness=0.38, metallic=0.25)

    base_parts = [
        add_cyl("Plinth", (0, 0, 0.16), 0.54, 0.48, 0.32, m_stone, verts=12),
        add_cyl("WoodBody", (0, 0, 0.54), 0.38, 0.42, 0.50, m_wood, verts=10),
        add_cyl("Deck", (0, 0, 0.84), 0.50, 0.52, 0.10, m_wood, verts=12),
    ]
    for i in range(4):
        ang = i * math.pi * 0.5 + math.pi * 0.25
        base_parts.append(add_box(f"Merlon{i}", (math.cos(ang) * 0.44, math.sin(ang) * 0.44, 0.94), (0.16, 0.16, 0.14), m_wood, rot=(0, 0, ang), bevel=0.015))
    base = join_parts(base_parts, "Base")

    turret_parts = []
    add_cute_shiba(turret_parts, 0.88, (0.88, 0.52, 0.20), (0.98, 0.92, 0.82), hat_mat=m_leaf)
    # Bow aimed forward (-Y)
    turret_parts.append(add_box("BowLimbU", (0.18, -0.26, 1.24), (0.04, 0.08, 0.26), m_bow, rot=(math.radians(22), 0, 0), bevel=0.01))
    turret_parts.append(add_box("BowLimbL", (0.18, -0.26, 1.00), (0.04, 0.08, 0.26), m_bow, rot=(math.radians(-22), 0, 0), bevel=0.01))
    turret_parts.append(add_cyl("Arrow", (0.18, -0.34, 1.12), 0.015, 0.012, 0.42, m_wood, verts=8, rot=(math.radians(90), 0, 0)))
    turret = join_parts(turret_parts, "Turret")

    ground_and_center([base, turret], center_xy=True, ground_z=True)
    export_glb([base, turret], "tower_shiba_archer.glb")


def build_tower_cat_mage():
    m_stone = make_mat("MageStone", (0.48, 0.46, 0.56), roughness=0.68)
    m_gold = make_mat("MageGold", (0.94, 0.74, 0.24), roughness=0.28, metallic=0.85)
    m_robe = make_mat("MagePurple", (0.42, 0.24, 0.78), roughness=0.45)
    m_crystal = make_mat("MageCrystal", (0.72, 0.42, 1.0), roughness=0.18, emission=(0.68, 0.35, 1.0), emission_strength=2.2)

    base_parts = [
        add_cyl("Plinth", (0, 0, 0.14), 0.54, 0.48, 0.28, m_stone, verts=12),
        add_cyl("Spire", (0, 0, 0.56), 0.38, 0.32, 0.62, m_stone, verts=12),
        add_cyl("RuneBand", (0, 0, 0.88), 0.40, 0.44, 0.10, m_gold, verts=14),
    ]
    base = join_parts(base_parts, "Base")

    turret_parts = []
    add_cute_cat(turret_parts, 0.90, (0.95, 0.58, 0.22), (0.99, 0.94, 0.86), hat_mat=m_robe)
    turret_parts.append(add_cyl("Staff", (0.20, -0.18, 1.15), 0.025, 0.025, 0.58, m_gold, verts=8))
    turret_parts.append(add_sphere("Orb", (0.20, -0.18, 1.48), (0.10, 0.10, 0.13), m_crystal))
    turret = join_parts(turret_parts, "Turret")

    ground_and_center([base, turret], center_xy=True, ground_z=True)
    export_glb([base, turret], "tower_cat_mage.glb")


def build_tower_bone_mortar():
    m_stone = make_mat("MortarStone", (0.44, 0.42, 0.40), roughness=0.75)
    m_iron = make_mat("MortarIron", (0.22, 0.24, 0.28), roughness=0.38, metallic=0.82)
    m_bronze = make_mat("MortarBronze", (0.82, 0.54, 0.22), roughness=0.32, metallic=0.85)
    m_bone = make_mat("MortarBone", (0.97, 0.95, 0.88), roughness=0.45)

    base_parts = [
        add_cyl("Bunker", (0, 0, 0.26), 0.56, 0.50, 0.52, m_stone, verts=14),
        add_cyl("IronRing", (0, 0, 0.48), 0.52, 0.52, 0.08, m_iron, verts=16),
    ]
    add_bone_emblem(base_parts, (-0.36, -0.24, 0.58), (0.22, 0.06, 0.10), m_bone)
    base = join_parts(base_parts, "Base")

    turret_parts = [
        add_box("Mount", (0, 0.02, 0.64), (0.42, 0.44, 0.24), m_iron, bevel=0.02),
        add_cyl("Barrel", (0, -0.14, 0.88), 0.18, 0.22, 0.62, m_bronze, verts=16, rot=(math.radians(48), 0, 0)),
        add_cyl("MuzzleRim", (0, -0.34, 1.07), 0.24, 0.24, 0.08, m_iron, verts=16, rot=(math.radians(48), 0, 0)),
    ]
    turret = join_parts(turret_parts, "Turret")

    ground_and_center([base, turret], center_xy=True, ground_z=True)
    export_glb([base, turret], "tower_bone_mortar.glb")


def build_tower_poodle_frost():
    m_marble = make_mat("FrostMarble", (0.86, 0.92, 0.98), roughness=0.45)
    m_ice = make_mat("FrostIce", (0.36, 0.84, 1.0), roughness=0.18, emission=(0.24, 0.78, 1.0), emission_strength=1.9)
    m_scarf = make_mat("FrostScarf", (0.16, 0.48, 0.92), roughness=0.50)

    base_parts = [
        add_cyl("Plinth", (0, 0, 0.16), 0.54, 0.48, 0.32, m_marble, verts=8),
        add_cyl("Pedestal", (0, 0, 0.56), 0.36, 0.40, 0.52, m_marble, verts=8),
    ]
    for i in range(4):
        ang = i * math.pi * 0.5 + math.pi * 0.25
        base_parts.append(add_cyl(f"IceShard{i}", (math.cos(ang) * 0.42, math.sin(ang) * 0.42, 0.54), 0.08, 0.01, 0.44, m_ice, verts=6))
    base = join_parts(base_parts, "Base")

    turret_parts = []
    add_cute_cat(turret_parts, 0.82, (0.98, 0.98, 1.0), (1.0, 1.0, 1.0), hat_mat=m_scarf)
    turret_parts.append(add_cyl("CrystalTop", (0, -0.22, 1.24), 0.11, 0.01, 0.28, m_ice, verts=6))
    turret = join_parts(turret_parts, "Turret")

    ground_and_center([base, turret], center_xy=True, ground_z=True)
    export_glb([base, turret], "tower_poodle_frost.glb")


def build_hero_shiba_knight():
    m_cape = make_mat("HeroCape", (0.86, 0.18, 0.22), roughness=0.45)
    m_armor = make_mat("HeroArmor", (0.82, 0.86, 0.92), roughness=0.25, metallic=0.85)
    m_gold = make_mat("HeroGold", (0.98, 0.78, 0.22), roughness=0.22, metallic=0.90)

    parts = []
    add_cute_shiba(parts, 0.06, (0.90, 0.54, 0.22), (0.99, 0.94, 0.86), hat_mat=m_gold)
    parts.append(add_box("ArmorChest", (0, -0.02, 0.28), (0.34, 0.30, 0.26), m_armor, bevel=0.02))
    parts.append(add_box("Cape", (0, 0.20, 0.28), (0.34, 0.08, 0.42), m_cape, rot=(math.radians(16), 0, 0), bevel=0.015))
    # Sword in right paw (+X)
    parts.append(add_cyl("SwordHilt", (0.28, -0.14, 0.34), 0.025, 0.025, 0.16, m_gold, verts=8))
    parts.append(add_box("SwordBlade", (0.28, -0.20, 0.58), (0.04, 0.10, 0.46), m_armor, rot=(math.radians(24), 0, 0), bevel=0.008))
    # Round shield in left paw (-X)
    parts.append(add_cyl("Shield", (-0.28, -0.14, 0.32), 0.18, 0.18, 0.05, m_gold, verts=14, rot=(math.radians(90), 0, math.radians(-20))))

    hero = join_parts(parts, "HeroShibaKnight")
    ground_and_center([hero], center_xy=True, ground_z=True)
    export_glb([hero], "hero_shiba_knight.glb")


def build_hero_cat_wizard():
    m_robe = make_mat("HeroWizRobe", (0.18, 0.32, 0.78), roughness=0.45)
    m_gold = make_mat("HeroWizGold", (0.98, 0.80, 0.24), roughness=0.25, metallic=0.86)
    m_star = make_mat("HeroWizStar", (0.38, 0.86, 1.0), roughness=0.18, emission=(0.32, 0.82, 1.0), emission_strength=2.4)

    parts = []
    add_cute_cat(parts, 0.06, (0.96, 0.58, 0.22), (1.0, 0.94, 0.86), hat_mat=m_robe)
    parts.append(add_cyl("Robe", (0, 0.02, 0.22), 0.26, 0.18, 0.36, m_robe, verts=14))
    parts.append(add_cyl("Staff", (0.27, -0.16, 0.46), 0.024, 0.024, 0.76, m_gold, verts=8, rot=(math.radians(14), 0, 0)))
    parts.append(add_sphere("StaffGem", (0.27, -0.26, 0.84), (0.11, 0.11, 0.13), m_star))

    hero = join_parts(parts, "HeroCatWizard")
    ground_and_center([hero], center_xy=True, ground_z=True)
    export_glb([hero], "hero_cat_wizard.glb")


def build_enemy_robo_mouse():
    m_steel = make_mat("MouseSteel", (0.64, 0.68, 0.74), roughness=0.32, metallic=0.75)
    m_red = make_mat("MouseEye", (1.0, 0.20, 0.24), roughness=0.2, emission=(1.0, 0.18, 0.20), emission_strength=2.0)
    m_brass = make_mat("MouseKey", (0.94, 0.74, 0.20), roughness=0.28, metallic=0.88)

    parts = [
        add_sphere("Body", (0, 0, 0.22), (0.24, 0.34, 0.20), m_steel),
        add_cyl("EarL", (-0.14, -0.14, 0.40), 0.11, 0.11, 0.04, m_steel, verts=12, rot=(math.radians(75), 0, 0)),
        add_cyl("EarR", (0.14, -0.14, 0.40), 0.11, 0.11, 0.04, m_steel, verts=12, rot=(math.radians(75), 0, 0)),
        add_sphere("EyeL", (-0.08, -0.28, 0.26), (0.04, 0.04, 0.04), m_red),
        add_sphere("EyeR", (0.08, -0.28, 0.26), (0.04, 0.04, 0.04), m_red),
        add_cyl("WindStem", (0, 0.26, 0.34), 0.025, 0.025, 0.22, m_brass, verts=8, rot=(math.radians(-45), 0, 0)),
        add_box("WindWing", (0, 0.36, 0.44), (0.22, 0.04, 0.12), m_brass, rot=(math.radians(-45), 0, 0), bevel=0.01),
    ]
    mouse = join_parts(parts, "RoboMouse")
    ground_and_center([mouse], center_xy=True, ground_z=True)
    export_glb([mouse], "enemy_robo_mouse.glb")


def build_enemy_tin_hound():
    m_iron = make_mat("TinIron", (0.36, 0.42, 0.50), roughness=0.35, metallic=0.82)
    m_amber = make_mat("TinAmber", (1.0, 0.56, 0.10), roughness=0.22, emission=(1.0, 0.48, 0.08), emission_strength=2.0)
    m_collar = make_mat("TinRed", (0.82, 0.20, 0.22), roughness=0.45)

    parts = [
        add_box("Torso", (0, 0.04, 0.36), (0.38, 0.52, 0.30), m_iron, bevel=0.025),
        add_box("Head", (0, -0.28, 0.52), (0.30, 0.28, 0.26), m_iron, bevel=0.02),
        add_box("Visor", (0, -0.43, 0.54), (0.24, 0.05, 0.08), m_amber, bevel=0.008),
        add_box("Collar", (0, -0.18, 0.42), (0.34, 0.08, 0.26), m_collar, bevel=0.01),
    ]
    for sx in (-0.14, 0.14):
        for sy in (-0.14, 0.22):
            parts.append(add_box("Leg", (sx, sy, 0.14), (0.09, 0.10, 0.26), m_iron, bevel=0.01))
    hound = join_parts(parts, "TinHound")
    ground_and_center([hound], center_xy=True, ground_z=True)
    export_glb([hound], "enemy_tin_hound.glb")


def build_enemy_vacuum_tank():
    m_hull = make_mat("TankHull", (0.76, 0.20, 0.22), roughness=0.35, metallic=0.45)
    m_tread = make_mat("TankTread", (0.14, 0.15, 0.18), roughness=0.72)
    m_steel = make_mat("TankSteel", (0.68, 0.72, 0.78), roughness=0.28, metallic=0.88)
    m_siren = make_mat("TankSiren", (1.0, 0.40, 0.10), roughness=0.2, emission=(1.0, 0.35, 0.05), emission_strength=2.4)

    parts = [
        add_box("TreadL", (-0.34, 0, 0.15), (0.16, 0.86, 0.26), m_tread, bevel=0.03),
        add_box("TreadR", (0.34, 0, 0.15), (0.16, 0.86, 0.26), m_tread, bevel=0.03),
        add_box("Hull", (0, 0.02, 0.38), (0.56, 0.72, 0.34), m_hull, bevel=0.03),
        add_cyl("Canister", (0, 0.06, 0.66), 0.24, 0.22, 0.34, m_steel, verts=16),
        add_box("Nozzle", (0, -0.48, 0.22), (0.48, 0.22, 0.16), m_steel, bevel=0.02),
        add_sphere("Siren", (0, 0.06, 0.88), (0.09, 0.09, 0.10), m_siren),
    ]
    tank = join_parts(parts, "VacuumTank")
    ground_and_center([tank], center_xy=True, ground_z=True)
    export_glb([tank], "enemy_vacuum_tank.glb")


def build_enemy_mecha_cat_boss():
    m_dark = make_mat("BossArmor", (0.20, 0.22, 0.30), roughness=0.30, metallic=0.85)
    m_crimson = make_mat("BossCrimson", (0.82, 0.16, 0.26), roughness=0.35, metallic=0.55)
    m_gold = make_mat("BossGold", (0.98, 0.78, 0.22), roughness=0.22, metallic=0.92)
    m_core = make_mat("BossCore", (0.20, 0.92, 1.0), roughness=0.15, emission=(0.20, 0.90, 1.0), emission_strength=2.6)
    m_eye = make_mat("BossEye", (1.0, 0.20, 0.22), roughness=0.2, emission=(1.0, 0.18, 0.20), emission_strength=2.4)

    parts = [
        add_box("LegL", (-0.28, 0.02, 0.28), (0.24, 0.28, 0.56), m_dark, bevel=0.025),
        add_box("LegR", (0.28, 0.02, 0.28), (0.24, 0.28, 0.56), m_dark, bevel=0.025),
        add_box("Torso", (0, 0.0, 0.86), (0.82, 0.54, 0.66), m_dark, bevel=0.04),
        add_cyl("Reactor", (0, -0.28, 0.86), 0.18, 0.18, 0.08, m_core, verts=16, rot=(math.radians(90), 0, 0)),
        add_box("ShoulderL", (-0.56, 0.0, 1.08), (0.28, 0.34, 0.30), m_crimson, bevel=0.025),
        add_box("ShoulderR", (0.56, 0.0, 1.08), (0.28, 0.34, 0.30), m_crimson, bevel=0.025),
        add_box("Head", (0, -0.06, 1.38), (0.52, 0.44, 0.40), m_dark, bevel=0.03),
        add_box("EyeL", (-0.13, -0.29, 1.40), (0.10, 0.04, 0.06), m_eye, bevel=0.005),
        add_box("EyeR", (0.13, -0.29, 1.40), (0.10, 0.04, 0.06), m_eye, bevel=0.005),
        add_cyl("EarL", (-0.20, -0.04, 1.68), 0.10, 0.01, 0.24, m_crimson, verts=4),
        add_cyl("EarR", (0.20, -0.04, 1.68), 0.10, 0.01, 0.24, m_crimson, verts=4),
        add_cyl("Crown", (0, -0.06, 1.66), 0.16, 0.20, 0.16, m_gold, verts=6),
    ]
    boss = join_parts(parts, "MechaCatBoss")
    ground_and_center([boss], center_xy=True, ground_z=True)
    export_glb([boss], "enemy_mecha_cat_boss.glb")


if __name__ == "__main__":
    builders = [
        build_castle_keep,
        build_enemy_portal,
        build_tower_shiba_archer,
        build_tower_cat_mage,
        build_tower_bone_mortar,
        build_tower_poodle_frost,
        build_hero_shiba_knight,
        build_hero_cat_wizard,
        build_enemy_robo_mouse,
        build_enemy_tin_hound,
        build_enemy_vacuum_tank,
        build_enemy_mecha_cat_boss,
    ]
    for fn in builders:
        clear_scene()
        fn()
