"""Fixed-action JSON service invoked by the opt-in, loopback-only Vite middleware.

No shell commands or caller-controlled paths are executed. Tests use temporary roots.
"""
from collections import deque
import contextlib
import copy
import io
import json
from pathlib import Path
import re
import sys

from PIL import Image

import asset_pipeline as pipeline
import ember_asset_adapter as adapter


def suggestions(path, record, config):
    if record.get('status') == 'reference':
        return {'confidence': 'reference', 'reason': 'Profile designates this artwork as reference only', 'boxes': []}
    with Image.open(path) as original:
        image = original.convert('RGBA')
        original_size = image.size
        image.thumbnail((512, 512), Image.Resampling.NEAREST)
        width, height = image.size
        alpha = image.getchannel('A')
        if alpha.getextrema() == (255, 255):
            return {'confidence': 'low', 'reason': 'Opaque/flattened image: no reliable transparent cell boundaries. Choose a whole-scene preset or configure a declared background.', 'boxes': [[0,0,*original_size]]}
        mask = bytearray(alpha.point(lambda a: 1 if a >= 220 else 0).tobytes())
        components = []
        for start in range(width*height):
            if not mask[start]:
                continue
            mask[start] = 0
            queue = deque([start])
            count = 0; left = width; right = 0; top = height; bottom = 0
            while queue:
                key = queue.popleft(); x, y = key%width, key//width
                count += 1; left=min(left,x); right=max(right,x+1); top=min(top,y); bottom=max(bottom,y+1)
                for nx,ny in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
                    if 0 <= nx < width and 0 <= ny < height:
                        n=ny*width+nx
                        if mask[n]: mask[n]=0; queue.append(n)
            if count >= max(4, width*height*.0001):
                components.append([left,top,right,bottom])
        components.sort(key=lambda b: (b[1],b[0]))
        rows = []
        for box in components:
            row = next((r for r in rows if abs((r[0][1]+r[0][3]-box[1]-box[3])/2) < min(r[0][3]-r[0][1],box[3]-box[1])*.5), None)
            if row is None: rows.append([box])
            else: row.append(box)
        boxes = []
        for row in rows:
            for box in sorted(row):
                boxes.append([max(0,round(box[0]*original_size[0]/width)-2), max(0,round(box[1]*original_size[1]/height)-2), min(original_size[0],round(box[2]*original_size[0]/width)+2), min(original_size[1],round(box[3]*original_size[1]/height)+2)])
        row_counts = [len(row) for row in rows]
        gaps = [row[i+1][0]-row[i][0] for row in rows for i in range(len(row)-1)]
        regular = bool(gaps) and max(gaps)-min(gaps) < max(2, sum(gaps)/len(gaps)*.1) and len(set(row_counts)) == 1
        grid = None
        if regular and rows and row_counts[0] and original_size[0] % row_counts[0] == 0 and original_size[1] % len(rows) == 0:
            columns, count = row_counts[0], len(rows)
            cw, ch = original_size[0]/columns, original_size[1]/count
            if all(int(b[0]/cw) == int((b[2]-1)/cw) and int(b[1]/ch) == int((b[3]-1)/ch) for b in boxes):
                grid = {'counts': [columns, count]}
        confidence = 'high' if grid and not record.get('analysis', {}).get('alpha', {}).get('partialPixels', 1) else 'medium' if regular and len(boxes) <= 64 else 'low'
        return {'confidence': confidence, 'boxes': boxes[:64], 'rows': row_counts, 'grid': grid,
                'reason': f'{len(components)} opaque components, {len(rows)} row groups; '+('repeated spacing detected. ' if regular else 'irregular spacing or disconnected details. ')+
                          'Analysis threshold 220 is only a suggestion; no source pixels were changed. Review detached parts, alpha and clipping before applying.'}


