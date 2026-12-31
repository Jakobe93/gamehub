# the trail camera, strapped to a trunk. Rendered with a clear background
import bpy,math,random,urllib.request as R,json,os
D='/tmp/'; H={'User-Agent':'Mozilla/5.0 game-night-art'}
g=lambda u:R.urlopen(R.Request(u,headers=H),timeout=60).read()
A='pine_bark'
f=json.loads(g(f'https://api.polyhaven.com/files/{A}'))
T={}
for k,n in (('Diffuse','d'),('nor_gl','n'),('Rough','r'),('Displacement','h')):
    if k in f: u=f[k]['2k']['jpg']['url'] if 'jpg' in f[k]['2k'] else f[k]['2k']['png']['url']; p=D+A+n+u[-4:]; os.path.exists(p) or open(p,'wb').write(g(u)); T[n]=p
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=64; S.cycles.use_denoising=True; S.render.film_transparent=True; S.render.resolution_x=900; S.render.resolution_y=1100; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(.55,.68,.8,1); W.node_tree.nodes['Background'].inputs[1].default_value=.55
def mat(n,c,rough=.5,metal=0,**k):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    for q,v in k.items(): b.inputs[q.replace('_',' ')].default_value=v
    return m
def add(o,m,bev=0,seg=5):
    o.data.materials.append(m)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg; b.limit_method='ANGLE'
    for p in o.data.polygons: p.use_smooth=True
    if bev: o.modifiers.new('w','WEIGHTED_NORMAL')
    return o
def box(x,y,z,sx,sy,sz,m,bev=.05): bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,scale=True); return add(o,m,bev)
def cyl(x,y,z,r,d,m,bev=0,v=48,rot=(math.pi/2,0,0)): bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=d,vertices=v,location=(x,y,z),rotation=rot); return add(bpy.context.object,m,bev,3)
# trunk
bark=mat('bark',(.3,.2,.12),.9); N=bark.node_tree.nodes; L=bark.node_tree.links; b=N['Principled BSDF']; uv=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(3,2.2,1); L.new(uv.outputs['UV'],mp.inputs[0])
def tex(p,cs): i=N.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(p); i.image.colorspace_settings.name=cs; L.new(mp.outputs[0],i.inputs[0]); return i
L.new(tex(T['d'],'sRGB').outputs[0],b.inputs['Base Color']); nm=N.new('ShaderNodeNormalMap'); L.new(tex(T['n'],'Non-Color').outputs[0],nm.inputs['Color']); nm.inputs['Strength'].default_value=1.4; L.new(nm.outputs[0],b.inputs['Normal'])
bpy.ops.mesh.primitive_cylinder_add(radius=.92,depth=5.6,vertices=160,location=(0,.98,0)); tr=bpy.context.object
if 'h' in T:
    s=tr.modifiers.new('s','SUBSURF'); s.subdivision_type='SIMPLE'; s.levels=s.render_levels=0
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.object.mode_set(mode='OBJECT')
add(tr,bark); tr.rotation_euler=(0,.02,.6)
# camouflage: blobs of four colours over each other
cm=mat('camo',(.2,.2,.1),.62); N=cm.node_tree.nodes; L=cm.node_tree.links; b=N['Principled BSDF']; co=N.new('ShaderNodeTexCoord'); last=None
for i,(c,sc,cut) in enumerate((((.115,.12,.055),0,0),((.235,.19,.095),2.3,.53),((.045,.05,.03),3.4,.585),((.42,.37,.25),5.0,.645))):
    if i==0: rgb=N.new('ShaderNodeRGB'); rgb.outputs[0].default_value=(*c,1); last=rgb.outputs[0]; continue
    n=N.new('ShaderNodeTexNoise'); n.noise_dimensions='4D'; n.inputs['W'].default_value=i*7.3; n.inputs['Scale'].default_value=sc; n.inputs['Detail'].default_value=2.4; n.inputs['Distortion'].default_value=.9; L.new(co.outputs['Object'],n.inputs['Vector']); r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=cut; r.color_ramp.elements[1].position=cut+.012; L.new(n.outputs[0],r.inputs[0]); x=N.new('ShaderNodeMix'); x.data_type='RGBA'; L.new(r.outputs[0],x.inputs['Factor']); L.new(last,x.inputs[6]); x.inputs[7].default_value=(*c,1); last=x.outputs[2]
