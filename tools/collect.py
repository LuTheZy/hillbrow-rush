import os;os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
import urllib.request as u, hashlib, pathlib, concurrent.futures, json, struct
root=pathlib.Path('assets')
def get(item):
    name,url=item
    file=root/name
    file.parent.mkdir(parents=True,exist_ok=True)
    try:
        if not file.exists():
            with u.urlopen(u.Request(url,headers={'User-Agent':'HillbrowRush/1.0 (local art reference collection)'}),timeout=45) as response:
                data=response.read()
            assert {'.jpg':data.startswith(b'\xff\xd8'),'.svg':b'<svg' in data[:3000],'.glb':data[:4]==b'glTF','.md':b'license' in data.lower(),'.hdr':data.startswith(b'#?') }[file.suffix],str(data[:65])
            file.write_bytes(data)
        print(name,file.stat().st_size,flush=True)
    except Exception as e:print(name,e,flush=True)
items=json.loads((root/'sources.json').read_text())

with concurrent.futures.ThreadPoolExecutor(2) as pool:list(pool.map(get,items.items()))
root.joinpath('sources.json').write_text(json.dumps({n:url for n,url in items.items() if (root/n).exists()},indent=2))

