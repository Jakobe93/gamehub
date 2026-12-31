# Reversi's board and discs, modelled in Blender (python module bpy 5). One unit is one square of the board.
import bpy, math, os, sys
from mathutils import Vector
TEX = os.environ.get('RV_TEX', '/tmp/rvtex')   # CC0 textures from polyhaven.com: <name>_d.jpg, _n.jpg, _r.jpg
FRAME = .5      # width of the wooden frame
RAD, HALF = .415, .088

def reset(samples=48):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples; s.cycles.adaptive_threshold = .03; s.cycles.use_denoising = True
    s.cycles.max_bounces = 6; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    s.render.image_settings.file_format = 'PNG'
    s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True
    return s

def world(color, strength):
    bg = bpy.context.scene.world.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*color, 1); bg.inputs[1].default_value = strength

def hdri(path, strength, turn=0):
    t = bpy.context.scene.world.node_tree; bg = t.nodes['Background']; bg.inputs[1].default_value = strength
    e = t.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(path)
    m = t.nodes.new('ShaderNodeMapping'); m.inputs['Rotation'].default_value[2] = math.radians(turn); c = t.nodes.new('ShaderNodeTexCoord')
    t.links.new(c.outputs['Generated'], m.inputs[0]); t.links.new(m.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], bg.inputs[0])

def light(loc, target, size, power, color=(1, 1, 1), size_y=None):
    d = bpy.data.lights.new('l', 'AREA'); d.energy = power; d.color = color; d.size = size
    if size_y: d.shape = 'RECTANGLE'; d.size_y = size_y
    o = bpy.data.objects.new('l', d); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o); return o

def camera(loc, target, lens=None, ortho=None):
    d = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', d); o.location = loc
    v = Vector(target) - Vector(loc)
    o.rotation_euler = (0, 0, 0) if abs(v.x) + abs(v.y) < 1e-6 else v.to_track_quat('-Z', 'Y').to_euler()
    if ortho: d.type = 'ORTHO'; d.ortho_scale = ortho
    if lens: d.lens = lens
    bpy.context.collection.objects.link(o); bpy.context.scene.camera = o; return o

def mat(name, color=(.8, .8, .8), rough=.5, metal=0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m

def image(t, name, data=False):
    n = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f'{TEX}/{name}.jpg', check_existing=True)
    if data: n.image.colorspace_settings.name = 'Non-Color'
    return n

def wood(name='rosewood', tex='dark_wood', tint=(.9, .62, .5), rough=.4, coat=.22):
    m = mat(name, rough=rough, Coat_Weight=coat, Coat_Roughness=.2); t = m.node_tree; b = t.nodes['Principled BSDF']
    c = image(t, tex + '_d'); mix = t.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1; mix.inputs[7].default_value = (*tint, 1)
    t.links.new(c.outputs[0], mix.inputs[6]); t.links.new(mix.outputs[2], b.inputs['Base Color'])
    n = image(t, tex + '_n', True); nm = t.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = .35
    t.links.new(n.outputs[0], nm.inputs[1]); t.links.new(nm.outputs[0], b.inputs['Normal'])
    return m

