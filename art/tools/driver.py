src=import_raw('driver')
driver=node('Instructor')
# Belt origin. Seated figure in a left hand drive car. Head centred over collar.
body=node('Torso',(0,0,.661),parent=driver)
pose=lambda v: V((-v.y*1.46,(v.x-.053)*1.60,(v.z+.043)*1.55))
def piece(i,s,k,g=body,mapper=pose,r=.3):
    return source(src,i,s,k,mapper,g,r)
for i in (3,17):piece(i,'Work shirt','Chest')
for i in (25,27):piece(i,'Collar','Sleeve')
for i in (36,42):piece(i,'Patch pocket','Sleeve')
for i in (22,31,23):piece(i,'Flap','Chest')
for i in (58,63):piece(i,'Snap','Ivory')
for i in (16,21):piece(i,'Shoulder tab','Denim')
for i in (37,):piece(i,'Brass buckle','Yellow')
for i in (40,41,43,44,47,48,52,53,57,60):piece(i,'Belt','Graphite')
piece(34,'Throat','Skin')
# The original cap emblem and unreadable chest letters are removed.
box('Badge base','Pearl',(.115,.135,.322),(.087,.010,.029),.004,rot=(0,0,rad(-8)),g=body)
box('Badge stripe','Leaf',(.115,.140,.32),(.071,.005,.009),.002,rot=(0,0,rad(-8)),g=body)
ball('Shirt lining','Chest',(0,-.012,.862),(.185,.136,.216),driver)
ball('Hips','Pants',(0,-.014,.634),(.169,.147,.095),driver)
ball('Waistband','Graphite',(0,-.013,.661),(.172,.148,.046),driver)
h=node('Head',(0,0,.661+(.277+.043)*1.55),parent=driver)
def face(v):return -v.y*1.56,(v.x-.053)*1.63,(v.z-.277)*1.55
for i in (6,32,33):piece(i,'Face','SkinWarm',h,face,.42)
for i in (24,26,45,46,49,59,51):piece(i,'Hair','Hair',h,face,.48)
piece(39,'Nose','Flushed',h,face,.5)
for i in (8,20,38):piece(i,'Cap','Cap',h,face,.48)
piece(11,'Visor','Denim',h,face,.4)
for side in [-1,1]:
    x=side*.051
    # Purpose-built sclera and pupil replace open eye shells in the generated mesh.
    ball('Eye','Pearl',(x,.14,.129),(.0285,.021,.032),h,n=18)
    ball('Pupil','Hair',(x,.157,.129),(.017,.010,.022),h,n=16)
    ball('Glint','Pearl',(x-.006,.166,.137),(.0046,.003,.005),h,n=10,m=6)
    ball('Cheek','Cheek',(side*.091,.139,.086),(.015,.005,.008),h,rot=(0,0,side*rad(-36)))
ball('Cap button','Amber',(0,-.032,.326),(.022,.023,.014),h)
box('RW patch','Amber',(0,.123,.279),(.106,.021,.058),.008,rot=(rad(10),0,0),g=h)
for side in [-1,1]:
    box('Hat insignia','Denim',(side*.018,.135,.279),(.015,.007,.039),.002,rot=(0,side*.4,0),g=h)
# Upper arms have their own shoulder origin, pronated forearms have elbow origins.
for side in [-1,1]:
    tag='L' if side<0 else 'R'
    P=V((side*.19,-.027,.995))
    E=V((side*.245,.102,.806))
    W=V((side*.145,.358,.954 if side<0 else .924))
    palm=V((side*.153,.421,.991 if side<0 else .97))
    def link(label,a,b,axis):
        return node(label+tag,a,axis.rotation_difference((b-a).normalized()),driver)
    arm=link('UpperArm',P,E,V((side,0,0)))
    def upper(v):return -v.y*1.87-side*.227,(v.x-.023)*1.44,(v.z-.166)*1.43
    piece(30 if side<0 else 19,'Sleeve','Sleeve',arm,upper)
    piece(14 if side<0 else 10,'Trim','Cuff',arm,upper)
    ball('Sleeve cap','Sleeve',(side*.018,0,0),(.101,.105,.101),arm)
    ball('Shoulder lining','Chest',(side*.136,-.028,.972),(.088,.132,.129),driver)
    ball('Elbow','SkinWarm',E,(.069,.063,.062),driver)
    fore=link('Forearm',E,W,V((side,0,0)))
    def forearm(v):return (-v.y-side*.245)*2.10,(v.x-.025)*1.26,(v.z-.16)*1.27
    piece(15 if side<0 else 12,'Forearm skin','SkinWarm',fore,forearm,.37)
    hand=link('Hand',W,palm,V((side,0,0)))
    def palmshape(v):
        u=abs(v.y)-.37
        curl=max(0,u-.052)
        return side*(u*1.3-curl*.38),(v.x-.025)*1.1,(v.z-.15)*1.1-curl*1.43
    piece(5 if side<0 else 4,'Palm','SkinWarm',hand,palmshape,.34)
    ball('Wrist','SkinWarm',W,(.044,.047,.046),driver)
    # Split and cap both trouser legs in mesh space; every joint can be posed in Blender.
    H=V((side*.091,0,.627))
    K=V((side*.148,.342,.738))
    A=V((side*.149,.616,.428))
    thigh=link('Thigh',H,K,V((0,0,-1)))
    shin=link('Shin',K,A,V((0,0,-1)))
    def pants(v):
        return (-v.y-side*.079)*1.27,(v.x-.057)*1.15,(v.z+.040)*1.95
    def shinmap(v):
        return (-v.y-side*.092)*1.25,(v.x-.050)*1.18,(v.z+.225)*2.05
    idx=1 if side<0 else 2
    source(src,idx,'Thigh mesh','Pants',pants,thigh,.148,(-.367,True))
    source(src,idx,'Shin mesh','Pants',shinmap,shin,.17,(.023,False))
    ball('Knee','Pants',K,(.090,.098,.104),driver)
    ball('Sock','Pants',A,(.06,.057,.064),driver)
    shoe=node('Shoe'+tag,A,(rad(19),0,side*rad(-5)),driver)
    def footwear(v):return (-v.y-side*.121)*1.10,(v.x-.007)*1.38,(v.z+.416)*1.37
    for i,col in [((13 if side<0 else 18),'Boot'),((9 if side<0 else 7),'Ivory'),((29 if side<0 else 28),'Pearl')]:
        piece(i,'Trainer',col,shoe,footwear,.21)
    for j in range(3):box('Lace','Pearl',(0,.105+j*.019,-.002-j*.005),(.081,.009,.006),.002,g=shoe)
    box('Heel patch','Amber',(0,-.062,-.04),(.069,.025,.031),.006,g=shoe)
save('driver')
env()
camera('Seated pose',(1.68,2.7,1.82),(0,.22,.823),ortho=1.96)
render('driver',930,970,True)
camera('Profile',(-2,.04,.965),(0,.22,.81),ortho=1.77)
render('driver-side',860,920,True)
blend('driver')
