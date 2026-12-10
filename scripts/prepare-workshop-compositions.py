"""VA03: deterministic preview recipes and explicit owner-approved activation.

Uses only cached, technically valid plates and the existing approved actor. All
Preview files remain in .asset-pipeline/scenes. Only --activate promotes the
reviewed, hash-verified snapshot; --restore selects the previous manifest.
"""
import argparse
import copy
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, __version__ as PILLOW_VERSION

import asset_pipeline as pipeline
import ember_asset_adapter as adapter

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT/'.asset-pipeline/scenes'
CONFIG = ROOT/'scripts/workshop-compositions.json'


def strip(frames):
    image = Image.new('RGBA',(frames[0].width*len(frames),frames[0].height))
    for i,frame in enumerate(frames): image.alpha_composite(frame,(i*frame.width,0))
    return image


def build():
    catalog = pipeline.read_json(ROOT/'.asset-pipeline/catalog.json', {'assets':[]})
    current = pipeline.read_json(ROOT/'src/workshopScene.json')
    recipes = pipeline.read_json(CONFIG)['compositions']
    records = []
    for recipe in recipes:
        if current.get('id')==recipe['id'] and current.get('approval',{}).get('ownerApproved'):
            records.append({'id':recipe['id'],'label':'Amberlit Foundry · approved active workshop','manifest':'/src/workshopScene.json'})
            print('VA03: approved active composition reused; no artwork processing')
            continue
        source = next((a for a in catalog['assets'] if a['source']==recipe['source'] and a['status']=='ready'),None)
        if not source or not pipeline.cache_valid(ROOT/'.asset-pipeline',source):
            catalog = pipeline.run(ROOT,ids=[recipe['source']])
            source = next((a for a in catalog['assets'] if a['source']==recipe['source'] and a['status']=='ready'),None)
        if not source or not pipeline.cache_valid(ROOT/'.asset-pipeline',source):
            raise ValueError('Required cached plate is missing or invalid; run npm run assets:batch first')
        folder = pipeline.inside(OUTPUT,recipe['id'])
        key = pipeline.digest(pipeline.json_bytes(recipe)+Path(__file__).read_bytes()+pipeline.json_bytes(current)+source['key'].encode()+PILLOW_VERSION.encode()+(ROOT/'public/living-core/v3/squish-idle.png').read_bytes())
        old = pipeline.read_json(folder/'validation.json',{})
        cached = old.get('key')==key and all((folder/name).exists() and pipeline.digest((folder/name).read_bytes())==sha for name,sha in old.get('files',{}).items())
        if cached:
            validate(folder,recipe)
        else:
            folder.mkdir(parents=True,exist_ok=True)
            source_folder = (ROOT/'.asset-pipeline'/source['manifest']).parent
            room = Image.open(source_folder/'atlas.png').convert('RGBA')
            if room.size!=(320,144): raise ValueError('Room must already match the logical canvas')
            # Restrained flat recess shade; no blurred lighting or extra lanterns.
            recess = Image.new('RGBA',room.size)
            ImageDraw.Draw(recess).polygon([tuple(p) for p in recipe['recessPolygon']],fill=(18,16,15,32))
            room.alpha_composite(recess)
            # A declared facet mask, not a claim that this is layered source art.
            mask = Image.new('L',room.size)
            ImageDraw.Draw(mask).polygon([tuple(p) for p in recipe['crystalPolygon']],fill=255)
            lit = room.copy(); lit.putalpha(mask)
            dormant = lit.copy()
            pixels = dormant.load()
            for y in range(144):
                for x in range(320):
                    r,g,b,a = pixels[x,y]
                    if a:
                        luminance=(3*r+5*g+2*b)//10
                        pixels[x,y]=(int(31+luminance*.18),int(27+luminance*.13),int(23+luminance*.1),a)
            room.alpha_composite(dormant)
            room.save(folder/'architecture.png',optimize=True)
            for name,image in [('crystal-dormant',dormant),('crystal-lit',lit)]:
                image.paste((0,0,0,0),mask=mask.point(lambda a:255-a))
                image.save(folder/f'{name}.png',optimize=True)
            rotor=recipe['rotor'];x,y=rotor['position'];w,h=rotor['cell'];cx,cy=rotor['centre'];r=rotor['radius']
            housing=room.crop((x,y,x+w,y+h));disc=housing.crop((cx-r,cy-r,cx+r+1,cy+r+1))
            disc_mask=Image.new('L',disc.size);ImageDraw.Draw(disc_mask).ellipse((0,0,2*r,2*r),fill=255)
            frames=[]
            for i in range(rotor['frames']):
                frame=housing.copy();frame.paste(disc.rotate(-360*i/rotor['frames'],resample=Image.Resampling.NEAREST),(cx-r,cy-r),disc_mask);frames.append(frame)
            strip(frames).save(folder/'flywheel.png',optimize=True)
            lights=[];left,top,right,bottom=recipe['reflections']
            for opacity in (32,64,128,64):
                plate=Image.new('RGBA',room.size);draw=ImageDraw.Draw(plate)
                draw.polygon([(left,top),(right,top),(right+4,bottom),(left-5,bottom)],fill=(237,191,112,opacity))
                draw.line((left+6,top-3,right-5,top-3),fill=(237,191,112,opacity))
                lights.append(plate)
            strip(lights).save(folder/'reflections.png',optimize=True)
            foreground=Image.new('RGBA',room.size);foreground.paste(room.crop((0,126,320,144)),(0,126))
            foreground.save(folder/'foreground.png',optimize=True)
            groups=[]
            for i in range(4):
                points=''.join(f'<rect x="{x+(i+j)%2}" y="{y-i}" width="1" height="1" fill="#d1a05a" opacity=".22"/>' for j,(x,y) in enumerate(recipe['dust']))
                groups.append(f'<g transform="translate({320*i} 0)">{points}</g>')
            (folder/'dust.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="144" shape-rendering="crispEdges">'+''.join(groups)+'</svg>\n')
            scene=copy.deepcopy(current)
            scene.update({'id':recipe['id'],'version':'VA03-preview','basePath':'/'+folder.relative_to(ROOT).as_posix()+'/',
                          'geometry':recipe['geometry'],'contact':recipe['contact'],'signals':{'x':0,'y':0,'visible':False}})
            for clip in scene['character']['clips'].values(): clip['file']=current['basePath']+clip['file']
            for name,filename in [('workshop','architecture.png'),('crystal-dormant','crystal-dormant.png'),('crystal-lit','crystal-lit.png')]:
                scene['baseAssets'][name]={'file':filename,'frames':1,'cellWidth':320,'cellHeight':144}
            scene['layers']=[
                {'id':'machinery','file':'flywheel.png','width':w,'height':h,'frames':rotor['frames'],'x':x,'y':y,'z':2,'channel':'machine'},
                {'id':'illumination','file':'reflections.png','width':320,'height':144,'frames':4,'x':0,'y':0,'z':2,'channel':'light'},
                {'id':'atmosphere','file':'dust.svg','width':320,'height':144,'frames':4,'x':0,'y':0,'z':4,'channel':'dust'},
                {'id':'foreground','file':'foreground.png','width':320,'height':144,'frames':1,'x':0,'y':0,'z':5,'channel':'static'}]
            fallback=room.copy();actor=Image.open(ROOT/'public/living-core/v3/squish-idle.png').crop((0,0,32,32))
            fallback.alpha_composite(actor,(recipe['geometry']['restX']-16,86));fallback.save(folder/'fallback.png',optimize=True)
            scene['fallback']='fallback.png';pipeline.write_json(folder/'scene.json',scene)
            validate(folder,recipe)
            files={p.name:pipeline.digest(p.read_bytes()) for p in sorted(folder.iterdir()) if p.name!='validation.json'}
            pipeline.write_json(folder/'validation.json',{'key':key,'source':recipe['source'],'sourceKey':source['key'],'approval':'pending','files':files})
        records.append({'id':recipe['id'],'label':recipe['label'],'manifest':'/'+folder.relative_to(ROOT).as_posix()+'/scene.json'})
        print(f"VA03: {recipe['id']} | {'cached' if cached else 'composed'} | geometry/alpha/housing/budget checks passed | owner approval pending")
    pipeline.write_json(OUTPUT/'catalog.json',{'compositions':records})


