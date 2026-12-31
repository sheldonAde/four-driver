"""Rongwan art kit. Unit metres. Blender points +Y forward, glTF points -Z."""
import bpy, bmesh, sys, math, json, os
from math import pi,sin,cos,sqrt,radians as rad
from mathutils import Vector as V, Matrix as M, Quaternion, Euler
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'client'/'public'/'models'
EDIT=ROOT/'art'/'blender'
PRE=ROOT/'art'/'previews'
ARGS=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
WORK=Path(ARGS[0]).resolve() if ARGS else ROOT/'art'/'decoded'
for p in (OUT, EDIT, PRE):p.mkdir(exist_ok=True,parents=True)
colors={
'Cream':'fff0ce','Pearl':'fff9e7','Apricot':'d8af7b','Tan':'bd9465','Leaf':'08796c',
'Mint':'46ddaf','Turquoise':'129e99','Blue':'3272c4','Sleeve':'386bba','Cuff':'81b5e4',
'Pants':'334771','Denim':'253457','Shadow':'201f2a','Ink':'192030','Vinyl':'363c4f','Graphite':'252a38',
'Rubber':'1b1b25','Tyre':'222432','Band':'303548','Dash':'42475a','Mat':'242832','Fabric':'565768',
'Chrome':'dedfcf','Silver':'9ca7af','Steel':'798190','Gunmetal':'505567','Black':'10111a',
'Red':'eb4230','Brake':'c12426','Lens':'ffb62e','Amber':'ffaa1c','Yellow':'ffcb34','Ivory':'ffeab8',
'Glass':'7cb0ba','GlassBack':'547687','Seat':'42617a','Piping':'99bacb',
'Skin':'ed9a62','SkinWarm':'f9a76b','Flushed':'e07a52','Hair':'30232a','Cheek':'e7815f',
'Chest':'5187d4','Cap':'1969af','Tongue':'f88170','Boot':'265282','Stitch':'86624a',
'Sky':'a1d9ed','Earth':'86a491','Clay':'dca976','Floor':'94bcca',
'TealDark':'195d63','Light':'fff7d1','Rose':'f8a49a','Brick':'9c4933'
}
cache={}
def lin(h):
    a=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in a)+(1.,)
def mat(key):
    if isinstance(key,bpy.types.Material):return key
    if key in cache:return cache[key]
    m=bpy.data.materials.new(key)
    c=lin(colors.get(key,key))
    m.diffuse_color=c
    m.use_nodes=True
    metal=.62 if key in ('Chrome','Steel','Silver','Gunmetal') else 0.
    rough=.32 if key in ('Chrome','Glass','Pearl','Light') else (.48 if metal else .76)
    m.metallic=metal;m.roughness=rough
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=c
    bs.inputs['Metallic'].default_value=metal
    bs.inputs['Roughness'].default_value=rough
    if key in ('Glass','GlassBack'):
        bs.inputs['Alpha'].default_value=.28
        m.diffuse_color=(*c[:3],.28)
        if hasattr(m,'surface_render_method'):m.surface_render_method='BLENDED'
    cache[key]=m
    return m
def init():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    cache.clear()
    bpy.context.scene.unit_settings.system='METRIC'
    bpy.context.scene.unit_settings.scale_length=1.
def transform(o,p=(0,0,0),rot=None,parent=None,k=None):
    if parent is not None:o.parent=parent
    o.location=p
    if rot is not None:
        if isinstance(rot,Quaternion):o.rotation_euler=rot.to_euler()
        else:o.rotation_euler=rot
    if k is not None:o.data.materials.append(mat(k))
    return o
def node(name,p=(0,0,0),rot=None,parent=None):
    o=bpy.data.objects.new(name,None)
    o.empty_display_type='PLAIN_AXES'
    o.empty_display_size=.045
    bpy.context.scene.collection.objects.link(o)
    return transform(o,p,rot,parent)
def mesh(name,vs,fs,k,parent=None,p=(0,0,0),rot=None,smooth=False):
    me=bpy.data.meshes.new(name)
    me.from_pydata(vs,[],fs)
    me.update()
    o=bpy.data.objects.new(name,me)
    bpy.context.scene.collection.objects.link(o)
    transform(o,p,rot,parent,k)
    if smooth:
        for f in me.polygons:f.use_smooth=True
    return o
def normals(o,auto=False):
    bm=bmesh.new();bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    if auto:
        for e in bm.edges:
            if e.is_manifold:e.smooth=e.calc_face_angle(0)<rad(43)
        for f in bm.faces:f.smooth=True
    bm.to_mesh(o.data);bm.free()
    return o
