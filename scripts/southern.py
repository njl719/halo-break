"""South-quarter exteriors in local game units, with no geographic export."""

from math import ceil, cos, sin, pi, sqrt, radians, atan2, degrees, hypot
import numpy as np


def yellow_grid(s, x, q, width, depth, angle=0):
    """Clip each diagonal to the box. Avoid repainting its surroundings."""
    w, d = width/2, depth/2
    def p(u,v):
        return s.local(x,q,u,v,angle)
    corners = [p(-w,-d),p(w,-d),p(w,d),p(-w,d),p(-w,-d)]
    s.stripe('e7b443',corners,.28)
    for a in range(-ceil(w+d),ceil(w+d),3):
        l,r=max(-w,a-d),min(w,a+d)
        if l>=r:continue
        for direction in (-1,1):
            s.stripe('dcad44',[p(l,direction*(l-a)),p(r,direction*(r-a))],.19)


def courts_and_avenue(s):
    path,pad,dot,stripe=s.path,s.pad,s.dot,s.stripe
    box,beam,cross=s.box,s.beam,s.crossing
    light,stone,road='ede8d2','cac5b2','525655'
    # Perimeter lanes, the clinic, service courtyards, and east residence courts.
    for p in [
        [(-252,186),(249,186),(251,491),(248,509),(240,520),(225,527),(107,527)],
        [(-250,186),(-250,498),(-236,529),(-156,529),(-68,527),(-56,517)],
        [(-120,186),(-121,287),(-123,356),(-123,404),(-127,449),(-75,449)],
        [(-240,363),(-148,363),(-122,357),(-83,357)],
        [(-115,227),(-50,227),(41,226)], [(-119,286),(-60,285),(38,285)],
        [(29,186),(32,249),(29,287),(29,350)],
        [(47,184),(46,232),(45,266),(47,288),(48,343),(39,359)],
        [(251,266),(53,266)],[(234,322),(76,322)],[(232,370),(64,370)],
        [(75,267),(74,376),(80,406),(80,464),(83,514)],
        [(145,262),(145,383)],[(210,254),(210,372),(214,411)],
        [(85,418),(227,418),(244,426)],[(91,477),(224,477),(247,477)],[(91,519),(228,519),(240,516)],[(157,426),(157,513)],
        [(-248,456),(-195,454),(-160,468),(-158,522)],
        [(-69,482),(-69,526)], [(-132,457),(-62,457),(-53,473)]
    ]:s.route(p,5.62)
    # Tree-lined walk on the west of the track.
    for x in (-245,-132):
        for j in range(14):
            q=200+11.32*j
            dot('638539',x,q,3.54)
            s.canopy.append((x,q,2.98,8.63,j%3))
    # Striped exercise court beside the circular seminar room.
    pad('48524c',-93,320,26,47,land=2)
    for i in (-1,1):
        for j in range(6):
            pad('7da45d',-93+4.83*i,302+j*6.94,8.6,6.12)
    # The south parking lanes are offset from the main boulevard by an entire park.
    pad('c4c5b8',-34,469,34,108)
    pad(road,-34,469,32.4,109,land=2)
    s.route([(-123,488),(-83,487),(-49,487),(-19,487),(32,487)],5.7)
    for a,b in [(419,479),(490,519)]:
        k=round((b-a)/2.61)
        for x in [-49.65,-37.29,-30.71,-18.35]:
            stripe('eae7d3',[(x,a),(x,b)],.19)
            sign=1 if x<-42 or -34<x<-25 else -1
            for j in range(k+1):
                v=a+(b-a)*j/k
                stripe('dce0d0',[(x,v),(x+5.14*sign,v+.88)],.158)
        for x in [-49.16,-18.84]:
            for t in (a+2.7,b-2.7):
                dot(stone,x,t,2.59)
                dot('728d42',x,t,2.35)
                s.canopy.append((x,t,2.42,6.8,1))
    for q in range(433,516,11):
        for x in [-55,-13]:
            s.canopy.append((x,q,2.89,7.08,(q//11)%5))
    # A clear north-south axis with four elongated planted traffic islands.
    pad(stone,32,434,44.6,160)
    pad(road,32,434,28.4,163,land=2)
    for sign in [-1,1]:
        x=32+sign*13.59
        pad('dcd9ca',x,433,.24,161)
        for q in range(362,506,6):pad('dedac7',32+sign*8.34,q,.18,2.45)
        for j in range(16):
            x=32+sign*19
            q=363+j*9.2
            if min(abs(q-z) for z in (392,430,468,498))<3.2:continue
            pad('819e55',x,q,5.59,6.93)
            s.canopy.append((x,q,2.2,6.69,(j+sign)%3))
        for q in (381,419,457,493):
            # Chevron traffic marks are drawn on the ground, not suspended meshes.
            x=32+sign*9.77
            stripe('e6e4d1',[(x,q-3.1*sign),(x,q+3.1*sign)],.46)
            path('e6e4d1',[(x-1.06,q-1.65*sign),(x,q-3.47*sign),(x+1.06,q-1.65*sign)])
    for j,q in enumerate((374,412,450,488)):
        for color,r in [(light,5.36),('9ea58e',4.86),('547536',4.5),('6d943e',3.41)]:
            path(color,s.oval_track(32,q,19,r,r))
        for i in range(-5,6):
            a=32+sin(i*1.41)*.61
            dot('466b35' if i%2 else '789f43',a,q+i*2.16,1.81)
        if j<3:
            s.route([(46.4,q+18.1),(61,q+18.1),(78,q+16.1)],4.87)
            cross(32,q+19,28.1,4.65)
            cross(47.8,q+18.1,5.32,3.3,90)
    for q in [391,468]:
        s.route([(-15,q),(18,q)],3.55)
        cross(9,q,4.87,3.54,90)
    # Southern teaching square, bus bays, the arced approach and its small gardens.
    s.route([(-116,370),(-83,370),(-58,354),(-40,354),(28,354),(66,354),(76,364)],9)
    s.route([(-120,403),(-84,404),(-54,399)],6.2)
    s.route([(-16,395),(1,391),(17,389)],6.1)
    for r,col in [(34.8,'c3c2ae'),(33.9,road),(24.65,light),(24.12,'436429'),(23.6,'608830')]:
        dot(col,-34,386,r)
    for k in range(32):
        t=360*k/32
        if any(abs(t-j)<12 for j in [0,90,156,270,360]):continue
        stripe('eae7c6',s.arc(-34,386,29.74,None,t,t+4.66,3),.26)
    # Three interlocking lobes form the distinctive planted pinwheel.
    for k in range(3):
        ang=radians(k*120+19)
        def warp(u,v):
            return [-34+u*cos(ang)-v*sin(ang),386+u*sin(ang)+v*cos(ang)]
        edge=[warp(0,0)]
        for t in np.linspace(0,1,25):
            edge.append(warp(19*t-1.8*sin(pi*t),-12.2*t-1.55*sin(pi*t)))
        for t in np.linspace(0,1,26):
            edge.append(warp(19-19*t+3.52*sin(pi*t),-12.2+12.2*t+8.81*sin(pi*t)))
        path('a2cb52',edge)
        p,r=warp(12.34,6.91)
        orient=-degrees(ang)-67
        path('3e602b',s.arc(p,r,6.28,2.79,a=orient))
        path('662d2c',s.arc(p,r,5.84,2.36,a=orient))
        for u in (-3.51,-1.19,1.19,3.51):
            x,q=s.local(p,r,u,0,orient)
            dot('99b540',x,q,1.39)
            s.canopy.append((x,q,1.45,1.38,3))
    dot('598526',-34,386,4.72)
    dot('78a541',-34,386,3.59)
    # Light stone forecourt flanked by triangular beds with clipped yellow markings.
    bulge=[(-59,349),(-50,343),(-42,340),(-26,340),(-18,343),(-9,349)]
    path('e4d8b9',bulge)
    pad('dccfae',-34,342.94,16,11)
    for i in range(-4,5):pad('c5ad87',-34+i*1.81,343,.2,10.8)
    for d in (-1,1):
        path('633b24',[(-34+12*d,343),(-34+21*d,348),(-34+9*d,348)])
        path('574435',[(-34+12*d,344),(-34+18*d,347.4),(-34+10*d,347.4)])
        for x in [17.9,22.9,28]:
            dot('547237',-34+d*x,339,2.66)
            s.canopy.append((-34+d*x,339,2.83,6.48,2 if x>22 else 0))
    pad(road,-34,354.38,17.1,11.7,land=2)
    yellow_grid(s,-34,354.38,15.8,10.7)
    cross(12,354,8.33,4.31,90)
    cross(-76,365.1,5.24,8.65,42)
    # Athletic-centre forecourt, laboratory service lane and small delivery pad.
    pad(road,-131,411,12,38,land=2)
    yellow_grid(s,-131.4,411,10,35)
    s.route([(-145,442),(-117,442),(-101,431),(-83,423),(-72,420)],6.64)
    s.route([(-151,488),(-146,481),(-71,481),(-61,487)],6.46)
    pad('c3c7b6',-173,504,20,38)
    for i in range(10):stripe(light,[(-183,488+i*3),(-176.4,488+i*3)])
    # East footpaths have a narrower red perimeter trail and two pocket gardens.
    for x in [68,89]:
        s.footpath([(x,399),(x-3,421),(x,435),(x,469),(x+5,499),(x+1,524)],2.24)
    trail=[(85,381),(78,392),(77,414),(71,429),(74,451),(89,476),(94,500),(88,519),(67,534),(47,535)]
    path('d4cead',trail,3.62)
    path('af513e',trail,2.93)
    path('a6493a',[(68,537),(126,535),(170,530),(209,530),(234,521),(245,512)],2.51)
    for i,q in enumerate([382,407,431,450,466,485,509]):
        x=60+sin(i*.95)*5
        pad('e3dcc8',x,q,11,13,17)
        for j in range(3):
            px=x+sin(j*2)*4.1
            dot('4b7837',px,q+j*2.9,2.41)
            s.canopy.append((px,q+j*2.9,2.38,5.21+j*1.11,(i+j)%4))
    # Gate approach. Keep the parking rows and storm-water rill separate.
    pad('7d9f54',33,532,89,20,grow=1)
    path('cdc9b6',s.arc(33,523,40,12.22))
    pad('c5bda5',33,530,47,26)
    for sign in (-1,1):
        for i in range(11):
            pad('ebe3ca',33+sign*18.8,521+i*2.1,9.26,.86)
        path('527834',s.arc(33+sign*28.8,529.3,5.46,5.11))
        for i in range(4):
            x=33+sign*(29+4.88*i)
            s.canopy.append((x,531+3*sin(i),2.95,6.17+i*.68,[0,2,3,1][i]))
    pad(road,33,529,27,38,land=2)
    for u in [-12.77,0,12.77]:pad('ded9c5',33+u,528,.24,35.5)
    for q in [519.8,536.1]:yellow_grid(s,33,q,20.36,13.28)
    line=[(-20,536),(-15,524),(-10,520),(-4,518),(6,518),(10,516),(15,514)]
    east=[(55,517),(64,520),
          (72,522),(79,525),(85,524),(91,520),(94,508),(95,491),(96,482),(102,467)]
    for reach in (line,east):
        path('456837',reach,3.92)
        path('2a7898',reach,2.13)
        path('538fa9',reach,.6)
    # Continuous pavement covers the channel under the entrance walkway.
    pad(road,33,512,28,8,land=2)
    pad('6c883d',51.6,528.6,10.3,3.92,grow=0)
    yellow_grid(s,33,519.8,20.36,13.28)
    for x in range(104,234,8):
        pad('648b45',x,534,7.65,12)
        s.canopy.append((x,533+sin(x)*2.2,2.91,7.57,x%4))
    # Western residences and sports park are shaded by taller trees.
    for i in range(21):
        for x,q in [(-69+6.7*sin(i*1.2),411+3.41*i),(-197+4.36*i,473+4.8*sin(i))]:
            s.canopy.append((x,q,2.46+.73*(i%2),7.2+(i%3)*1.4,(i*11)%4))
    # Short connecting paths frame the dorm gardens.
    for x in (100,212,242):
        s.footpath([(x,423),(x+2.1,451),(x+3.1,470),(x+3.1,512)],2.1)
    for i in range(15):
        q=276+i*6.1
        s.canopy.append((50,q,2.46,6.28+sin(i),i%3))


def landmarks(s, bay, drum):
    box,beam,plate,pad=s.box,s.beam,s.plates,s.pad
    white='e8e9e6'
    red,ivory,gray,glass,trim='873f32','e8e6dc','bcc6c9','446477','d4d8d2'
    # Southern teaching hall. Stepped wings flank a deep central bay.
    x,q=-34,330
    for sign in [-1,1]:
        u=x+sign*11.91
        box(red,u,337.18,2.45,1.08,21.42,1.54,solid=True)
        box(white,u,337.18,2.71,1.27,22.94,.18,solid=True)
        for k in range(6):
            y=k*3.57
            box(red,x+sign*14.64,336.32,1.16,3.49,y,3.52,solid=True)
            box('e2e2dc',x+sign*14.61,336.4,1.41,3.71,y+3.27,.22)
        # Side cornices cover the masonry joints, leaving the centre doors clear.
        for j in range(6):
            box('e8e9e6',x+sign*26.86,334.12,24.63,.26,j*3.57+3.08,.32)
            box('7f3934',x+sign*26.86,334.06,24.63,.29,j*3.57+.44,.67)
        box(red,x+sign*17.06,329.05,5.37,9.87,21.07,1.86,solid=True)
        box(white,x+sign*17.06,329.06,5.58,10.05,22.76,.34,solid=True)
    # The parapet sign spans two end supports. Players can walk beneath
    # the central bay in both directions without being caught on the lip.
    for side in (-1,1):
        box(red,x+side*9.56,334.61,.98,2.17,21.42,2.51,solid=True)
        box(white,x+side*9.56,334.61,1.06,2.23,23.76,.19,solid=True)
    box(red,x,334.61,20.2,2.17,23.92,2.88,solid=True)
    box(ivory,x,335.54,19.43,.41,23.96,2.82)
    box('e8e9e6',x,334.58,20.6,2.45,26.8,.27,solid=True)
    plate.append(['南一教学楼','West',x,26.4,335.76,16.73,0,2.71])
    for k in range(3):
        box(gray,x,338.34,8.8-1.35*k,.63,.035*k,.057)
    for sign in [-1,1]:
        # The street-level vestibule has a covered, open centre.
        box('bfc9c7',x+sign*3.98,338.98,.39,.39,0,3.22,solid=True)
        box('bfc9c7',x+sign*4.07,338.94,.72,.55,0,.41,solid=True)
        box('516e7e',x+sign*3.98,338.98,.49,.43,2.75,.41)
    box('e3e4d8',x,338.69,9.37,2.38,3.18,.17,solid=True)
    box('a1a6a6',x,339.89,9.37,.15,3.18,.17)
    # A U-shaped brick courtyard behind the western teaching wing.
    for u in (-119,-73):
        bay(u,383.2,10.1,25.9,0,6,'a44d36',ivory,'brick')
    bay(-96,369.56,43,5.32,0,6,'a44d36',trim,'brick')
    s.path('c6c9b8',s.rect(-96,378,32,8))
    for i in range(3):pad('748e50',-108+i*11.96,377.08,5.89,4)
    # Accessible wings have doors on both short ends. Keep their lanes free.
    # The west student centre surrounds a raised open courtyard.
    for sign in [-1,1]:
        cx=-160+sign*19.04
        m='c75231' if sign<0 else 'becbd1'
        box(m,cx,412,6.08,22.3,0,32.2,solid=True)
        for off in [-1.3,1.3]:
            box('416d89',cx+off,423.28,.87,.34,3.13,26.13)
        box('e6e9e6',cx,412,6.39,22.65,32.16,.31,solid=True)
        box('516e7e',-160+sign*22.08,412,.42,16.1,4.31,21.74)
        for j in range(11):
            box('9ca9ac',-160+sign*22.42,404+j*1.59,.21,.114,4.31,21.74)
        u=-160+sign*16.64
        bay(u,389.15,10.11,23.68,0,7,trim,ivory)
        for off in range(8):
            z=379.4+off*2.64
            box('416d89',-160+sign*21.76,z,.307,2.11,3.86,20.1)
            box('ac5336',-160+sign*21.98,z-.81,.23,.25,3.86,20.1)
        box('e6e9e6',u,389.15,10.21,24.4,25.71,1.72,solid=True)
        for k in range(-2,3):
            box('9ca9ac',u+k*2,389.15,.1,24.4,27.42,.073)
    for side in (-1,1):
        box('ecede9',-160+side*19,412,6.2,23,31.93,.24)
        box('416d89',-160+side*22.18,412,.33,14.86,25.96,4.3)
        for dz in range(10):
            box('bfc9c7',-160+side*22.42,405+dz*1.58,.24,.12,25.89,4.57)
    for i in [0,1,2,13,14,15]:
        a=-175.35+i*2.046
        box('d4d8d2',a,422.37,2.063,1.03,24.99,4.65,solid=True)
        box('bfc9c7',a,422.37,.13,1.26,24.99,4.93,solid=True)
    bay(-160,376,43.47,7.3,0,7,'d8dcd6','e9e8de')
    box('bcc6c9',-160,376,43.69,7.6,25.48,2.02,solid=True)
    pad('d6d2bf',-160,390,21,19)
    for x in (-168,-151):pad('778d42',x,389.51,3.4,14.5)
    # Flat-roofed mechanical workshops with rooftop lanterns and a red loading bay.
    for sign in (-1,1):
        x=-119+sign*29
        box('deddd8',x,497.9,8.06,11.53,14.23,2.42,solid=True)
        for i in range(3):
            box('457599',x-2.21+i*2.21,497.9,1.83,10.1,16.63,.23)
        for i in range(4):
            box('d1d4ce',x-3.33+i*2.21,497.9,.19,11.2,16.73,.22)
    bay(-119,480.4,62,8.64,0,2,'d9d9d0',ivory)
    bay(-75.3,500,13.95,22.6,0,2,'cad0cb',ivory)
    box('d8dcd6',-75.3,511.47,13.94,.45,0,6.78,solid=True)
    for k in [-1,0,1]:
        box('527787',-75.3+4*k,511.77,3.63,.25,.64,4.78)
        box('c24c33',-75.3+4*k,511.92,3.72,.28,5.18,.53)
    for x in (-143,-94):
        for q in [489.73,507.44]:
            box('d7d8d0',x,q,15.61,3.14,0,4.43,solid=True)
            box('e6e9e6',x,q,15.72,3.24,4.43,.23,solid=True)
            for j in range(-2,3):
                box('416d89',x+j*2.96,q+1.64,2.65,.14,.88,2.85)
                box('a74432',x+j*2.96,q+1.73,2.75,.11,3.69,.52)
    # Circular seminar room, link gallery, and ribbed half-barrel laboratory skylight.
    drum(-81,274.72,8.62)
    bay(-81.6,257.28,10.43,17.84,0,4,'d8dcd6',ivory)
    bay(-59.6,241.56,41.16,8.83,0,4,'d7d8d0',ivory)
    box('618190',-31.53,242.06,15.78,5.44,4.97,3.64,solid=True)
    for y in (4.86,8.59):box(white,-31.53,242.06,15.89,5.65,y,.36,solid=True)
    for x in np.arange(-39,-24,1.37):box(gray,x,244.86,.096,.15,4.99,3.53)
    for x in (-38,-26):
        box(gray,x,242.06,.5,.61,0,4.91,solid=True)
    bay(-9,242.7,30.2,10.5,0,4,ivory,'e9e8de')
    box('597b88',-9,242.6,25.1,7.03,14.55,.65,solid=True)
    for i in range(-11,12):
        x=-17.68+i*.357
        y=14.47+sqrt(max(0,16.86-(i*.357)**2))*.86
        box('416d89',x,263.5,.363,10.89,14.28,y-14.28,solid=True)
        if not i%3:
            box('7e9da8',x,263.5,.101,10.98,y,.087)
    for j in range(4):
        q=258.1+3.57*j
        for a in range(16):
            t=(a+.5)*pi/16
            x=-17.68+4.11*cos(t)
            y=14.5+3.53*sin(t)
            box('bfc9c7',x,q,.81,.096,y,.11)
    # Clinic, second entrance and the low market behind the glazed residence.
    bay(-69.5,203.72,58.13,10.84,0,3,'e6e9e6',gray)
    for u in (-94.5,-44.6):bay(u,213.41,7.91,11.19,0,3,gray,ivory)
    bay(-8,215,18.7,11.01,0,3,'d4d5ce',white)
    bay(84,202.8,75,10.16,0,3,'bfc7ce',ivory)
    for i in range(11):
        box('455d66',48+i*7.1,208.19,6.63,1.07,.3,3.29,solid=True)
        box('e8e9e6',48+i*7.1,208.2,6.72,1.23,3.5,.36,solid=True)
    # Curtain wall separated from door and window cut-outs in the playable centre.
    for sign in (-1,1):
        x=87+sign*23.5
        box(glass,x,248.18,17,.28,0,24.94,solid=True)
        for i in range(8):
            box(ivory if i%3 else 'bd774b',x-8.13+i*2.37,248.36,.15,.12,0,25.57)
        for i in range(8):
            box(ivory,x,248.36,17,.13,.31+i*3.57,.154)
    # Three-sided residence courts. Recessed ends keep the rear door accessible.
    for u in [80,134,146,201]:
        bay(u,322.9,8.57,33.6,0,6,'d8dcd6',ivory,'dorm')
        for dz in [-9,-2,5,12]:
            box('ae6751',u-4.332,322+dz,.23,.51,0,21.87)
    for x in (121,183):
        for sign in (-1,1):
            # Solar arrays sit on the inaccessible lateral roofs.
            u=x+sign*18.6
            box('d8a576',u,383,9.33,11.96,25.39,2.35,solid=True)
            box('ae533c',u,383,9.44,11.97,27.55,.32,solid=True)
            box('335685',u,383,8.67,10.81,27.89,.16,solid=True)
            for k in range(-3,4):
                box('829caf',u+k*1.25,383,.096,10.91,28,.085)
            for j in range(8):
                box('9e4431',u,391.62,9.8,.28,j*3.57,.55)
        # Additional panels clear the playable roof spawn, stair and landing.
        box('335685',x,386.94,21.8,3.7,24.99,.237,solid=True)
        for m in range(-9,10):box('74919a',x+m*1.1,386.94,.06,3.83,25.21,.06)


def tower(s,x,q,n,width=42,deep=15.67):
    # The setbacks, lift shafts and roof courts break up the long skyline.
    z=q
    box=s.box
    w=width
    h=n*3.57
    plaster,copper,brick,stone,blue='e5b48b','b36b4d','9a3c28','d4d8d2','36586c'
    s.pad('c5c5b5',x,q,w+3,deep+6)
    recess=3.18 if w>=32 else .4
    # The central stack is set back. The paired outer stacks support the lifts.
    box('b9794e',x,z,w-17.39,deep-recess,0,h,solid=True)
    box('647d86',x,z,w-17.22,deep-recess+.13,h,.36,solid=True)
    for sign in (-1,1):
        u=x+sign*(w/2-4.35)
        box('b9794e',u,z,8.72,deep,0,h,solid=True)
        box('536e80',u,z,8.81,deep+.34,h,.45,solid=True)
        box('526976',u,z,7.66,deep-.97,h+.42,.13)
        for t in (-1,1):
            box(brick,u,z+t*6.4,8.98,3.42,.01,4.47,solid=True)
            box(stone,u,z+t*6.42,8.98,3.42,4.41,.22)
        for i in (-1,1):
            box('9ca9ac',u+i*3.83,z,.13,deep-.97,h+.548,.14)
    for sign in [-1,1]:
        side=x+sign*w/2
        box(brick,side,z,.41,deep,0,5.19,solid=True)
        box(plaster,side,z,.34,deep*.67,5.19,h-5.19)
        box(blue,side+sign*.23,z,.17,deep*.29,5.14,h-5.16)
        for k in range(1,n):
            box(plaster,side+sign*.27,z,.13,deep*.33,k*3.57,.75)
        box(stone,side,z,.35,deep+.13,h,.71)
        for t in [-1,1]:
            u=x+sign*(w*.5-4.69)
            v=z+t*(deep*.5+.96)
            box(copper,u,v,9.38,2.44,0,h+.01,solid=True)
            box(blue,u,v+t*1.18,8.21,.31,1.02,h-1.14)
            box(stone,u,v,9.49,2.71,h,.63,solid=True)
            for off in [-2.81,2.81]:box(plaster,u+off,v+t*1.34,1.26,.23,0,h)
            for k in range(n):
                y=3.57*k
                box(plaster if k>=2 else brick,u,v+t*1.33,9.38,.25,y,1.25)
                box('a0aead',u,v+t*1.425,9.38,.12,y+2.93,.18)
            box(copper,u,v-.26*t,9.12,2.67,h+.43,.35)
            box('526976',u,v-.26*t,8.87,2.45,h+.77,.13)
        if w>=32:
            u=x+sign*(w*.5-10.9)
            box('d79661',u,z+deep*.26,5.1,8.17,h,.56,solid=True)
            box('ad6748',u,z+5.37,5.2,5.6,h+.51,2.65,solid=True)
            box(stone,u,z+5.37,5.39,5.69,h+3.12,.19)
            box('5d7279',u,z+5.37,5.23,5.48,h+3.29,.12)
    for t in [-1,1]:
        v=z+t*((deep-recess)*.5+.04)
        box(blue,x,v,w-17.73,.24,.1,h-.1)
        count=round((w-17.63)/3.16)
        for k in range(count+1):
            u=x+(w-17.63)*(k/max(1,count)-.5)
            box(copper if k%3==0 else plaster,u,v+t*.157,.52 if k%3 else .97,.34,0,h+.21)
        for k in range(n):
            y=3.57*k
            box(plaster if k>=2 else brick,x,v+t*.134,w-17.83,.27,y,1.25)
            box(stone,x,v+t*.162,w-17.87,.29,y+3.23,.1)
        box(stone,x,v,w-17.62,.34,h,.73)
    if w<32:
        box(copper,x,z,6.53,deep+.32,0,h+1.66,solid=True)
        box(stone,x,z,6.77,deep+.49,h+1.66,.24)
    else:
        box('484f56',x,z+2.52,w-15.96,2.45,h+.35,.42,solid=True)
        for j in range(4):
            box('e3e1d8',x-4.28+j*2.76,z+2.53,1.81,1.96,h+.78,.47)


def skyline(s):
    for x,q,n,w in [
        (132,501,14,39),(185,501,14,39),(231,501,14,24),
        (132,453,14,39),(185,453,14,39),(231,453,14,24),
        (234,394,14,22),(234,349,14,22),(234,298,14,22),
        (189,243,15,43),(150,243,15,22),(155,206,13,22),(191,206,13,22)
    ]:tower(s,x,q,n,w)
