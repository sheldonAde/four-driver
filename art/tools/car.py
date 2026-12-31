src=import_raw('car')
car=node('RW_Sedan')
body=node('Body',parent=car)
def carspace(v):
    return (-v.y*4.38,v.x*4.32-.043,(v.z+.245)*3.78)
for i in (1,2,3,4,5,6,7,17,20,23,25,32,33,44):
    source(src,i,'Panel_%02d'%i,'Cream',carspace,body,.21,(1.074,False) if i in (7,20,23,25) else None)
for i in (50,52,53,54):
    source(src,i,'Door handle','Graphite',carspace,body,.53)
for i in (40,41):source(src,i,'Wiper','Graphite',carspace,body,.55)
for side in (-1,1):
    def windowpoint(y,z):return (side*(.836-(z-1.062)*.305),y,z)
    for points in [[(-.199,1.072),(.777,1.072),(.334,1.521),(-.199,1.521)],
        [(-1.16,1.072),(-.303,1.072),(-.303,1.521),(-.88,1.521)]]:
        pts=[windowpoint(*p) for p in points]
        mesh('Door glass',pts,[(0,1,2,3) if side==1 else (0,3,2,1)],'Glass',body)
        tube('Door seal','Graphite',pts,.016,body,8,True)
    bar('Window divider','Graphite',windowpoint(-.886,1.076),windowpoint(-.868,1.515),.012,body)
    box('B pillar','Cream',windowpoint(-.25,1.295),(.084,.098,.532),.014,(0,-side*.295,0),body)
    bar('A pillar','Cream',windowpoint(.80,1.069),windowpoint(.365,1.541),.036,body)
    bar('Rail','Cream',windowpoint(-.98,1.552),windowpoint(.34,1.552),.032,body)
    box('Window ledge','Cream',windowpoint(-.23,1.054),(.083,1.98,.055),.012,g=body)
    box('Indicator','Lens',(side*.881,1.006,.88),(.039,.152,.062),.013,g=body)
    box('Bumper wrap','Graphite',(side*.823,1.919,.511),(.162,.339,.19),.043,g=body)
    box('Bumper end','Graphite',(side*.825,-1.948,.511),(.154,.35,.205),.035,g=body)
