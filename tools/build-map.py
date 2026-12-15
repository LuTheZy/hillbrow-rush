"""Compile OpenStreetMap data and open elevation into the game's city files.
Needs numpy, scipy and shapely. Reads assets/map/osm.json and elevation.npy, writes assets/map/city.json and city.bin.
Game axes: x east, s north, metres from the origin below."""
import os;os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
import json,math,collections,sys
import numpy as np, shapely
from shapely.geometry import Polygon,LineString,Point,MultiPolygon,box
from shapely.ops import unary_union
import shapely.ops
from shapely import STRtree
from scipy import ndimage,sparse
from scipy.sparse.linalg import spsolve

LAT,LON=-26.1865,28.0560
KX,KS=math.cos(math.radians(LAT))*111320,110773
PLAY=(-880,-1000,1350,1080)
OUT=(-1500,-1350,1740,1350)
CELL,MESH,TILE=4,12,252

raw=json.load(open('assets/map/osm.json',encoding='utf8'))['elements']
nodes={e['id']:((e['lon']-LON)*KX,(e['lat']-LAT)*KS) for e in raw if e['type']=='node'}
tags={e['id']:e.get('tags',{}) for e in raw if e['type']=='node'}
ways={e['id']:e for e in raw if e['type']=='way'}
world=box(*OUT);play=box(*PLAY);near=play.buffer(150,join_style='mitre')

# ---- roads -----------------------------------------------------------------
MAIN={'motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street','busway'}
MAIN|={k+'_link' for k in ('motorway','trunk','primary','secondary','tertiary')}
FAST={'Joe Slovo Drive','Houghton Drive'}
buildings=[]
def outline(ids):
    p=Polygon([nodes[n] for n in ids])
    return p if p.is_valid else max(shapely.get_parts(p.buffer(0)),key=lambda g:g.area,default=None)
for e in raw:
    t=e.get('tags',{})
    if 'building' not in t or t.get('building')=='roof' or t.get('layer','0').startswith('-'):continue
    rings=[]
    if e['type']=='way' and len(e['nodes'])>3 and e['nodes'][0]==e['nodes'][-1]:rings=[e['nodes']]
    elif e['type']=='relation':rings=[ways[m['ref']]['nodes'] for m in e['members'] if m['type']=='way' and m['role']=='outer' and m['ref'] in ways and ways[m['ref']]['nodes'][0]==ways[m['ref']]['nodes'][-1]]
    for ring in rings:
        p=outline(ring)
        if p is not None and p.area>18 and p.centroid.within(world):buildings.append((p,t))
built=STRtree([p for p,_ in buildings])
def dense(x,s):return x<140 and -900<s<720

roads=[]
for e in raw:
    if e['type']!='way':continue
    t=e.get('tags',{});kind=t.get('highway')
    if kind not in MAIN and kind!='service':continue
    if 'tunnel' in t and t['tunnel']!='no' or t.get('covered')=='yes' or t.get('layer','0').startswith('-'):continue
    pts=[(n,nodes[n]) for n in e['nodes']]
    line=LineString([p for _,p in pts])
    if line.length<2 or not line.intersects(world):continue
    if kind=='service' and not line.within(near):continue
    one=t.get('oneway') in('yes','1','-1') or kind.startswith('motorway')
    if t.get('oneway')=='-1':pts.reverse()
    lanes=int(t['lanes']) if t.get('lanes','').isdigit() else (1 if kind in('service','busway') or kind.endswith('_link') else 2)
    name=t.get('name','');fast=name in FAST or kind.startswith('motorway')
    c=line.centroid;big=kind.split('_')[0] in('motorway','trunk','primary','secondary')
    parking=not big and kind not in('service','busway') and not kind.endswith('_link') and 'bridge' not in t
    width=lanes*(3.5 if fast else 3.3)+(1.4 if fast else .7)
    if parking:width=max(width+(4.2 if dense(c.x,c.y) else 2.6),10.8 if dense(c.x,c.y) else 9)
    if kind=='service':width=4.4
    # Real frontages decide how wide the street can be.
    gaps=[]
    for f in np.linspace(.1,.9,9):
        p=line.interpolate(f,normalized=True);i=built.nearest(p)
        gaps.append(built.geometries[i].distance(p))
    room=2*(np.percentile(gaps,20)-(2.2 if kind!='service' else .4))
    floor=lanes*3.0 if kind!='service' else 3
    width=max(floor,min(width,room))
    roads.append(dict(id=e['id'],pts=pts,kind=kind,one=one,lanes=lanes,name=name,fast=fast,width=width,
        bridge='bridge' in t and t['bridge']!='no',service=kind=='service',layer=1 if 'bridge' in t else 0,parking=parking and width>lanes*3.1+2))
