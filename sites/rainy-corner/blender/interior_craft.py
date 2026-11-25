"""Editable furniture, textiles and working-shop details; all dimensions are meters."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

def xyz(p):return (p[0],-p[2],p[1])
def signed(v,power):return math.copysign(abs(v)**power,v)

class Craft:
    def __init__(self,parent,gray):self.parent=parent;self.gray=gray
    def group(self,name,p=(0,0,0),rot=0):
        o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.parent=self.parent;o.location=xyz(p);o.rotation_euler.z=rot
        return Craft(o,self.gray)
    def finish(self,o,name,p,surface,smooth=False):
        o.name=name;o.parent=self.parent;o.location=xyz(p);o['surface']=surface;o.data.materials.clear();o.data.materials.append(self.gray)
        if smooth:
            for poly in o.data.polygons:poly.use_smooth=True
        return o
    def box(self,name,s,p,surface='walnut',r=.009):
        bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.transform(bm,matrix=Matrix.Diagonal((s[0],s[2],s[1],1)),verts=list(bm.verts))
        if r:
            result=bmesh.ops.bevel(bm,geom=list(bm.edges),offset=min(r,min(s)*.29),segments=3,affect='EDGES',profile=.5)
            for face in result['faces']:face.smooth=True
        bm.normal_update();data=bpy.data.meshes.new(name);bm.to_mesh(data);bm.free()
        o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);return self.finish(o,name,p,surface)
    def mesh(self,name,verts,faces,p=(0,0,0),surface='walnut',smooth=False):
        data=bpy.data.meshes.new(name);data.from_pydata([xyz(v) for v in verts],[],faces);data.update()
        o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);return self.finish(o,name,p,surface,smooth)
    def cylinder(self,name,r,h,p,surface='iron',vertices=24):
        bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=True,segments=vertices,radius1=r,radius2=r,depth=h)
        bm.normal_update()
        for face in bm.faces:face.smooth=abs(face.normal.z)<.5
        data=bpy.data.meshes.new(name);bm.to_mesh(data);bm.free();o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o)
        return self.finish(o,name,p,surface)
    def rod(self,name,a,b,r=.012,surface='iron'):
        a,b=Vector(xyz(a)),Vector(xyz(b));v=b-a
        o=self.cylinder(name,r,v.length,(0,0,0),surface,12);o.location=(a+b)/2;o.rotation_euler=v.to_track_quat('Z','Y').to_euler();return o
    def line(self,name,points,r=.003,surface='leather',closed=False):
        centers=[Vector(p) for p in points];verts=[];faces=[];n=8;count=len(centers)
        for j,center in enumerate(centers):
            before=centers[(j-1)%count] if closed or j else centers[0];after=centers[(j+1)%count] if closed or j<count-1 else centers[-1]
            tangent=(after-before).normalized();ref=Vector((0,1,0)) if abs(tangent.y)<.95 else Vector((1,0,0));side=tangent.cross(ref).normalized();up=side.cross(tangent).normalized()
            for k in range(n):verts.append(tuple(center+r*(math.cos(k*math.tau/n)*side+math.sin(k*math.tau/n)*up)))
        for j in range(count if closed else count-1):
            for k in range(n):faces.append((j*n+k,j*n+(k+1)%n,((j+1)%count)*n+(k+1)%n,((j+1)%count)*n+k))
        return self.mesh(name,verts,faces,(0,0,0),surface,True)
    def lathe(self,name,profile,p,surface='ceramic',segments=32):
        verts=[];faces=[]
        for radius,y in profile:
            for k in range(segments):
                a=k*math.tau/segments;verts.append((math.sin(a)*radius,y,math.cos(a)*radius))
        for row in range(len(profile)-1):
            for k in range(segments):a=row*segments+k;b=row*segments+(k+1)%segments;faces.append((a,b,b+segments,a+segments))
        return self.mesh(name,verts,faces,p,surface,True)
    def cushion(self,name,s,p,surface='leather',sag=.018):
        w,h,d=s;verts=[];faces=[];n,m=48,22
        for j in range(m+1):
            phi=.001+(math.pi-.002)*j/m
            for k in range(n):
                t=k*math.tau/n;x=w/2*signed(math.sin(phi),.38)*signed(math.cos(t),.35);z=d/2*signed(math.sin(phi),.38)*signed(math.sin(t),.35);y=h/2*signed(math.cos(phi),.5)
                if y>0:
                    y-=sag*math.exp(-((x/(w*.32))**2+(z/(d*.33))**2))
                    y+=.0035*math.sin(x*79+z*29)*math.sin(z*41)*max(0,(abs(x)/(w/2)-.55))
                verts.append((x,y,z))
        for j in range(m):
            for k in range(n):a=j*n+k;b=j*n+(k+1)%n;faces.append((a,b,b+n,a+n))
        faces.extend([tuple(range(n-1,-1,-1)),tuple(m*n+k for k in range(n))])
        return self.mesh(name,verts,faces,p,surface,True)
    def piping(self,s,p,surface='leather'):
        w,d=s;points=[]
        for k in range(96):
            a=k*math.tau/96;points.append((p[0]+w/2*signed(math.cos(a),.3),p[1]+.002*math.sin(a*5),p[2]+d/2*signed(math.sin(a),.3)))
        return self.line('Upholstery edge piping',points,.0023,surface,True)
    def cloth(self,name,w,d,p,surface='flax',drop=False):
        n,m=30,35;verts=[];faces=[]
        for j in range(m+1):
            v=j/m
            for i in range(n+1):
                u=i/n;x=(u-.5)*w;z=(v-.5)*d
                amplitude=.0012 if surface in ['rug','notes'] else .008
                y=amplitude*(math.sin(u*31+v*7)+.75*math.cos(u*17-v*10))
                if drop and v>.68:y-=.35*((v-.68)/.32)**.7;z-=.15*((v-.68)/.32)
                verts.append((x,y,z))
        for j in range(m):
            for i in range(n):a=j*(n+1)+i;faces.append((a,a+n+1,a+n+2,a+1))
        o=self.mesh(name,verts,faces,p,surface,True);s=o.modifiers.new('Fabric thickness','SOLIDIFY');s.thickness=.002
        return o
    def curtain(self,name,w,h,p,surface='flax'):
        n,m=32,26;verts=[];faces=[]
        for j in range(m+1):
            v=j/m
            for i in range(n+1):
                u=i/n;verts.append(((u-.5)*w*(1+.07*v),-v*h+.018*math.sin(u*16)*v**6,.052*math.sin(u*math.tau*5)+.007*math.sin(v*11+u*19)))
        for j in range(m):
            for i in range(n):a=j*(n+1)+i;faces.append((a,a+1,a+n+2,a+n+1))
        return self.mesh(name,verts,faces,p,surface,True)
    def book(self,p,w=.075,h=.28,d=.2,color='book-blue',lean=0):
        g=self.group('Used book',p);g.parent.rotation_euler.y=lean
        g.box('Foxed page block',(w-.009,h-.013,d-.009),(0,h/2,0),'pages',.001)
        for x in [-w/2,w/2]:g.box('Cloth book cover',(.004,h,d),(x,h/2,0),color,.001)
        g.box('Rounded book spine',(w,h,.007),(0,h/2,d/2),color,.003)
        for y in [h*.14,h*.82]:g.box('Spine embossed band',(w*.76,.004,.003),(0,y,d/2+.004),'brass',.001)
        g.box('Book title label',(w*.64,h*.14,.002),(0,h*.64,d/2+.005),'paper',0)
    def cup(self,p,surface='ceramic',coffee=True):
        g=self.group('Used stoneware cup',p)
        g.lathe('Wheel-thrown mug',[(.037,0),(.043,.008),(.049,.09),(.05,.1),(.044,.102),(.043,.025),(.031,.015)],(0,0,0),surface,28)
        g.line('Mug handle',[(.044+math.sin(i*math.pi/24)*.031,.054+math.cos(i*math.pi/24)*.031,0) for i in range(25)],.007,surface)
        if coffee:g.cylinder('Coffee surface',.042,.002,(0,.087,0),'coffee',32)
        g.lathe('Saucer',[(0,0),(.075,.001),(.082,.009),(.08,.016),(.046,.007),(0,.005)],(0,-.005,0),surface,32)
    def bottle(self,p,tone='bottle-green',height=.29):
        g=self.group('Labelled glass bottle',p);g.parent.scale=(height/.29,)*3
        g.lathe('Bottle glass',[(.038,0),(.047,.012),(.047,.19),(.04,.215),(.02,.246),(.018,.282),(.02,.291)],(0,0,0),tone,24)
        g.cylinder('Cork and foil cap',.0203,.025,(0,.29,0),'brass',20)
        g.lathe('Printed paper label',[(.048,.065),(.048,.14)],(0,0,0),'label',24)
    def frame(self,name,p,w,h,surface='photo',rot=0,copy_id=None):
        g=self.group(name,p,rot)
        for x in [-w/2,w/2]:g.box('Worn frame stile',(.045,h+.08,.038),(x,0,0),'walnut',.004)
        for y in [-h/2,h/2]:g.box('Worn frame rail',(w,.045,.038),(0,y,0),'walnut',.004)
        o=g.mesh('Picture '+name,[(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)],[(0,1,2,3)],(0,0,.021),surface)
        o['picture']=True
        if copy_id:o['copyId']=copy_id
        return o

def sofa_throw(c,w,d,seats):
    """Follow the real seat crowns, then wrap outside the cushion and timber lip."""
    verts=[];faces=[]
    for seat in seats:
        offset=len(verts)
        verts.extend(seat.matrix_basis @ v.co for v in seat.data.vertices)
        faces.extend(tuple(offset+i for i in p.vertices) for p in seat.data.polygons)
    support=BVHTree.FromPolygons(verts,faces)
    def height(x,z):
        # Bridge the narrow cushion seams instead of dropping into their gaps.
        hits=[support.ray_cast(Vector(xyz((x+dx,1,z))),Vector((0,0,-1)))[0] for dx in [-.05,-.025,0,.025,.05]]
        return max(p.z for p in hits if p is not None)

    width=min(.61,w*.28);center=-w*.24
    seat_front=.06+d*.37;turn_start=seat_front-.075
    front=max(seat_front,d/2-.04)+.014
    n=40;top_rows=32;bend_rows=24;hanging_rows=12
    verts=[];faces=[]
    for j in range(top_rows+bend_rows+hanging_rows+1):
        v=j/(top_rows+bend_rows+hanging_rows)
        for i in range(n+1):
            u=i/n;x=center+(u-.5)*width
            fold=.003*(1+math.sin(u*24+v*5))+.0015*(1+math.cos(u*41-v*8))
            if j<=top_rows:
                z=-d*.12+(turn_start+d*.12)*j/top_rows
                y=height(x,z)+.010+fold
            elif j<=top_rows+bend_rows:
                angle=(j-top_rows)/bend_rows*math.pi/2
                direction=Vector(xyz((0,math.cos(angle),math.sin(angle))))
                crown=height(x,turn_start)
                radius=1/math.sqrt((math.cos(angle)/(crown-.305))**2+(math.sin(angle)/(front-turn_start))**2)
                # The cushion is squarer than an ellipse: trace its actual front
                # shoulder so the bend cannot cut through the leather crown.
                for dx in [-.05,-.025,0,.025,.05]:
                    origin=Vector(xyz((x+dx,.305,turn_start)))
                    hit=support.ray_cast(origin+direction*2,-direction)[0]
                    if hit is not None:radius=max(radius,(hit-origin).dot(direction))
                y=.305+(radius+.010+fold)*math.cos(angle)
                z=turn_start+(radius+.010+fold)*math.sin(angle)
            else:
                t=(j-top_rows-bend_rows)/hanging_rows
                y=.305-.135*t+.006*math.sin(u*17)*t*t
                z=front+.010+fold+.004*t*t
            verts.append((x,y,z))
    for j in range(top_rows+bend_rows+hanging_rows):
        for i in range(n):
            a=j*(n+1)+i;faces.append((a,a+n+1,a+n+2,a+1))
    o=c.mesh('Naturally draped linen throw',verts,faces,surface='flax',smooth=True)
    thickness=o.modifiers.new('Fabric thickness','SOLIDIFY');thickness.thickness=.002;thickness.offset=0
    # Continuous cloth coordinates: avoid switching projection at the front fold.
    o['clothUV']=True;uv=o.data.uv_layers.new(name='UVMap')
    for poly in o.data.polygons:
        for loop in poly.loop_indices:
            row,col=divmod(o.data.loops[loop].vertex_index,n+1)
            length=sum((Vector(verts[k*(n+1)+col])-Vector(verts[(k-1)*(n+1)+col])).length for k in range(1,row+1))
            uv.data[loop].uv=(col/n*width/.35,length/.35)
    return o

def sofa(c,w,h,d,tone):
    for x in [-w*.37,w*.37]:
        for z in [-d*.3,d*.3]:c.box('Tapered walnut foot',(.075,.15,.075),(x,.075,z),'walnut',.006)
    c.box('Upholstered lower frame',(w-.07,.18,d-.1),(0,.22,0),tone,.05)
    c.box('Timber lower reveal',(w-.1,.037,d-.08),(0,.16,0),'walnut',.014)
    for x in [-w/2+.09,w/2-.09]:c.cushion('Rounded leather arm',(.18,.49,d-.03),(x,.47,0),tone,.008)
    c.cushion('Leather back frame',(w-.18,.64,.17),(0,.57,-d*.39),tone,.005)
    n=2 if w<2.2 else 3;cw=(w-.39)/n;seats=[]
    for i in range(n):
        x=(i-(n-1)/2)*(cw+.012)
        seats.append(c.cushion('Naturally sagged seat cushion',(cw-.02,.19,d*.74),(x,.39,.06),tone,.028))
        c.piping((cw-.023,d*.73),(x,.385,.06),tone)
        back=c.cushion('Soft back cushion',(cw-.022,.43,.16),(x,.685,-d*.30),tone,.006);back.rotation_euler.x=-.13
        for bx in [-.12,.12]:c.lathe('Upholstery covered button',[(0,0),(.009,.001),(.009,.005),(0,.006)],(x+bx,.70,-d*.2),tone,12).rotation_euler.x=math.pi/2
    cushion=c.cushion('Woven throw pillow',(.42,.39,.18),(w*.22,.62,-.045),'blue-fabric',.014);cushion.rotation_euler.y=.15;cushion.rotation_euler.z=.1
    sofa_throw(c,w,d,seats)

def table(c,w,h,d,low=True):
    c.box('Solid worn timber top',(w,.055,d),(0,h-.025,0),'oak',.02)
    for x in [-w*.37,w*.37]:
        for z in [-d*.32,d*.32]:c.rod('Tapered timber leg',(x,.02,z),(x*.94,h-.055,z*.94),.027,'walnut')
    for z in [-d*.34,d*.34]:c.box('Table apron',(w*.76,.075,.032),(0,h-.095,z),'walnut',.004)
    c.cup((w*.16,h+.013,-d*.04))
    c.cloth('Folded reading notes',w*.4,d*.46,(-w*.22,h+.008,d*.09),'notes')
    c.box('Closed notebook',(.16,.025,.23),(-w*.23,h+.023,d*.06),'book-blue',.003)

def bookshelves(c,w,h,d,bottles=False):
    wood='dark-wood' if bottles else 'walnut'
    c.box('Cabinet backing',(w,h,.025),(0,h/2,-d/2),wood,.003)
    for x in [-w/2,w/2]:c.box('Cabinet side',(.045,h,d),(x,h/2,0),wood,.006)
    if w>2:c.box('Center cabinet upright',(.043,h,d),(0,h/2,0),wood,.006)
    levels=5 if not bottles else 4
    random.seed(173+round(w*100))
    for j in range(levels+1):
        y=.075+j*(h-.1)/levels;c.box('Shelf board',(w,.035,d),(0,y,0),wood,.007)
        if j==levels:continue
        if bottles:
            for k in range(14):c.bottle((-w*.43+k*w*.86/13,y+.02,.02),['bottle-green','bottle-amber','bottle-dark'][(j+k)%3],.24+random.random()*.12)
            c.box('Concealed shelf light',(w-.12,.012,.014),(0,y+.025,d/2-.025),'lamp',.002)
        else:
            cursor=-w/2+.07
            while cursor<w/2-.13:
                bw=random.uniform(.042,.083);bh=min((h-.1)/levels-.04,random.uniform(.21,.33));bd=random.uniform(.17,.24)
                c.book((cursor+bw/2,y+.02,d*.14),bw,bh,bd,random.choice(['book-blue','book-ochre','book-red','book-sage']),random.choice([0,0,0,.08,-.05]));cursor+=bw+.009
                if random.random()<.08:cursor+=.12

def stool(c,h,tone):
    c.lathe('Worn leather stool seat',[(0,0),(.19,0),(.224,.018),(.226,.055),(.196,.083),(0,.076)],(0,h-.082,0),tone,40)
    for a in [math.pi*.25+i*math.pi/2 for i in range(4)]:
        c.rod('Splayed stool leg',(math.sin(a)*.17,.015,math.cos(a)*.17),(math.sin(a)*.105,h-.06,math.cos(a)*.105),.018,'iron')
    c.line('Metal foot ring',[(math.sin(i*math.tau/48)*.155,.25,math.cos(i*math.tau/48)*.155) for i in range(48)],.01,'brass',True)

def chair(c,w,h,d):
    c.cushion('Woven seat cushion',(w*.91,.07,d*.78),(0,.47,.03),'sage-fabric',.01)
    for x in [-w*.34,w*.34]:
        for z in [-d*.3,d*.3]:c.rod('Chair tapered leg',(x*1.08,.015,z*1.1),(x,.46,z),.019,'walnut')
    for x in [-w*.38,w*.38]:c.rod('Curved chair back upright',(x,.43,-d*.29),(x,h-.08,-d*.39),.019,'walnut')
    c.line('Bentwood back crest',[(-w*.4,h-.12,-d*.37),(-w*.27,h,-d*.41),(0,h+.015,-d*.44),(w*.27,h,-d*.41),(w*.4,h-.12,-d*.37)],.027,'walnut')
    for x in [-.12,0,.12]:c.rod('Back spindle',(x,.49,-d*.31),(x,h-.04,-d*.42),.009,'walnut')

def counter(c,w,h,d,kind):
    surface='sage-paint' if kind=='checkout' else 'dark-wood' if kind=='bar_counter' else 'walnut'
    c.box('Counter plinth',(w-.07,.105,d-.1),(0,.053,0),'dark-wood',.008)
    c.box('Counter cabinet',(w-.06,h-.15,d-.05),(0,h/2-.01,0),surface,.01)
    top='steel' if kind=='kitchen' else 'oak' if kind in ['diner_counter','bar_counter'] else 'stone'
    c.box('Thick worn countertop',(w+.035,.065,d+.04),(0,h-.015,0),top,.017)
    for x in [-w*.32,0,w*.32]:
        c.box('Inset cabinet front',(w/3-.065,h-.21,.025),(x,h/2,d/2+.008),surface,.009)
        c.rod('Patinated brass cabinet pull',(x-.06,h*.73,d/2+.04),(x+.06,h*.73,d/2+.04),.006,'brass')
    if kind=='coffee_counter':
        g=c.group('Espresso machine',(-.87,h+.028,-.05));g.box('Machine rounded enamel body',(1.05,.47,.48),(0,.26,0),'sage-paint',.045)
        g.box('Brushed stainless front',(1.01,.33,.025),(0,.24,.247),'steel',.012)
        g.box('Cup warmer rim',(1.08,.07,.5),(0,.51,0),'iron',.015)
        for x in [-.29,.29]:
            g.cylinder('Group head',.072,.07,(x,.21,.26),'steel',24)
            g.rod('Portafilter handle',(x,.16,.26),(x,.16,.43),.017,'iron');g.cup((x,.036,.21))
            dial=g.lathe('Pressure gauge bezel',[(.034,0),(.041,.002),(.041,.013),(.034,.015)],(x,.40,.265),'brass',24);dial.rotation_euler.x=math.pi/2
            face=g.cylinder('Gauge face',.033,.002,(x,.40,.279),'paper',24);face.rotation_euler.x=math.pi/2
            g.rod('Gauge needle',(x,.40,.282),(x+.018,.41,.282),.0014,'iron')
        for k in range(11):g.box('Drip tray slot',(.005,.006,.20),(-.43+k*.085,.035,.23),'iron',.001)
        for x in [-.27,.1,.35]:g.cup((x,.55,-.03),coffee=False)
        grinder=c.group('Coffee grinder',(-1.7,h+.03,-.06));grinder.box('Grinder base',(.29,.08,.32),(0,.04,0),'iron',.025);grinder.box('Grinder motor',(.21,.3,.23),(0,.22,0),'steel',.045);grinder.lathe('Coffee hopper',[(.105,0),(.12,.25),(.14,.29),(.14,.31)],(0,.36,0),'bottle-amber',28)
        c.box('Pastry display base',(.81,.045,.45),(1.18,h+.03,0),'walnut',.011)
        for x in [.88,1.15,1.43]:
            c.lathe('Pastry plate',[(0,0),(.105,0),(.12,.015),(.11,.022),(0,.017)],(x,h+.063,.02),'ceramic',24)
            c.cushion('Hand-shaped pastry',(.17,.075,.12),(x,h+.12,.02),'bread',.009)
        for x in [.75,1.61]:c.box('Display glass side',(.005,.32,.42),(x,h+.20,0),'glass',0)
        c.box('Display glass roof',(.865,.006,.43),(1.18,h+.36,0),'glass',0)
        c.cloth('Barista towel',.24,.38,(.05,h+.03,.05),'flax')
    elif kind=='checkout':
        g=c.group('Period cash register',(.36,h+.025,0));g.box('Cash drawer',(.49,.1,.40),(0,.055,0),'iron',.018);g.box('Register case',(.43,.19,.31),(0,.18,-.025),'sage-paint',.025)
        for row in range(3):
            for col in range(6):g.box('Register key',(.038,.015,.03),(-.13+col*.052,.28,.06+row*.035),'ceramic' if col<5 else 'book-ochre',.004)
        g.box('Customer display',(.27,.15,.038),(0,.39,-.11),'iron',.014);g.box('LCD glass',(.225,.095,.004),(0,.40,-.087),'screen',.002)
        c.cloth('Curled receipt',.075,.22,(.21,h+.022,.27),'notes')
        c.box('Small hot-food case',(.5,.34,.43),(-.53,h+.18,0),'steel',.022)
        c.box('Warm display glazing',(.45,.25,.009),(-.53,h+.20,.224),'glass',0)
        for x in [-.65,-.48]:c.cushion('Fresh bun',(.12,.065,.11),(x,h+.10,.06),'bread',.005)
    elif kind=='kitchen':
        for x in [-1.3,-.55]:
            c.cylinder('Cooktop burner',.15,.018,(x,h+.023,0),'iron',28)
            c.lathe('Blackened cooking pot',[(.11,0),(.145,.025),(.15,.18),(.148,.2),(.133,.2),(.13,.025)],(x,h+.04,0),'steel',32)
            for s in [-1,1]:c.line('Pot handle',[(x+s*.13,h+.14,-.06),(x+s*.21,h+.14,-.07),(x+s*.21,h+.14,.06),(x+s*.13,h+.14,.06)],.011,'iron')
        c.box('Sink rim',(.84,.025,.43),(1.12,h+.022,0),'steel',.035);c.box('Dark sink basin',(.69,.012,.31),(1.12,h+.039,0),'iron',.04)
        c.line('Gooseneck tap',[(1.12,h+.04,-.19),(1.12,h+.35,-.19),(1.12,h+.40,-.12),(1.12,h+.38,0)],.014,'steel')
    else:
        number=5 if kind=='diner_counter' else 4
        for k in range(number):
            x=-w*.37+k*w*.74/(number-1)
            if kind=='diner_counter':
                c.lathe('Stoneware bowl',[(.045,0),(.06,.008),(.13,.07),(.138,.095),(.13,.099),(.118,.061),(.05,.015)],(x,h+.025,.05),'ceramic',32)
                c.cylinder('Broth',.115,.002,(x,h+.08,.05),'coffee',24)
                for dz in [-.016,.016]:c.rod('Wooden chopsticks',(x+.13,h+.035,-.1+dz),(x+.31,h+.035,.08+dz),.0028,'oak')
            else:c.bottle((x,h+.022,-.17),'bottle-amber');c.lathe('Cut glass tumbler',[(.029,0),(.043,.005),(.043,.10),(.037,.1),(.034,.015)],(x+.17,h+.023,.09),'glass',24)

def fridge(c,w,h,d):
    c.box('Refrigerator back casing',(w,h,.045),(0,h/2,-d/2),'sage-paint',.014)
    for x in [-w/2,w/2]:c.box('Refrigerator side casing',(.045,h,d),(x,h/2,0),'sage-paint',.012)
    for y in [.04,h-.04]:c.box('Refrigerator cabinet rail',(w,.08,d),(0,y,0),'sage-paint',.014)
    for i in range(4):
        x=(i-1.5)*w/4;cw=w/4-.095
        c.box('Cold compartment back',(cw,h-.2,.02),(x,h/2,-d*.32),'ceramic',.008)
        for j in range(4):
            y=.24+j*.49;c.box('Wire shelf',(cw,.023,d*.73),(x,y,d*.11),'steel',.004)
            for k in range(6):c.bottle((x-cw*.4+k*cw*.8/5,y+.015,d*.08),['bottle-green','bottle-amber','bottle-dark'][(j+k)%3],.23+(k%3)*.02)
        for xx in [x-cw/2,x+cw/2]:c.box('Door vertical extrusion',(.035,h-.12,.045),(xx,h/2,d/2+.02),'steel',.004)
        for y in [.07,h-.07]:c.box('Door horizontal extrusion',(cw,.045,.05),(x,y,d/2+.025),'steel',.004)
        c.box('Refrigerator glass door',(cw-.04,h-.20,.006),(x,h/2,d/2+.02),'glass',0)
        c.rod('Refrigerator handle',(x+cw*.36,.85,d/2+.09),(x+cw*.36,1.33,d/2+.09),.009,'iron')
        c.box('Interior light strip',(.018,h-.22,.014),(x-cw*.45,h/2,d*.33),'lamp',.003)

def extra_furniture(c,item,room):
    kind=item['type'];w,h,d=item['s']
    if kind=='gondola':
        c.box('Grocery island central upright',(.055,h,d),(0,h/2,0),'sage-paint',.006)
        for y in [.16,.5,.85,1.18]:
            c.box('Painted shelf',(w,.025,d),(0,y,0),'sage-paint',.003)
            for z in [-d/2+.03,d/2-.03]:c.box('Shelf price rail',(w,.035,.025),(0,y+.005,z),'brass',.002)
            for j in range(6):
                z=-d*.4+j*d*.8/5
                for x in [-w*.28,w*.28]:
                    c.box('Printed paper package',(.20,.26,.22),(x,y+.145,z),['book-red','book-ochre','book-sage'][j%3],.01)
                    side=1 if x>0 else -1;c.box('Package print label',(.002,.105,.15),(x+side*.102,y+.16,z),'label',.001)
    elif kind in ['bookcase','bottle_wall']:bookshelves(c,w,h,d,kind=='bottle_wall')
    elif kind=='crate':
        for y in [.025,.145,.285]:
            for z in [-d/2,d/2]:c.box('Crate worn slat',(w,.08,.024),(0,y,z),'oak',.004)
            for x in [-w/2,w/2]:c.box('Crate end slat',(.024,.08,d),(x,y,0),'oak',.004)
        for x in [-w*.4,w*.4]:
            for z in [-d*.39,d*.39]:c.box('Crate corner block',(.04,h,.04),(x,h/2,z),'walnut',.003)
        for x in [-.15,0,.15]:c.bottle((x,.025,0),'bottle-green',.28)
    elif kind=='ledge':
        c.box('Window counter top',(w,.07,d),(0,.015,0),'oak',.014)
        for x in [-w*.32,w*.32]:c.rod('Window shelf bracket',(x,-.01,-d*.4),(x,-.35,d*.23),.012,'iron')
        c.cup((-.3,.06,.015));c.box('Waiting paperback',(.19,.035,.24),(.32,.05,0),'book-red',.003)
    elif kind=='bench':
        c.box('Bench timber frame',(w,.12,d),(0,.38,0),'walnut',.02)
        c.cushion('Worn bench cushion',(w-.05,.10,d-.025),(0,.48,0),'sage-leather',.022)
        for x in [-w*.39,w*.39]:
            for z in [-d*.3,d*.3]:c.box('Bench leg',(.045,.36,.045),(x,.18,z),'walnut',.006)
        c.box('Bench back rail',(w,.27,.065),(0,.70,-d*.42),'walnut',.03)
    elif kind=='suitcase':
        c.box('Scuffed leather suitcase',(w,h,d),(0,h/2,0),'leather',.04)
        for x in [-w*.31,w*.31]:c.box('Leather luggage strap',(.038,h+.008,d+.008),(x,h/2,0),'oxblood',.005)
        for x in [-w*.32,w*.32]:c.box('Tarnished suitcase lock',(.052,.043,.012),(x,h*.82,d/2+.008),'brass',.005)
        c.line('Suitcase carrying handle',[(-.12,h,0),(-.11,h+.065,0),(.11,h+.065,0),(.12,h,0)],.012,'oxblood')
    elif kind=='desk':
        c.box('Old writing desk top',(w,.06,d),(0,h-.03,0),'oak',.013)
        for x in [-w*.43,w*.43]:
            for z in [-d*.37,d*.37]:c.box('Desk timber leg',(.055,h-.06,.055),(x,(h-.06)/2,z),'walnut',.008)
        c.box('Drawer pedestal',(.45,h-.14,d*.80),(-w*.32,(h-.14)/2,0),'walnut',.008)
        for y in [.2,.39,.58]:
            c.box('Shallow desk drawer',(.42,.16,.025),(-w*.32,y,d*.4+.012),'oak',.005)
            c.rod('Drawer brass handle',(-w*.32-.055,y,d*.4+.04),(-w*.32+.055,y,d*.4+.04),.007,'brass')
        c.box('CRT base',(.32,.035,.24),(.31,h+.025,-.08),'sage-paint',.023)
        c.box('Rounded CRT enclosure',(.43,.34,.34),(.31,h+.23,-.13),'sage-paint',.045)
        c.box('CRT black bezel',(.37,.27,.02),(.31,h+.25,.045),'iron',.025)
        c.box('Curved display glass',(.32,.22,.009),(.31,h+.25,.059),'screen',.018)
        c.box('Period keyboard',(.40,.032,.14),(.31,h+.02,.22),'ceramic',.015)
        for j in range(4):
            for k in range(10):c.box('Worn keyboard key',(.023,.005,.016),(.16+k*.031,h+.04,.175+j*.027),'sage-paint',.001)
        c.cloth('Working papers',.4,.28,(-.33,h+.003,.1),'notes')
        c.book((-.16,h+.006,-.23),.07,.26,.20,'book-red')
        c.cup((.83,h+.01,.19))
        c.line('Cloth-covered power cord',[(.34,h,-.31),(.40,.34,-.39),(.68,.11,-.46),(1.0,.12,-.50)],.004,'iron')
    elif kind=='record_cabinet':
        c.box('Record cabinet back',(w,h-.1,.025),(0,(h-.1)/2+.08,-d/2),'walnut',.009)
        for x in [-w/2,w/2]:c.box('Record cabinet side',(.035,h-.1,d),(x,(h-.1)/2+.08,0),'walnut',.006)
        for y in [.09,h-.015]:c.box('Record cabinet shelf',(w,.035,d),(0,y,0),'walnut',.006)
        for k in range(14):c.box('Vinyl sleeve',(.016,.3,.28),(-.20+k*.03,.31,.05),['book-red','book-blue','paper'][k%3],.001)
        c.box('Turntable plinth',(.70,.075,.35),(0,h+.03,0),'oak',.015)
        c.cylinder('Record platter',.14,.017,(-.11,h+.08,0),'iron',48);c.cylinder('Record center label',.042,.001,(-.11,h+.09,0),'paper',32)
        c.line('Turntable tonearm',[(.19,h+.1,-.11),(.21,h+.13,-.08),(.1,h+.105,.13)],.004,'brass')
        c.box('Turntable pickup',(.022,.015,.045),(.1,h+.098,.14),'iron',.002)
    elif kind=='floor_lamp':
        c.cylinder('Weighted floor lamp base',.19,.034,(0,.023,0),'brass',40);c.rod('Floor lamp stem',(0,.02,0),(0,h-.22,0),.014,'brass')
        c.lathe('Pleated fabric lampshade',[(.22,0),(.155,.31),(.15,.32),(.217,.004)],(0,h-.32,0),'flax',48)
        c.cylinder('Warm bulb',.055,.09,(0,h-.24,0),'lamp',20)

def build_furniture(root,item,room,gray):
    c=Craft(root,gray);kind=item['type'];w,h,d=item['s'];p=list(item['p'])
    centered=kind in ['fridge','gondola','checkout','coffee_counter','kitchen','diner_counter','bar_counter','crate','suitcase']
    if centered:p[1]-=h/2
    c=c.group(item['name'],p,item.get('rot',0))
    if kind=='sofa':sofa(c,w,h,d,'oxblood' if room['id']=='bar' else 'leather')
    elif kind in ['coffee_table','dining_table']:table(c,w,h,d)
    elif kind=='chair':chair(c,w,h,d)
    elif kind=='stool':stool(c,h,'oxblood' if room['id']=='bar' else 'sage-leather' if room['id']=='diner' else 'leather')
    elif kind.endswith('counter') or kind in ['checkout','kitchen']:counter(c,w,h,d,kind)
    elif kind=='fridge':fridge(c,w,h,d)
    else:extra_furniture(c,item,room)

def decorate(root,room,gray):
    c=Craft(root,gray);rid=room['id']
    # Purposeful architectural joinery, aging and the original window locations.
    for x in [-2.76,2.76]:
        if rid=='mart' and x>0:continue
        c.box('Scuffed skirting',(.035,.14,5.52),(x,.15,0),'walnut',.005)
    c.box('Back skirting',(5.52,.14,.035),(0,.15,-2.755),'walnut',.005)
    for x in [-1.95,.98]:
        c.box('Aged wall outlet',(.083,.10,.015),(x,.4,-2.747),'ceramic',.009)
        for xx in [-.014,.014]:c.box('Outlet socket',(.006,.02,.003),(x+xx,.405,-2.737),'iron',.001)
    if rid!='mart':
        for i in range(13):
            slat=c.box('Wood venetian blind slat',(3.15,.017,.082),(-1.1,1.38+i*.103,2.79),'oak',.003);slat.rotation_euler.x=.13
        c.box('Blind headrail',(3.2,.085,.09),(-1.1,2.76,2.79),'walnut',.005)
        for x in [-2.35,.1]:c.rod('Blind cord',(x,1.3,2.742),(x,2.73,2.742),.002,'flax')
        if rid in ['coffee','room']:
            c.rod('Curtain rail',(-2.76,2.9,2.73),(.53,2.9,2.73),.015,'brass')
            for x in [-2.52,.27]:c.curtain('Hanging linen curtain',.38,2.28,(x,2.87,2.68))
    if rid in ['coffee','room','bar']:
        c.cloth('Faded woven rug',2.5,2.35,(-.55,.091,.42),'rug')
        for i in range(32):
            x=-1.79+i*.08
            c.line('Rug fringe',[(x,.085,-.79),(x+.012,.087,-.86),(x+.022,.085,-.91)],.0015,'flax')
    if rid=='coffee':
        c.frame('Roast menu',(.94,2.20,-2.744),1.2,1.33,'copy-coffee',copy_id='coffee')
        c.frame('Daily Coffee storefront photograph',(-2.738,2.17,.54),1.16,.95,'photo-coffee',math.pi/2)
        for y in [1.67,2.18]:
            c.box('Floating ceramic shelf',(1.72,.045,.26),(-1.37,y,-2.64),'oak',.009)
            for k in range(5):c.cup((-2.0+k*.29,y+.035,-2.63),coffee=False)
        c.frame('Small roast print',(-1.25,2.83,-2.744),1.06,.46,'copy-roast',copy_id='roast')
    elif rid=='diner':
        for row in range(5):
            for col in range(18):c.box('Hand-glazed backsplash tile',(.297,.147,.015),(-2.59+col*.305,.94+row*.155,-2.757),'tile-sage',.003)
        c.box('Aged cooker hood',(1.63,.36,.74),(-1.23,2.72,-2.42),'steel',.025)
        c.box('Vent duct',(.38,.53,.34),(-1.23,3.16,-2.58),'steel',.009)
        for x in [-1.8,-.92,-.04,.84]:
            k=round((x+1.8)/.88);c.frame('Diner menu '+str(k),(x,2.08,-2.73),.63,.76,'copy-diner-'+str(k),copy_id='diner-'+str(k))
        c.rod('Utensil hanging rail',(1.43,2.21,-2.57),(2.4,2.21,-2.57),.01,'brass')
        for x in [1.55,1.84,2.13]:
            c.rod('Ladle handle',(x,1.66,-2.57),(x,2.17,-2.57),.007,'steel');c.lathe('Ladle bowl',[(0,0),(.063,.011),(.067,.038),(.06,.045)],(x,1.63,-2.57),'steel',24)
        c.curtain('Linen kitchen towel',.28,.47,(2.54,1.0,-2.44))
    elif rid=='bar':
        c.box('Low dark wood wall panel',(.026,.91,5.45),(-2.749,.57,0),'dark-wood',.004)
        c.box('Wainscot capping',(.052,.043,5.47),(-2.73,1.046,0),'walnut',.005)
        c.frame('Listening-bar poster',(-2.73,2.11,-.5),.82,1.11,'copy-bar',math.pi/2,'bar')
        c.frame('Blue Hour storefront photograph',(-2.73,2.05,1.48),1.14,.82,'photo-bar',math.pi/2)
        c.rod('Brass bar footrail',(-2.31,.25,-.32),(1.83,.25,-.32),.025,'brass')
        for x in [-1.73,-.6,.6]:c.rod('Footrail wall bracket',(x,.25,-.60),(x,.25,-.32),.014,'brass')
    elif rid=='room':
        c.frame('Pinned studio plans',(.92,2.18,-2.74),1.74,.81,'copy-studio',copy_id='studio')
        c.frame('The Next Room storefront photograph',(-2.74,2.03,0),.83,1.01,'photo-room',math.pi/2)
        for z in [-1.54,1.54]:
            g=c.group('Original studio side window',(-2.77,0,z),math.pi/2)
            for x in [-.69,.69]:g.box('Interior window jamb',(.065,1.79,.10),(x,1.82,-.04),'walnut',.005)
            for y in [.96,2.67]:g.box('Interior window sill',(1.43,.065,.14),(0,y,-.04),'oak',.007)
            g.box('Studio window glass',(1.34,1.64,.006),(0,1.82,-.09),'glass',0)
            for j in range(10):g.box('Side-window blind',(1.32,.018,.07),(0,1.34+j*.13,0),'oak',.002)
            for x in [-.66,.66]:g.curtain('Soft window edge curtain',.22,1.54,(x,2.63,.08))
        c.cloth('Work in progress paper',.25,.32,(2.13,.095,-.8),'notes')
        c.cloth('Second page',.24,.3,(1.94,.1,-.64),'notes')
    else:
        c.frame('Chilled goods sign',(0,2.98,-2.69),2.0,.36,'copy-mart',copy_id='mart')
        c.frame('Community notice',(-2.742,2.08,.48),.66,.88,'copy-community',math.pi/2,'community')
    # Ceiling practicals have real shade thickness and a visible warm source.
    for x in ([-1.35,.85] if rid!='room' else [0]):
        z=-.42 if rid in ['diner','bar'] else -.2
        c.cylinder('Ceiling rose',.07,.022,(x,3.44,z),'iron',24);c.rod('Braided lamp cord',(x,3.43,z),(x,2.68,z),.004,'iron')
        if rid=='diner':
            c.lathe('Ribbed paper lantern',[(.11,0),(.21,.06),(.25,.22),(.21,.39),(.11,.44)],(x,2.39,z),'ochre-fabric',48)
            for j in range(9):
                y=j*.049;r=.115+.133*math.sin(j/8*math.pi);c.line('Lantern paper rib',[(x+math.sin(k*math.tau/48)*r,2.39+y,z+math.cos(k*math.tau/48)*r) for k in range(48)],.0025,'walnut',True)
        else:c.lathe('Spun metal lamp shade',[(.27,0),(.29,.018),(.11,.20),(.045,.25),(.039,.25),(.102,.19),(.28,.018)],(x,2.43,z),'brass' if rid=='bar' else 'sage-paint',48)
        c.cylinder('Practical warm diffuser',.14,.009,(x,2.444,z),'lamp',32)
