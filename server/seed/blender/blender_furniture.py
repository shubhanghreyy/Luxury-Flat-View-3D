"""
Build the furniture library + material swatches and export client/public/models/furniture.glb.

    Blender -b -P server/seed/blender/blender_furniture.py -- <out.glb> [preview.png]

Used by the browser to furnish the CubiCasa-based floors (Aurelia Heights, Verdant Court);
JK Residency's interiors are built from the same library by server/seed/jk/blender_build.py.
"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]
PREVIEW = argv[1] if len(argv) > 1 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
lib.make_materials()
col = bpy.data.collections.new('library')
scene.collection.children.link(col)
items = lib.build_items(col)
sw = lib.build_swatches(col)

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_apply=True, export_extras=True,
                          export_cameras=False, export_lights=False, export_image_format='AUTO')
print('furniture.glb', round(os.path.getsize(OUT) / 1e6, 2), 'MB,', len(items), 'items')

if PREVIEW:
    names = list(items)
    for i, n in enumerate(names):
        items[n].location = ((i % 7) * 2.8 - 8.4, -(i // 7) * 2.8, 0)
    for i, (n, o) in enumerate(sw.items()):
        o.location = (-9 + i * 0.7, 3.5, 0)
    world = bpy.data.worlds.new('w')
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.8, 0.85, 0.9, 1)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(45), 0, math.radians(30))
    scene.collection.objects.link(sun)
    floor = lib.Item('floor')
    floor.box(-12, -10, -0.02, 10, 5, 0, 'finish_marble')
    floor.done()
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    cam.location = (0, -17, 11)
    cam.rotation_euler = (math.radians(58), 0, 0)
    cam.data.lens = 32
    scene.camera = cam
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
    scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
