# Renders the covers from the same board and discs: python3 covers.py reversi|wide-reversi <outdir> [samples]
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Quaternion, Vector
from scene import *
name, dest = sys.argv[1], sys.argv[2]; wide = name.startswith('wide'); random.seed(5)
s = reset(int(sys.argv[3]) if len(sys.argv) > 3 else 64); hdri(TEX + '/warm_bar.hdr', .13)   # a CC0 room from polyhaven.com, shrunk until only its warm glow is left
room = next(i for i in bpy.data.images if i.name.endswith('.hdr')); room.scale(48, 24)
room.pixels = [v * (1, .6, .3, 1)[i % 4] for i, v in enumerate(room.pixels)]
next(n for n in s.world.node_tree.nodes if n.type == 'TEX_ENVIRONMENT').interpolation = 'Cubic'
board(); M = disc_mats()

def put(c, r, light_up, loc=None, turn=None):   # column and row from the far left corner
    o = disc(M); o.location = loc or (c - 3.5 + random.uniform(-.02, .02), 3.5 - r + random.uniform(-.02, .02), HALF)
    o.rotation_quaternion = turn or Quaternion((0, 0, 1), random.uniform(0, 6)) @ Quaternion((1, 0, 0), math.pi if light_up else 0)

def table():
    t = wood('table', 'dark_wood', (.42, .3, .24), .35, .25)
    mesh('table', [(-30, -20, -.55), (30, -20, -.55), (30, 9, -.55), (-30, 9, -.55)], [(0, 1, 2, 3)], [t], uvs=[(0, 0), (6, 0), (6, 3), (0, 3)])

def lamp(x, y, z, r, power):
    m = bpy.data.materials.new('lamp'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value = (1, .42, .1, 1); b.inputs['Emission Strength'].default_value = power; b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, z)); bpy.context.object.data.materials.append(m)

LAYOUT = ['........', '..o..x..', '..xo.xo.', '.oxxo...', '..oo..x.', '.x.x.oo.', '..o..x..', '........']
hero = Vector((1.05, -.5, .92)) if wide else Vector((.5, -.5, .95))   # over the empty square it has just been lifted from
for r, row in enumerate(LAYOUT):
    for c, v in enumerate(row):
        if v != '.' and Vector((c - 3.5 - hero.x, 3.5 - r - hero.y)).length > .8: put(c, r, v == 'o')
put(0, 0, 0, hero, Vector((-.52, -.3, .8)).to_track_quat('-Z', 'Y'))   # the ivory face to the light, the dark half and the brass band behind it
table()
for x, y, z, r, k in [(-12, 24, 2.2, .3, 2.6), (-9.6, 28, 3.3, .22, 1.8), (-6.4, 27, 1.6, .34, 2.2), (-3, 24, 2.9, .24, 2.8), (.4, 29, 1.9, .3, 1.6), (3, 25, 3.2, .26, 2.4), (8.6, 26, 2.1, .34, 2.6), (11.5, 28, 3.2, .24, 1.8)]: lamp(x, y, z, r, k)
light((-5, 5, 5), (0, 0, 0), 1.6, 1000, (1, .7, .4)); light((6, 5, 4), (1, 0, 0), 2, 420, (1, .6, .3)).data.specular_factor = .2; light((-4, -6, 5), (.5, -.5, .6), 3, 150, (1, .86, .7)).data.specular_factor = .15
if wide: c = camera((-1.0, -5.5, 1.75), (-.2, 0, .66), lens=42); size = (1280, 720)
else: c = camera((-.55, -4.3, 2.1), (.36, -.4, .72), lens=68); size = (628, 708)
c.data.dof.use_dof = True; c.data.dof.focus_distance = (hero - c.location).length; c.data.dof.aperture_fstop = .45 if wide else .6
c.data.sensor_fit = 'HORIZONTAL'
out(f'{dest}/{name}.png', *size, film=False)