def activate():
    """Explicit owner-approved promotion; never called by preview preparation."""
    recipe=pipeline.read_json(CONFIG)['compositions'][0]
    current_path=ROOT/'src/workshopScene.json'
    current=pipeline.read_json(current_path)
    if current.get('id')==recipe['id'] and current.get('approval',{}).get('ownerApproved'):
        print('Amberlit Foundry is already active');return
    folder=OUTPUT/recipe['id'];record=pipeline.read_json(folder/'validation.json')
    if not record or not record.get('files'):
        raise ValueError('No reviewed composition snapshot; prepare and review it before activation')
    for name,sha in record['files'].items():
        assert pipeline.digest(pipeline.inside(folder,name).read_bytes())==sha,'Reviewed composition changed'
    validate(folder,recipe)
    source=next(a for a in pipeline.read_json(ROOT/'.asset-pipeline/catalog.json')['assets'] if a['source']==recipe['source'])
    source_manifest=pipeline.read_json(ROOT/'.asset-pipeline'/source['manifest'])
    assert source['key']==record['sourceKey'] and pipeline.digest((ROOT/recipe['source']).read_bytes())==source_manifest['sourceHash'],'Reviewed source changed'
    pipeline.approve(ROOT,ids=[recipe['source']])
    catalog=pipeline.read_json(ROOT/'.asset-pipeline/catalog.json')
    config=pipeline.load_config(ROOT)
    index=adapter.promote(ROOT,config,catalog,[recipe['source']])
    library=adapter.library_root(ROOT,config)
    destination=pipeline.inside(library,source['key']+'/compositions/'+record['key'])
    destination.mkdir(parents=True,exist_ok=True)
    for name in record['files']:
        if name.endswith(('.png','.svg')):shutil.copyfile(pipeline.inside(folder,name),pipeline.inside(destination,name))
    previous=ROOT/'src/workshopScene.previous.json'
    if not previous.exists():previous.write_bytes(current_path.read_bytes())
    scene=pipeline.read_json(folder/'scene.json')
    scene['basePath']='/'+destination.relative_to(ROOT/'public').as_posix()+'/'
    scene['version']='VA03-approved'
    scene['recoveryFallback']=current['fallback'] if current['fallback'].startswith('/') else current['basePath']+current['fallback']
    scene['approval']={'ownerApproved':True,'sourceProcessingKey':source['key'],'compositionKey':record['key'],
                       'reviewManifestHash':record['files']['scene.json']}
    pipeline.write_json(destination/'scene.json',scene)
    pipeline.write_json(destination/'approval.json',{**record,'approval':'owner-approved','runtimeManifestHash':pipeline.digest((destination/'scene.json').read_bytes())})
    index[source['key']].update({'activeWorkshop':True,'compositionKey':record['key'],'compositionManifest':(destination/'scene.json').relative_to(library).as_posix()})
    pipeline.write_json(library/'index.json',index)
    pipeline.write_json(current_path,scene)
    print('Activated approved Amberlit Foundry; previous manifest retained in src/workshopScene.previous.json')


