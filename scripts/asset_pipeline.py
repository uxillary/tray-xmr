"""VA01 local, deterministic artwork staging. Python 3.10+ and Pillow only.

Never writes source or production paths. See docs/design/VA01_ASSET_PIPELINE.md.
"""
from __future__ import annotations

import argparse
from collections import deque
import hashlib
import html
import json
from pathlib import Path
import re
import sys
import os
import tempfile

from PIL import Image, ImageDraw, __version__ as PILLOW_VERSION

ROOT = Path(__file__).resolve().parents[1]
VERSION = 1
EXTENSIONS = {'.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tif', '.tiff'}
LAYERS = {'background', 'foreground', 'illumination', 'character', 'machinery', 'atmosphere', 'prop', 'icon', 'reference'}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def json_bytes(value):
    return (json.dumps(value, sort_keys=True, indent=2, ensure_ascii=False) + '\n').encode()


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    data = json_bytes(value)
    if not path.exists() or path.read_bytes() != data:
        with tempfile.NamedTemporaryFile(dir=path.parent, prefix='.'+path.name, suffix='.tmp', delete=False) as temporary:
            temporary.write(data)
            temporary_path = Path(temporary.name)
        try:
            os.replace(temporary_path, path)
        finally:
            temporary_path.unlink(missing_ok=True)


def read_json(path, default=None):
    return json.loads(path.read_text(encoding='utf-8')) if path.exists() else default


def load_config(root, path=None, seen=None):
    path = (path or root/'scripts/asset-pipeline.json').resolve()
    if not path.is_relative_to(root.resolve()):
        raise ValueError('Profile must be within project root')
    seen = set() if seen is None else seen
    if path in seen:
        raise ValueError('Cyclic profile inheritance')
    seen.add(path)
    config = read_json(path)
    if not isinstance(config, dict):
        raise ValueError('Missing or invalid profile')
    parent = config.get('extends')
    merged = load_config(root, path.parent/parent, seen) if parent else {}
    merged.update(config)
    output = inside(root, merged.get('output', '.asset-pipeline'))
    overrides = read_json(output/'overrides.json', {})
    merged['assets'] = {**merged.get('assets', {}), **overrides.get('assets', {})}
    return merged


def recipe_for(config, record):
    spec = config.get('assets', {}).get(record['source'])
    if spec:
        defaults = config.get('layerDefaults', {}).get(spec.get('layer'), {})
        contract = config.get('animationContracts', {}).get(spec.get('name'), {})
        recipe = {**defaults, **{k:v for k,v in contract.items() if k not in {'frames','cell','pivot'}}, **spec}
        constraints = {**defaults.get('constraints', {}), **{k:v for k,v in contract.items() if k in {'frames','cell','pivot','frameMs'}}}
        if constraints:
            recipe['constraints'] = constraints
        return recipe
    if any(re.search(pattern, record['source'], re.I) for pattern in config.get('referencePatterns', [])):
        return {'usage': 'reference'}
    return None


def inside(root, relative):
    path = (root / relative).resolve()
    if not path.is_relative_to(root.resolve()):
        raise ValueError(f'Path escapes root: {relative}')
    return path


def size_pair(value):
    if not isinstance(value, list) or len(value) != 2 or any(type(n) is not int or not 0 < n <= 8192 for n in value):
        raise ValueError('Expected two positive integer dimensions, at most 8192')
    return tuple(value)


def fingerprint(image):
    # A candidate similarity, never an automatic alias or processing decision.
    thumb = image.convert('RGBA')
    matte = Image.new('RGBA', thumb.size, '#383838')
    matte.alpha_composite(thumb)
    grey = matte.convert('L').resize((9, 8), Image.Resampling.BOX)
    pixels = list(grey.getdata())
    return f'{sum((pixels[y*9+x] > pixels[y*9+x+1]) << (y*8+x) for y in range(8) for x in range(8)):016x}'


