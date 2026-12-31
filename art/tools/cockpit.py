import random
rng=random.Random(426)
root=node('Cockpit')
station=node('CabinShell',parent=root)
front=(pi/2,0,0)
# Vinyl dash cap, rolled seam, glovebox, kick panels, door trims and glass frames.
def part(n,k,p,d,r=.006,rot=None,g=station,e=2):
    return box(n,k,p,d,r,rot,g,e)
part('Dash moulding','Vinyl',(0,.565,.937),(1.834,.39,.202),.043,e=4)
part('Defroster ledge','Dash',(0,.680,1.018),(1.77,.236,.056),.022,e=3)
part('Dashboard seam','Ink',(0,.602,1.043),(1.71,.005,.004),.001)
part('Brow','Ink',(0,.40,.85),(1.77,.067,.044),.012)
part('Lower dash','Tan',(0,.57,.731),(1.799,.353,.218),.037)
part('Glovebox edge','Stitch',(.477,.387,.732),(.565,.029,.182),.012)
part('Glovebox lid','Apricot',(.477,.367,.734),(.552,.029,.169),.012)
part('Handle recess','Ink',(.47,.349,.777),(.139,.016,.035),.006)
part('Handle','Tan',(.47,.334,.777),(.119,.027,.022),.005)
part('Footwell','Mat',(0,.599,.363),(1.7,.1,.563),.024)
part('Floor','Mat',(0,0,.19),(1.62,1.2,.075))
part('Console bridge','Graphite',(.097,.143,.437),(.441,.458,.501),.036)
part('Bridge cap','Vinyl',(.098,.129,.688),(.408,.39,.075),.029)
part('Dash break','Graphite',(-.375,.343,.753),(.6,.163,.284),.03)
for j in range(2):
    x=(-.39,.328)[j]
    for m in range(12):
        part('Defroster','Black',(x+.019*m,.724,1.047),(.012,.039,.004),.001)
for side in (-1,1):
    x=side*.878
    part('Door','Tan',(x,.00,.633),(.12,1.35,.656),.024)
    part('Door card','Vinyl',(side*.816,.0,.727),(.018,.936,.274),.008)
    part('Sill','Graphite',(side*.865,.003,.994),(.134,1.432,.094),.023)
    part('Pull','Stitch',(side*.789,.141,.824),(.043,.22,.048),.015)
    part('Chrome door lever','Silver',(side*.779,.174,.826),(.034,.116,.018),.006)
    part('Winder','Ink',(side*.785,.248,.662),(.075,.095,.027),.008,(rad(35),0,0))
    cyl('Lock pin','Steel',(side*.83,.211,1.019),.008,.057,g=station)
    cyl('Lock tip','Graphite',(side*.83,.211,1.051),.011,.023,g=station,b=.003)
    # Pillar is located behind the window gasket, opening up space above the road.
    p0,p1=(side*.851,.652,1.031),(side*.72,.18,1.613)
    bar('A pillar','Apricot',p0,p1,.051,station,8)
    bar('Window rubber','Ink',V(p0)+V((-side*.032,.025,0)),V(p1)+V((-side*.032,.025,0)),.035,station,8)
    bar('Window rubber outside','Graphite',V(p0)+V((side*.037,0,0)),V(p1)+V((side*.037,0,0)),.027,station,8)
    bar('Pillar bead','Cream',V(p0)+V((side*.009,-.032,-.018)),V(p1)+V((side*.009,-.032,-.018)),.016,station,8)
    part('Wing mirror body','Ink',(side*.952,.427,1.071),(.221,.055,.124),.023,(0,0,-side*.38))
    part('Wing mirror plate','GlassBack',(side*.941,.396,1.071),(.201,.009,.105),.004,(0,0,-side*.38))
    bar('Wing mount','Graphite',(side*.841,.46,.997),(side*.946,.45,1.048),.027,station)
part('Headliner','Apricot',(0,-.07,1.592),(1.51,.774,.043),.015)
part('Ceiling seam','Graphite',(0,.27,1.559),(1.294,.044,.028))
# Wipers and the leading bonnet lip.
part('Hood','Cream',(0,1.39,.904),(1.677,1.23,.066),.031,(rad(-4),0,0))
for x in (-.44,.164):
    bar('Blade','Rubber',(x-.212,.765,1.064),(x+.232,.754,1.079),.0065,station,8)
    bar('Wiper arm','Graphite',(x+.248,.735,1.045),(x,.752,1.075),.006,station,8)
    part('Blade clip','Ink',(x,.751,1.074),(.064,.013,.021),.004)
