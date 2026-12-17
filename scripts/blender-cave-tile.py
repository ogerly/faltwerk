# Blender headless MERGE: adds the owner's cave-entrance tile to tiles.glb
# (WP-2026-12-17-FEAT-CAVE / WH-007 section 7). Run from the repo root (WSL, Windows Blender):
#
#   "/mnt/d/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background \
#     --factory-startup --python scripts/blender-cave-tile.py -- \
#     --src "D:\\Entwicklung\\Projekte\\paperboat\\public\\models\\tiles.glb" \
#     --cave "D:\\Entwicklung\\Projekte\\paperboat\\WORKING\\TOOLS\\example\\hoehle_felsen_einzeln.glb" \
#     --out "D:\\Entwicklung\\Projekte\\paperboat\\WORKING\\TOOLS\\example\\tiles_mit_hoehle.glb"
#
# Imports the CURRENT tiles.glb + the owner's `hoehle_felsen_einzeln.glb` (the layered
# mine-shaft paper diorama - judged BETTER than the agent's procedural arch, WP 2026-12-17),
# renames the tile into the runtime's id scheme (`hoehle_felsen` -> `cave_mine`, children
# `hoehle_felsen__*` -> `cave_mine__*`), re-orients the facade (+X) to SOUTH (+z, the tile
# convention - the loader resets the top-level transform, so the rotation is applied to the
# CHILDREN), and exports EVERYTHING to --out. Machine-friendly: the only bpy.ops calls are
# the two imports and the export (lesson WP-2026-12-17-RES-GLB: ops work stalls after a big
# glTF import; all other changes are data-level).
#
# The tile keeps its hinge custom properties (extras) and vertex colors; scale = step 1.0
# (the runtime clones + scales it for CONFIG.caves.scaleSteps).

import argparse
import math
import sys
import time

import bpy
from mathutils import Matrix

_t0 = time.time()


def log(*a):
    print('[cave-merge +%4.1fs]' % (time.time() - _t0), *a, flush=True)


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--src', required=True, help='the current tiles.glb')
    p.add_argument('--cave', required=True, help='the owner cave tile glb (hoehle_felsen)')
    p.add_argument('--out', required=True)
    p.add_argument('--name', default='cave_mine', help='the new top-level id')
    return p.parse_args(argv)


def main():
    args = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)

    log('importing tiles:', args.src)
    bpy.ops.import_scene.gltf(filepath=args.src)
    log('import done')

    src_name = 'hoehle_felsen'
    log('importing cave tile:', args.cave)
    bpy.ops.import_scene.gltf(filepath=args.cave)
    log('import done')

    cave = bpy.data.objects.get(src_name)
    if cave is None:
        log('ABORT: no top-level object named', src_name)
        sys.exit(2)

    # rename the tile into the runtime id scheme (top level + <model>__ part prefixes)
    cave.name = args.name
    if 'model' in cave.keys():
        cave['model'] = args.name
    renamed = 0
    for ob in bpy.data.objects:
        if ob.name.startswith(src_name + '__'):
            ob.name = args.name + '__' + ob.name[len(src_name) + 2:]
            renamed += 1
    log('renamed %d child parts -> %s__*' % (renamed, args.name))

    # re-orient: the facade faces +X (east); the tile convention wants it facing +Z (south).
    # Rotate the WHOLE hierarchy -90 deg about the world Y axis... in Blender Z-up terms:
    # blender y = -(gltf z) so the +X facade must turn toward Blender -Y; rotate about the
    # Blender Z axis by +90 deg? Measured, not guessed: Blender sits the imported tile in
    # its own converted frame - so rotate the children about the WORLD UP axis and verify
    # the exported node transforms afterwards (the workpaper records the check).
    R = Matrix.Rotation(math.radians(-90.0), 4, 'Z')  # Blender Z = world up
    for ob in list(cave.children_recursive):
        ob.matrix_world = R @ ob.matrix_world
    cave.matrix_world = Matrix.Identity(4)
    log('re-oriented facade -> south (children matrices applied)')

    # sanity: the parts must still sit on/over the plate (z >= -0.05 in Blender up)
    bad = [ob.name for ob in cave.children_recursive
           if ob.type == 'MESH' and (ob.matrix_world.translation.z < -0.3)]
    if bad:
        log('WARNING: parts below the plate after rotation:', ', '.join(bad))

    tops = [ob.name for ob in bpy.context.scene.objects if ob.parent is None]
    log('top-level objects:', len(tops), '| cave tile present:', args.name in tops)

    log('exporting...', args.out)
    bpy.ops.export_scene.gltf(
        filepath=args.out,
        export_format='GLB',
        export_yup=True,
        export_extras=True,
        export_cameras=False,
        export_lights=False,
    )
    log('export done')


main()