box('Underbody','Graphite',(0,0,.404),(1.54,3.76,.183),.08,g=body)
box('Footwell','Band',(0,.529,.316),(1.38,.86,.071),.034,g=body)
box('Front bumper','Graphite',(0,1.986,.515),(1.824,.264,.221),.064,g=body,n=3)
box('Rear bumper','Graphite',(0,-2.005,.512),(1.84,.261,.228),.058,g=body,n=3)
box('Stripe front','Gunmetal',(0,2.111,.563),(1.673,.023,.018),.008,g=body)
box('Stripe rear','Gunmetal',(0,-2.129,.558),(1.685,.023,.018),.008,g=body)
box('Hood support','Cream',(0,1.961,.819),(1.692,.145,.375),.053,g=body)
box('Grille trim','Steel',(0,2.043,.81),(.907,.042,.266),.019,g=body)
box('Grille','Black',(0,2.065,.813),(.882,.038,.238),.012,g=body)
for i in [-2,-1,0,1,2]:box('Fin','Gunmetal',(0,2.087,.817+i*.044),(.857,.022,.016),.004,g=body)
for i in range(-6,7):box('Fin vertical','Graphite',(i*.062,2.082,.819),(.012,.018,.218),.002,g=body)
cyl('Hood badge','Chrome',(0,2.106,.815),.086,.025,(pi/2,0,0),body,28,.007)
cyl('Hood badge core','TealDark',(0,2.122,.815),.070,.016,(pi/2,0,0),body,28,.006)
for side in (-1,1):
    box('Hood mark','Ivory',(side*.02,2.132,.81),(.022,.014,.080),.004,(0,side*.52,0),body)
    x=side*.64
    box('Headlamp rim','Ink',(x,2.033,.822),(.359,.070,.255),.025,g=body)
    box('Headlamp bezel','Silver',(x,2.072,.822),(.333,.048,.232),.018,g=body)
    box('Headlamp','Light',(x,2.099,.822),(.310,.03,.199),.014,g=body)
    box('Reflector','Lens',(side*.851,2.02,.829),(.098,.118,.224),.021,g=body)
    for m in [-3,-2,-1,0,1,2,3]:
        box('Diffuser','Ivory',(x+m*.04,2.116,.822),(.008,.006,.17),.002,g=body)
    box('Lamp line','Pearl',(x,2.119,.839),(.287,.005,.014),.001,g=body)
    box('Fog light','Ivory',(side*.69,2.118,.48),(.138,.018,.053),.007,g=body)
    box('Tail bezel','Ink',(side*.654,-2.088,.823),(.439,.054,.259),.026,g=body)
    box('Tail light','Brake',(side*.665,-2.117,.816),(.364,.032,.21),.013,g=body)
    box('Tail signal','Lens',(side*.747,-2.14,.84),(.169,.014,.095),.006,g=body)
    box('Tail white','Ivory',(side*.537,-2.139,.777),(.108,.016,.058),.006,g=body)
    box('Skirt','Graphite',(side*.866,.109,.413),(.068,1.783,.073),.014,g=body)
    box('Side stripe','Leaf',(side*.921,.112,.658),(.013,1.89,.094),.003,g=body)
    box('Side pin','Lens',(side*.92,.112,.587),(.014,1.89,.023),.004,g=body)
    for i in range(12):
        box('Checker','Ivory',(side*.932,-.802+i*.047,.634+(i%2)*.047),(.009,.047,.047),.002,g=body)
    bar('Mirror stalk','Ink',(side*.786,.621,1.067),(side*.976,.631,1.122),.034,body)
    box('Side mirror','TealDark',(side*1.006,.65,1.14),(.214,.104,.158),.036,(0,0,-.15*side),body)
    box('Side mirror glass','GlassBack',(side*1.003,.59,1.14),(.185,.02,.124),.009,(0,0,-.15*side),body)
    for pos,y in [('F',1.372),('R',-1.16)]:
        tag=pos+('L' if side<0 else 'R')
        wheel=node('Wheel'+tag,(side*.772,y,.354),parent=car)
        rot=(0,pi/2,0)
        cyl('Tire','Tyre',(0,0,0),.354,.219,rot,wheel,40,.037)
        ring('Sidewall','Band',(side*.103,0,0),.278,.011,wheel,rot,40,6)
        cyl('Bead','Black',(side*.101,0,0),.243,.027,rot,wheel,32,.009)
        cyl('Hubcap','Silver',(side*.12,0,0),.223,.022,rot,wheel,32,.008)
        ring('Rim','Chrome',(side*.129,0,0),.208,.012,wheel,rot,32,6)
        cyl('Pressed steel','Chrome',(side*.143,0,0),.125,.043,rot,wheel,20,.016)
        cyl('Axle','Gunmetal',(side*.16,0,0),.062,.022,rot,wheel,16,.006)
        cyl('Hub centre','Apricot',(side*.171,0,0),.042,.012,rot,wheel,16,.004)
        for i in range(10):
            a=2*pi*i/10
            cyl('Rim hole','Ink',(side*.133,.168*sin(a),.168*cos(a)),.025,.007,rot,wheel,9)
            if i%2==0:cyl('Bolt','Steel',(side*.166,.092*sin(a),.092*cos(a)),.014,.018,rot,wheel,6)
        for i in range(24):
            a=2*pi*i/24
            box('Tread','Band',(0,.351*sin(a),.351*cos(a)),(.162,.015,.009),0,(-a,0,.18),wheel)
        box('Wheel arch lining','Ink',(side*.593,y,.509),(.147,.77,.36),.058,g=body)