# Instrument binnacle. The dial graphics in Three use the matching face centres.
pod=node('Cluster',(-.401,.36,1.008),(rad(-12),0,0),station)
part('Binnacle','Graphite',(0,.076,0),(.526,.204,.218),.048,g=pod,e=5)
part('Binnacle seam','Dash',(0,-.021,0),(.477,.036,.19),.016,g=pod,e=4)
part('Well','Black',(0,-.043,0),(.458,.018,.174),.008,g=pod)
for x in (-.106,.037):
    cyl('Instrument ring','Gunmetal',(x,-.058,0),.071,.014,front,pod,56,.004)
    cyl('Instrument face','Ink',(x,-.068,0),.065,.013,front,pod,48,.004)
for z in (-.036,.033):
    cyl('Auxiliary ring','Gunmetal',(.149,-.055,z),.032,.014,front,pod,36,.004)
    cyl('Auxiliary dial','Ink',(.149,-.064,z),.029,.014,front,pod,32)
# Square vents, mechanical climate sliders, radio, hazard switch and ignition.
def vent(x,width,z=.962):
    part('Vent case','Band',(x,.365,z),(width+.02,.051,.105),.012)
    part('Vent well','Black',(x,.336,z),(width,.014,.078),.005)
    for i in range(-2,3):
        part('Louver','Dash',(x,.325,z+i*.014),(width-.009,.018,.006),.002,(rad(11),0,0))
    part('Slider','Steel',(x-.016,.308,z+.003),(.026,.017,.012),.003)
for x in (-.745,-.046,.077,.716):vent(x,.103 if abs(x)>.4 else .114)
part('Controls','Graphite',(.015,.389,.82),(.285,.071,.32),.021)
part('Inlay','Ink',(.015,.305,.87),(.265,.036,.067),.008)
for i in range(-2,3):
    part('Blank switch' if i else 'Hazards','Gunmetal' if i else 'Red',(.015+i*.051,.282,.867),(.046,.024,.042),.006)
for i in (-1,1):
    bar('Triangle','Pearl',(.015,.267,.879),(.015+i*.012,.267,.858),.0018,station,6)
bar('Triangle','Pearl',(.003,.267,.858),(.027,.267,.858),.0018,station,6)
part('Climate','Ink',(.015,.297,.754),(.25,.029,.091),.009)
for i in (0,1):
    z=.77-i*.034
    part('Track','Black',(-.019,.275,z),(.157,.009,.011),.003)
    for j in range(12):
        part('Temperature','Blue' if j<6 else 'Red',(-.083+.012*j,.27,z+.011),(.011,.005,.006),.001)
    part('Climate lever','Steel',(-.047+i*.051,.265,z),(.012,.016,.018),.002)
cyl('Fan switch','Dash',(.094,.266,.754),.032,.037,front,station,16,.005)
part('Fan switch mark','Ivory',(.094,.245,.77),(.005,.003,.018),.001)
bar('Steering column','Graphite',(-.385,.133,.985),(-.385,.431,.79),.061,station)
for side in (-1,1):
    bar('Stalk','Gunmetal',(-.385,.256,.917),(-.385+side*.178,.226,.956),.007,station,10)
    bar('Stalk grip','Graphite',(-.385+side*.143,.232,.952),(-.385+side*.191,.221,.959),.013,station,12,edge=.004)