def restore():
    previous=ROOT/'src/workshopScene.previous.json'
    if not previous.exists():raise ValueError('No previous workshop snapshot')
    (ROOT/'src/workshopScene.json').write_bytes(previous.read_bytes())
    library=adapter.library_root(ROOT,pipeline.load_config(ROOT));index=pipeline.read_json(library/'index.json',{})
    for record in index.values():record['activeWorkshop']=False
    pipeline.write_json(library/'index.json',index)
    print('Previous workshop restored; approved library assets remain available')


def validate(folder,recipe):
    scene=pipeline.read_json(folder/'scene.json');g=scene['geometry']
    assert g['groundY']==118 and g['minX']<=g['restX']<=g['workX']<=g['maxX']<=304
    assert g['restX']==g['anchors']['home'] and g['workX']==g['anchors']['cradle']
    assert all(g['minX']<=x<=g['maxX'] for x in g['anchors'].values())
    assert scene['contact'][0]==g['workX']+11 and scene['contact'][1]==g['groundY']-15
    for layer in scene['layers']:
        assert 0<=layer['x'] and 0<=layer['y'] and layer['x']+layer['width']<=320 and layer['y']+layer['height']<=144
        if layer['file'].endswith('.png'):
            with Image.open(folder/layer['file']) as image:
                assert image.mode=='RGBA' and image.size==(layer['width']*layer['frames'],layer['height'])
    for asset in scene['baseAssets'].values():
        with Image.open(folder/asset['file']) as image:
            assert image.mode=='RGBA' and image.size==(asset['cellWidth']*asset['frames'],asset['cellHeight'])
    foreground=Image.open(folder/'foreground.png')
    assert not foreground.crop((g['minX']-16,86,g['maxX']+16,119)).getchannel('A').getbbox(), 'Foreground blocks walking corridor'
    room=Image.open(folder/'architecture.png');wheel=Image.open(folder/'flywheel.png');rotor=recipe['rotor']
    x,y=rotor['position'];w,h=rotor['cell'];cx,cy=rotor['centre'];radius=rotor['radius']
    for i in range(rotor['frames']):
        for py in range(h):
            for px in range(w):
                if (px-cx)**2+(py-cy)**2>(radius+1)**2:
                    assert wheel.getpixel((i*w+px,py))==room.getpixel((x+px,y+py)), 'Rotor housing mismatch'
    assert len(scene['layers'])==4 and sum(l['channel']=='machine' for l in scene['layers'])==1
    for path in folder.glob('*.png'):
        with Image.open(path) as image:
            allowed={0,32,64,128,255} if path.name=='reflections.png' else {0,255}
            assert image.mode=='RGBA' and set(image.getchannel('A').getdata())<=allowed, 'Unexpected alpha levels'
    shared={clip['file'] for clip in scene['character']['clips'].values()}
    total=sum(p.stat().st_size for p in folder.glob('*.png'))+sum((ROOT/'public'/file.lstrip('/')).stat().st_size for file in shared)+(folder/'dust.svg').stat().st_size
    assert total<300000, 'Composition including shared characters exceeds 300KB budget'


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);actions=parser.add_mutually_exclusive_group()
    for name in ('check','activate','restore'):actions.add_argument('--'+name,action='store_true')
    args=parser.parse_args()
    if args.check:
        active=pipeline.read_json(ROOT/'src/workshopScene.json')
        for recipe in pipeline.read_json(CONFIG)['compositions']:
            if (OUTPUT/recipe['id']/'scene.json').exists():validate(OUTPUT/recipe['id'],recipe)
            elif active.get('id')!=recipe['id']:raise ValueError('Prepare the candidate before checking it')
        if active.get('approval',{}).get('ownerApproved'):
            folder=pipeline.inside(ROOT,'public/'+active['basePath'].strip('/'))
            validate(folder,pipeline.read_json(CONFIG)['compositions'][0])
            approval=pipeline.read_json(folder/'approval.json')
            assert pipeline.digest((folder/'scene.json').read_bytes())==approval['runtimeManifestHash']
            for name,sha in approval['files'].items():
                if name.endswith(('.png','.svg')):assert pipeline.digest(pipeline.inside(folder,name).read_bytes())==sha
            assert (ROOT/'src/workshopScene.previous.json').is_file()
        print('VA03 staged compositions validated')
    elif args.activate:activate()
    elif args.restore:restore()
    else: build()
