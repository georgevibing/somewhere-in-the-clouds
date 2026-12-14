# SPDX-FileCopyrightText: 2026 georgevibing and contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# See licenses/GPL-3.0-or-later.txt for the script's license.
# The exported dock-ironwork.glb uses the project's MIT license.

"""Blender 5.1. Run in background with --factory-startup --python this-file.
Coordinates below are in metres, with Y up, Z facing the street. The pivot of
each casting is on the wall side. Keep the patterns separate for instancing.
"""
from pathlib import Path
from math import cos, sin, tau, pi
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'assets' / 'dock-ironwork.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
# Painted graphite, rubbed edges, fired enamel and gold inlay.
IRON = 0x38313A
COPPER = 0xA1633B
BRASS = 0xE2A657
GOLD = 0xFFCE77
BLACK = 0x251D26
TEAL = 0x346668
AMBER = 0xB9753C

def rgb(tint):
    return [((tint >> shift & 255) / 255.0) ** 2.2 for shift in (16,8,0)]

def start():
    global vertices, colours, faces, hard
    vertices, colours, faces, hard = [], [], [], set()

def row(points, tint, shade=1):
    tint = rgb(tint)
    ids = []
    for x,y,z in points:
        ids.append(len(vertices))
        vertices.append((x,-z,y))
        # Uneven patination catches in the darker folds.
        age = shade * (0.95 + 0.045*sin(x*11+y*5)*cos(8*z+12*y))
        colours.append(tuple(min(1,v*age) for v in tint)+(1,))
    return ids

def face(v, flat=False):
    if flat:
        hard.add(len(faces))
    faces.append(v)

def bridge(a,b,closed=True):
    for i in range(len(a) if closed else len(a)-1):
        j = (i+1)%len(a)
        face([a[i],a[j],b[j],b[i]])

def loft(rings):
    prev=None
    for ring in rings:
        if prev is None:
            face(ring[::-1],True)
        else:
            bridge(prev,ring)
        prev=ring
    face(prev,True)

def turned(x,z,rows,n=12,flute=0):
    def ring(y,r,c):
        for i in range(n):
            angle=tau*i/n
            radius=r*(1+flute*cos(pi*i))
            yield (x+sin(angle)*radius,y,z+cos(angle)*radius)
    loft([row(ring(y,r,c),c) for y,r,c in rows])

def jewel(x,y,z,rx,ry,depth,colour,n=12):
    loft([row([(x+rx*r*cos(tau*i/n),y+ry*r*sin(tau*i/n),z+depth*d) for i in range(n)],c)
          for r,d,c in [(0.92,-0.1,COPPER),(1,0,BRASS),(0.96,0.25,GOLD),
                       (0.77,0.28,IRON),(0.72,0.4,colour),(0.47,0.88,colour),(0.18,1,colour)]])

def cord(path,r,c,n=6):
    # Parallel transport the section to avoid a twist where the scroll turns back.
    pts=[Vector(p) for p in path]
    rings=[]
    axis=Vector((0,0,1))
    for i,p in enumerate(pts):
        tangent=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
        if abs(tangent.dot(axis))>0.95:
            axis=Vector((0,1,0))
        side = tangent.cross(axis).normalized()
        axis = side.cross(tangent).normalized()
        radius=r(i/(len(pts)-1)) if callable(r) else r
        rings.append(row([p+radius*(axis*cos(tau*j/n)+side*sin(tau*j/n)) for j in range(n)],c))
    loft(rings)

def leaf(a,b,width,depth,colour):
    # Creased and cupped rather than a planar stamp. The midrib stands proud.
    a,b=Vector(a),Vector(b)
    cross=(b-a).cross(Vector((0,0,1))).normalized()
    layers=[]
    for i in range(7):
        t=i/6
        k=0.065+sin(pi*t)**0.78
        p=a.lerp(b,t)+Vector((0,0,depth*0.48*sin(pi*t)))
        layers.append(row([p+width*k*u*cross+Vector((0,0,v*k*depth)) for u,v in
            [(0,1),(-0.74,0.33),(-1,0.08),(-0.69,-0.27),(0,-0.45),(0.69,-0.27),(1,0.08),(0.74,0.33)]],colour))
    loft(layers)

