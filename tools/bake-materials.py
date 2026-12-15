"""Build the wall, roof and shop texture layers. Needs pillow and numpy. Writes assets/city/layers/*.webp."""
import os;os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
import os,glob
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
A='assets/';OUT=A+'city/layers/';N=640
os.makedirs(OUT,exist_ok=True)
for f in glob.glob(OUT+'*.webp'):os.remove(f)
rng=np.random.default_rng(58);names=[]
load=lambda p:Image.open(A+p).convert('RGB')
def save(name,im):
    im.convert('RGB').resize((N,N),Image.LANCZOS).save(f'{OUT}{len(names):02d}-{name}.webp',quality=84,method=6);names.append(name)
def arr(im):return np.asarray(im).astype(float)
def img(a):return Image.fromarray(np.clip(a,0,255).astype('uint8'))
def masonry(a,kind):
    r,g,b=a[...,0],a[...,1],a[...,2]
    if kind=='red':return np.clip((r-b-18)/30,0,1)*np.clip((r/np.maximum(g,1)-1.16)*7,0,1)
    if kind=='tan':return np.clip((r-b-34)/34,0,1)*np.clip((r-70)/40,0,1)
    return np.clip((np.abs(b-r)-14)/22,0,1)
def repaint(a,kind,color,keep=.45):
    # Paint the masonry only, so windows, curtains and dirt stay as photographed.
    m=np.asarray(Image.fromarray((masonry(a,kind)*255).astype('uint8')).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.4)))/255.
    lum=a.mean(2);paint=np.array(color)[None,None]*(keep+(1-keep)*(lum/np.percentile(lum[m>.5],75)))[...,None]
    return a*(1-m[...,None])+paint*m[...,None]