print(len(roads),'roads',len(buildings),'buildings')

# ---- road heights ----------------------------------------------------------
dem=np.load('assets/map/elevation.npy')
n=2**14;px=lambda x:((x/KX+LON+180)/360*n-9468)*256
def py(s):
    la=np.radians(s/KS+LAT);return ((1-np.arcsinh(np.tan(la))/math.pi)/2*n-9426)*256
# Radar heights include rooftops. A low percentile then a blur recovers the street level.
bare=ndimage.gaussian_filter(ndimage.percentile_filter(dem,22,size=13),5)
def natural(x,s):return ndimage.map_coordinates(bare,[np.atleast_1d(py(np.asarray(s,float)))-.5,np.atleast_1d(px(np.asarray(x,float)))-.5],order=1,mode='nearest')
datum=float(natural(0,0)[0])
V,xy,bridgeOnly=[],[],[]
index={}
def vertex(key,p):
    if key not in index:index[key]=len(xy);xy.append(p);bridgeOnly.append(True)
    return index[key]
for r in roads:
    ids,pts=[],[]
    for k,((a,p),(b,q)) in enumerate(zip(r['pts'],r['pts'][1:])):
        steps=max(1,math.ceil(math.dist(p,q)/6))
        for j in range(steps+(k==len(r['pts'])-2)):
            f=j/steps
            key=a if j==0 else b if j==steps else (r['id'],k,j)
            at=(p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1]))
            ids.append(vertex(key,at));pts.append(at)
    r['ids'],r['line']=ids,pts
    for i,v in enumerate(ids):
        if not r['bridge'] or i in(0,len(ids)-1):bridgeOnly[v]=False
xy=np.array(xy);count=len(xy);wild=natural(xy[:,0],xy[:,1])-datum
rows,cols,vals,rhs=[],[],[],[]
def term(pairs,b,w):
    k=len(rhs)
    for c,v in pairs:rows.append(k);cols.append(c);vals.append(v*w)
    rhs.append(b*w)
for i in range(count):term([(i,1)],wild[i],.002 if bridgeOnly[i] else .07)
for r in roads:
    ids,pts=r['ids'],r['line'];w=.5 if r['service'] else 16 if r['fast'] else 2.2
    for a,b,c in zip(range(len(ids)),range(1,len(ids)),range(2,len(ids))):
        d1,d2=math.dist(pts[a],pts[b]),math.dist(pts[b],pts[c])
        term([(ids[a],1/d1),(ids[b],-1/d1-1/d2),(ids[c],1/d2)],0,w*9)
    for a,b in zip(ids,ids[1:]):
        if a!=b:term([(a,1),(b,-1)],0,1.1 if r['fast'] else .3)
# Straighten grades through shared nodes and level neighbouring carriageways.
at=collections.defaultdict(list)
for r in roads:
    if len(r['ids'])>1:
        at[r['ids'][0]].append((r['ids'][1],r));at[r['ids'][-1]].append((r['ids'][-2],r))
for v,ends in at.items():
    for i in range(len(ends)):
        for j in range(i):
            a,b=ends[i][0],ends[j][0]
            u,w=xy[a]-xy[v],xy[b]-xy[v];lu,lw=np.hypot(*u),np.hypot(*w)
            if lu>.1 and lw>.1 and u@w/(lu*lw)<-.8:term([(a,1/lu),(v,-1/lu-1/lw),(b,1/lw)],0,30 if ends[i][1]['fast'] else 12)
from scipy.spatial import cKDTree
wayof=collections.defaultdict(set)
for r in roads:
    for v in r['ids']:wayof[v].add((r['id'],r['layer']))
