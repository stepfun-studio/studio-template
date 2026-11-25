"""Acquire CC0 scanned surfaces, preserve source metadata, and optimize local PBR maps."""
import concurrent.futures, hashlib, io, json, subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps, ImageEnhance

ROOT=Path(__file__).resolve().parent.parent
DEST=ROOT/'assets/interiors/textures';DEST.mkdir(parents=True,exist_ok=True)
CACHE=ROOT/'Blender工程/texture-sources';CACHE.mkdir(parents=True,exist_ok=True)
ASSETS=['brown_leather','wood_floor_worn','wood_planks','grey_plaster','fabric_pattern_07','denim_fabric','rusty_metal_04']
def fetch(url):return subprocess.check_output(['curl','-fLsS','--retry','2',url])
def process(asset):
    cached=CACHE/f'{asset}.json'
    metadata=json.loads(cached.read_text()) if cached.exists() else json.loads(fetch('https://api.polyhaven.com/files/'+asset))
    (CACHE/f'{asset}.json').write_text(json.dumps(metadata,indent=2))
    maps={}
    for kind,options in [('color',['diff','coll1','col','col_1','Diffuse']),('normal',['nor_gl']),('rough',['rough','Rough'])]:
        key=next((k for k in options if k in metadata),None)
        if not key:raise ValueError((asset,kind,list(metadata)))
        source=metadata[key]['1k'].get('jpg') or metadata[key]['1k']['png']
        filename=CACHE/f'{asset}-{kind}{Path(source["url"]).suffix}'
        if not filename.exists():filename.write_bytes(fetch(source['url']))
        if hashlib.md5(filename.read_bytes()).hexdigest()!=source['md5']:raise ValueError('Checksum mismatch: '+str(filename))
        im=Image.open(filename).convert('RGB').resize((1024,1024) if kind=='color' else (512,512),Image.Resampling.LANCZOS)
        out=DEST/f'{asset}-{kind}.jpg';im.save(out,quality=88 if kind=='color' else 92,optimize=True)
        maps[kind]={'file':out.name,'source':source['url'],'source_md5':source['md5']}
    print('SCANNED_PBR_READY',asset,flush=True)
    return {'id':asset,'license':'CC0','page':'https://polyhaven.com/a/'+asset,'maps':maps}
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:records=list(pool.map(process,ASSETS))
(ROOT/'assets/interiors/texture-sources.json').write_text(json.dumps(records,indent=2))

def tinted(asset,name,color):
    image=np.asarray(Image.open(DEST/f'{asset}-color.jpg').convert('RGB'),dtype=np.float32)/255
    luminance=image.mean(axis=2);ratio=np.clip(luminance/max(.04,luminance.mean()),.25,2)**.72
    target=np.array([int(color[i:i+2],16)/255 for i in [1,3,5]])
    output=np.clip(ratio[:,:,None]*target,0,1)
    Image.fromarray((output*255).astype('uint8')).save(DEST/f'{name}.jpg',quality=90,optimize=True)
for name,color in [('leather-caramel','#805438'),('leather-oxblood','#58352f'),('leather-sage','#62624e')]:tinted('brown_leather',name,color)
for name,color in [('wood-walnut','#65503a'),('wood-oak','#998466'),('wood-dark','#433b30')]:tinted('wood_planks',name,color)
for name,color in [('plaster-warm','#b7ae96'),('plaster-sage','#697568'),('plaster-blue','#778581')]:tinted('grey_plaster',name,color)
for name,color in [('plaster-warm','#b7ae96'),('plaster-sage','#697568'),('plaster-blue','#778581')]:
    p=DEST/f'{name}.jpg';im=Image.open(p);Image.blend(im,Image.new('RGB',im.size,color),.76).save(p,quality=92,optimize=True)
for name,color in [('fabric-flax','#c5b798'),('fabric-blue','#667b82'),('fabric-ochre','#9e855c')]:tinted('denim_fabric',name,color)
tinted('wood_floor_worn','floor-muted','#82735c')

rng=np.random.default_rng(519)
# Small material families still carry resolved grain and roughness, rather than flat RGB.
N=1024
noise=rng.normal(0,2.6,(N,N,1));base=np.clip(np.array([170,165,147])[None,None,:]+noise,0,255).astype('uint8')
im=Image.fromarray(base);d=ImageDraw.Draw(im)
for i in range(10500):
    x,y=rng.integers(0,N,2);r=float(rng.uniform(.4,3.0));v=rng.choice(['#ded5bf','#777c70','#a3937d','#c7bda4','#6c716c']);d.ellipse((x-r,y-r,x+r,y+r),fill=v)
