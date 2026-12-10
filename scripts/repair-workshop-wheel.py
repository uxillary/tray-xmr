"""Owner-requested wheel correction. Preserve the approved room, rim and hub."""
import argparse
from pathlib import Path

from PIL import Image, __version__ as PILLOW_VERSION
import asset_pipeline as pipeline

ROOT=Path(__file__).resolve().parents[1]
SCENE=ROOT/'src/workshopScene.json'

def asset(scene,filename):
    return pipeline.inside(ROOT,'public/'+(filename if filename.startswith('/') else scene['basePath']+filename).lstrip('/'))

def check(scene):
    layer=next(l for l in scene['layers'] if l['id']=='machinery')
    registration=layer.get('registration')
    if not registration:
        print('Previous workshop selected; corrected wheel is not active');return
    room=Image.open(asset(scene,scene['baseAssets']['workshop']['file'])).convert('RGBA')
    wheel=Image.open(asset(scene,layer['file'])).convert('RGBA')
    w,h=layer['width'],layer['height'];cx,cy=registration['centre'];r=registration['radius'];hub=registration['hubRadius']
    assert wheel.size==(w*layer['frames'],h)
    for i in range(layer['frames']):
        for y in range(h):
            for x in range(w):
                distance=(x-cx)**2+(y-cy)**2
                if distance>r*r or distance<=hub*hub:
                    assert wheel.getpixel((i*w+x,y))==room.getpixel((layer['x']+x,layer['y']+y)), 'Rim, housing or hub moved'
    assert wheel.crop((0,0,w,h)).tobytes()==room.crop((layer['x'],layer['y'],layer['x']+w,layer['y']+h)).tobytes()
    assert pipeline.digest(asset(scene,layer['file']).read_bytes())==scene['approval']['wheelCorrection']['sha256']
    names={a['file'] for a in scene['baseAssets'].values()}|{a['file'] for a in scene['layers']}|{a['file'] for a in scene['character']['clips'].values()}|{scene['fallback']}
    total=sum(asset(scene,name).stat().st_size for name in names)
    assert total<300000,'Active scene exceeds the 300KB budget'
    print(f"Corrected wheel: painted centre (37,82), fixed rim/hub, {layer['frames']} spoke poses; active graph {total} bytes")

def repair():
    scene=pipeline.read_json(SCENE)
    if scene['id']!='amberlit-foundry':raise ValueError('Wheel correction requires approved Amberlit Foundry')
    settings=pipeline.read_json(ROOT/'scripts/workshop-compositions.json')['wheelCorrection']
    source=asset(scene,scene['baseAssets']['workshop']['file'])
    room=Image.open(source).convert('RGBA')
    x,y=settings['position'];w,h=settings['cell'];cx,cy=settings['centre'];r=settings['radius'];hub=settings['hubRadius']
    housing=room.crop((x,y,x+w,y+h));disc=housing.crop((cx-r,cy-r,cx+r+1,cy+r+1))
    mask=Image.new('L',disc.size)
    for py in range(2*r+1):
        for px in range(2*r+1):
            distance=(px-r)**2+(py-r)**2
            if hub*hub<distance<=r*r:mask.putpixel((px,py),255)
    atlas=Image.new('RGBA',(w*settings['frames'],h))
    for i in range(settings['frames']):
        frame=housing.copy();frame.paste(disc.rotate(-360*i/settings['frames'],resample=Image.Resampling.NEAREST),(cx-r,cy-r),mask)
        atlas.alpha_composite(frame,(i*w,0))
    key=pipeline.digest(source.read_bytes()+pipeline.json_bytes(settings)+PILLOW_VERSION.encode())
    folder=pipeline.inside(ROOT,'public/living-core/library/'+scene['approval']['sourceProcessingKey']+'/corrections/'+key)
    folder.mkdir(parents=True,exist_ok=True);atlas.save(folder/'flywheel.png',optimize=True)
    layer=next(l for l in scene['layers'] if l['id']=='machinery')
    layer.update(file='/'+(folder/'flywheel.png').relative_to(ROOT/'public').as_posix(),x=x,y=y,width=w,height=h,frames=settings['frames'],registration=settings)
    record={'sha256':pipeline.digest((folder/'flywheel.png').read_bytes()),'sourceSha256':pipeline.digest(source.read_bytes()),'ownerRequested':True,'settings':settings}
    scene['approval']['wheelCorrection']=record
    pipeline.write_json(folder/'approval.json',record);pipeline.write_json(SCENE,scene)
    check(scene)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--check',action='store_true');args=parser.parse_args()
    if args.check:check(pipeline.read_json(SCENE))
    else:repair()