tree=cKDTree(xy)
fastv={v for r in roads if r['fast'] for v in r['ids']}
for a,b in tree.query_pairs(17):
    la,lb={l for _,l in wayof[a]},{l for _,l in wayof[b]}
    if not(la&lb) or {i for i,_ in wayof[a]}&{i for i,_ in wayof[b]}:continue
    d=math.dist(xy[a],xy[b])
    if a in fastv and b in fastv or d<11:term([(a,1),(b,-1)],0,.5)
# Crossings of a bridge with whatever passes beneath it.
lines=[LineString(r['line']) for r in roads];lt=STRtree(lines);cross=[]
def locate(r,p):
    L=np.array(r['line']);i=int(np.argmin(np.hypot(*(L-p).T)));return r['ids'][i]
for i,r in enumerate(roads):
    if not r['bridge']:continue
    for j in lt.query(lines[i],predicate='crosses'):
        o=roads[j]
        if o['bridge'] or set(o['ids'])&set(r['ids']) and o['service']:continue
        for g in shapely.get_parts(lines[i].intersection(lines[j])):
            p=np.array(g.centroid.coords[0])
            if any(math.dist(p,xy[v])<3 for v in(r['ids'][0],r['ids'][-1])):continue
            cross.append((locate(r,p),locate(o,p),r['name'],o['name']))
# The long viaduct beside Ponte stands clear of the valley floor between its abutments.
for r in roads:
    if not(r['bridge'] and r['fast']):continue
    run=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(np.array(r['line']),axis=0).T))])
    for v,d in zip(r['ids'],run):term([(v,1)],wild[v]+min(7,.05*min(d,run[-1]-d)),.12)
for a,b,_,_ in cross:term([(a,1),(b,-1)],6.1,14)
A=sparse.csr_matrix((vals,(rows,cols)),(len(rhs),count));z=spsolve((A.T@A).tocsc(),A.T@np.array(rhs))
print('clearances',sorted({(u or '-',l or '-',round(float(z[a]-z[b]),1)) for a,b,u,l in cross}))
worst=[]
for r in roads:
    if r['service'] or not LineString(r['line']).intersects(play):continue
    d=np.hypot(*np.diff(np.array(r['line']),axis=0).T);g=np.abs(np.diff(z[r['ids']]))/np.maximum(d,1)
    worst.append((round(float(g.max()),3),r['name'],r['kind']))
print('grades',sorted(worst)[-8:],'median',np.median([w[0] for w in worst]))

# Ramps mapped partly beneath the viaduct move out beside it until there is headroom to pass under.
spans=[(r,np.array(r['line']),z[r['ids']]) for r in roads if r['bridge'] and r['fast']]
shared=collections.Counter(v for r in roads for v in set(r['ids']))
for r in roads:
    if r['bridge'] or r['service']:continue
    L=np.array(r['line'],float);run=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(L,axis=0).T))]);push=np.zeros_like(L)
    for b,B,h in spans:
        need=r['width']/2+b['width']/2+1.5;line=LineString(B);far=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(B,axis=0).T))])
        for i,q in enumerate(L):
            if shared[r['ids'][i]]>1 or line.distance(Point(q))>=need:continue
            d=line.project(Point(q));c=np.array(line.interpolate(d).coords[0]);away=q-c;l=np.hypot(*away)
            if d<1 or d>line.length-1 or not -5<np.interp(d,far,h)-z[r['ids'][i]]<5.2 or l<.3:continue
            m=away/l*(need-l)
            if np.hypot(*m)>np.hypot(*push[i]):push[i]=m
    if not push.any():continue
    size=np.hypot(*push.T);moved=L.copy()
    for i in range(len(L)):
        if shared[r['ids'][i]]>1:continue
        w=size*np.clip(1-np.abs(run-run[i])/50,0,1);j=int(w.argmax())
        if size[j]:moved[i]+=push[j]*w[j]/size[j]
    print('ramp moved',r['name'] or r['kind'],size.max().round(1));r['line']=[tuple(q) for q in moved];r['moved']=True