def analyse(path):
    with Image.open(path) as source:
        source.load()
        rgba = source.convert('RGBA')
        alpha = rgba.getchannel('A')
        histogram = alpha.histogram()
        rgb = rgba.convert('RGB')
        border = [rgb.getpixel((x, y)) for x in range(rgb.width) for y in (0, rgb.height-1)]
        border += [rgb.getpixel((x, y)) for y in range(rgb.height) for x in (0, rgb.width-1)]
        counts = {}
        for color in border:
            counts[color] = counts.get(color, 0) + 1
        colors = sorted(counts, key=lambda color: (-counts[color], color))[:2]
        dominance = sum(counts[c] for c in colors) / len(border)
        background = 'transparent' if histogram[0] else ('solid-border-candidate' if counts[colors[0]]/len(border) > .95 else 'checker-or-two-color-border-candidate' if dominance > .95 else 'opaque-or-flattened')
        return {'size': list(source.size), 'format': source.format, 'mode': source.mode,
                'sourceFrames': getattr(source, 'n_frames', 1), 'fingerprint': fingerprint(rgba),
                'alpha': {'min': alpha.getextrema()[0], 'max': alpha.getextrema()[1],
                          'transparentPixels': histogram[0], 'partialPixels': sum(histogram[1:255]),
                          'opaquePixels': histogram[255]},
                'background': background, 'borderColors': [list(c) for c in colors]}


def classify(relative, config):
    matches = [rule for rule in config.get('classifiers', []) if re.search(rule['pattern'], relative, re.I)]
    packs = sorted({rule['pack'] for rule in matches})
    explicit = config.get('assets', {}).get(relative, {}).get('pack')
    return {'pack': explicit or (packs[0] if len(packs) == 1 else 'unclassified'),
            'classification': 'configured' if explicit else 'tentative' if len(packs) == 1 else 'uncertain',
            'candidates': packs}


def discover(root, config, previous):
    records = []
    files = set()
    for directory in config['sourceRoots']:
        folder = inside(root, directory)
        if not folder.is_dir():
            raise ValueError(f'Missing source root: {directory}')
        files.update(p for p in folder.rglob('*') if p.suffix.lower() in EXTENSIONS and p.is_file())
    for path in sorted(files):
        relative = path.relative_to(root).as_posix()
        source_hash = digest(path.read_bytes())
        old = previous.get(relative, {})
        record = {'source': relative, 'sha256': source_hash, 'bytes': path.stat().st_size, **classify(relative, config)}
        try:
            record['analysis'] = old['analysis'] if old.get('sha256') == source_hash and 'analysis' in old else analyse(path)
        except (OSError, ValueError, Image.DecompressionBombError) as error:
            record['error'] = str(error)
        records.append(record)
    for record in records:
        record['duplicates'] = [r['source'] for r in records if r['source'] != record['source'] and r['sha256'] == record['sha256']]
        record['nearDuplicates'] = []
        if 'analysis' not in record:
            continue
        a = record['analysis']
        for other in records:
            b = other.get('analysis')
            if b and other['sha256'] != record['sha256'] and a['size'] == b['size']:
                distance = (int(a['fingerprint'], 16) ^ int(b['fingerprint'], 16)).bit_count()
                if distance <= config.get('nearDuplicateDistance', 4):
                    record['nearDuplicates'].append({'source': other['source'], 'distance': distance})
    return records


def remove_background(image, rule):
    """Exact, border-connected removal only; enclosed foreground is preserved."""
    if not rule:
        return image
    if rule.get('mode') not in {'solid', 'checker'}:
        raise ValueError('Background mode must be solid or checker')
    colors = [tuple(c) for c in rule['colors']]
    if len(colors) != (1 if rule['mode'] == 'solid' else 2) or any(len(c) != 3 or any(type(n) is not int or not 0 <= n <= 255 for n in c) for c in colors):
        raise ValueError('Background removal requires exact RGB color(s)')
    tile = rule.get('tile', 0)
    if rule['mode'] == 'checker' and (type(tile) is not int or tile < 1):
        raise ValueError('Checker removal requires a positive tile size and explicit origin')
    origin = rule.get('origin', [0, 0])
    width, height = image.size
    pixels = image.load()

    def candidate(x, y):
        expected = colors[0] if len(colors) == 1 else colors[((x-origin[0])//tile + (y-origin[1])//tile) % 2]
        return pixels[x, y][:3] == expected and pixels[x, y][3] == 255

    border = [(x, y) for x in range(width) for y in (0, height-1)] + [(x, y) for y in range(height) for x in (0, width-1)]
    if sum(candidate(x, y) for x, y in border)/len(border) < rule.get('minBorderCoverage', .95):
        raise ValueError('Background pattern does not match the declared border')
    seen = bytearray(width*height)
    queue = deque(border)
    removed = 0
    while queue:
        x, y = queue.popleft()
        key = y*width+x
        if seen[key]:
            continue
        seen[key] = 1
        if not candidate(x, y):
            continue
        pixels[x, y] = (0, 0, 0, 0)
        removed += 1
        queue.extend((nx, ny) for nx, ny in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)) if 0 <= nx < width and 0 <= ny < height)
    if removed / (width*height) > rule.get('maxRemovedFraction', .8):
        raise ValueError('Background removal exceeds the declared removal budget')
    return image