# Active red push contact with its own local surface marker for the right palm.
key=node('Key',(-.128,.254,.89),parent=root)
cyl('Ignition lock','Steel',(0,0,0),.028,.071,front,key,28,.006)
cyl('Ignition rim','Ink',(0,-.038,0),.025,.017,front,key,22,.003)
cyl('Switch','Red',(0,-.049,0),.021,.017,front,key,22,.004)
node('KeyContact',(0,-.058,0),parent=key)
# Wheel, soft spokes, accent tape, stitching and rubbed spots on the rim.
hub=V((-.385,.135,.985))
wheel=node('Wheel',hub,(rad(70),0,0),root)
node('RimSurface',(-.19,0,0),parent=wheel)
node('HornContact',(0,0,.05),parent=wheel)
ring('Steering rim','Rubber',(0,0,0),.19,.019,wheel,n=88,m=16)
ring('Centre tape','Yellow',(0,0,0),.19,.0202,wheel,n=9,m=16,a=pi/2-.076,b=pi/2+.076)
for i in (-1,1):
    a=pi/2+i*.076
    ring('Tape edge','Lens',(0,0,0),.19,.0204,wheel,n=2,m=16,a=a-.006,b=a+.006)
    ring('Thumb rest','Graphite',(0,0,.002),.19,.0208,wheel,n=14,m=12,a=(pi if i<0 else 0)-.27,b=(pi if i<0 else 0)+.19)
    prism('Spoke','Graphite',[(i*.021,.033),(i*.181,.014),(i*.182,-.034),(i*.114,-.025),(i*.069,-.044),(i*.038,-.018)],-.006,.033,wheel,.008)
    bar('Spoke accent','Gunmetal',(i*.073,.009,.01),(i*.166,.003,.01),.003,wheel,8)
prism('Lower spoke','Graphite',[(-.066,-.005),(-.036,-.065),(-.025,-.158),(-.033,-.186),(.033,-.186),(.025,-.158),(.036,-.065),(.066,-.005)],-.008,.033,wheel,.009)
cyl('Boss','Ink',(0,0,.005),.077,.051,g=wheel,n=48,b=.012)
cyl('Horn pad','Vinyl',(0,0,.031),.066,.033,g=wheel,n=48,b=.01)
ring('Horn ring','Gunmetal',(0,0,.047),.052,.0016,wheel,n=44,m=6)
for side in (-1,1):
    part('V emblem','Silver',(side*.007,0,.05),(.007,.03,.004),.0015,(0,0,-side*.47),wheel)
for i in range(62):
    a=i*pi*2/62
    if abs(a-pi*.5)<.12 or abs(sin(a))<.29:continue
    bar('Stitch','Stitch',(.178*cos(a),.178*sin(a),.015),(.174*cos(a+.023),.174*sin(a+.023),.011),.0008,wheel,5)
for i in range(29):
    a=rng.choice([.61,2.56,3.7,5.69])+rng.uniform(-.17,.17)
    r=rng.uniform(.185,.197)
    zz=sqrt(.019**2-(r-.19)**2)
    ball('Scuff','Gunmetal',(r*cos(a),r*sin(a),zz),(.0007,rng.uniform(.0012,.0052),.00025),wheel,(0,0,a),n=7,m=4)

# Lever coordinates are shared with the client. Local +Z is the shaft axis.
gear=node('Shifter',(.008,.202,.722),parent=root)
part('Shift plinth','Black',(.008,.202,.714),(.194,.195,.039),.017,e=3)
for j in range(5):
    size=.155-j*.022
    part('Gaiter','Band' if j%2==0 else 'Rubber',(0,0,.011+j*.014),(size,size,.031),.014,g=gear,e=3)
cyl('Lever','Silver',(0,0,.107),.0125,.098,g=gear,n=16)
cyl('Collar','TealDark',(0,0,.141),.022,.016,g=gear,n=24,b=.004)
knob=node('Knob',(0,0,.17),parent=gear)
loft('Grip','Graphite',[(0,0,z,r,r) for z,r in [(-.039,.018),(-.024,.031),(-.008,.04),(.008,.042),(.022,.037),(.034,.028)]],24,knob)
ring('Gear ring','Silver',(0,0,.033),.028,.0024,knob,n=26,m=8)
cyl('Enamel','Ink',(0,0,.035),.026,.004,g=knob,n=26)
for x in [-.012,.012]:
    part('H pattern','Ivory',(x,0,.037),(.0018,.026,.0014),.0004,g=knob)
