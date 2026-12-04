"""Run with Blender 5.x:
blender --background --factory-startup --python inspect_render_export.py -- \
  --input ../BarHeadedGoose.glb --level ../../Air-Rights-Build/03-assets/models/Level.glb \
  --bell ../../Air-Rights-Build/03-assets/models/Bell.glb --out .

Imports the supplied GLB without rebuilding it, checks hierarchy/actions/origin,
renders orthographic turnarounds and an optional bell-house close-up, saves
 derivative.blend, and exports a NEW GLB. No image textures are baked.
"""
import argparse, json, math, sys
from pathlib import Path
import bpy
from mathutils import Vector

argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
p=argparse.ArgumentParser()
p.add_argument('--input',required=True)
p.add_argument('--level')
p.add_argument('--bell')
p.add_argument('--out',required=True)
p.add_argument('--skip-render',action='store_true')
a=p.parse_args(argv)
out=Path(a.out).resolve(); out.mkdir(parents=True,exist_ok=True)
source=Path(a.input).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='BLENDER_EEVEE'
scene.render.resolution_x=1200; scene.render.resolution_y=900
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.film_transparent=False
scene.world=bpy.data.worlds.new('Warm paper world')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(0.68,0.65,0.60,1)
scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.8
scene.view_settings.view_transform='AgX'
scene.render.image_settings.color_mode='RGBA'

def import_glb(path):
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(Path(path).resolve()))
    return [o for o in bpy.data.objects if o not in before]

goose_objects=import_glb(source)
root=next(o for o in goose_objects if o.type=='EMPTY' and o.name=='Goose')
env_objects=[]
if a.level: env_objects+=import_glb(a.level)
if a.bell: env_objects+=import_glb(a.bell)
# Keep architecture out of the orthographic character turnaround.
for o in env_objects:
    o.hide_render=True
    o.hide_viewport=True

def descendants(o):
    yield o
    for c in o.children: yield from descendants(c)
goose_all=list(descendants(root))

def set_action(name):
    action=bpy.data.actions.get(name)
    if not action: return False
    for o in goose_all:
        if o.animation_data:
            o.animation_data.action=action if any(s.identifier=='OB'+o.name for s in action.slots) else None
    scene.frame_set(1)
    return True

# Evaluate real transformed geometry rather than object origins alone.
def bounds(objects):
    dg=bpy.context.evaluated_depsgraph_get(); pts=[]
    for o in objects:
        if o.type!='MESH': continue
        e=o.evaluated_get(dg)
        pts += [e.matrix_world @ Vector(c) for c in e.bound_box]
    return pts

set_action('idle'); bpy.context.view_layer.update()
pts=bounds(goose_all)
min_z=min(v.z for v in pts); max_z=max(v.z for v in pts)
min_x=min(v.x for v in pts); max_x=max(v.x for v in pts)
bill_objects=[o for o in goose_all if o.name=='Bill']
bill_max_x=max((o.matrix_world @ Vector(c)).x for o in bill_objects for c in o.bound_box)
actions={}
for name in ('idle','walk','bell'):
    act=bpy.data.actions.get(name)
    actions[name]={'present':bool(act),'frame_range':list(act.frame_range) if act else None,
                   'slot_count':len(act.slots) if act else 0}
    if act: set_action(name)
set_action('idle')

# Ground is a derivative display aid, never exported into the GLB.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.015))
ground=bpy.context.object; ground.name='DisplayGround'
mat=bpy.data.materials.new('Warm gray paper'); mat.diffuse_color=(.68,.65,.60,1); mat.use_nodes=True
bsdf=mat.node_tree.nodes.get('Principled BSDF'); bsdf.inputs['Base Color'].default_value=(.68,.65,.60,1)
ground.data.materials.append(mat)

def area_light(name,loc,energy,size):
    d=bpy.data.lights.new(name,'AREA'); d.energy=energy; d.shape='DISK'; d.size=size
    o=bpy.data.objects.new(name,d); scene.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector((0,0,.7))-o.location).to_track_quat('-Z','Y').to_euler()
area_light('Key',(-3,-4,6),700,5)
area_light('Fill',(4,-2,3),350,4)
area_light('Rim',(1,4,5),600,4)
sun_data=bpy.data.lights.new('Sun','SUN'); sun_data.energy=1.5
sun=bpy.data.objects.new('Sun',sun_data); scene.collection.objects.link(sun); sun.rotation_euler=(.5,-.4,-.5)

