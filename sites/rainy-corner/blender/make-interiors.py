"""Meter-scale authored interiors. Run with the Blender application binary."""
import bpy, json, math, sys, argparse
from pathlib import Path
from mathutils import Vector

ROOT_DIR=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT_DIR/'blender'))
from interior_craft import Craft,build_furniture,decorate
parser=argparse.ArgumentParser()
parser.add_argument('--stage',choices=['gray','detail','materials','final'],default='gray')
parser.add_argument('--render',action='store_true')
parser.add_argument('--rooms',default='mart,coffee,diner,bar,room')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
LAYOUT=json.loads((ROOT_DIR/'blender/interior-layout.json').read_text())
OUT=ROOT_DIR/'Blender工程'; OUT.mkdir(exist_ok=True)
ASSETS=ROOT_DIR/'assets/interiors'; ASSETS.mkdir(parents=True,exist_ok=True)
PREVIEW=ROOT_DIR/'验收/室内精修'; PREVIEW.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.context.scene.unit_settings.system='METRIC'; bpy.context.scene.unit_settings.scale_length=1

def coord(p): return (p[0],-p[2],p[1])
def material(name,color,rough=.7,metal=0):
    m=bpy.data.materials.new(name); bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
    m.diffuse_color=(*color,1);return m

GRAY=material('Gray furniture',(.38,.40,.39)); WALL=material('Gray shell',(.64,.65,.62)); DARK=material('Gray metal',(.16,.19,.18))
parent=None
def empty(name,p=(0,0,0),rot=0,owner=None):
    o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.parent=owner;o.location=coord(p);o.rotation_euler.z=rot;return o

def box(name,s,p,m=GRAY,bevel=.015,owner=None):
    return Craft(owner or parent,m).box(name,s,p,'plaster',bevel)

def apply_surface(o,surface):o['surface']=surface;return o

def shell(room):
    global parent
    i=room['id']
    def slab(name,y,h):
        if i!='mart':return box(name,(5.58,h,5.58),(0,y,0),WALL,0)
        points=[(-2.79,-2.79),(2.79,-2.79),(2.79,.9),(.9,2.79),(-2.79,2.79)]
        verts=[coord((x,yy,z)) for yy in [y-h/2,y+h/2] for x,z in points];n=len(points)
        faces=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(j,j+n,(j+1)%n+n,(j+1)%n) for j in range(n)]
        data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update()
        o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);o.parent=parent;data.materials.append(WALL);return o
    apply_surface(slab('Floor slab',.045,.07),'terrazzo' if i in ['mart','diner'] else 'floor')
    apply_surface(box('Back plaster lining',(5.58,3.36,.025),(0,1.78,-2.79),WALL,0),'plaster')
    if i!='room':box('Left plaster lining',(.025,3.36,5.58),(-2.79,1.78,0),WALL,0)
    else:
        for y,h in [(.52,.83),(3.08,.72)]:box('Left wall below or above original windows',(.025,h,5.58),(-2.79,y,0),WALL,0)
        for z,d in [(-2.62,.33),(0,1.65),(2.62,.33)]:box('Original window pier',(.025,1.84,d),(-2.79,1.78,z),WALL,0)
    if i!='mart':box('Right plaster lining',(.025,3.36,5.58),(2.79,1.78,0),WALL,0)
    ceiling=slab('Ceiling lining',3.465,.026);ceiling['ceiling']=True
    # Reference-only window/door construction is excluded from the web GLB.
    if i!='mart':
        o=box('Context facade header',(5.58,.58,.2),(0,3.2,2.93),WALL,0);o['context']=True
        for x in [-2.76,.65,2.68]:
            o=box('Context facade pier',(.15,3.4,.12),(x,1.78,2.93),DARK,0);o['context']=True
        for y in [.12,2.91]:
            o=box('Context storefront rail',(5.6,.07,.10),(0,y,2.93),DARK,0);o['context']=True

def gray_furniture(room):
    for item in room['objects']:
        p=list(item['p']);s=item['s'];kind=item['type']
        if kind in ['sofa','chair','stool','coffee_table','bookcase','bench','dining_table','record_cabinet','desk','floor_lamp','bottle_wall']:p[1]+=s[1]/2
        o=box(item['name'],s,p,GRAY,.025);o.rotation_euler.z=item.get('rot',0)