part('H pattern','Ivory',(0,0,.037),(.024,.0019,.0014),.0004,g=knob)
part('Brake plinth','Ink',(.234,.112,.738),(.118,.323,.102),.024,e=4)
part('Brake slot','Black',(.234,.104,.784),(.073,.26,.017),.007)
lever=node('Handbrake',(.234,-.009,.777),(rad(29),0,0),root)
bar('Lever pin','Steel',(0,0,0),(0,.235,0),.014,lever)
bar('Hand grip','Rubber',(0,.106,0),(0,.257,0),.024,lever,20,edge=.008)
bar('Lever band','Brake',(0,.226,0),(0,.241,0),.0243,lever,20)
bar('Lever button','Chrome',(0,.252,0),(0,.273,0),.015,lever,16,edge=.003)
tip=node('BrakeTip',(0,.208,0),parent=lever)
# Rear view mirror and red woven luck knot.
part('Mirror','Rubber',(.006,.304,1.385),(.274,.034,.085),.015,e=4)
part('Mirror backing','TealDark',(.006,.285,1.385),(.252,.009,.066),.004)
bar('Mirror mount','Graphite',(.006,.309,1.4),(.006,.332,1.564),.016,station)
knot=node('Knot',(.07,.316,1.348),parent=root)
bar('Cord','Red',(0,0,0),(0,0,-.055),.0023,knot,8)
ball('Bead','Red',(0,0,-.027),(.007,.007,.007),knot)
for i in range(4):
    a=pi/2*i
    ring('Braid','Brake',(sin(a)*.025,0,-.071+cos(a)*.025),.011,.0035,knot,front,19,7)
for j in [-1,1]:
    for n in range(3):
        x=(n-1)*.009
        bar('Woven','Red',(x-.014,j*.002,-.071-j*(.014+x)),(x+.014,j*.002,-.071+j*(.014-x)),.0035,knot,9)
ball('Knot centre','Red',(0,0,-.071),(.009,.008,.009),knot)
ball('Gold bead','Yellow',(0,0,-.11),(.009,.009,.009),knot)
for j in range(7):
    bar('Tassel','Red' if j%2 else 'Brake',((j-3)*.001,0,-.118),((j-3)*.003,(j%2)*.003,-.167+.002*(j%3)),.0028,knot,7)
bar('Band','Lens',(0,0,-.122),(0,0,-.128),.0078,knot,12)
# Hands: closed volumetric grips, independent wrists with IK targets. Merge the
# sculpt pieces using Blender's voxel remesher to remove internal intersections.
def sculpt(name,grip):
    bits=[o for o in grip.children if o.type=='MESH']
    activate(bits[0])
    for obj in bits:obj.select_set(True)
    bpy.ops.object.join()
    o=bpy.context.object
    o.name=name
    o.data.remesh_voxel_size=.00152
    bpy.ops.object.voxel_remesh()
    sm=o.modifiers.new('Palm smoothing','SMOOTH')
    sm.iterations=6;sm.factor=.82
    dec=o.modifiers.new('Clean silhouette','DECIMATE')
    dec.ratio=.094
    for m in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=m.name)
    for f in o.data.polygons:f.use_smooth=True
    # Shape-key deformation only affects the distal fingers. Palm and wrist keep
    # the same local anchor, whether reaching or closing around a contact.
    o.shape_key_add(name='Closed')
    key=o.shape_key_add(name='Open')
    local=o.matrix_local.copy();inverse=local.inverted()
    for v in key.data:
        p=local@v.co
        x,y,z=p
        def u(a):return min(1,max(0,a))
        if name=='WheelGripMesh':
            bend=u((x+.036)/.055)*u((y+.012)/.04)
            thumb=u((-y+.001)/.021)*u((x+.013)/.038)*u((z+.01)/.045)
            p.x+=bend*(.030+max(.0,.022-y))+.012*thumb
            p.y+=bend*.005+thumb*.004
            p.z+=bend*z*.135+.021*thumb
        else:
            bend=u((y-.014)/.031)
            tip=u((.035-z)/.046)*bend
            thumb=u((-y-.02)/.024)*u((.043-x)/.05)
            p.x-=.021*bend+.016*tip+.013*thumb
            p.y+=.033*tip+.003*thumb
            p.z+=.032*tip+.004*bend+.008*thumb
        v.co=inverse@p
    node('PalmL' if name=='WheelGripMesh' else 'PalmR',parent=grip)
def flesh(g,p,r):ball('Skin','SkinWarm',p,r,g,n=18,m=12)
def finger(g,pts,width):
    tube('Finger','SkinWarm',pts,width,g,12)
    for p,r in zip(pts,width):flesh(g,p,(r,r,r))