for i in range(5):d.line([(i*256,0),(i*256,1024)],fill='#696b60',width=3);d.line([(0,i*256),(1024,i*256)],fill='#696b60',width=3)
im.save(DEST/'terrazzo.jpg',quality=90,optimize=True)

# Worn, low-contrast kilim: woven photo detail under a restrained period pattern.
cloth=Image.open(DEST/'fabric-flax.jpg').resize((1024,1024));layer=Image.new('RGBA',cloth.size,(0,0,0,0));d=ImageDraw.Draw(layer)
d.rectangle((45,45,978,978),outline='#674c3bbb',width=38);d.rectangle((102,102,922,922),outline='#4d655a88',width=9)
for y in range(170,920,185):
    for x in range(180,930,220):d.polygon([(x,y-66),(x+56,y),(x,y+66),(x-56,y)],fill='#6d514075',outline='#6b776390',width=5)
cloth=Image.alpha_composite(cloth.convert('RGBA'),layer);cloth.convert('RGB').save(DEST/'kilim.jpg',quality=89,optimize=True)

font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',48)
im=Image.new('RGB',(1024,1024),'#cdc2a7');d=ImageDraw.Draw(im)
for y in range(24,1024,38):d.line((28,y,996,y),fill='#b9af94',width=1)
d.text((70,100),'TINGYU',font=font,fill='#4b574e');d.text((70,158),'FIELD NOTES',font=font,fill='#4b574e')
for k in range(15):
    y=300+k*37;d.line((78,y,650+int(rng.integers(-110,210)),y),fill='#817b68',width=2)
im.save(DEST/'paper-notes.jpg',quality=88,optimize=True)
# Authored neighborhood storefront photographs, captured in the local browser.
# Keep these source captures with the editable project; never reuse a reference business.
for shop,size in [('coffee',(976,800)),('bar',(1000,719)),('room',(822,1000))]:
    source=ROOT/'assets/interiors/photos'/f'{shop}.png'
    im=ImageOps.fit(Image.open(source).convert('RGB'),size,Image.Resampling.LANCZOS)
    im=ImageEnhance.Color(im).enhance(.72)
    im.save(DEST/f'shop-photo-{shop}.jpg',quality=90,optimize=True)
print('TEXTURE_LIBRARY_COMPLETE',sum(p.stat().st_size for p in DEST.glob('*.jpg')),'bytes')

copy=json.loads((ROOT/'assets/interiors/copy.json').read_text())
paper=Image.open(DEST/'plaster-warm.jpg').convert('RGB')
font_path='/System/Library/Fonts/Supplemental/Arial.ttf'
for key,info in copy.items():
    W=1024;H=round(W/info['aspect']);im=paper.resize((W,H));im=Image.blend(im,Image.new('RGB',(W,H),'#e0d4b9'),.76);d=ImageDraw.Draw(im)
    d.rectangle((W*.035,H*.035,W*.965,H*.965),outline='#7d7c6590',width=2)
    lines=info['en'];step=H*.74/len(lines)
    for i,text in enumerate(lines):
        size=round(min(step*.40,H*.33,105 if i==0 else 75));font=ImageFont.truetype(font_path,max(12,size))
        length=d.textlength(text,font=font)
        if length>W*.84:font=ImageFont.truetype(font_path,round(size*W*.84/length))
        d.text((W/2,H*.13+step*(i+.5)),text,font=font,anchor='mm',fill='#39453d')
    im.save(DEST/f'copy-{key}.jpg',quality=92,optimize=True)
# A low-brightness period monitor, not a blank colored rectangle.
screen=Image.new('RGB',(512,384),'#142c25');d=ImageDraw.Draw(screen)
for y in range(0,384,4):d.line((0,y,512,y),fill='#1c362e',width=1)
font=ImageFont.truetype(font_path,22)
for j,line in enumerate(['TINGYU / FIELD NOTES','','THE NEXT ROOM','-----------------------','A PLACE TO BEGIN.','','11 / 25     DRAFT 01']):d.text((36,44+j*35),line,font=font,fill='#9eaa87')
screen.save(DEST/'screen.jpg',quality=90,optimize=True)