rooms=[]
for index,room in enumerate(LAYOUT['rooms']):
    print('BUILDING',args.stage,room['id'],flush=True)
    parent=empty('interior-'+room['id'],(index*9,0,0));rooms.append(parent)
    shell(room)
    if args.stage=='gray':gray_furniture(room)
    else:
        for o in parent.children:
            if 'surface' not in o:o['surface']='plaster'
        for item in room['objects']:build_furniture(parent,item,room,GRAY)
        decorate(parent,room,GRAY)
    print('ROOM_READY',room['id'],len(parent.children_recursive),flush=True)

scene=bpy.context.scene
scene.render.engine='BLENDER_EEVEE';scene.eevee.taa_render_samples=32
scene.render.resolution_x=1000;scene.render.resolution_y=720;scene.render.resolution_percentage=100
scene.world.color=(.2,.2,.2)
world=bpy.data.worlds.new('Neutral gray-model environment');world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.62,.67,.68,1);world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.45;scene.world=world

def area(name,p,power,size,target):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size
    o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=coord(p);o.rotation_euler=(Vector(coord(target))-o.location).to_track_quat('-Z','Y').to_euler();return o
def camera(name,p,target,lens=20):
    d=bpy.data.cameras.new(name);d.lens=lens;d.clip_start=.03;d.clip_end=150
    o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=coord(p);o.rotation_euler=(Vector(coord(target))-o.location).to_track_quat('-Z','Y').to_euler();return o

for index,room in enumerate(LAYOUT['rooms']):
    offset=index*9
    area('Window softbox '+room['id'],(offset-1,2.5,3.8),350,3,(offset,1,-1))
    area('Gray inspection fill '+room['id'],(offset+1.5,2.8,1),70,2,(offset-1,1,-1))
    p=list(room['spawn']);p[0]+=offset;t=list(room['look']);t[0]+=offset
    room['camera']=camera('Camera '+room['id'],p,t)

scene.camera=LAYOUT['rooms'][1]['camera']
stage_file={'gray':'01-gray.blend','detail':'02-detail.blend','materials':'03-materials.blend','final':'04-final.blend'}[args.stage]
if args.stage in ['materials','final']:
    from interior_surfaces import apply_materials
    apply_materials(rooms,ASSETS/'textures')
if args.stage=='final':
    world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.54,.51,.43,1)
    world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.15
    for o in bpy.data.objects:
        if o.type=='LIGHT':
            o.data.color=(1,.88,.70)
            if o.name.startswith('Window'):o.data.energy=500;o.data.size=1.25
            else:o.data.energy=22
    # The studio's original side windows supply its main cross-light.
    area('Studio side daylight',(33.0,3.15,.7),430,1.25,(35.6,.65,-.2))
    sun_data=bpy.data.lights.new('Soft daylight through the blinds','SUN');sun_data.energy=1.65;sun_data.angle=.02;sun_data.color=(1,.90,.76)
    sun=bpy.data.objects.new('Soft daylight through the blinds',sun_data);bpy.context.collection.objects.link(sun);sun.rotation_euler=Vector(coord((-.24,-.68,-1))).to_track_quat('-Z','Y').to_euler()
    scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=True
    scene.render.resolution_x=1200;scene.render.resolution_y=864
if args.stage in ['materials','final']:
    for im in bpy.data.images:
        if im.filepath:im.pack()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/stage_file))
if args.render:
    for room in LAYOUT['rooms']:
        if room['id'] not in args.rooms.split(','):continue
        scene.camera=room['camera'];scene.render.filepath=str(PREVIEW/f'{stage_file[:2]}-{args.stage}-{room["id"]}.png');bpy.ops.render.render(write_still=True)
    if args.stage=='gray':
        for o in bpy.data.objects:
            if o.get('ceiling'):o.hide_render=True
        scene.camera=camera('Gray plan', (18,33,6),(18,0,0),34);scene.camera.data.type='ORTHO';scene.camera.data.ortho_scale=44
        scene.render.resolution_x=1800;scene.render.resolution_y=650;scene.render.filepath=str(PREVIEW/'01-gray-plan.png');bpy.ops.render.render(write_still=True)

for o in bpy.context.selected_objects:o.select_set(False)
for r in rooms:
    r.select_set(True)
    for o in r.children_recursive:
        if not o.get('context'):o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(ASSETS/'interiors.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_cameras=False,export_lights=False,export_extras=True)
print('STAGE_SAVED',str(OUT/stage_file))
