# Renders the board from straight above and the sheet of a disc turning over: python3 pieces.py board|disc <outdir> [frame ...]
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Quaternion
from scene import *
what, dest = sys.argv[1], sys.argv[2]
TILT, CELL, FRAMES, PX = math.radians(15), 1.6, 13, 232   # each frame shows CELL squares, so the shadow has room

def lights():
    world((.75, .85, 1), .22)
    light((-4.5, 5.5, 8), (0, 0, 0), 3.2, 900, (1, .93, .82))
    light((5, -3, 7), (0, 0, 0), 5, 160, (.75, .86, 1))

if what == 'board':
    reset(56); lights(); board()
    bpy.data.lights[0].energy = 1250; bpy.data.lights[0].size = 4; bpy.data.lights[0].specular_factor = .45; bpy.data.lights[1].specular_factor = .3
    camera((0, 0, 20), (0, 0, 0), ortho=8 + 2 * FRAME); out(f'{dest}/board.png', 1296, 1296)
else:
    s = reset(72); lights()
    bpy.ops.mesh.primitive_plane_add(size=12); bpy.context.object.is_shadow_catcher = True
    o = disc(disc_mats()); D = 9
    c = camera((0, -math.sin(TILT) * D, math.cos(TILT) * D), (0, 0, 0)); c.data.sensor_width = 36; c.data.lens = 36 * D / CELL
    light((-1.6, 5.2, 7), (0, 0, .1), 2.6, 120, (1, .97, .9))
    for k in [int(a) for a in sys.argv[3:]] or range(FRAMES):
        a = math.pi * k / (FRAMES - 1); lift = math.sin(a)
        o.rotation_quaternion = Quaternion((1, -.28, 0), -a); o.location = (0, -.03, HALF + lift * .26)
        out(f'{dest}/d{k:02}.png', PX, round(PX * math.cos(TILT)))   # squeezed upright by the tilt; pack.py stretches it back