# ---- polygons --------------------------------------------------------------
drive=[r for r in roads if not r['service']]
def ribbon(r,extra=0):return LineString(r['line']).buffer(r['width']/2+extra,cap_style='flat' if r['bridge'] else 'round',quad_segs=4)
# The viaduct starts on an embankment, so the ground meets the deck there instead of cutting through it.
approaches=[]
for r in roads:
    if not(r['bridge'] and r['fast']):continue
    run=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(np.array(r['line']),axis=0).T))]);long=min(62,run[-1]*.3)
    # Stop short of any street that passes beneath.
    L=LineString(r['line']);under=[L.project(g.centroid) for o in roads if not o['bridge'] and not set(o['ids'])&set(r['ids']) for g in shapely.get_parts(L.intersection(LineString(o['line']))) if not g.is_empty]
    for keep in(run<=min([long]+[d-14 for d in under]),run>=run[-1]-min([long]+[run[-1]-d-14 for d in under])):
        k=np.flatnonzero(keep)
        if len(k)>1:approaches.append({**r,'bridge':False,'parking':False,'line':[r['line'][i] for i in k],'ids':[r['ids'][i] for i in k]})
ground=[r for r in roads if not r['bridge']]+approaches
flat=unary_union([ribbon(r) for r in ground if not r['service']])
degree=collections.Counter()
for r in drive:
    for k,(v,_) in enumerate(r['pts']):degree[v]+=1 if k in(0,len(r['pts'])-1) else 2
junction=[v for v,d in degree.items() if d>2]
spots=unary_union([Point(nodes[v]).buffer(17) for v in junction])
closed=flat.buffer(4.5).buffer(-4.5)
tar=flat.union(closed.intersection(spots))
tar=tar.union(unary_union([ribbon(r) for r in ground if r['service']])).buffer(.8).buffer(-.8).simplify(.12)
tar=unary_union([Polygon(g.exterior,[h for h in g.interiors if Polygon(h).area>7]) for g in shapely.get_parts(tar)])
fastArea=unary_union([ribbon(r,6) for r in ground if r['fast']])
slow=unary_union([LineString(r['line']).buffer(r['width']/2+(5.4 if dense(*r['line'][0]) else 3.4),quad_segs=3) for r in ground if not r['fast'] and not r['service']])
pave=slow.difference(tar).buffer(-.05)
green=[];
for e in raw:
    t=e.get('tags',{})
    if e['type']=='way' and e['nodes'][0]==e['nodes'][-1] and len(e['nodes'])>3 and (t.get('leisure') in('park','pitch','playground','garden') or t.get('landuse') in('grass','cemetery','recreation_ground','meadow','forest','flowerbed') or t.get('natural') in('wood','grassland','scrub')):
        p=outline(e['nodes'])
        if p is not None:green.append(p)
green=unary_union(green+[fastArea])

# ---- terrain raster --------------------------------------------------------
gx=np.arange(OUT[0],OUT[2]+1,CELL);gs=np.arange(OUT[1],OUT[3]+1,CELL);W,H=len(gx),len(gs)
X,S=np.meshgrid(gx,gs)
total=np.zeros((H,W));weight=np.zeros((H,W))
# Hold the ground up to street level for the first few metres under a street bridge.
ledges=[]
for r in roads:
    if not r['bridge'] or r['fast']:continue
    L=np.array(r['line']);h=z[r['ids']];run=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(L,axis=0).T))]);k=min(4.5,run[-1]*.2)
    for span in([0,k],[run[-1]-k,run[-1]]):ledges.append({**r,'line':np.stack([np.interp(span,run,L[:,0]),np.interp(span,run,L[:,1])],1),'Z':np.interp(span,run,h)})