# Cab, windshield and rear glass fitted separately to keep the driver visible.
for i,sign in enumerate([-1,1]):
    seat=node('Seat'+str(i),(sign*.395,-.105,.51),parent=car)
    box('Seat cushion','Seat',(0,-.126,.022),(.54,.59,.172),.073,g=seat,n=3)
    box('Backrest','Seat',(0,-.319,.36),(.55,.177,.675),.077,rot=(rad(10),0,0),g=seat,n=3)
    box('Seat cover','Ivory',(0,-.278,.504),(.49,.114,.27),.045,rot=(rad(10),0,0),g=seat)
    for x in [-.069,.069]:bar('Headrest leg','Silver',(x,-.38,.618),(x,-.38,.798),.016,seat)
    box('Headrest','Seat',(0,-.392,.802),(.318,.156,.234),.063,g=seat,n=3)
box('Rear bench','Seat',(0,-1.05,.841),(1.482,.32,.506),.075,g=body)
box('Dashboard','Graphite',(0,.575,.939),(1.651,.423,.292),.063,g=body)
bar('Column','Black',(-.4,.55,.831),(-.4,.259,.968),.044,body)
steer=node('CabinWheel',(-.399,.265,.971),(rad(70),0,0),car)
ring('Outer','Graphite',(0,0,0),.196,.02,steer,n=40,m=8)
cyl('Boss','Graphite',(0,0,0),.066,.041,g=steer,n=18)
for a in [0,pi,1.5*pi]:bar('Spoke','Graphite',(0,0,0),(.19*cos(a),.19*sin(a),0),.019,steer)
# A low-poly glass panel with weighted alpha. The top is narrower than the base.
for direction in [-1,1]:
    a,b=(.788,.375) if direction==1 else (-1.478,-1.06)
    pts=[(-.753,a,1.079),(.753,a,1.079),(.643,b,1.524),(-.643,b,1.524)]
    mesh('Windshield' if direction==1 else 'Rear window',pts,[(0,3,2,1) if direction==1 else (0,1,2,3)],'Glass',body)
    tube('Window gasket','Graphite',pts,.014,body,6,True)
box('Rear panel','Cream',(0,-2.015,.846),(1.722,.124,.39),.035,g=body)
box('Roof base','Graphite',(0,-.18,1.652),(.782,.372,.071),.032,g=body)
box('School sign','Lens',(0,-.18,1.782),(.735,.308,.242),.047,g=body,n=3)
for side in [-1,1]:
    box('Lightbox','Ivory',(0,-.18+side*.154,1.783),(.632,.014,.167),.006,g=body)
    box('Number plate frame','Black',(0,side*2.137,.537 if side==1 else .779),(.602,.042,.168),.014,g=body)
    box('Number plate','Yellow',(0,side*2.163,.537 if side==1 else .779),(.572,.019,.149),.007,g=body)
save('sedan')
# Cars seen across the road share a lightweight copy of the same asset.
# This pass discards the tiny grille and tyre details, and collapses bevels.
parked=[]
extras=[]
for ob in car.children_recursive:
    if ob.type!='MESH':continue
    ignore=('Rim hole','Sidewall','Bolt','Tread','Rim.','Rim','Bead','Pressed steel',
            'Hub centre','Fin vertical','Fin.','Diffuser','Headrest leg','Tube',
            'Wiper','Checker','Side mirror glass','Spoke','Seat cover','Stripe')
    if ob.name.startswith(ignore):continue
    parked.append(ob)
    if len(ob.data.vertices)>60 or len(ob.modifiers)>0:
        mod=ob.modifiers.new('Distant vehicle','DECIMATE')
        mod.ratio=.13 if len(ob.data.vertices)>109 else .25
        mod.use_collapse_triangulate=True
        extras.append((ob,mod))
save('parked',parked)
for ob,mod in extras:ob.modifiers.remove(mod)
env()
camera('Front three quarter',(-4.3,6.4,2.69),(0,0,.824),lens=47)
render('sedan',1260,805,True)
camera('Reverse three quarter',(4.25,-5,2.54),(0,0,.84),lens=44)
render('sedan-rear',1100,730,True)
camera('Profile',(-5,.005,1.08),(0,0,.946),ortho=5.12)
render('sedan-side',1280,640,True)
blend('sedan')