class Service:
    def __init__(self, root=pipeline.ROOT):
        self.root = root.resolve()
        self.config = pipeline.load_config(self.root)
        self.output = pipeline.inside(self.root, self.config['output'])

    def build(self, ids=None):
        return pipeline.run(self.root, ids=ids)

    def known(self, ids):
        inventory = pipeline.read_json(self.output/'inventory.json', {'images': []})
        records = {r['source']: r for r in inventory['images']}
        if not isinstance(ids, list) or not ids or len(ids) > 256 or any(not isinstance(i,str) or i not in records for i in ids):
            raise ValueError('Select known source IDs')
        for source in ids:
            path = pipeline.inside(self.root, source)
            if not path.is_file() or not any(path.is_relative_to(pipeline.inside(self.root, folder)) for folder in self.config['sourceRoots']):
                raise ValueError('Source outside configured roots')
        return records

    def view(self):
        catalog = pipeline.read_json(self.output/'catalog.json', {'assets': [], 'summary': {}})
        inventory = {r['source']: r for r in pipeline.read_json(self.output/'inventory.json', {'images': []})['images']}
        suggestion_cache = pipeline.read_json(self.output/'suggestions.json', {})
        suggestion_version = pipeline.digest(Path(__file__).read_bytes())
        library = pipeline.read_json(adapter.library_root(self.root, self.config)/'index.json', {}) if 'runtime' in self.config else {}
        for asset in catalog['assets']:
            record = inventory[asset['source']]
            asset['analysis'] = record.get('analysis')
            asset['spec'] = pipeline.recipe_for(self.config, record) or {}
            key = record['sha256']+suggestion_version+asset['status']
            cached = suggestion_cache.get(asset['source'], {})
            if cached.get('key') != key and 'analysis' in record:
                cached = {'key': key, 'suggestion': suggestions(pipeline.inside(self.root, asset['source']), asset, self.config)}
                suggestion_cache[asset['source']] = cached
            asset['suggestion'] = cached.get('suggestion', {'confidence':'none','boxes':[],'reason':'Unreadable source'})
            if asset['status'] == 'ready':
                asset['manifestData'] = pipeline.read_json(pipeline.inside(self.output, asset['manifest']))
                asset['rendererClip'] = adapter.binding(asset['manifestData'])
            active = library.get(asset.get('key'), {})
            asset['state'] = 'promoted' if active.get('active') and asset.get('approved') else 'approved' if asset.get('approved') else 'awaiting-approval' if asset['status']=='ready' else asset['status'] if asset['status'] != 'flagged' else 'needs-attention' if asset['spec'] else 'unconfigured'
            if asset['status'] == 'ready':
                asset['technicalState'] = 'technically-valid'
        pipeline.write_json(self.output/'suggestions.json', suggestion_cache)
        context=copy.deepcopy(self.config.get('scene'))
        scene_path=self.config.get('runtime',{}).get('sceneManifest')
        if context and scene_path:
            scene=pipeline.read_json(pipeline.inside(self.root,scene_path));geometry=scene.get('geometry')
            if geometry:context.update(anchors=geometry['anchors'],ground=[geometry['minX'],geometry['groundY'],geometry['maxX'],geometry['groundY']])
            background=scene['baseAssets']['workshop']['file']
            context['workshopImage']=background if background.startswith('/') else scene['basePath']+background
        return {**catalog, 'profile': self.config.get('name', 'Asset profile'), 'presets': {**self.config.get('presets', {}), **pipeline.read_json(self.output/'presets.json', {})},
                'scene': context, 'stage': '/'+self.output.relative_to(self.root).as_posix()+'/',
                'workshop': self.config.get('runtime', {}).get('sceneManifest')}

    def save(self, ids, spec):
        records = self.known(ids)
        disposition = spec.get('usage') in {'reference', 'rejected'} if isinstance(spec, dict) else False
        if not disposition and len(ids) > 1 and len({tuple(records[source].get('analysis', {}).get('size', [])) for source in ids}) > 1:
            raise ValueError('Batch configuration requires matching source dimensions; save exceptions individually')
        if not isinstance(spec, dict):
            raise ValueError('Invalid extraction configuration')
        if any(key not in {'pack','usage','layer','name','cell','pivot','grid','boxes','scale','frameMs','sequence','mode','contactFrames','binaryAlpha','fit','offset','allowEdgeContact','validateGutters','backgroundRemoval','alphaThreshold','maxAlphaLoss','allowDuplicateFrames','aspectTolerance','composition','constraints'} for key in spec):
            raise ValueError('Unsupported configuration fields')
        if 'name' in spec and spec['name'] and not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', spec['name']):
            raise ValueError('Animation name must use lowercase kebab-case')
        overrides = pipeline.read_json(self.output/'overrides.json', {'assets': {}})
        for source in ids:
            previous = pipeline.recipe_for(self.config, records[source]) or {}
            overrides.setdefault('assets', {})[source] = copy.deepcopy({**previous, **spec} if disposition else spec)
        pipeline.write_json(self.output/'overrides.json', overrides)
        self.config = pipeline.load_config(self.root)
        self.build(ids=[])

    def dispatch(self, request):
        action = request.get('action')
        if action == 'describe':
            self.build()
        elif action in {'save','process','approve','reject','reference','promote','withdraw'}:
            ids = request.get('ids')
            self.known(ids)
            if action == 'save':
                self.save(ids, request['spec'])
            elif action in {'reference','reject'}:
                self.save(ids, {'usage': 'reference' if action=='reference' else 'rejected'})
                self.build(ids)
            elif action == 'process':
                self.build(ids)
            elif action == 'approve':
                pipeline.approve(self.root, ids=ids)
            else:
                catalog = self.build(ids)
                adapter.promote(self.root, self.config, catalog, ids, withdraw=action=='withdraw')
        elif action == 'preset':
            name = request.get('name', '')
            if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', name):
                raise ValueError('Preset name must use lowercase kebab-case')
            spec = request.get('spec')
            if not isinstance(spec, dict): raise ValueError('Invalid preset')
            presets = pipeline.read_json(self.output/'presets.json', {})
            presets[name] = spec
            pipeline.write_json(self.output/'presets.json', presets)
        elif action == 'reference-check':
            report = adapter.reference_check(self.root, self.config)
            return {'referenceReport': report}
        else:
            raise ValueError('Unknown action')
        return self.view()


def main():
    logs = io.StringIO()
    try:
        request = {'action': sys.argv[1]} if len(sys.argv) == 2 else json.loads(sys.stdin.read(1024*1024))
        with contextlib.redirect_stdout(logs):
            result = Service().dispatch(request)
        if len(sys.argv) == 2 and 'referenceReport' in result:
            report = result['referenceReport']
            print(f"Reference dataset: {report['assets']} assets | {report['runtimeBytes']} bytes | visible pixels, alpha and renderer semantics preserved. Details: .asset-pipeline/reference/report.json")
        else:
            print(json.dumps({'ok': True, 'result': result, 'summary': logs.getvalue()[-2000:]}))
        return 0
    except (ValueError, OSError, KeyError, TypeError) as error:
        print(json.dumps({'ok': False, 'error': str(error)}))
        return 1


if __name__ == '__main__':
    sys.exit(main())