def casting(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    attribute=mesh.color_attributes.new(name="Finish",type='BYTE_COLOR',domain='POINT')
    for el,c in zip(attribute.data,colours):
        el.color=c
    for f in mesh.polygons:
        f.use_smooth=f.index not in hard
    # Correct winding on each disconnected sweep before exporting its normals.
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    uv=mesh.uv_layers.new(name='grain')
    for loop in mesh.loops:
        x,z,y=mesh.vertices[loop.vertex_index].co
        uv.data[loop.index].uv=(x*0.35+z*0.21,y*0.35-z*0.19)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    mesh.calc_loop_triangles()
    print(name,len(mesh.loop_triangles),'triangles',tuple(round(v,3) for v in obj.dimensions))

def crest():
    start()
    # Winged keystone. The curling feathers follow the shoulders of the arch.
    for sign in (-1,1):
        for j in range(3):
            leaf((sign*0.13,0.12-j*0.19,0.076),
                 (sign*(1.68-0.18*j),-0.01-0.28*j,-0.005),0.175,0.124,
                 [BRASS,COPPER,BRASS][j])
        path=[]
        for i in range(20):
            t=i/19
            a=pi*(1.12-2.27*t)
            radius=0.48*(1-t)+0.059
            path.append((sign*(0.78+radius*cos(a)),0.34+radius*sin(a),0.071))
        cord(path,lambda t:0.083-0.044*t,BRASS)
    leaf((0,-0.28,0.12),(0,1.08,-0.05),0.31,0.16,BRASS)
    jewel(0,0,0.143,0.488,0.597,0.26,TEAL,16)
    jewel(0,0,0.40,0.17,0.21,0.095,GOLD)
    casting('WingedKey')

def platform(balcony):
    start()
    # D-shaped plan. The bowed rail and the stone nosing follow the same ellipse.
    half=2.76 if balcony else 2.54
    projection=3.54 if balcony else 1.77
    arc=2.29 if balcony else 0.87
    def plan(a,offset=0):
        return ((half+offset)*sin(a),projection-arc+(arc+offset)*cos(a))
    def ring(y,offset,c):
        points=[(-half-offset,y,-1.7)]
        for i in range(21):
            x,z=plan((i/20-0.5)*pi,offset)
            points.append((x,y,z))
        points.append((half+offset,y,-1.7))
        return row(points,c)
    loft([ring(*course) for course in [
        (-1.11,-0.59,BLACK),(-1.04,-0.41,IRON),(-0.83,-0.29,COPPER),
        (-0.78,-0.18,BRASS),(-0.72,-0.17,AMBER),(-0.66,-0.22,BLACK),
        (-0.33,-0.22,TEAL),(-0.26,-0.071,COPPER),(-0.19,0.01,BRASS),
        (-0.067,0.024,BRASS),(0,-0.035,COPPER),(0.012,-0.13,IRON)]])
    for i in range(-4,5):
        a=i*pi/11
        x,z=plan(a,-0.196)
        turned(x,z,[(-0.68,0.063,COPPER),(-0.5,0.096,GOLD),(-0.32,0.063,BRASS)],6)
    for sign in (-1,1):
        # Curled brackets run from the embedded pad to the projecting lip.
        x=sign*1.52
        end=projection-arc*0.26-0.37
        path=[]
        for i in range(14):
            t=i/13
            path.append((x,-0.91-(1-t)**2*1.12,-1.04+(end+1.04)*t))
        cord(path,lambda t:0.155+0.07*cos(pi*t)**2,COPPER,8)
        for i in range(3):
            u=sign*(0.16+0.15*i)
            leaf((0,-0.98,projection-0.48),(u*2.39,-1.32+0.11*i,projection-0.87),
                 0.162,0.19,BRASS if i==0 else COPPER)
    if not balcony:
        casting('ShellSill')
        return
    # Wrought railing with turned uprights and gold scrolls in the openings.
    def rail(t,y):
        x,z=plan((t-4)*pi/8,-0.17)
        return x,y,z
    for y,r,c in [(0.23,0.061,COPPER),(1.54,0.073,IRON),(1.69,0.119,BRASS)]:
        path=[rail(t/4,y) for t in range(33)]
        cord([(path[0][0],y,-1.92),*path,(path[-1][0],y,-1.92)],r,c,8)
    # Return the rails into a second post alongside the arch jamb.
    for sign in (-1,1):
        x=sign*(half-0.17)
        turned(x,0.09,[(-0.02,0.135,IRON),(0.14,0.155,COPPER),(0.24,0.09,BRASS),
                        (1.45,0.074,IRON),(1.6,0.14,COPPER),(1.73,0.128,BRASS),
                        (1.81,0.087,GOLD)],8)
    for i in range(9):
        x,_,z=rail(i,0)
        turned(x,z,[(-0.04,0.14,IRON),(0.15,0.16,COPPER),(0.32,0.1,BRASS),
            (0.56,0.055,IRON),(0.96,0.082,IRON),(1.34,0.062,IRON),
            (1.49,0.118,BRASS),(1.7,0.078,COPPER)],8)
        if i%2==0:
            turned(x,z,[(1.68,0.095,COPPER),(1.81,0.15,AMBER),(1.97,0.133,GOLD),
                        (2.12,0.032,BRASS)],8)
    for i in range(8):
        for sign in (-1,1):
            path=[]
            for j in range(15):
                t=j/14
                a=t*1.52*pi
                path.append(rail(i+0.5+sign*0.418*(1-t*0.74)*sin(a),
                                 0.92-0.68*(1-t*0.78)*cos(a)))
            cord(path,0.044,COPPER,5)
    casting('BowGallery')

def column():
    start()
    # Fluted pier with a bell-shaped foot and a spreading acanthus capital.
    turned(0,0,[
        (0,0.69,IRON),(0.19,0.715,COPPER),(0.3,0.61,BRASS),(0.52,0.59,IRON),
        (0.69,0.52,IRON),(0.73,0.565,COPPER),(0.86,0.57,BRASS),(0.89,0.49,IRON),
        (1.86,0.35,TEAL),(4.92,0.348,TEAL),(8.56,0.39,TEAL),
        (9.13,0.51,IRON),(9.2,0.57,AMBER),(9.27,0.57,BRASS),(9.4,0.49,IRON),
        (9.72,0.57,COPPER),(10.02,0.728,AMBER),(10.12,0.765,GOLD),
        (10.29,0.736,IRON),(10.39,0.665,IRON)],20,0.064)
    for i in range(-2,3):
        a=pi*i/5
        leaf((0.42*sin(a),9.22,0.418*cos(a)),(0.94*sin(a),10.22,0.91*cos(a)),0.152,0.133,BRASS)
        cord([(r*sin(a),y,r*cos(a)) for y,r in [(0.81,0.49),(1.88,0.36),
            (4.92,0.35),(8.56,0.4),(9.24,0.52)]],0.032,COPPER)
    casting('FlutedPier')

def console():
    start()
    # Scrolled cantilever measured from the top of the brickwork. The curled
    # tip is pinned to the eaves and the low end wraps the head of the pier.
    for sign in (-1,1):
        path=[]
        for i in range(24):
            t=i/23
            a=pi*(1.54-t*2.15)
            r=0.79-0.65*t
            path.append((0.52*sign,-1.66+r*sin(a),2.36+r*cos(a)))
        bend=[(0.52*sign,y,z) for y,z in [(-4.84,0.04),(-4.42,0.35),(-3.9,0.51),
              (-3.38,0.63),(-2.94,0.85),(-2.69,1.28),(-2.51,1.76)]]
        cord(bend+path,lambda t:0.31-t*0.19,COPPER,7)
        leaf((0,-4.01,0.63),(sign*0.69,-2.36,2.4),0.23,0.22,BRASS)
    turned(0,0.09,[(-5.17,0.43,IRON),(-4.84,0.685,COPPER),(-4.7,0.698,BRASS),
                   (-4.59,0.62,TEAL),(-3.48,0.69,TEAL),(-3.21,0.86,BRASS),
                   (-3.08,0.9,COPPER),(-2.76,0.99,IRON)],12)
    jewel(0,-1.57,2.42,0.49,0.55,0.39,TEAL)
    jewel(0,-1.57,2.80,0.2,0.23,0.11,GOLD,8)
    casting('Console')

crest()
console()
platform(False)
platform(True)
column()
OUT.parent.mkdir(exist_ok=True,parents=True)
bpy.ops.export_scene.gltf(filepath=str(OUT),export_format='GLB',export_yup=True,
    export_materials='NONE',export_vertex_color='ACTIVE',export_all_vertex_colors=True,
    export_normals=True,export_texcoords=True,export_animations=False,export_cameras=False)