sheet=load('materials/flats.png');w=sheet.width//2
flats=[sheet.crop((i%2*w+2,i//2*w+2,i%2*w+w-2,i//2*w+w-2)) for i in range(4)]
for n,f in zip(('brick','balcony','tan','panel'),flats):save('flats-'+n,f)
save('flats-cream',img(repaint(arr(flats[0]),'red',(214,198,166))))
save('flats-white',img(repaint(arr(flats[2]),'tan',(222,219,209))))
save('flats-green',img(repaint(arr(flats[0]),'red',(126,146,128))))
save('flats-ochre',img(repaint(arr(flats[2]),'tan',(205,140,96))))
save('flats-grey',img(arr(flats[1])*np.array([.86,.92,1.0])+np.array([6,8,12])))
p=arr(flats[3]);m=masonry(p,'blue')[...,None];save('flats-rust',img(p*(1-m)+p.mean(2,keepdims=True)*np.array([1.12,.62,.45])*m))
tile=lambda p,k:(lambda im:(lambda o:[o.paste(im.resize((N//k,N//k)),(i*(N//k),j*(N//k))) for i in range(k) for j in range(k)] and o)(Image.new('RGB',(N//k*k,N//k*k))))(load(p))
save('plaster',img(arr(load('city/white_plaster_02_Diffuse.jpg'))*1.32))
q=arr(load('materials/concrete_wall_004_diff_1k.jpg'));save('concrete',img((q*.25+q.mean(2,keepdims=True)*.75)*np.array([1.5,1.47,1.4])));save('redbrick',tile('materials/red_brick_03_diff_1k.jpg',2))
save('bitumen',img(arr(load('city/bitumen_Diffuse.jpg'))*1.5+20));save('iron',img(arr(load('city/corrugated_iron_02_Diffuse.jpg'))*1.35))
save('rust',load('city/rusty_corrugated_iron_Diffuse.jpg'));save('tiles',tile('city/clay_roof_tiles_02_Diffuse.jpg',2))
# House fronts: one storey, 12 m wide, plaster or face brick with steel windows and burglar bars.
def house(base,trim,door):
    im=base.resize((N,N)).copy();d=ImageDraw.Draw(im,'RGBA');u=N/12
    d.rectangle((0,N*.9,N,N),fill=(70,50,42,150))
    def window(x,wd,top=.26,bot=.62):
        x0,x1,y0,y1=x*u,(x+wd)*u,top*N,bot*N
        d.rectangle((x0-9,y0-9,x1+9,y1+14),fill=trim+(255,));d.rectangle((x0,y0,x1,y1),fill=(31,36,40,255))
        c=rng.integers(120,215,3);
        for side in(0,1):
            a=x0+(x1-x0)*(.68 if side else 0);b=a+(x1-x0)*.32
            for k in range(9):
                s=.62+.38*abs(np.sin(k*1.4));d.rectangle((a+(b-a)*k/9,y0,a+(b-a)*(k+1)/9,y1),fill=tuple(int(v*s) for v in c)+(255,))
        d.polygon([(x0,y0),(x0+(x1-x0)*.55,y0),(x0+(x1-x0)*.2,y1),(x0,y1)],fill=(190,210,225,34))
        for k in range(1,3):d.line([(x0+(x1-x0)*k/3,y0),(x0+(x1-x0)*k/3,y1)],fill=trim+(255,),width=5)
        for k in range(1,9):d.line([(x0+(x1-x0)*k/9,y0),(x0+(x1-x0)*k/9,y1)],fill=(24,24,26,230),width=2)
        for k in(.33,.66):d.line([(x0,y0+(y1-y0)*k),(x1,y0+(y1-y0)*k)],fill=(24,24,26,230),width=2)
        for k in range(26):
            q=rng.uniform(x0,x1);d.line([(q,y1+14),(q+rng.uniform(-3,3),y1+14+rng.uniform(10,90))],fill=(60,48,40,26),width=3)
    window(1.1,2.3);window(8.3,2.5)
    x0,x1=5.1*u,6.5*u;d.rectangle((x0-9,N*.2-9,x1+9,N*.93),fill=trim+(255,));d.rectangle((x0,N*.2,x1,N*.93),fill=door+(255,))
    for k in range(3):d.rectangle((x0+9,N*(.24+k*.225),x1-9,N*(.42+k*.225)),outline=(0,0,0,110),width=4)
    for k in range(1,8):d.line([(x0+(x1-x0)*k/8,N*.2),(x0+(x1-x0)*k/8,N*.93)],fill=(225,225,220,190),width=2)
    return im
wall=Image.open(OUT+'10-plaster.webp').convert('RGB');red=Image.open(OUT+'12-redbrick.webp').convert('RGB')
save('house-cream',house(img(arr(wall)*np.array([1.12,1.04,.86])),(236,232,220),(92,46,30)))
save('house-brick',house(red,(232,230,222),(38,68,60)))
save('house-blue',house(img(arr(wall)*np.array([.72,.9,1.0])),(240,240,236),(120,36,28)))
save('house-pink',house(img(arr(wall)*np.array([1.14,.88,.78])),(70,62,56),(52,58,66)))
# Shops: photographed fronts, with repainted fascias for variety. Boxes are x0,y0,x1,y1 in the source sheet.
src=load('materials/shops.png')
base=dict(cash=(12,2,797,316),cell=(835,2,1250,316),butcher=(22,328,677,645),bread=(711,328,1250,645),pharmacy=(2,648,685,964),salon=(704,648,1250,964),court=(40,970,458,1250),shutter=(461,972,828,1250),food=(858,968,1250,1250))
fonts=[ImageFont.truetype('C:/Windows/Fonts/'+f,90) for f in('impact.ttf','ariblk.ttf','bahnschrift.ttf','arialbd.ttf') if os.path.exists('C:/Windows/Fonts/'+f)]
def shop(key,title=None,fascia=None,ink=(250,244,225),hue=None,font=0):
    im=src.crop(base[key]);a=arr(im)
    if hue:
        sat=(a.max(2)-a.min(2))/np.maximum(a.max(2),1);m=np.clip((sat-.42)*5,0,1)[...,None]
        a=a*(1-m)+np.clip(a.max(2,keepdims=True)*np.array(hue)/255,0,255)*m;im=img(a)
    if title:
        h=int(im.height*(.235 if key!='shutter' else .16));band=arr(im.crop((0,0,im.width,h)))
        g=rng.normal(0,1,(h//6+1,im.width//6+1));g=np.asarray(Image.fromarray((g*40+128).clip(0,255).astype('uint8')).resize((im.width,h),Image.BICUBIC)).astype(float)/128
        band=np.ones((h,im.width,3))*np.array(fascia)*(.86+.14*g[...,None]);b=img(band);d=ImageDraw.Draw(b)
        f=fonts[font%len(fonts)];size=90
        while size>12:
            f=f.font_variant(size=size);x=d.textbbox((0,0),title,font=f)
            if x[2]-x[0]<im.width*.92 and x[3]-x[1]<h*.62:break
            size-=2
        d.text((im.width/2+2,h/2+3),title,font=f,fill=(20,18,18),anchor='mm');d.text((im.width/2,h/2),title,font=f,fill=ink,anchor='mm')
        d.rectangle((0,0,im.width-1,h-1),outline=tuple(int(v*.6) for v in fascia),width=4);im.paste(b,(0,0))
    return im
Y,W_,R=(255,214,60),(250,246,232),(210,40,32)
shops=[shop(k) for k in('cash','cell','butcher','bread','pharmacy','salon','court','food')]+[
 shop('shutter','PONTE TYRES & EXHAUST',(28,44,92),Y),shop('cash','KOTZE SUPERMARKET',(176,28,30),W_,(232,226,214),1),
 shop('bread','ADDIS COFFEE HOUSE',(40,74,52),Y,None,2),shop('salon','KINSHASA HAIR & NAILS',(206,60,120),W_,(232,120,168),0),
 shop('cell','AIRTIME · DATA · SIMS',(250,196,20),(24,24,28),(240,190,40),1),shop('food','SHISANYAMA GRILL',(36,30,30),(255,140,40),(190,52,36),0),
 shop('pharmacy','JOZI SNEAKERS',(20,22,28),W_,(60,66,78),1),shop('butcher','ROCKEY ST RECORDS',(24,92,100),Y,(40,130,136),0),
 shop('cash','BEREA BOTTLE STORE',(16,70,44),Y,(58,120,72),0),shop('court','HOTEL MAXIM',(52,30,62),W_,None,3),
 shop('shutter','HILLBROW LOCKSMITH',(220,216,204),(170,30,30),None,1),shop('bread','RALEIGH FRUIT & VEG',(88,150,48),W_,(150,190,96),0),
 shop('cell','INTERNET · PRINT · COPY',(22,96,170),W_,None,2),shop('butcher','LAGOS KITCHEN',(214,104,24),W_,(222,120,44),0),
 shop('pharmacy','CASH LOANS & PAWN',(250,208,40),(160,20,24),(214,168,44),0),shop('salon','MAMA AFRICA FABRICS',(150,36,32),Y,(196,74,44),1)]
for i in range(0,len(shops),2):
    o=Image.new('RGB',(N,N))
    for j in(0,1):o.paste(shops[i+j].resize((N,N//2),Image.LANCZOS),(0,j*N//2))
    save('shops',o)
print(len(names),names,sum(os.path.getsize(f) for f in glob.glob(OUT+'*.webp'))>>10,'KB')
for n,k,q in(('road','materials/asphalt_02_diff_1k.jpg',84),('paving','city/square_concrete_pavers_Diffuse.jpg',84),('pavers','collection/concrete_pavement_02_Diffuse.jpg',84),('grass','city/leafy_grass_Diffuse.jpg',80),('dirt','city/withered_grass_Diffuse.jpg',80),('roadN','materials/asphalt_02_nor_gl_1k.jpg',86),('pavingN','city/square_concrete_pavers_nor_gl.jpg',86)):load(k).save(A+'city/'+n+'.webp',quality=q,method=6)
