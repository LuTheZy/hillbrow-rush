"""Build the offline gallery from the downloaded inventory and Three.js renders."""
import os;os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from pathlib import Path
from html import escape
import json, hashlib
base=Path('assets/collection')
files=json.loads((base/'files.json').read_bytes())
for filename,record in files.items():
    assert hashlib.sha256((base/filename).read_bytes()).hexdigest()==record['sha256'],filename
stats=json.loads((base/'renders/stats.json').read_bytes())
meta=base/'credits.json'
if not meta.exists():
    cache=Path('node_modules/.pool')
    ph=json.loads((cache/'ph').read_bytes())
    catalog=json.loads((cache/'catalog').read_bytes())
    info={}
    for k in list(stats)+[k[:-12] for k in files if k.endswith('_Diffuse.jpg')]:
        if k in ph:
            v=ph[k]
            info[k]=dict(name=v['name'],source='https://polyhaven.com/a/'+k,authors=', '.join(v['authors']),coords=v.get('coords'),license='CC0',provider='Poly Haven')
        elif k=='BMW':
            info[k]=dict(name='BMW X5 G05 · 2018',source='https://github.com/bmwcarit/digital-car-3d/tree/master/G05',authors='BMW Car IT',license='CC BY 4.0',provider='BMW')
        else:
            v=next(v for v in catalog if v['slug']==k)
            info[k]=dict(name=v['name'],source=v['url'],authors='Mint',license='CC0',provider='Mint')
    meta.write_text(json.dumps(info,indent=2))
info=json.loads(meta.read_bytes())
groups={
'Vehicles':'1980s-boxy-hatchback 1980s-boxy-sedan 1990s-compact-hatchback 1990s-family-sedan 1990s-tuner-coupe drift-sedan red-hot-hatchback passenger-minibus single-cab-pickup-truck white-delivery-van silver-sedan-car blue-rally-hatchback covered_car BMW',
'Buildings':'modular_urban_apartments_facade modular_factory_facade wall-air-conditioner',
'Street furniture':'modular_electricity_poles street_lamp_02 three-lamp-traffic-light concrete_road_barrier fire_hydrant water_manhole_cover cast-iron-storm-drain-grate green-metal-dumpster modular_street_seating',
'Roads and walls':'road_damaged worn_asphalt concrete_pavement_02 cracked_concrete_wall concrete_tile_facade brick_pavement_03',
'Johannesburg panoramas':'sunset_jhbcentral highway_bridge_sunset pedestrian_overpass rooftop_night rooftop_day preller_drive'}
def link(url,title):
    return f'<a href="{escape(url)}">{escape(title)}</a>'
def card(k):
    v=info[k]
    provider=v['provider']
    preview='renders/'+k+'.jpg'
    label=''
    if k=='BMW':
        actions=link('BMW/G05/meshes/','15 mesh files')+' · '+link('BMW/G05/README.md','Source notes')
        label='Raw assembly only. Overlapping paint and incorrect wheel placement. Rebuild the materials and transforms before use. Logos require separate review.'
    elif k+'.hdr' in files:
        actions=link(k+'.hdr','2K HDR')
        if k+'.jpg' in files:actions+=' · '+link(k+'.jpg','Full panorama JPG • 31 MB')
        label=', '.join(str(round(n,5)) for n in v['coords'])
    elif k+'_Diffuse.jpg' in files:
        preview=k+'_Diffuse.jpg'
        actions=' · '.join(link(k+'_'+name+'.jpg',title) for name,title in [('Diffuse','Colour'),('nor_gl','Normal'),('Rough','Roughness')])
    elif k+'.glb' in files:
        actions=link(k+'.glb','GLB')+' · '+link(k+'.webp','Source preview')
    else:
        actions=link(k+'/'+k+'.gltf','glTF')+' · '+link(k+'/','Model folder')
    count=stats.get(k,0)
    if count:actions+=f' · {count:,} triangles'
    assert (base/preview).exists()
    return f"""<article><a href="{preview}"><img src="{preview}" alt="{escape(v['name'])}"></a>
    <div><small>{provider} / {v['license']}</small><h3>{escape(v['name'])}</h3>{actions}
    <p>{label}</p>{link(v['source'],v['authors'])}</div></article>"""
html="""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hillbrow Rush • Collection 02</title><style>
body{background:#11141a;color:#f3f4f6;font:15px/1.55 system-ui;margin:4% auto;padding:0 4%;max-width:1240px}
a{color:#bcf074}h1{font:italic 56px Impact,system-ui;margin:18px 0}em{color:#ff6839}h2{margin:42px 0 10px}small{color:#bdc5d4;letter-spacing:2px}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,335px),1fr));gap:18px}
article{background:#202431;border-radius:12px;overflow:hidden;font-size:14px}article div{padding:16px}h3{font-size:19px;margin:5px 0}
img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}p{max-width:87ch;color:#c8ccdc}
nav{display:flex;flex-wrap:wrap;gap:10px}nav a{background:#303645;padding:7px 14px;border-radius:20px;text-decoration:none}
</style><a href="../index.html">← Collection 01</a> &nbsp; / &nbsp; <a href="credits.json">Credits</a> &nbsp; / &nbsp; <a href="files.json">Sources and checksums</a>
<h1>HILLBROW <em>RUSH</em></h1><small>COLLECTION 02 &nbsp; / &nbsp; JOHANNESBURG</small>
<p><a href="../refined/index.html">Open the vehicle studio → Rebuilt BMW X5 and 12 scaled traffic models</a></p>
<p>All previews were rendered locally from the models and HDR files, or show the material colour map. Poly Haven models need their entire folder. Triangle counts describe the preview scene, including repeated components.</p>
<nav>"""
html+=''.join(link('#g'+str(i),group) for i,group in enumerate(groups))+'</nav>'
for i,(group,keys) in enumerate(groups.items()):
    html+=f'<h2 id="g{i}">{group}</h2>'
    if i==0:html+='<p>The Mint vehicles are AI-generated, generic single meshes. Check dimensions and separate wheels before animation. The passenger minibus resembles a small coach. A locally accurate Quantum taxi is still missing.</p>'
    if i==4:html+='<p>Only Joburg Central Sunset is a CBD rooftop. The other five captures show the wider Johannesburg area. Coordinates come from Poly Haven.</p>'
    html+='<section>'+''.join(card(k) for k in keys.split())+'</section>'
html+="""<h2>Sources</h2><p><a href="https://polyhaven.com/license">Poly Haven</a> and the <a href="https://github.com/mintdotgg/free-3d-models">Mint originals catalogue</a> list the assets under CC0. BMW X5 source meshes from BMW Car IT, <a href="BMW/LICENSE.txt">CC BY 4.0</a>. Downloaded originals are unchanged. The BMW preview combines the individual meshes.</p></html>"""
(base/'index.html').write_text(html,encoding='utf8')