def bevel(o,r,n=2):
    if not r:return o
    b=o.modifiers.new('Soft edges','BEVEL')
    b.width=r;b.segments=n;b.limit_method='ANGLE';b.angle_limit=rad(28);b.harden_normals=True
    for f in o.data.polygons:f.use_smooth=True
    w=o.modifiers.new('Face normals','WEIGHTED_NORMAL')
    w.keep_sharp=True;w.weight=50
    return o
def box(name,k,p,d,r=0,rot=None,g=None,n=2):
    x,y,z=[a/2 for a in d]
    v=[(x*i,y*j,z*l) for l in (-1,1) for j in (-1,1) for i in (-1,1)]
    f=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(3,2,6,7),(2,0,4,6),(1,3,7,5)]
    return bevel(mesh(name,v,f,k,g,p,rot),r,n)
def loft(name,k,rings,n=16,g=None,p=(0,0,0),rot=None,smooth=True,cap=True):
    # x,y,z/radius-x/radius-y
    vs=[(x+rx*cos(i*2*pi/n),y+ry*sin(i*2*pi/n),z) for (x,y,z,rx,ry) in rings for i in range(n)]
    fs=[]
    for j in range(len(rings)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            fs.append((a,b,b+n,a+n))
    if cap:
        fs.append(tuple(reversed(range(n))))
        fs.append(tuple(range(len(vs)-n,len(vs))))
    return mesh(name,vs,fs,k,g,p,rot,smooth)
def cyl(name,k,p,r,h,rot=None,g=None,n=24,b=0,r2=None):
    end=r if r2 is None else r2
    o=loft(name,k,[(0,0,-h/2,r,r),(0,0,h/2,end,end)],n,g,p,rot,True)
    for f in list(o.data.polygons)[-2:]:f.use_smooth=False
    return bevel(o,b)
def ball(name,k,p,d,g=None,rot=None,n=16,m=10):
    h=[pi*(i/m-.5) for i in range(m+1)]
    return loft(name,k,[(0,0,sin(t)*d[2],max(.00001,cos(t)*d[0]),max(.00001,cos(t)*d[1])) for t in h],n,g,p,rot)
def bar(name,k,a,b,r,g=None,n=16,rb=None,edge=0):
    v=V(b)-V(a)
    return cyl(name,k,(V(a)+V(b))*.5,r,v.length,v.to_track_quat('Z','Y'),g,n,edge,rb)
def tube(name,k,pts,r,g=None,n=10,loop=False):
    rings=[];faces=[];last=None
    cnt=len(pts)
    for j,pt in enumerate(pts):
        d=(V(pts[(j+1)%cnt if loop else min(cnt-1,j+1)])-V(pts[(j-1)%cnt if loop else max(0,j-1)])).normalized()
        if last is None: last=V((0,0,1)) if abs(d.z)<.95 else V((0,1,0))
        x=d.cross(last).normalized()
        y=x.cross(d).normalized()
        last=y
        rr=r[j] if isinstance(r,(tuple,list)) else r
        rings.extend([V(pt)+rr*(x*cos(2*pi*i/n)+y*sin(2*pi*i/n)) for i in range(n)])
    for j in range(cnt if loop else cnt-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            faces.append((a,(a+n)%(n*cnt),(b+n)%(n*cnt),b))
    if not loop:faces.extend([tuple(range(n)),tuple(reversed(range(len(rings)-n,len(rings))))])
    return mesh(name,rings,faces,k,g,smooth=True)
def ring(name,k,p,r,w,g=None,rot=None,n=56,m=10,a=0,b=2*pi):
    closed=(b-a)>2*pi-.001
    o=tube(name,k,[(r*cos(a+(b-a)*i/n),r*sin(a+(b-a)*i/n),0) for i in range(n+int(not closed))],w,g,m,closed)
    return transform(o,p,rot,g)
def prism(name,k,xy,z,h,g=None,r=0):
    n=len(xy)
    vs=[(x,y,z+d) for d in (-h/2,h/2) for x,y in xy]
    fs=[list(range(n)),list(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,n+i) for i in range(n)]
    return bevel(normals(mesh(name,vs,fs,k,g)),r)
def activate(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True);bpy.context.view_layer.objects.active=o
def flatten(o):
    activate(o)
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
def import_raw(file):
    src=WORK/(file+'.glb')
    if not src.exists():raise FileNotFoundError('Decode Meshopt GLB first: '+str(src))
    bpy.ops.import_scene.gltf(filepath=str(src))
    objs=list(bpy.context.selected_objects)
    table={}
    for o in objs:
        if o.type=='MESH':
            v=[o.matrix_world@i.co for i in o.data.vertices]
            fs=[tuple(p.vertices) for p in o.data.polygons]
            table[int(o.name.split('_')[-1])]=(v,fs)
    for o in objs:bpy.data.objects.remove(o,do_unlink=True)
    return table
def source(src,i,name,k,mapper,g,ratio=.25,cut=None):
    vs,fs=src[i]
    o=mesh(name,list(map(mapper,vs)),fs,k,g,smooth=True)
    bm=bmesh.new();bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00013)
    if cut is not None:
        z,above=cut
        bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),
          dist=.0001,plane_co=(0,0,z),plane_no=(0,0,1),clear_inner=above,clear_outer=not above)
        holes=[e for e in bm.edges if e.is_boundary and all(abs(v.co.z-z)<.00025 for v in e.verts)]
        if holes:bmesh.ops.holes_fill(bm,edges=holes,sides=0)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(o.data);bm.free()
    if ratio<1:
        dec=o.modifiers.new('Game topology','DECIMATE')
        dec.ratio=ratio;dec.use_collapse_triangulate=True
    o['tripo_part']=i
    return o