L.new(last,b.inputs['Base Color']); fn=N.new('ShaderNodeTexNoise'); fn.inputs['Scale'].default_value=130; bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; L.new(fn.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
blk=mat('blk',(.018,.018,.02),.38); rub=mat('rub',(.03,.03,.03),.7); strap=mat('strap',(.05,.055,.035),.95); metal=mat('metal',(.6,.58,.52),.32,1); ir=mat('ir',(.10,.012,.016),.12,Coat_Weight=1.0); led=mat('led',(.30,.035,.04),.2); glass=mat('glass',(.012,.014,.03),.03,Coat_Weight=1.0); ringm=mat('ringm',(.10,.10,.11),.25,.8); pir=mat('pir',(.78,.80,.78),.3,Subsurface_Weight=.3); red=mat('red',(.9,.05,.03),.3); red.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=(1,.06,.03,1); red.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=4
box(0,-.30,0,1.42,.62,2.02,cm,.16); box(0,-.02,0,1.52,.16,2.12,rub,.08); box(0,-.36,0,1.45,.06,2.05,rub,.03)   # shell, back, seam
box(0,-.60,.50,1.12,.10,.72,blk,.10); box(0,-.645,.50,1.02,.05,.62,ir,.07)     # flash window
for i in range(9):
    for j in range(5): cyl(-.42+i*.105,-.672,.29+j*.105,.03,.02,led,.006,16)
cyl(0,-.62,-.17,.30,.16,blk,.03); cyl(0,-.70,-.17,.245,.06,ringm,.02); cyl(0,-.725,-.17,.20,.04,blk,.01); bpy.ops.mesh.primitive_uv_sphere_add(radius=.19,location=(0,-.66,-.17),segments=48,ring_count=24); o=bpy.context.object; o.scale=(1,.55,1); add(o,glass)
box(0,-.60,-.66,.62,.10,.34,blk,.08); bpy.ops.mesh.primitive_cylinder_add(radius=.15,depth=.46,vertices=48,location=(0,-.60,-.66),rotation=(0,math.pi/2,0)); add(bpy.context.object,pir,.03,3)
for i in range(7): box(-.18+i*.06,-.752,-.66,.006,.01,.24,rub,0)
cyl(.50,-.62,-.17,.035,.05,red,.01,20); cyl(-.50,-.62,-.17,.035,.05,blk,.01,20)
box(.80,-.30,.25,.10,.24,.42,metal,.03); box(.80,-.30,-.5,.10,.20,.34,metal,.03)   # latches
# strap round the trunk, passing behind the camera
for z in (.62,):
    bpy.ops.mesh.primitive_cylinder_add(radius=.965,depth=.24,vertices=128,location=(0,.98,z-.62+.35),end_fill_type='NOTHING'); o=bpy.context.object; m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.035; add(o,strap)
box(-.84,.36,.35,.13,.07,.34,metal,.03)
def lamp(loc,e,s,c): bpy.ops.object.light_add(type='AREA',location=loc); l=bpy.context.object; l.data.energy=e; l.data.size=s; l.data.color=c; d=(-l.location.x,-l.location.y,-l.location.z); import mathutils; l.rotation_euler=mathutils.Vector(d).to_track_quat('-Z','Y').to_euler()
lamp((-3.6,-4.2,4.2),520,1.6,(1,.93,.82)); lamp((4.5,-3,1),170,2.5,(.7,.85,1)); lamp((1,-5,-2.5),60,3,(1,.9,.8))
import mathutils
bpy.ops.object.camera_add(location=(1.9,-7.4,.9)); c=bpy.context.object; c.data.lens=62; c.rotation_euler=(mathutils.Vector((0,.1,-.02))-c.location).to_track_quat('-Z','Y').to_euler(); S.camera=c
S.render.filepath='/tmp/cam.png'; bpy.ops.render.render(write_still=True); print('done')
tr.hide_render=True
for o in bpy.data.objects:
    if o.type=='MESH' and o.data.materials and o.data.materials[0]==strap: o.hide_render=True
S.render.resolution_x=360; S.render.resolution_y=420; c.data.lens=112; S.render.filepath='/tmp/icon.png'; bpy.ops.render.render(write_still=True)