def camera(name,loc,target,ortho):
    d=bpy.data.cameras.new(name); d.type='ORTHO'; d.ortho_scale=ortho
    o=bpy.data.objects.new(name,d); scene.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
    return o

def render(cam,filename):
    scene.camera=cam
    scene.render.filepath=str(out/filename)
    bpy.ops.render.render(write_still=True)

set_action('idle')
center=Vector(((min_x+max_x)/2,0,(min_z+max_z)/2))
side=camera('Ortho_Side',(center.x,-6,center.z+.05),center,2.8)
front=camera('Ortho_Front',(6,0,center.z+.05),center,2.8)
rear=camera('Ortho_Rear',(-6,0,center.z+.05),center,2.8)
three_quarter=camera('Ortho_ThreeQuarter',(4,-5,2.6),center,3.0)
if not a.skip_render:
    render(side,'ortho-side.png')
    render(front,'ortho-front.png')
    render(rear,'ortho-rear.png')
    # Action evidence at representative source-animation frames.
    for name in ('idle','walk','bell'):
        set_action(name)
        render(three_quarter,'action-'+name+'.png')

# Bell-house close-up uses the supplied scene snapshots in their original coordinates.
set_action('idle')
if a.level or a.bell:
    for o in env_objects:
        o.hide_render=False
        o.hide_viewport=False
    # Bell.glb is a local asset zeroed at its own origin; place it at the source scene coordinate.
    bell_root=next((o for o in env_objects if o.type=='EMPTY' and o.name.startswith('Bell')),None)
    if bell_root: bell_root.location=(16,-6.75,7.3)
    env_cam=camera('BellHouse_ThreeQuarter',(16.6,-9.2,6.5),(15.9,-6.8,6.0),4.7)
    env_cam.data.type='PERSP'; env_cam.data.lens=18
    # Duplicate the full hierarchy (Object.copy alone does not copy children).
    # glTF (x,y,z) maps to Blender (x,-z,y): route point (16,5,7.2) -> (16,-7.2,5).
    before=set(bpy.data.objects)
    for o in goose_all: o.select_set(True)
    bpy.context.view_layer.objects.active=root
    bpy.ops.object.duplicate_move()
    instance=bpy.context.object
    instance.name='Goose_BellView'
    instance.location=(15.2,-7.2,5); instance.rotation_euler.z=math.pi/2
    bpy.context.view_layer.update()
    from bpy_extras.object_utils import world_to_camera_view
    scene.camera=env_cam
    print('BELL_VIEW_DEBUG',{'camera':tuple(env_cam.location),'instance_children':len(instance.children),'instance_ndc':tuple(world_to_camera_view(scene,env_cam,instance.matrix_world.translation)),'bell_ndc':tuple(world_to_camera_view(scene,env_cam,bell_root.matrix_world.translation)) if bell_root else None},flush=True)
    if not a.skip_render:
        render(env_cam,'bell-house-three-quarter.png')
    for o in list(set(bpy.data.objects)-before): bpy.data.objects.remove(o,do_unlink=True)
else:
    render(three_quarter,'character-three-quarter.png')

set_action('idle')
scene.frame_set(1)
# Preserve the imported hierarchy and all three actions in the editable handoff.
bpy.ops.wm.save_as_mainfile(filepath=str(out/'derivative.blend'))
for o in list(bpy.context.selected_objects): o.select_set(False)
for o in goose_all: o.select_set(True)
bpy.context.view_layer.objects.active=root
bpy.ops.export_scene.gltf(filepath=str(out/'BarHeadedGoose-derivative.glb'),export_format='GLB',
    use_selection=True,export_animations=True,export_animation_mode='ACTIONS',
    export_frame_range=False,export_force_sampling=True,export_yup=True)
report={'blender':bpy.app.version_string,'input':str(source),'root':root.name,
        'objects':len(goose_all),'meshes':sum(o.type=='MESH' for o in goose_all),
        'actions':actions,'foot_min_z':min_z,'foot_origin_error':abs(min_z),
        'body_min_x':min_x,'bill_max_x':bill_max_x,'bill_axis':'+X in glTF; +X in Blender after Y-up conversion',
        'environmentImported':bool(env_objects),'rendered':not a.skip_render,
        'fpsClaim':'None. Source GLB has no verified fps metadata; frame ranges are Blender import scene values only.'}
(out/'inspection.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print('INSPECTION_REPORT',json.dumps(report))
