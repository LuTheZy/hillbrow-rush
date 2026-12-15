import os;os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
import urllib.request as http,json,pathlib,concurrent.futures,re
P=pathlib.Path
cache=P('node_modules/.pool')
cache.mkdir(exist_ok=True)
def fetch(path,url):
    if not path.exists():
        with http.urlopen(http.Request(url,headers={'User-Agent':'HillbrowRush/1.0 (offline art library)'}),timeout=35) as r:
            data=r.read()
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(data)
    return path.read_bytes()
def job(pair):
    n,url=pair
    try: print(n,len(fetch(cache/n,url)),flush=True)
    except Exception as e:print(n,e,flush=True)
def batch(items):
    with concurrent.futures.ThreadPoolExecutor(4) as pool:list(pool.map(job,items.items()))
batch(dict(ph='https://api.polyhaven.com/assets',bmw='https://api.github.com/repos/bmwcarit/digital-car-3d/git/trees/master?recursive=1',mint='https://raw.githubusercontent.com/mintdotgg/free-3d-models/main/README.md',facade='https://api.polyhaven.com/files/modular_urban_apartments_facade'))
ids='modular_urban_apartments_facade modular_factory_facade modular_electricity_poles concrete_road_barrier fire_hydrant street_lamp_02 water_manhole_cover covered_car modular_street_seating sunset_jhbcentral road_damaged worn_asphalt concrete_pavement_02 cracked_concrete_wall concrete_tile_facade brick_pavement_03'.split()
batch({'catalog':'https://raw.githubusercontent.com/mintdotgg/free-3d-models/main/catalog.json',**{i:'https://api.polyhaven.com/files/'+i for i in ids}})
import hashlib,struct
read=lambda i:json.loads((cache/i).read_bytes())
base=P('assets/collection')
manifest={}
def save(pair):
    name,info=pair
    try:
        path=base/name
        data=fetch(path,info['url'])
        if 'md5' in info:assert hashlib.md5(data).hexdigest()==info['md5']
        if 'size' in info:assert len(data)==info['size']
        if name.endswith('.glb'):
            assert data[:4]==b'glTF' and len(data)==struct.unpack_from('<I',data,8)[0]
            doc=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
            assert doc['meshes']
        if name.endswith('.webp'):assert data[8:12]==b'WEBP'
        manifest[name]=dict(url=info['url'],bytes=len(data),sha256=hashlib.sha256(data).hexdigest())
    except Exception as e:print(name,repr(e),flush=True)
def download(tasks):
    with concurrent.futures.ThreadPoolExecutor(4) as pool:list(pool.map(save,tasks.items()))
    print(len(manifest),'files',sum(v['bytes'] for v in manifest.values()),flush=True)
    (base/'files.json').write_text(json.dumps(dict(sorted(manifest.items())),indent=2))
mint={x['slug']:x for x in read('catalog') if x['slug'] in '1980s-boxy-hatchback 1980s-boxy-sedan 1990s-compact-hatchback 1990s-family-sedan 1990s-tuner-coupe drift-sedan red-hot-hatchback passenger-minibus single-cab-pickup-truck white-delivery-van silver-sedan-car blue-rally-hatchback wall-air-conditioner cast-iron-storm-drain-grate green-metal-dumpster three-lamp-traffic-light'.split()}
todo={}
for slug,a in mint.items():
    todo[slug+'.glb']=dict(url=a['glbUrl'],size=a['glbBytes'])
    todo[slug+'.webp']=dict(url=a['imageUrl'])
for i in ids:
    f=read(i)
    if i==ids[9]:
        todo[i+'.hdr']=f['hdri']['2k']['hdr']
        todo[i+'.jpg']=f['tonemapped']
    elif i in ids[:9]:
        model=f['gltf']['1k']['gltf']
        todo[i+'/'+i+'.gltf']=model
        for name,info in model.get('include',{}).items():
            assert '..' not in name and not P(name).is_absolute()
            todo[i+'/'+name]=info
    else:
        for k in ['Diffuse','nor_gl','Rough']:todo[i+'_'+k+'.jpg']=f[k]['1k']['jpg']
download(todo)
extra='highway_bridge_sunset pedestrian_overpass rooftop_night rooftop_day preller_drive'.split()
batch({i:'https://api.polyhaven.com/files/'+i for i in extra})
more={i+'.hdr':read(i)['hdri']['2k']['hdr'] for i in extra}
bm='bmwcarit/digital-car-3d/'
rev=read('bmw')['sha']
for a in read('bmw')['tree']:
    p=a['path']
    if p.startswith('G05/meshes/') and p.endswith('.gltf'):
        more['BMW/'+p]=dict(url='https://media.githubusercontent.com/media/'+bm+rev+'/'+p)
    if p in ('LICENSE.txt','README.md','G05/README.md'):
        more['BMW/'+p]=dict(url='https://raw.githubusercontent.com/'+bm+rev+'/'+p)
download(more)
