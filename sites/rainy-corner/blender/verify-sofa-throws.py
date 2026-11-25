"""Check the evaluated, thickened throws against every solid sofa component.

Run on a saved .blend, or use -- --generate for an isolated geometry check.
Optional --render produces three gray-model close-ups of the studio sofa.
"""
import argparse, json, math, sys
from pathlib import Path
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT/'blender'))
parser=argparse.ArgumentParser()
parser.add_argument('--generate',action='store_true')
parser.add_argument('--glb',action='store_true')
parser.add_argument('--render',action='store_true')
parser.add_argument('--report',default='sofa-throw-clearance.json')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
if args.render and not args.generate:parser.error('--render requires --generate')
if args.glb:
    if args.generate:parser.error('Choose --glb or --generate')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets/interiors/interiors.glb'))

if args.generate:
    from interior_craft import Craft,sofa,xyz
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    gray=bpy.data.materials.new('Sofa inspection gray')
    gray.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.3,.33,.34,1)
    for index,room in enumerate(json.loads((ROOT/'blender/interior-layout.json').read_text())['rooms']):
        for item in room['objects']:
            if item['type']!='sofa':continue
            group=Craft(None,gray).group(item['name'],(index*4,0,0))
            sofa(group,*item['s'],'leather')
    fabric=bpy.data.materials.new('Throw inspection white')
    fabric.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.8,.8,.75,1)
    for o in bpy.data.objects:
        if o.name.startswith('Naturally draped linen throw'):
            o.data.materials.clear();o.data.materials.append(fabric)

bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get()
def geometry(obj,space):
    evaluated=obj.evaluated_get(deps);mesh=evaluated.to_mesh();mesh.calc_loop_triangles()
    matrix=space.inverted() @ obj.matrix_world
    vertices=[matrix @ v.co for v in mesh.vertices]
    triangles=[tuple(t.vertices) for t in mesh.loop_triangles]
    evaluated.to_mesh_clear()
    # Some legacy closed piping tubes have reversed winding. Normalize the
    # test copy before using signed distance; overlap checks are unchanged.
    volume=sum(vertices[a].dot(vertices[b].cross(vertices[c])) for a,b,c in triangles)
    if volume<0:triangles=[(a,c,b) for a,b,c in triangles]
    return vertices,triangles,BVHTree.FromPolygons(vertices,triangles,all_triangles=True)

results=[]
for throw in [o for o in bpy.data.objects if o.name.startswith('Naturally draped linen throw')]:
    sofa=throw.parent
    vertices,triangles,cloth=geometry(throw,sofa.matrix_world)
    # Include both solidified skins and all triangle centroids, not just cage vertices.
    samples=vertices+[sum((vertices[i] for i in tri),Vector())/3 for tri in triangles]
    minimum=math.inf;intersections=[];inside=[]
    for part in sofa.children_recursive:
        if part.type!='MESH' or part==throw:continue
        _,_,solid=geometry(part,sofa.matrix_world)
        overlaps=cloth.overlap(solid)
        if overlaps:intersections.append({'part':part.name,'trianglePairs':len(overlaps)})
        count=0;examples=[]
        for p in samples:
            closest,normal,_,distance=solid.find_nearest(p)
            minimum=min(minimum,distance)
            if (p-closest).dot(normal)<-.0001:
                count+=1
                if len(examples)<3:examples.append([round(v,5) for v in (p.x,p.z,-p.y)])
        if count:inside.append({'part':part.name,'samples':count,'examples_xyz':examples})
    results.append({'sofa':sofa.name,'samples':len(samples),'minimumClearance_mm':round(minimum*1000,3),'intersections':intersections,'inside':inside})

assert len(results)==3,f'Expected the three shared sofas, found {len(results)}'
report={'status':'passed' if all(not r['intersections'] and not r['inside'] and r['minimumClearance_mm']>1 for r in results) else 'failed','results':results}
out=ROOT/'验收/室内精修'
out.mkdir(parents=True,exist_ok=True)
(out/args.report).write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print('SOFA_THROW_CHECK',json.dumps(report,ensure_ascii=False),flush=True)

if args.render:
    scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=True
    scene.render.resolution_x=1100;scene.render.resolution_y=850;scene.render.resolution_percentage=100
    scene.world.color=(.4,.4,.4)
    studio=bpy.data.objects['Studio leather sofa']
    def place(obj,p,target):
        obj.location=studio.matrix_world @ Vector(xyz(p))
        obj.rotation_euler=(studio.matrix_world @ Vector(xyz(target))-obj.location).to_track_quat('-Z','Y').to_euler()
    data=bpy.data.lights.new('Throw inspection softbox','AREA');data.energy=300;data.size=3
    light=bpy.data.objects.new(data.name,data);bpy.context.collection.objects.link(light);place(light,(-1.5,3,2),(0,.4,0))
    data=bpy.data.cameras.new('Throw inspection camera');data.lens=48
    cam=bpy.data.objects.new(data.name,data);bpy.context.collection.objects.link(cam);scene.camera=cam
    for name,p in [('front',(-.65,1.05,1.8)),('side',(-1.5,.95,1.2)),('top',(-.6,2.1,.65))]:
        place(cam,p,(-.52,.38,.18));scene.render.filepath=str(out/f'20-throw-gray-{name}.png');bpy.ops.render.render(write_still=True)

assert report['status']=='passed','Throw intersects or has less than 1 mm clearance; see the JSON report'