left=node('GripL',(-.57,.151,1.027),parent=root)
flesh(left,(-.038,-.017,-.004),(.038,.039,.055))
flesh(left,(-.039,-.038,-.019),(.039,.043,.040))
flesh(left,(-.014,-.029,.017),(.035,.021,.03))
for i in range(4):
    z=.035-.022*i
    x=z*.20
    r=.0117-.0004*i
    finger(left,[(x-.045,.001,z),(x-.032,.024,z),(x-.004,.033,z),
      (x+.017,.029,z+.001),(x+.025,.014,z+.004),(x+.024,.003,z+.007)],
      [r*1.32,r*1.13,r,r*.96,r*.91,r*.79])
finger(left,[(-.018,-.036,.003),(.001,-.037,.016),(.017,-.03,.033),(.021,-.019,.046),(.019,-.011,.052)],
       [.023,.019,.015,.014,.0125])
sculpt('WheelGripMesh',left)
leftw=node('WristL',(-.042,-.055,-.023),parent=left)
right=node('GripR',(.008,.202,.892),parent=root)
flesh(right,(.041,.008,.008),(.044,.048,.044))
flesh(right,(.061,-.016,-.002),(.041,.052,.041))
flesh(right,(.032,.012,.028),(.035,.046,.025))
for i in range(4):
    x=.043-.021*i
    r=.0118-.00065*(3-i)
    finger(right,[(x+.015,.021,.032),(x+.008,.04,.034),(x,.052,.018),
            (x-.01,.049,-.003),(x-.011,.039,-.014)],
            [r*1.24,r*1.12,r,r*.93,r*.85])
finger(right,[(.047,-.019,.006),(.031,-.036,.006),(.015,-.048,.005),(-.003,-.048,-.002),(-.016,-.044,-.006)],
       [.023,.019,.016,.014,.012])
sculpt('StickGripMesh',right)
rightw=node('WristR',(.074,-.029,-.007),parent=right)
# Forearms point down local +Z. Their stretch is solved from elbow and wrist.
bpy.context.view_layer.update()
for side,tag,wrist in [(-1,'L',leftw),(1,'R',rightw)]:
    end=wrist.matrix_world.translation
    elbow=V((-.7,-.138,.812)) if side<0 else V((.271,-.03,.772))
    direct=end-elbow
    base=node('Arm'+tag,elbow,direct.to_track_quat('Z','Y'),root)
    base.scale.z=direct.length/.32
    loft('Arm skin','SkinWarm',[(0,0,z,x,x*.95) for z,x in [
        (-.02,.035),(.00,.054),(.04,.060),(.076,.059),(.116,.055),(.212,.043),(.263,.039),(.29,.038),(.313,.037),(.331,.028),(.339,.009)]],18,base)
    if side<0:
        cyl('Wristband','Denim',(0,0,.262),.0415,.018,g=base,n=24,b=.002)
        cyl('Band line','Sky',(0,0,.262),.042,.003,g=base,n=24)
    else:
        cyl('Driver wristband','Brake',(0,0,.265),.0413,.018,g=base,n=24,b=.002)
        cyl('Driver line','Amber',(0,0,.265),.042,.003,g=base,n=24)
    cyl('Short cuff','Sleeve',(0,0,.008),.077,.097,g=base,n=18,b=.008)
    cyl('Hem stitch','Cuff' if side<0 else 'Brake',(0,0,.043),.0774,.009,g=base,n=18,b=.002)
    upper=node('Sleeve'+tag,elbow,direct.to_track_quat('Z','Y'),root)
    cyl('Shirt','Sleeve',(0,0,-.06),.078,.214,g=upper,n=18,b=.007)
    cyl('Folded hem','Chest',(0,0,.042),.081,.041,g=upper,n=18,b=.006)
    cyl('Sleeve piping','Cuff',(0,0,.05),.0814,.006,g=upper,n=18)
    ball('Knee'+tag,'Pants',(-.39+side*.148,.091,.697),(.108,.142,.14),root)
# Editable viewport cameras can be used for alignment without the runtime.
save('cockpit')
env()
cam=camera('Eye',(-.265,-.38,1.26),(0,0,0),lens=19.1,rotation=(rad(78),0,0))
render('cockpit-block',1400,788,True)
if 'fast' not in ARGS:render('cockpit',1536,864,False)
camera('Grip detail',(-.26,-.266,1.39),(-.3,.099,1.022),lens=22)
render('hand-check',1220,720,True)
bpy.context.scene.camera=cam
blend('cockpit')
