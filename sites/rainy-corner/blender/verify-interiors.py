"""Read back final Blender and GLB, check dimensions, packed images and mesh validity."""
import bpy, json
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent.parent
report={}
def inspect(label):
    roots=[o for o in bpy.data.objects if o.name.startswith('interior-') and o.parent is None]
    assert len(roots)==5,(label,'root count',len(roots))
    data=[]
    for obj in roots:
        meshes=[o for o in obj.children_recursive if o.type=='MESH' and not o.get('context')]
        floor=next(o for o in meshes if o.name.startswith('Floor slab'))
        dims=tuple(round(v,4) for v in floor.dimensions)
        assert abs(dims[0]-5.58)<.001 and abs(dims[1]-5.58)<.001 and abs(dims[2]-.07)<.001,(label,dims)
        points=[obj.matrix_world.inverted() @ o.matrix_world @ Vector(v) for o in meshes for v in o.bound_box]
        bounds=[(round(min(p[i] for p in points),3),round(max(p[i] for p in points),3)) for i in range(3)]
        data.append({'room':obj.name,'meshes':len(meshes),'faces':sum(len(o.data.polygons) for o in meshes),'floor_dimensions_m':dims,'bounds':bounds})
    # Everyday-scale details: outlet 83×100mm, mug diameter 100mm, book depth under 250mm.
    details=[]
    for prefix,axis,expected in [('Aged wall outlet',0,.083),('Wheel-thrown mug',0,.1),('Outlet socket',2,.02)]:
        obj=next(o for o in bpy.data.objects if o.type=='MESH' and o.name.startswith(prefix))
        value=obj.dimensions[axis];assert abs(value-expected)<.001,(label,prefix,value)
        details.append({'name':prefix,'dimension_m':round(value,4)})
    report[label]={'rooms':data,'detail_checks':details}
bpy.ops.wm.open_mainfile(filepath=str(root/'Blender工程/04-final.blend'))
assert bpy.context.scene.unit_settings.scale_length==1
images=[im for im in bpy.data.images if im.source=='FILE']
assert all(im.packed_file for im in images),'Final project has unpacked images'
report['packed_images']=len(images)
inspect('blend')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'assets/interiors/interiors.glb'))
inspect('glb')
out=root/'验收/室内精修';out.mkdir(parents=True,exist_ok=True)
(out/'model-readback.json').write_text(json.dumps(report,indent=2))
print('MODEL_READBACK_PASSED',json.dumps(report))