def frame_boxes(image, spec):
    if 'boxes' in spec and 'grid' in spec:
        raise ValueError('Choose explicit boxes or a grid')
    if 'boxes' in spec:
        boxes = spec['boxes']
    elif 'grid' in spec:
        grid = spec['grid']
        columns, rows = size_pair(grid['counts'])
        if columns*rows > 4096:
            raise ValueError('Grid exceeds the 4096-cell analysis budget')
        margin, gap = grid.get('margin', [0, 0]), grid.get('spacing', [0, 0])
        if len(margin) != 2 or len(gap) != 2 or any(type(n) is not int or n < 0 for n in margin + gap):
            raise ValueError('Invalid grid margins or spacing')
        usable = [image.size[i] - 2*margin[i] - gap[i]*([columns, rows][i]-1) for i in (0, 1)]
        if 'cell' not in grid and any(n <= 0 or n % count for n, count in zip(usable, (columns, rows))):
            raise ValueError('Grid does not divide image exactly; spacing or frame count is inconsistent')
        offset = grid.get('offset', [0, 0])
        if len(offset) != 2 or any(type(n) is not int or n < 0 for n in offset):
            raise ValueError('Invalid grid offset')
        if 'cell' in grid:
            w, h = size_pair(grid['cell'])
        else:
            w, h = usable[0]//columns, usable[1]//rows
        row_counts = grid.get('rowCounts', [columns]*rows)
        excluded = grid.get('exclude', [])
        if len(row_counts) != rows or any(type(n) is not int or not 0 <= n <= columns for n in row_counts) or any(type(n) is not int or not 0 <= n < columns*rows for n in excluded):
            raise ValueError('Invalid row counts or excluded cells')
        all_boxes = [[offset[0]+margin[0]+x*(w+gap[0]), offset[1]+margin[1]+y*(h+gap[1]), offset[0]+margin[0]+x*(w+gap[0])+w, offset[1]+margin[1]+y*(h+gap[1])+h] for y in range(rows) for x in range(columns)]
        if any(b[2] > image.width or b[3] > image.height for b in all_boxes):
            raise ValueError('Grid exceeds source bounds')
        boxes = [box for index, box in enumerate(all_boxes) if index % columns < row_counts[index//columns] and index not in excluded]
        # Gutters must actually be empty, after configured background removal.
        mask = image.getchannel('A').copy()
        draw = ImageDraw.Draw(mask)
        for x0, y0, x1, y1 in all_boxes:
            draw.rectangle((x0, y0, x1-1, y1-1), fill=0)
        if mask.getbbox() and spec.get('validateGutters', True):
            raise ValueError('Nonempty grid gutter/margin; possible inconsistent spacing')
    else:
        boxes = [[0, 0, image.width, image.height]]
    if not boxes:
        raise ValueError('No frames')
    if len(boxes) > 4096:
        raise ValueError('Extraction exceeds the 4096-box analysis budget')
    for box in boxes:
        if len(box) != 4 or any(type(n) is not int for n in box) or not (0 <= box[0] < box[2] <= image.width and 0 <= box[1] < box[3] <= image.height):
            raise ValueError(f'Frame outside source bounds: {box}')
    for index, box in enumerate(boxes):
        for other in boxes[:index]:
            if max(box[0], other[0]) < min(box[2], other[2]) and max(box[1], other[1]) < min(box[3], other[3]):
                raise ValueError('Overlapping source frames')
    return boxes


def extract(image, spec, budgets=None):
    layer = spec['layer']
    if layer not in LAYERS:
        raise ValueError('Unknown layer role; flattened sources cannot be automatically separated')
    if spec.get('fit', 'normalise') not in {'normalise', 'preserve', 'stretch'}:
        raise ValueError('Unknown frame fitting mode')
    image = image.convert('RGBA')
    threshold = spec.get('alphaThreshold')
    if threshold is not None:
        if type(threshold) is not int or not 1 <= threshold <= 255:
            raise ValueError('Alpha threshold must be 1..255')
        alpha = image.getchannel('A')
        histogram = alpha.histogram()
        loss = sum(histogram[1:threshold])/max(1, sum(histogram[1:]))
        if loss > spec.get('maxAlphaLoss', .5):
            raise ValueError('Explicit alpha threshold exceeds foreground removal budget')
        image.putalpha(alpha.point(lambda a: 255 if a >= threshold else 0))
    image = remove_background(image, spec.get('backgroundRemoval'))
    boxes = frame_boxes(image, spec)
    cell = size_pair(spec['cell'])
    if budgets and (len(boxes) > budgets['maxFrames'] or cell[0]*len(boxes) > budgets['maxAtlasWidth'] or cell[0]*cell[1]*len(boxes) > budgets['maxPixels']):
        raise ValueError('Atlas dimensions/frame count exceed runtime budget')
    pivot = spec.get('pivot', [0, 0])
    if len(pivot) != 2 or any(type(n) is not int or not 0 <= n <= cell[i] for i, n in enumerate(pivot)):
        raise ValueError('Pivot outside logical frame')
    constraints = spec.get('constraints', {})
    if ('cell' in constraints and list(cell) != constraints['cell']) or ('pivot' in constraints and pivot != constraints['pivot']):
        raise ValueError('Frame/pivot violates the project profile contract')
    if 'frames' in constraints and len(boxes) != constraints['frames']:
        raise ValueError('Frame count violates the named animation contract')
    frames, diagnostics, hashes, bounds = [], [], [], []
    for index, box in enumerate(boxes):
        raw = image.crop(box)
        bbox = raw.getchannel('A').getbbox()
        if not bbox:
            raise ValueError(f'Empty frame {index}')
        if layer != 'background' and (bbox[0] == 0 or bbox[1] == 0 or bbox[2] == raw.width or bbox[3] == raw.height) and not spec.get('allowEdgeContact', False):
            raise ValueError(f'Frame {index} touches extraction boundary; possible clipping')
        if spec.get('fit') == 'preserve':
            if raw.size != cell or spec.get('scale', 1) != 1:
                raise ValueError('Preserve requires matching source/target cells and scale 1')
            frame = raw.copy()
        elif spec.get('fit') == 'stretch':
            if layer != 'background':
                raise ValueError('Stretch is supported only for full background plates')
            if abs(raw.width/raw.height - cell[0]/cell[1])/(cell[0]/cell[1]) > spec.get('aspectTolerance', .01):
                raise ValueError('Background aspect ratio exceeds tolerance')
            frame = raw.resize(cell, Image.Resampling.NEAREST)
        else:
            scale = spec.get('scale', 1)
            if not isinstance(scale, (int, float)) or not 0 < scale <= 8:
                raise ValueError('One common positive scale is required')
            body = raw.crop(bbox)
            scaled = (max(1, round(body.width*scale)), max(1, round(body.height*scale)))
            if scaled[0] > cell[0] or scaled[1] > cell[1]:
                raise ValueError(f'Frame {index} overflows logical cell at common scale')
            body = body.resize(scaled, Image.Resampling.NEAREST)
            frame = Image.new('RGBA', cell)
            if layer == 'character':
                offset = (pivot[0]-scaled[0]//2, pivot[1]-scaled[1])
            else:
                offset = tuple(spec.get('offset', [(cell[0]-scaled[0])//2, cell[1]-scaled[1]]))
            if len(offset) != 2 or any(type(n) is not int for n in offset) or min(offset) < 0 or offset[0]+body.width > cell[0] or offset[1]+body.height > cell[1]:
                raise ValueError('Placement clips the normalised frame')
            frame.alpha_composite(body, offset)
        # Canonical invisible RGB, with all visible colors/alpha preserved.
        alpha = frame.getchannel('A')
        frame.paste((0, 0, 0, 0), mask=alpha.point(lambda a: 255 if a == 0 else 0))
        if spec.get('binaryAlpha', False) and any(alpha.histogram()[1:255]):
            raise ValueError(f'Frame {index} contains partial alpha; thresholding requires an explicit artistic decision')
        if 'alphaLevels' in constraints and any(count and level not in constraints['alphaLevels'] for level, count in enumerate(alpha.histogram())):
            raise ValueError(f'Frame {index} violates profile alpha levels')
        final_bbox = frame.getchannel('A').getbbox()
        if not final_bbox:
            raise ValueError(f'Frame {index} became empty after resampling')
        if layer == 'character' and final_bbox[3] != pivot[1]:
            raise ValueError(f'Frame {index} feet do not meet pivot baseline')
        frame_hash = digest(frame.tobytes())
        if frame_hash in hashes:
            if not spec.get('allowDuplicateFrames', False):
                raise ValueError(f'Duplicate frame {index}; matches {hashes.index(frame_hash)}')
            diagnostics.append(f'Intentional duplicate frame {index}')
        hashes.append(frame_hash)
        bounds.append(list(final_bbox))
        frames.append(frame)
    sequence = spec.get('sequence', list(range(len(frames))))
    if not sequence or any(type(i) is not int or not 0 <= i < len(frames) for i in sequence) or set(sequence) != set(range(len(frames))):
        raise ValueError('Animation sequence has missing or out-of-range frames')
    frame_ms = spec.get('frameMs', 250)
    if 'frameMs' in constraints and frame_ms != constraints['frameMs']:
        raise ValueError('Frame timing violates the named animation contract')
    if type(frame_ms) is not int or not 100 <= frame_ms <= 10000:
        raise ValueError('frameMs outside 100..10000 performance budget')
    contact_frames = spec.get('contactFrames', [])
    if spec.get('mode', 'cycle') not in {'cycle', 'pose'}:
        raise ValueError('Unknown animation mode')
    if any(type(n) is not int or not 0 <= n < len(frames) for n in contact_frames):
        raise ValueError('Contact frame outside animation')
    return frames, {'cell': list(cell), 'pivot': pivot, 'frames': len(frames), 'sequence': sequence,
                    'frameMs': frame_ms, 'sourceBoxes': boxes, 'bounds': bounds, 'frameHashes': hashes,
                    'layer': layer, 'mode': spec.get('mode', 'cycle'), 'contactFrames': contact_frames,
                    'name': spec.get('name', ''), 'diagnostics': diagnostics}


def checker(size, tile=8):
    image = Image.new('RGBA', size, '#dddddd')
    draw = ImageDraw.Draw(image)
    for y in range(0, size[1], tile):
        for x in range(0, size[0], tile):
            if (x//tile+y//tile) % 2:
                draw.rectangle((x, y, x+tile-1, y+tile-1), fill='#999999')
    return image


def previews(frames, manifest, out, spec, scene=None):
    w, h = frames[0].size
    first = frames[0]
    first.save(out / 'native.png', optimize=True)
    first.resize((w*4, h*4), Image.Resampling.NEAREST).save(out / 'magnified.png', optimize=True)
    plate = checker(first.size)
    plate.alpha_composite(first)
    plate.save(out / 'transparency.png', optimize=True)
    guided = plate.copy()
    draw = ImageDraw.Draw(guided)
    px, py = manifest['pivot']
    draw.line((px, 0, px, h-1), fill='#ff00ff')
    draw.line((0, min(py,h-1), w-1, min(py,h-1)), fill='#ff00ff')
    draw.rectangle(tuple(n-1 if i >= 2 else n for i, n in enumerate(manifest['bounds'][0])), outline='#00aa66')
    guided.resize((w*4, h*4), Image.Resampling.NEAREST).save(out / 'guides.png', optimize=True)
    columns = min(8, len(frames))
    contact = checker((columns*(w+2), ((len(frames)+columns-1)//columns)*(h+2)))
    for i, frame in enumerate(frames):
        contact.alpha_composite(frame, ((i%columns)*(w+2), (i//columns)*(h+2)))
    contact.save(out / 'contact.png', optimize=True)
    if len(frames) > 1:
        timeline = [frames[i] for i in manifest['sequence']]
        timeline[0].save(out / 'animation.png', save_all=True, append_images=timeline[1:], duration=manifest['frameMs'], loop=0, disposal=0, blend=0)
    composition = spec.get('composition')
    scene = scene or {}
    canvas = tuple(scene.get('canvas', []))
    if manifest['layer'] == 'background' and first.size == canvas:
        composition = {'position': [0, 0]}
    if composition and canvas:
        position = composition['position']
        if len(position) != 2 or any(type(n) is not int or n < 0 for n in position) or position[0]+w > canvas[0] or position[1]+h > canvas[1]:
            raise ValueError('Composition placement exceeds profile canvas')
        composition_image = Image.new('RGBA', canvas, scene.get('matte', '#211e1b'))
        composition_image.alpha_composite(first, tuple(position))
        draw = ImageDraw.Draw(composition_image)
        if 'ground' in scene:
            draw.line(tuple(scene['ground']), fill='#ff00ff')
        composition_image.save(out / 'composition.png', optimize=True)


def process(root, output, record, spec, budgets, key, scene=None):
    with Image.open(inside(root, record['source'])) as image:
        if getattr(image, 'n_frames', 1) != 1:
            raise ValueError('Animated source needs explicit frame mapping; not silently flattened')
        frames, manifest = extract(image, spec, budgets)
    w, h = frames[0].size
    if len(frames) > budgets['maxFrames'] or w*len(frames) > budgets['maxAtlasWidth'] or w*h*len(frames) > budgets['maxPixels']:
        raise ValueError('Atlas dimensions/frame count exceed runtime budget')
    folder = output / 'assets' / key[:24]
    folder.mkdir(parents=True, exist_ok=True)
    atlas = Image.new('RGBA', (w*len(frames), h))
    for i, frame in enumerate(frames):
        atlas.alpha_composite(frame, (i*w, 0))
    atlas.save(folder / 'atlas.png', optimize=True)
    if (folder / 'atlas.png').stat().st_size > min(budgets['maxRuntimeBytes'], spec.get('constraints', {}).get('maxRuntimeBytes', budgets['maxRuntimeBytes'])):
        raise ValueError('Runtime PNG exceeds per-asset byte budget')
    with Image.open(folder / 'atlas.png') as check:
        if check.mode != 'RGBA' or check.size != atlas.size or check.tobytes() != atlas.tobytes():
            raise ValueError('PNG alpha/dimension round-trip failed')
    manifest.update({'schemaVersion': VERSION, 'id': record['source'], 'pack': record['pack'],
                     'sourceHash': record['sha256'], 'processingKey': key, 'file': 'atlas.png',
                     'size': list(atlas.size), 'runtimeBytes': (folder/'atlas.png').stat().st_size,
                     'artisticApproval': 'pending', 'runtimeRegistration': 'staged-only'})
    previews(frames, manifest, folder, spec, scene)
    manifest['artifacts'] = {p.name: digest(p.read_bytes()) for p in sorted(folder.iterdir()) if p.suffix == '.png'}
    write_json(folder / 'manifest.json', manifest)
    return {'status': 'ready', 'manifest': (folder/'manifest.json').relative_to(output).as_posix(),
            'manifestHash': digest((folder/'manifest.json').read_bytes()), 'key': key}


def cache_valid(output, result):
    try:
        path = inside(output, result['manifest'])
        if digest(path.read_bytes()) != result['manifestHash']:
            return False
        manifest = read_json(path)
        return manifest['processingKey'] == result['key'] and all(inside(path.parent, name).is_file() and digest(inside(path.parent, name).read_bytes()) == sha for name, sha in manifest['artifacts'].items())
    except (KeyError, TypeError, ValueError, OSError):
        return False


def gallery(output, catalog):
    cards = []
    for record in catalog['assets']:
        label = html.escape(record['source'])
        if record['status'] == 'ready':
            base = str(Path(record['manifest']).parent).replace('\\', '/')
            links = ''.join(f'<a href="{base}/{name}.png">{name}</a> ' for name in ['native','magnified','transparency','guides','contact'])
            manifest = read_json(output / record['manifest'])
            if manifest['frames'] > 1:
                links += f'<a href="{base}/animation.png">play APNG</a> '
            if 'composition.png' in manifest['artifacts']:
                links += f'<a href="{base}/composition.png">composition</a> '
            approval = 'artistic approval recorded' if record.get('approved') else 'artistic approval pending'
            cards.append(f'<article><h2>{label}</h2><p>Technically ready · {approval}</p><img loading="lazy" src="{base}/contact.png" alt="Contact sheet for {label}"><p>{links}<a href="{base}/manifest.json">manifest</a></p></article>')
        elif record['status'] == 'flagged':
            preview = f'<img loading="lazy" src="{record["sourcePreview"]}" alt="Unprocessed source overview for {label}">' if record.get('sourcePreview') else ''
            cards.append(f'<article><h2>{label}</h2><p>Flagged: {html.escape(record["reason"])}</p>{preview}</article>')
        else:
            cards.append(f'<article><h2>{label}</h2><p>{html.escape(record["status"])}</p></article>')
    (output/'index.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Staged artwork</title><style>body{background:#211e1b;color:#eee;font:16px system-ui;margin:24px}article{border-top:1px solid #80603c;padding:16px 0}h2{font-size:16px}img{image-rendering:pixelated;max-width:100%}a{color:#edbf70}</style><h1>Staged artwork</h1><p>Technical validation is separate from artistic approval. No production artwork is replaced. Animation opens only when requested.</p>' + ''.join(cards) + '</html>', encoding='utf-8')


def run(root=ROOT, config_path=None, pack=None, ids=None):
    config_path = config_path or root/'scripts/asset-pipeline.json'
    config = load_config(root, config_path)
    if config.get('schemaVersion', VERSION) != VERSION:
        raise ValueError('Unsupported asset configuration schema version')
    output = inside(root, config['output'])
    # Restrict all writes to the designated, non-production staging tree.
    if not output.is_relative_to((root/'.asset-pipeline').absolute()) or output == root.resolve():
        raise ValueError('Output must be .asset-pipeline; production promotion is outside VA01')
    if (root/'.asset-pipeline').is_symlink():
        raise ValueError('Staging output must not be redirected through a symlink')
    for source_root in config['sourceRoots']:
        source = inside(root, source_root)
        if output.is_relative_to(source) or source.is_relative_to(output):
            raise ValueError('Source and output roots overlap')
    output.mkdir(parents=True, exist_ok=True)
    tool_key = digest(Path(__file__).read_bytes() + PILLOW_VERSION.encode())
    old_inventory = read_json(output/'inventory.json', {})
    previous = {r['source']: r for r in old_inventory.get('images', [])} if old_inventory.get('toolKey') == tool_key else {}
    records = discover(root, config, previous)
    for record in records:
        if 'analysis' not in record:
            continue
        # Hash-addressed source overviews also cover ambiguous/unconfigured art.
        preview_path = output/'sources'/f'{record["sha256"]}-{tool_key[:12]}.png'
        prior_preview_hash = previous.get(record['source'], {}).get('sourcePreviewHash')
        if not preview_path.exists() or (prior_preview_hash and digest(preview_path.read_bytes()) != prior_preview_hash):
            with Image.open(inside(root, record['source'])) as source:
                source = source.convert('RGBA')
                source.thumbnail((320, 180), Image.Resampling.NEAREST)
                preview = checker(source.size)
                preview.alpha_composite(source)
                preview_path.parent.mkdir(parents=True, exist_ok=True)
                preview.save(preview_path, optimize=True)
        record['sourcePreview'] = preview_path.relative_to(output).as_posix()
        record['sourcePreviewHash'] = digest(preview_path.read_bytes())
    write_json(output/'inventory.json', {'schemaVersion': VERSION, 'toolKey': tool_key, 'images': records})
    cache = read_json(output/'cache.json', {})
    selected = []
    processed = cached = 0
    for record in records:
        if (pack and record['pack'] != pack) or (ids is not None and record['source'] not in ids):
            continue
        spec = recipe_for(config, record)
        key = digest(json_bytes({'id': record['source'], 'pack': record['pack'], 'source': record['sha256'], 'spec': spec, 'scene': config.get('scene'), 'budgets': config['budgets'], 'tool': tool_key}))
        result = cache.get(record['source'], {})
        if result.get('key') == key and (result.get('status') in {'flagged', 'reference', 'rejected'} or cache_valid(output, result)):
            cached += 1
        else:
            reason = record.get('error') or (None if spec else 'No verified extraction configuration; grid/layer/artistic role requires review')
            try:
                if reason:
                    raise ValueError(reason)
                if spec.get('usage') in {'reference', 'rejected'}:
                    result = {'status': spec['usage'], 'key': key}
                else:
                    result = process(root, output, record, spec, config['budgets'], key, config.get('scene'))
                    processed += 1
            except (ValueError, KeyError, TypeError, OSError) as error:
                result = {'status': 'flagged', 'reason': str(error), 'key': key}
            cache[record['source']] = result
        selected.append({'source': record['source'], 'pack': record['pack'], **result})
    # Rebuild full catalog from current sources, including unprocessed packs;
    # partial runs never resurrect removed sources or an obsolete configuration.
    assets = []
    for record in records:
        expected = digest(json_bytes({'id': record['source'], 'pack': record['pack'], 'source': record['sha256'], 'spec': recipe_for(config, record), 'scene': config.get('scene'), 'budgets': config['budgets'], 'tool': tool_key}))
        result = cache.get(record['source'], {})
        if result.get('key') != expected or (result.get('status') == 'ready' and not cache_valid(output, result)):
            result = {'status': 'flagged', 'reason': 'Not processed with current configuration'}
        assets.append({'source': record['source'], 'pack': record['pack'], 'sourcePreview': record.get('sourcePreview'), **result})
    ready = sum(r['status'] == 'ready' for r in assets)
    approvals = read_json(output/'approvals.json', {})
    for asset in assets:
        approval = approvals.get(asset['source'], {})
        asset['approved'] = asset['status'] == 'ready' and approval.get('processingKey') == asset.get('key') and approval.get('manifestHash') == asset.get('manifestHash')
    summary = {'discovered': len(records), 'ready': ready, 'flagged': sum(r['status'] == 'flagged' for r in assets)}
    for status in ('reference', 'rejected'):
        count = sum(r['status'] == status for r in assets)
        if count:
            summary[status] = count
    catalog = {'schemaVersion': VERSION, 'summary': summary, 'assets': assets}
    write_json(output/'cache.json', cache)
    write_json(output/'catalog.json', catalog)
    write_json(output/'diagnostics.json', {'summary': catalog['summary'], 'selectedPack': pack, 'processed': processed, 'cached': cached, 'assets': selected})
    gallery(output, catalog)
    print(f"Assets: {len(records)} discovered | {ready} ready | {summary['flagged']} flagged | {summary.get('reference', 0)} reference | {processed} processed | {cached} cached.")
    return catalog


def approve(root, ids=None, pack=None, all_ready=False, config_path=None):
    output = inside(root, load_config(root, config_path)['output'])
    # Run first so source/config mutations cannot approve stale output.
    catalog = run(root, config_path)
    records = [r for r in catalog['assets'] if (all_ready and r['status'] == 'ready') or (ids and r['source'] in ids) or (pack and r['pack'] == pack)]
    if not records or ids and set(ids) - {r['source'] for r in records}:
        raise ValueError('No matching assets, or unknown source ID')
    if any(r['status'] != 'ready' or not cache_valid(output, r) for r in records):
        raise ValueError('Approval requires technically valid current artifacts; handle flagged exceptions individually')
    approvals = read_json(output/'approvals.json', {})
    for record in records:
        approvals[record['source']] = {'processingKey': record['key'], 'manifestHash': digest((output/record['manifest']).read_bytes())}
    write_json(output/'approvals.json', approvals)
    run(root, config_path)
    print(f'{len(records)} artistic approvals recorded. Production promotion remains a separate reviewed VA03 change.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['build', 'approve'], nargs='?', default='build')
    parser.add_argument('--pack', help='Select one configured pack')
    parser.add_argument('--profile', help='Project-relative JSON profile')
    parser.add_argument('--root', type=Path, default=ROOT, help='Project root for reusable processing')
    parser.add_argument('--id', action='append', help='Source-relative ID; repeat for individual approvals')
    parser.add_argument('--all-ready', action='store_true', help='Explicit batch artistic approval')
    parser.add_argument('--strict', action='store_true', help='Fail if any selected asset is flagged')
    args = parser.parse_args()
    project_root = args.root.resolve()
    try:
        if args.command == 'approve':
            if not (args.id or args.pack or args.all_ready):
                parser.error('approve requires --id, --pack or --all-ready')
            approve(project_root, args.id, args.pack, args.all_ready, inside(project_root, args.profile) if args.profile else None)
        else:
            if args.id or args.all_ready:
                parser.error('--id and --all-ready apply to approve only')
            result = run(root=project_root, config_path=inside(project_root, args.profile) if args.profile else None, pack=args.pack)
            if args.strict and any(r['status'] == 'flagged' for r in result['assets'] if not args.pack or r['pack'] == args.pack):
                return 1
    except (ValueError, OSError, KeyError) as error:
        print(f'VA01: {error}', file=sys.stderr)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