def felt():
    m = mat('felt', rough=.95, Sheen_Weight=.35, Sheen_Roughness=.45); t = m.node_tree; b = t.nodes['Principled BSDF']
    b.inputs['Sheen Tint'].default_value = (.35, .8, .6, 1); b.inputs['Specular IOR Level'].default_value = .15
    co = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.42, .42, .42)
    t.links.new(co.outputs['Object'], mp.inputs[0])
    cl = t.nodes.new('ShaderNodeTexNoise'); cl.inputs['Scale'].default_value = 1.1; cl.inputs['Detail'].default_value = 5
    fi = t.nodes.new('ShaderNodeTexNoise'); fi.inputs['Scale'].default_value = 26; fi.inputs['Detail'].default_value = 8; fi.inputs['Roughness'].default_value = .75
    t.links.new(co.outputs['Object'], cl.inputs[0]); t.links.new(co.outputs['Object'], fi.inputs[0])
    add = t.nodes.new('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = .55
    t.links.new(fi.outputs[0], add.inputs[0]); half = t.nodes.new('ShaderNodeMath'); half.operation = 'MULTIPLY'; half.inputs[1].default_value = .45
    t.links.new(cl.outputs[0], half.inputs[0]); t.links.new(half.outputs[0], add.inputs[2])
    r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[0].color = (.004, .052, .034, 1)
    r.color_ramp.elements[1].position = .7; r.color_ramp.elements[1].color = (.013, .125, .078, 1)
    t.links.new(add.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
    n = image(t, 'caban_n', True); t.links.new(mp.outputs[0], n.inputs[0]); nm = t.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = .9
    t.links.new(n.outputs[0], nm.inputs[1]); t.links.new(nm.outputs[0], b.inputs['Normal'])
    return m

brass = lambda: mat('brass', (.83, .56, .24), .27, 1)

def mesh(name, verts, faces, mats, idx=None, uvs=None, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); o = bpy.data.objects.new(name, me)
    for m in mats: me.materials.append(m)
    if idx: me.polygons.foreach_set('material_index', idx)
    if uvs:
        l = me.uv_layers.new()
        for p in me.polygons:
            for li, vi in zip(p.loop_indices, p.vertices): l.data[li].uv = uvs[vi]
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.update(); bpy.context.collection.objects.link(o); return o

def box(x0, y0, x1, y1, z0, z1, m, bevel=0):
    v = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    o = mesh('box', v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], [m])
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    return o

def board(depth=.55):
    """Felt field from -4 to 4 with its top at z = 0, in a mitred rosewood frame with a brass string let into it."""
    W, F, B = wood(), felt(), brass()
    mesh('field', [(-4.05, -4.05, 0), (4.05, -4.05, 0), (4.05, 4.05, 0), (-4.05, 4.05, 0)], [(0, 1, 2, 3)], [F])
    w = .013
    for k in range(-4, 5):
        if abs(k) == 4: continue
        box(k - w, -4.02, k + w, 4.02, -.01, .008, B); box(-4.02, k - w, 4.02, k + w, -.01, .0085, B)   # a hair higher, so the crossings don't flicker
    for x in (-2, 2):
        for y in (-2, 2):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.075, location=(x, y, 0), segments=32, ring_count=16)
            o = bpy.context.object; o.scale.z = .35; o.data.materials.append(B); bpy.ops.object.shade_smooth()
    # frame profile: (distance out from the field, height); material 1 is the brass string
    e, H = FRAME, .15
    prof = [(-.02, -.02), (-.012, .035), (.012, .062), (.03, .066), (.045, .07), (.075, .105), (.105, .13), (.14, H)]
    prof += [(.205, H + .004), (.209, H - .004), (.212, H + .001), (.243, H + .001), (.246, H - .004), (.25, H + .004)]
    prof += [(e - .1, H), (e - .055, H - .012), (e - .022, H - .04), (e - .005, H - .085), (e, H - .14), (e, -depth)]
    n = len(prof)
    for s in range(4):
        a = s * math.pi / 2; ca, sa = math.cos(a), math.sin(a); v, uv = [], []
        cum = 0
        for i, (d, z) in enumerate(prof):
            if i: cum += math.dist(prof[i], prof[i - 1])
            for sg in (-1, 1):
                x, y = sg * (4 + d), -(4 + d)
                v.append((x * ca - y * sa, x * sa + y * ca, z)); uv.append((x / 5.5 + s * .37, cum / 5.5 + s * .23 + .1))
        f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n - 1)]
        mesh('rail', v, f, [W, B], [1 if i == 10 else 0 for i in range(n - 1)], uv)

def disc_mats():
    black = mat('ebony', (.012, .012, .014), .2, Coat_Weight=.6, Coat_Roughness=.06)
    ivory = mat('ivory', (.9, .76, .52), .3, Coat_Weight=.35, Coat_Roughness=.12, Subsurface_Weight=.12)
    ivory.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value = (.06, .045, .03)
    return [black, brass(), ivory]

def disc(mats, up=0):
    """A turned disc centred on its own middle: dark side up, a brass band round the edge, an engraved rosette on both faces."""
    R, h, N = RAD, HALF, 256
    prof = [(0, h - .022)] + [(r, h - .022) for r in [.012 * k for k in range(1, 21)]]
    prof += [(.252, h - .022), (.258, h - .032), (.27, h - .034), (.276, h - .022), (.29, h - .02), (.308, h - .012), (.324, h - .003), (.34, h), (.362, h - .001)]
    prof += [(R - .05 * (1 - math.sin(t)), h - .05 + .05 * math.cos(t)) for t in [math.pi / 2 * k / 8 for k in range(1, 9)]]
    prof += [(R, .017), (R - .006, .014), (R - .006, 0)]
    def cut(r, th):   # eight petals and the thin line round each
        if not .02 < r < .245: return 0
        w = abs(((th / (math.pi / 4)) % 1) - .5) * 2      # 0 on a petal's axis, 1 between petals
        edge = math.sin(math.pi * min(1, r / .225)) ** .8 * .78 if r < .225 else 0
        d = edge - w
        return .011 * max(0, min(1, d / .22)) if d > 0 else 0
    v, f, idx = [], [], []
    rows = [(r, z, 1) for r, z in prof] + [(r, -z, -1) for r, z in reversed(prof[:-1])]
    for r, z, s in rows:
        for k in range(N):
            th = 2 * math.pi * k / N; v.append((r * math.cos(th), r * math.sin(th), z - s * cut(r, th)))
    for i in range(len(rows) - 1):
        z = (rows[i][1] + rows[i + 1][1]) / 2; m = 1 if abs(z) < .0145 else 0 if z > 0 else 2
        for k in range(N): f.append((i * N + k, (i + 1) * N + k, (i + 1) * N + (k + 1) % N, i * N + (k + 1) % N)); idx.append(m)
    o = mesh('disc', v, f, mats, idx, smooth=True); o.rotation_mode = 'QUATERNION'
    return o

def out(path, w, h, film=True):
    s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = w, h; s.render.film_transparent = film
    s.render.filepath = path; bpy.ops.render.render(write_still=True)