for r in ground+ledges:
    L=np.array(r['line']);Z=r['Z'] if 'Z' in r else z[r['ids']];reach=r['width']/2+(1.2 if r['service'] else 4.2)
    for k in range(len(L)-1):
        a,b=L[k],L[k+1];d=b-a;q=max(d@d,1e-9)
        x0,x1=sorted((a[0],b[0]));s0,s1=sorted((a[1],b[1]))
        i0,i1=max(0,int((x0-reach-OUT[0])//CELL)),min(W,int((x1+reach-OUT[0])//CELL)+2)
        j0,j1=max(0,int((s0-reach-OUT[1])//CELL)),min(H,int((s1+reach-OUT[1])//CELL)+2)
        if i0>=i1 or j0>=j1:continue
        xx,ss=X[j0:j1,i0:i1],S[j0:j1,i0:i1]
        f=np.clip(((xx-a[0])*d[0]+(ss-a[1])*d[1])/q,0,1)
        away=np.hypot(xx-a[0]-f*d[0],ss-a[1]-f*d[1])
        w=np.where(away<reach,(1.02-away/reach)**3*(.1 if r['service'] else 1),0)
        total[j0:j1,i0:i1]+=w*(Z[k]+f*(Z[k+1]-Z[k]));weight[j0:j1,i0:i1]+=w
hard=weight>0
surface=np.where(hard,total/np.maximum(weight,1e-12),0)
wildgrid=(natural(X.ravel(),S.ravel())-datum).reshape(H,W)
idx=np.arange(W*H).reshape(H,W)
soft=.004
lap=sparse.lil_matrix((0,0))
main=np.zeros((H,W));R,C,D=[],[],[]
for a,b in((idx[:,:-1],idx[:,1:]),(idx[:-1],idx[1:])):
    a,b=a.ravel(),b.ravel();R+= [a,b];C+=[b,a];D+=[-np.ones(len(a))]*2
    np.add.at(main.ravel(),a,1);np.add.at(main.ravel(),b,1)
stiff=np.where(hard,1e5,soft).ravel()
M=sparse.csr_matrix((np.concatenate(D+[main.ravel()+stiff]),(np.concatenate(R+[idx.ravel()]),np.concatenate(C+[idx.ravel()]))),(W*H,W*H))
from scipy.sparse.linalg import cg
goal=np.where(hard,surface,wildgrid).ravel()
sol,info=cg(M,stiff*goal,x0=goal,rtol=1e-8,maxiter=4000,M=sparse.diags(1/M.diagonal()))
terrain=sol.reshape(H,W);print('raster',W,H,'cg',info,'range',terrain.min().round(1),terrain.max().round(1))
terrain16=np.round(terrain*100).astype('<i2')
def level(x,s):return ndimage.map_coordinates(terrain,[(np.atleast_1d(s)-OUT[1])/CELL,(np.atleast_1d(x)-OUT[0])/CELL],order=1,mode='nearest')

# ---- ground mesh: an exact partition into tar, paving, grass and yards -------
blob=bytearray();meshes=[]
def store(a):
    while len(blob)%4:blob.append(0)
    at=len(blob);blob.extend(a.tobytes());return at
kinds=['tar','pave','grass','yard','plaza']
yardless=shapely.prepare
for g in(tar,pave,green,near):shapely.prepare(g)
def triangles(poly):
    out=[]
    for g in shapely.get_parts(poly):
        if g.geom_type!='Polygon' or g.area<.004:continue
        if not g.interiors and len(g.exterior.coords)==5 and abs(g.area-MESH*MESH)<1e-6:
            c=np.array(g.exterior.coords)[:4];out+=[(c[0],c[1],c[2]),(c[0],c[2],c[3])];continue
        for t in shapely.get_parts(shapely.constrained_delaunay_triangles(g)):out.append(np.array(t.exterior.coords)[:3])
    return out
nb=near.bounds
houses=unary_union([p.buffer(-.4) for p,_ in buildings if p.intersects(near)]);shapely.prepare(houses)
for ty in np.arange(math.floor(nb[1]/TILE)*TILE,nb[3],TILE):
    for tx in np.arange(math.floor(nb[0]/TILE)*TILE,nb[2],TILE):
        area=box(tx,ty,tx+TILE,ty+TILE)
        if not area.intersects(near):continue
        T_,P_,G_,H_=(g.intersection(area) for g in(tar,pave,green,houses))
        for g in(T_,P_,G_,H_):shapely.prepare(g)
        tris={k:[] for k in kinds}
        for cs in np.arange(ty,ty+TILE,MESH):
            for cx in np.arange(tx,tx+TILE,MESH):
                c=box(cx,cs,cx+MESH,cs+MESH)
                if T_.contains(c):tris['tar']+=triangles(c);continue
                if H_.contains(c):continue
                rest=c
                for k,g in(('tar',T_),('pave',P_),('grass',G_)):
                    if g.intersects(rest):
                        part=rest.intersection(g)
                        tris[k]+=triangles(part);rest=rest.difference(g)
                        if rest.is_empty:break
                if not rest.is_empty:
                    tris['plaza' if dense(cx,cs) else 'yard']+=triangles(rest)
        for k,ts in tris.items():
            if not ts:continue
            p=np.round(np.array(ts).reshape(-1,2),3)
            # Counter-clockwise seen from above.
            q=p.reshape(-1,3,2);cr=(q[:,1,0]-q[:,0,0])*(q[:,2,1]-q[:,0,1])-(q[:,1,1]-q[:,0,1])*(q[:,2,0]-q[:,0,0])
            q=q[np.abs(cr)>1e-5];cr=cr[np.abs(cr)>1e-5];q[cr<0]=q[cr<0][:,::-1]
            uniq,inv=np.unique(q.reshape(-1,2),axis=0,return_inverse=True)
            assert len(uniq)<65536
            meshes.append([k,store(uniq.astype('<f4')),len(uniq),store(inv.ravel().astype('<u2')),inv.size])
print('ground',len(meshes),'meshes',sum(m[4] for m in meshes)//3,'triangles',len(blob)>>10,'KB')

# ---- kerbs: the road lies to the left of each segment -----------------------
kerbs=[]
for g in shapely.get_parts(tar.intersection(near)):
    g=shapely.geometry.polygon.orient(g)
    for ring in[g.exterior,*g.interiors]:
        c=np.round(np.array(ring.segmentize(12).coords),2);kerbs.append(c)
rim=near.exterior
kerbOffsets=[];flatK=[]
for c in kerbs:kerbOffsets.append(len(c));flatK.append(c)
kerbAt=store(np.concatenate(flatK).astype('<f4'))

# ---- walls beside the freeway, medians and bridges ---------------------------
solid=[r for r in roads if not r['bridge']]
others=unary_union([ribbon(r,1.3) for r in solid if not r['fast']])
fastTar=unary_union([ribbon(r) for r in solid if r['fast']])
rails=[]
edge=fastTar.buffer(.55).boundary.difference(others).difference(unary_union([ribbon(r,2.2).buffer(1) for r in roads if r['bridge'] and r['fast']]))
for g in shapely.get_parts(shapely.line_merge(edge.intersection(near))):
    if g.geom_type=='LineString' and g.length>9:rails.append([[round(a,2) for a in p] for p in g.simplify(.12).segmentize(9).coords])
decks=[]
for r in roads:
    if not r['bridge'] or not LineString(r['line']).intersects(near):continue
    L=np.array(r['line']);h=z[r['ids']].copy();run=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(L,axis=0).T))]);reach=min(30,run[-1]/2)
    for end,far in((0,run),(-1,run[-1]-run)):h+=(float(level(*L[end])[0])-z[r['ids'][end]])*np.clip(1-far/reach,0,1)
    decks.append(dict(name=r['name'],fast=r['fast'],half=round(r['width']/2+(.5 if r['fast'] else 1.6),2),road=round(r['width']/2,2),
        line=[[round(x,2),round(s,2),round(float(q),3)] for (x,s),q in zip(r['line'],h)]))

# ---- traffic graph ------------------------------------------------------------
used=collections.Counter()
for r in drive:
    for v,_ in r['pts']:used[v]+=1
    for v in(r['pts'][0][0],r['pts'][-1][0]):used[v]+=1
netnodes={};net=[];edges=[]
def node(v):
    if v not in netnodes:netnodes[v]=len(net);net.append([round(nodes[v][0],2),round(nodes[v][1],2)])
    return netnodes[v]
for r in drive:
    if not LineString(r['line']).intersects(near):continue
    cut=[0]+[i for i in range(1,len(r['pts'])-1) if used[r['pts'][i][0]]>1]+[len(r['pts'])-1]
    for a,b in zip(cut,cut[1:]):
        part=r['pts'][a:b+1]
        L=LineString([p for _,p in part])
        if r.get('moved'):
            i,j=(r['ids'].index(index[part[k][0]]) for k in(0,-1));L=LineString(r['line'][i:j+1]).simplify(.05)
        if L.length<.5:continue
        edges.append(dict(a=node(part[0][0]),b=node(part[-1][0]),line=[[round(x,2),round(s,2)] for x,s in L.coords],
            lanes=r['lanes'],one=r['one'],width=round(r['width'],2),kind=r['kind'],name=r['name'],fast=r['fast'],bridge=r['bridge'],parking=r['parking'],ids=(part[0][0],part[-1][0])))
touch=collections.defaultdict(list)
for i,e in enumerate(edges):touch[e['a']].append(i);touch[e['b']].append(i)
for i,e in enumerate(edges):
    L=LineString(e['line']);trim=[]
    for end,v in((0,e['a']),(1,e['b'])):
        p=np.array(net[v]);far=0
        mine=np.array(L.interpolate(min(12,L.length) if end==0 else max(0,L.length-12)).coords[0])-p
        for j in touch[v]:
            if j==i or len(touch[v])<3:continue
            o=edges[j];M2=LineString(o['line']);q=np.array(M2.interpolate(min(12,M2.length) if o['a']==v else max(0,M2.length-12)).coords[0])-p
            sin=abs(mine[0]*q[1]-mine[1]*q[0])/max(1e-6,np.hypot(*mine)*np.hypot(*q))
            if sin>.35:far=max(far,o['width']/2/max(sin,.5)+1.2)
        trim.append(round(min(far,L.length*.45),2))
    e['trim']=trim
signals=[v for v,t in tags.items() if t.get('highway')=='traffic_signals' or t.get('crossing')=='traffic_signals']
real=[i for i in range(len(net)) if len(touch[i])>2]
rt=cKDTree([net[i] for i in real]);lit=set()
for v in signals:
    d,i=rt.query(nodes[v])
    if d<24:lit.add(real[i])
# Nearby signal nodes form one junction and share a cycle.
group={};pts=sorted(lit);label=0
for v in pts:
    if v in group:continue
    stack=[v];group[v]=label
    while stack:
        a=stack.pop()
        for b in pts:
            if b not in group and math.dist(net[a],net[b])<32:group[b]=label;stack.append(b)
    label+=1
print('net',len(net),'nodes',len(edges),'edges',len(lit),'signal nodes',label,'junctions')

# ---- buildings -----------------------------------------------------------------
clear=tar.buffer(1.6).union(unary_union([LineString(d['line']).buffer(d['half']+1) for d in decks])) if decks else tar.buffer(1.6)
shapely.prepare(clear)
main_lines=[LineString(r['line']) for r in drive];mt=STRtree(main_lines)
shopping={'Pretoria Street','Kotze Street','Claim Street','Twist Street','Raleigh Street','Rockey Street','Quartz Street','Edith Cavell Street','Abel Road','Louis Botha Avenue','Hunter Street','Catherine Avenue','Lily Avenue','Esselen Street','Van Der Merwe Street','Bedford Road'}
houseData=[];solidPolys=[]
def number(v):
    try:return float(v.split()[0])
    except(AttributeError,ValueError,IndexError):return None
for k,(p,t) in enumerate(buildings):
    name=t.get('name','')
    if clear.intersects(p):
        p=p.difference(clear)
        p=max(shapely.get_parts(p),key=lambda g:g.area,default=None)
        if p is None or p.geom_type!='Polygon' or p.area<18:continue
    p=shapely.geometry.polygon.orient(Polygon(p.simplify(.35 if 'Ponte' not in name else .05).exterior))
    if not p.is_valid or p.area<15:continue
    c=p.centroid;h=(k*2654435761%2**32)/2**32
    levels=number(t.get('building:levels'));height=number(t.get('height'))
    if height and not levels:levels=max(1,round(height/3.1))
    known=levels is not None
    street=roads[0]['name'] if not drive else drive[mt.nearest(c)]['name'];far=main_lines[mt.nearest(c)].distance(p)
    if levels is None:
        if dense(c.x,c.y):levels=(1 if p.area<90 else 2+int(h*2) if p.area<230 else 4+int(h*6) if p.area<480 else 5+int(h*h*12) if p.area<2500 else 4)
        elif street in shopping and far<16 and p.area>110:levels=2+int(h*2)
        elif p.area>420 and h>.4:levels=3+int(h*3)
        else:levels=1 if p.area<260 and h<.82 else 2
        if far>60 and p.area<150:levels=min(levels,2)
    use=('church' if t.get('building') in('church','cathedral') or t.get('amenity')=='place_of_worship' else
      'house' if levels<=2 and p.area<420 and not(street in shopping and far<16) else 'flats')
    shop=use=='flats' and far<19 and (street in shopping or dense(c.x,c.y) and h<.6)
    ring=np.array(p.exterior.coords)[:-1];solidPolys.append(p)
    lv=level(ring[:,0],ring[:,1])
    houseData.append([[round(float(v),2) for v in ring.ravel()],round(levels,1),round(float(lv.min()),2),round(float(lv.max()),2),
        {'flats':0,'house':1,'church':2}[use],int(shop),1 if 'Ponte' in name else 2 if name=='Hillbrow Tower' else 0,int(near.contains(c))])
print('kept',len(houseData),'buildings')
# Mark each wall: 0 open, 1 against a neighbour, 2 facing a street.
standing=STRtree(solidPolys);streetside=unary_union([ribbon(r) for r in drive]);shapely.prepare(streetside)
for k,(d,p) in enumerate(zip(houseData,solidPolys)):
    c=np.array(p.exterior.coords);flags=[]
    for a,b in zip(c,c[1:]):
        m=(a+b)/2;t=b-a;L=max(np.hypot(*t),1e-6);out=np.array([t[1],-t[0]])/L
        probe=Point(m+out*.7);hit=[j for j in standing.query(probe,predicate='intersects') if j!=k and houseData[j][1]>=d[1]*.8]
        flags.append(1 if hit else 2 if L>2.4 and streetside.intersects(LineString([m+out*.8,m+out*(17 if d[4]==0 else 9)])) and not[j for j in standing.query(LineString([m+out*.8,m+out*6]),predicate='intersects') if j!=k] else 0)
    d.append(flags)
# Garden walls close off the house plots in Yeoville, with gaps for gates.
blocked=unary_union([p.buffer(1.1) for p in solidPolys]).union(unary_union([ribbon(r,1.2) for r in roads])).union(green.buffer(.5)).union(unary_union([LineString(r['line']).buffer(r['width']/2+6) for r in drive if r['name'] in shopping]))
plots=unary_union([LineString(r['line']).buffer(r['width']/2+3.5,quad_segs=3) for r in ground if not r['fast'] and not r['service'] and not dense(*r['line'][len(r['line'])//2])])
fences=[];rnd=np.random.default_rng(4)
for g in shapely.get_parts(shapely.line_merge(plots.boundary.difference(blocked).intersection(near))):
    if g.geom_type!='LineString':continue
    d=rnd.uniform(0,3)
    while d<g.length-2:
        L=rnd.uniform(7,19);q=shapely.ops.substring(g,d,min(d+L,g.length)).simplify(.15);d+=L+(3.4 if rnd.random()<.7 else 0)
        if q.length>2 and q.geom_type=='LineString':fences.append([[round(a,2) for a in p] for p in q.coords])
print('fences',len(fences))
trees=[[round(nodes[v][0],1),round(nodes[v][1],1)] for v,t in tags.items() if t.get('natural')=='tree' and near.contains(Point(nodes[v]))]
parks=[]
for g in shapely.get_parts(green.difference(fastArea).intersection(near)):
    if g.geom_type=='Polygon' and g.area>150:parks.append([[round(a,1),round(b,1)] for a,b in g.simplify(1).exterior.coords])
lookup=sorted({e['name'] for e in edges});
for e in edges:e['name']=lookup.index(e['name']);del e['ids'];e['one']=int(e['one']);e['fast']=int(e['fast']);e['bridge']=int(e['bridge']);e['parking']=int(e['parking'])
hAt=store(terrain16)
city=dict(play=PLAY,out=OUT,cell=CELL,raster=[W,H,hAt],meshes=meshes,kerbs=[kerbAt,kerbOffsets],rails=rails,decks=decks,
    nodes=net,edges=edges,names=lookup,signals=[[v,group[v]] for v in pts],buildings=houseData,trees=trees,parks=parks,fences=fences)
json.dump(city,open('assets/map/city.json','w'),separators=(',',':'))
open('assets/map/city.bin','wb').write(blob)
print('json',len(open('assets/map/city.json').read())>>10,'KB  bin',len(blob)>>10,'KB  rails',len(rails),'decks',len(decks),'kerbs',sum(kerbOffsets))