def save(name,objects=None):
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    if objects is not None:
        for ob in objects:ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',
        use_selection=objects is not None,export_apply=True,export_yup=True,export_cameras=False,
        export_lights=False,export_extras=True,export_animations=False,export_tangents=False)
def blend(name):
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.shading.color_type='MATERIAL'
            area.spaces.active.region_3d.view_distance=3.5
            area.spaces.active.region_3d.view_location=(0,0,.85)
            area.spaces.active.overlay.show_extras=False
    # Factory-startup's Shading browser otherwise persists the system Documents
    # directory even when a file has only procedural materials.
    for ui in bpy.data.screens:
        for area in ui.areas:
            for space in area.spaces:
                if space.type=='FILE_BROWSER' and space.params:
                    # Blender stores this as a fixed-length path, including the
                    # previous bytes beyond the new string terminator.
                    space.params.directory=b'/'*320
                    space.params.directory=b'//'
    bpy.context.scene.render.filepath='/'*320
    bpy.context.scene.render.filepath='//../previews/'+name+'.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/(name+'.blend')),compress=True)
def env():
    s=bpy.context.scene
    w=s.world=bpy.data.worlds.new('Daylight')
    w.color=(.51,.71,.88)
    w.use_nodes=True
    bg=w.node_tree.nodes['Background']
    bg.inputs[0].default_value=(.54,.75,.99,1)
    bg.inputs[1].default_value=.94
    s.view_settings.view_transform='Standard'
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG'
    sun=bpy.data.lights.new('Sun','SUN')
    sun.energy=2.1;sun.angle=rad(9);sun.color=(1,.86,.68)
    ob=bpy.data.objects.new('Sun',sun);s.collection.objects.link(ob);ob.rotation_euler=(rad(38),rad(-34),rad(20))
    for p,watt,size in [((-2,4,5),370,5),((3,-4,2.8),240,4)]:
        l=bpy.data.lights.new('Softbox','AREA');l.energy=watt;l.shape='DISK';l.size=size
        ob=bpy.data.objects.new('Softbox',l);s.collection.objects.link(ob)
        ob.location=p;ob.rotation_euler=(V((0,0,.85))-V(p)).to_track_quat('-Z','Y').to_euler()
def camera(name,p,target,lens=46,ortho=0,rotation=None):
    cam=bpy.data.cameras.new(name)
    ob=bpy.data.objects.new(name,cam);bpy.context.scene.collection.objects.link(ob)
    ob.location=p;ob.rotation_euler=rotation or (V(target)-V(p)).to_track_quat('-Z','Y').to_euler()
    cam.lens=lens;cam.clip_start=.01
    if ortho:cam.type='ORTHO';cam.ortho_scale=ortho
    bpy.context.scene.camera=ob
    return ob
def render(name,w=1280,h=800,fast=False):
    s=bpy.context.scene
    if fast:
        s.render.engine='BLENDER_WORKBENCH'
        d=s.display.shading;d.color_type='MATERIAL';d.light='STUDIO';d.show_cavity=True
        d.show_shadows=True;d.cavity_type='BOTH';d.background_type='WORLD'
    else:
        s.render.engine='CYCLES'
        s.cycles.samples=6
        s.cycles.max_bounces=3
        s.cycles.use_denoising=True
        s.cycles.device='CPU'
    s.render.resolution_x=w;s.render.resolution_y=h
    s.render.filepath=str(PRE/(name+'.png'))
    bpy.ops.render.render(write_still=True)
