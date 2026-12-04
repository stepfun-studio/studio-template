"""Scanned PBR surfaces and physical-size UVs."""
import bpy, math

def linear(v):return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def rgb(code):return tuple(linear(int(code[i:i+2],16)/255) for i in (1,3,5))

def apply_materials(roots,path):
    mats={};images={}
    def image(name,color=True):
        key=(name,color)
        if key not in images:
            im=bpy.data.images.load(str(path/(name+'.jpg')),check_existing=False);im.colorspace_settings.name='sRGB' if color else 'Non-Color';images[key]=im
        return images[key]
    def make(name,color='#ffffff',mapname=None,source=None,rough=.8,metal=0,meters=1,normal=.45,coat=0,glass=False,glow=0):
        m=bpy.data.materials.new('Interior / '+name);m.diffuse_color=(*rgb(color),.22 if glass else 1)
        m['meters']=meters;m['wood']=name in ['walnut','oak','dark-wood','floor'];m.use_backface_culling=False
        nodes=m.node_tree.nodes;links=m.node_tree.links;bs=nodes.get('Principled BSDF')
        bs.inputs['Base Color'].default_value=(*rgb(color),1);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
        bs.inputs['Coat Weight'].default_value=coat;bs.inputs['Coat Roughness'].default_value=.32
        if mapname:
            tex=nodes.new('ShaderNodeTexImage');tex.image=image(mapname);links.new(tex.outputs['Color'],bs.inputs['Base Color'])
        if source:
            tex=nodes.new('ShaderNodeTexImage');tex.image=image(source+'-normal',False);n=nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=normal;links.new(tex.outputs['Color'],n.inputs['Color']);links.new(n.outputs['Normal'],bs.inputs['Normal'])
            tex=nodes.new('ShaderNodeTexImage');tex.image=image(source+'-rough',False);links.new(tex.outputs['Color'],bs.inputs['Roughness'])
        if glass:
            bs.inputs['Alpha'].default_value=.19;bs.inputs['Roughness'].default_value=.11;bs.inputs['Coat Weight'].default_value=.8
            m.surface_render_method='DITHERED'
        if glow:
            bs.inputs['Emission Color'].default_value=(*rgb(color),1);bs.inputs['Emission Strength'].default_value=glow
        mats[name]=m;return m
    for name,file in [('leather','leather-caramel'),('oxblood','leather-oxblood'),('sage-leather','leather-sage')]:make(name,mapname=file,source='brown_leather',meters=.52,normal=.55,coat=.12)
    for name,file in [('walnut','wood-walnut'),('oak','wood-oak'),('dark-wood','wood-dark')]:make(name,mapname=file,source='wood_planks',meters=1.25,normal=.42,coat=.08)
    make('floor',mapname='floor-muted',source='wood_floor_worn',meters=2.1,normal=.4)
    make('plaster',mapname='plaster-warm',source='grey_plaster',meters=2.8,normal=.075)
    make('sage-paint',mapname='plaster-sage',source='rusty_metal_04',meters=.75,normal=.045,coat=.22)
    for name,file in [('flax','fabric-flax'),('blue-fabric','fabric-blue'),('sage-fabric','fabric-blue'),('ochre-fabric','fabric-ochre')]:make(name,mapname=file,source='denim_fabric',meters=.35,normal=.4)
    make('rug',mapname='kilim',source='denim_fabric',meters=2.5,normal=.45)
    make('tile-sage',color='#66756b',source='grey_plaster',meters=.38,normal=.05,coat=.5)
    make('terrazzo',mapname='terrazzo',source='grey_plaster',meters=2.0,normal=.12,coat=.07)
    make('iron',color='#343b35',source='rusty_metal_04',metal=.55,meters=.7,normal=.3)
    make('brass',color='#8e7450',source='rusty_metal_04',metal=.68,meters=.6,normal=.18)
    make('steel',color='#9b9f92',source='rusty_metal_04',metal=.72,meters=.8,normal=.16)
    make('stone',mapname='plaster-warm',source='grey_plaster',meters=1.6,normal=.15,rough=.65)
    make('ceramic',color='#c7c1a6',source='grey_plaster',normal=.07,meters=.27,coat=.38)
    make('coffee',color='#493523',rough=.27,coat=.3)
    make('bread',color='#b89660',source='grey_plaster',meters=.25,normal=.36)
    make('glass',color='#a9beb5',rough=.11,glass=True)
    for name,color in [('bottle-green','#354c38'),('bottle-amber','#594028'),('bottle-dark','#3a3b30')]:make(name,color=color,rough=.22,coat=.8)
    for name,color in [('book-blue','#647674'),('book-red','#795748'),('book-ochre','#b09662'),('book-sage','#7c8164')]:make(name,color=color,source='fabric_pattern_07',meters=.38,normal=.15)
    make('pages',mapname='plaster-warm',source='grey_plaster',normal=.08,meters=.12)
    make('paper',mapname='plaster-warm',meters=.35)
    make('label',mapname='paper-notes',meters=.18)
    make('notes',mapname='paper-notes',meters=.4)
    make('screen',mapname='screen',rough=.32,coat=.3)
    make('lamp',color='#e8c78b',rough=.54,glow=1.15)
    for shop in ['coffee','bar','room']:make('photo-'+shop,mapname='shop-photo-'+shop,rough=.85)
    for file in path.glob('copy-*.jpg'):make(file.stem,mapname=file.stem,rough=.94)

    def uv(o,m):
        if o.get('clothUV'):return
        mesh=o.data;layer=mesh.uv_layers.get('UVMap') or mesh.uv_layers.new(name='UVMap')
        bounds=[(min(v.co[i] for v in mesh.vertices),max(v.co[i] for v in mesh.vertices)) for i in range(3)]
        extent=[b-a for a,b in bounds];meters=m.get('meters',1)
        picture=o.get('picture') or o['surface']=='screen'
        off=sum(ord(c) for c in o.name)%73/73
        for poly in mesh.polygons:
            for index in poly.loop_indices:
                p=mesh.vertices[mesh.loops[index].vertex_index].co
                if o.get('surface')=='rug':
                    u=(p.x-bounds[0][0])/max(.001,extent[0]);v=(p.y-bounds[1][0])/max(.001,extent[1])
                elif picture:
                    u=(p.x-bounds[0][0])/max(.001,extent[0]);v=(p.z-bounds[2][0])/max(.001,extent[2])
                else:
                    n=poly.normal
                    if abs(n.z)>.7:
                        u,v=(p.y,p.x) if m.get('wood') and extent[0]>extent[1] else (p.x,p.y)
                    elif abs(n.x)>.7:u,v=(p.z,p.y) if m.get('wood') and extent[1]>extent[2] else (p.y,p.z)
                    else:u,v=(p.z,p.x) if m.get('wood') and extent[0]>extent[2] else (p.x,p.z)
                    u=u/meters+off;v=v/meters+off*.37
                layer.data[index].uv=(u,v)
    for root in roots:
        for o in root.children_recursive:
            if o.type!='MESH':continue
            surface=o.get('surface','plaster');m=mats[surface];o.data.materials.clear();o.data.materials.append(m);uv(o,m)
    return mats
