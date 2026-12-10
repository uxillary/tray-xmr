"""Ember renderer/library adapter. The processing core knows no Ember geometry."""
import copy
import contextlib
import importlib.util
import io
from pathlib import Path
import shutil

from PIL import Image

import asset_pipeline as pipeline


def binding(manifest):
    return {'file': manifest['file'], 'width': manifest['cell'][0], 'height': manifest['cell'][1],
            'frames': manifest['frames'], 'sequence': manifest['sequence'], 'pivot': manifest['pivot'],
            'mode': manifest.get('mode', 'cycle'), 'frameMs': manifest['frameMs'],
            'contactFrames': manifest.get('contactFrames', [])}


def library_root(root, config):
    library = pipeline.inside(root, config['runtime']['library'])
    if library != root.resolve()/'public/living-core/library':
        raise ValueError('Ember library must be the inactive public/living-core/library directory')
    return library


def promote(root, config, catalog, ids, withdraw=False):
    library = library_root(root, config)
    output = pipeline.inside(root, config['output'])
    index = pipeline.read_json(library/'index.json', {})
    records = [a for a in catalog['assets'] if a['source'] in ids]
    if not records or len(records) != len(set(ids)):
        raise ValueError('Select known assets')
    if withdraw:
        for source in ids:
            for record in index.values():
                if record['source'] == source:
                    record['active'] = False
    else:
        # Validate the entire batch before making any library entries visible.
        for record in records:
            if not record.get('approved') or not pipeline.cache_valid(output, record):
                raise ValueError('Promotion requires current technical validation and hash-bound approval for every selected asset')
        for record in records:
            key = record['key']
            source = pipeline.inside(output, record['manifest'])
            manifest = pipeline.read_json(source)
            destination = pipeline.inside(library, key)
            destination.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source.parent/'atlas.png', destination/'atlas.png')
            runtime = {**manifest, 'artifacts': {'atlas.png': manifest['artifacts']['atlas.png']},
                       'approval': {'processingKey': key, 'manifestHash': record['manifestHash']},
                       'rendererClip': binding(manifest), 'activeWorkshop': False}
            pipeline.write_json(destination/'manifest.json', runtime)
            for entry in index.values():
                if entry['source'] == record['source']:
                    entry['active'] = False
            index[key] = {'source': record['source'], 'processingKey': key, 'manifestHash': record['manifestHash'],
                          'atlasHash': manifest['artifacts']['atlas.png'], 'active': True, 'activeWorkshop': False}
    pipeline.write_json(library/'index.json', index)
    return index


def reference_check(root, config):
    """Round-trip accepted runtime cells, preserving authored offsets and semantics.

    This is a validation dataset, not a claim to reproduce bespoke source edits.
    """
    runtime = config['runtime']
    scene = pipeline.read_json(pipeline.inside(root, runtime['sceneManifest']))
    legacy = pipeline.read_json(pipeline.inside(root, runtime['legacyManifest']))
    provenance = pipeline.read_json(pipeline.inside(root, runtime['provenance']))
    # basePath is a URL; map only to the configured project's public tree.
    source_dir = pipeline.inside(root, 'public/living-core/v3')
    active_dir = pipeline.inside(root, 'public/'+scene['basePath'].strip('/'))
    out = pipeline.inside(root, config['output'])/'reference'
    out.mkdir(parents=True, exist_ok=True)
    comparisons = []
    # Reuse the already accepted project-specific builder in a redirected tree.
    # No source edits or active-runtime writes are permitted by this adapter.
    builder_path = pipeline.inside(root, 'scripts/prepare-workshop-intake.py')
    module_spec = importlib.util.spec_from_file_location('ember_reference_builder', builder_path)
    builder = importlib.util.module_from_spec(module_spec)
    module_spec.loader.exec_module(builder)
    builder.OUT = out/'source-rebuild'
    builder.OUT.mkdir(parents=True, exist_ok=True)
    builder.PROVENANCE = builder.OUT/'provenance.json'
    with contextlib.redirect_stdout(io.StringIO()):
        builder.build()
    source_comparisons = []
    for filename, asset in provenance['assets'].items():
        source = pipeline.inside(source_dir, filename)
        with Image.open(source) as original:
            with Image.open(builder.OUT/filename) as rebuilt:
                source_equal = rebuilt.convert('RGBA').tobytes() == original.convert('RGBA').tobytes() and rebuilt.size == original.size
            source_comparisons.append({'file': filename, 'pixelsAndAlphaIdentical': source_equal})
            if not source_equal:
                raise ValueError(f'Existing source builder differs from accepted runtime: {filename}; review before integration')
            role = 'character' if filename.startswith('squish-') else 'background' if asset['cell'] == config['scene']['canvas'] and asset['frames'] == 1 else 'illumination'
            spec = {'layer': role, 'cell': asset['cell'], 'grid': {'counts': [asset['frames'], 1]},
                    'fit': 'preserve', 'allowEdgeContact': True, 'allowDuplicateFrames': True,
                    'pivot': config['scene']['characterPivot'] if role == 'character' else [0,0]}
            frames, manifest = pipeline.extract(original, spec, config['budgets'])
            atlas = Image.new('RGBA', original.size)
            for i, frame in enumerate(frames):
                atlas.alpha_composite(frame, (i*frame.width, 0))
            equal = atlas.tobytes() == original.convert('RGBA').tobytes()
            # Invisible RGB is intentionally canonicalised; visible pixels/alpha
            # must remain identical even when original hidden RGB was nonzero.
            if not equal:
                equal = all(a == b or a[3] == b[3] == 0 for a,b in zip(atlas.getdata(), original.convert('RGBA').getdata()))
            if not equal:
                raise ValueError(f'Reference pixel mismatch: {filename}')
            atlas.save(out/filename, optimize=True)
            comparisons.append({'file': filename, 'visiblePixelsAndAlphaIdentical': equal, 'frames': len(frames)})
    # Stage the complete renderer graph, including legacy fallbacks and SVG dust.
    assets = {**legacy['assets'], **scene['baseAssets']}
    files = {a['file'] for a in assets.values()} | {a['file'] for a in scene['layers']} | {a['file'] for a in scene['character']['clips'].values()} | {scene['fallback'], legacy['fallback']}
    for filename in files:
        if filename.startswith('/'):
            assert pipeline.inside(root,'public/'+filename.lstrip('/')).is_file()
            continue
        source=pipeline.inside(active_dir,filename) if filename in {scene['fallback'],*(a['file'] for a in scene['layers']),*(a['file'] for a in scene['baseAssets'].values())} else pipeline.inside(source_dir,filename)
        if not (out/filename).exists() or pipeline.digest((out/filename).read_bytes())!=pipeline.digest(source.read_bytes()):
            shutil.copyfile(source, pipeline.inside(out, filename))
    staged = copy.deepcopy(scene)
    staged['basePath'] = '/'+out.relative_to(root).as_posix()+'/'
    pipeline.write_json(out/'workshopScene.json', staged)
    pipeline.write_json(out/'livingCoreManifest.json', legacy)
    total = sum((source_dir/filename).stat().st_size for filename in provenance['assets'])
    if total > runtime['maxBundleBytes']:
        raise ValueError('Accepted intake exceeds profile bundle budget')
    report = {'assets': len(comparisons), 'runtimeBytes': total, 'comparisons': comparisons,
              'sourceRebuiltAssets': len(source_comparisons), 'sourceComparisons': source_comparisons,
              'sourceBuilderHash': pipeline.digest(builder_path.read_bytes()),
              'rendererSemanticsPreserved': staged['character'] == scene['character'] and staged['layers'] == scene['layers'],
              'sourceRegeneration': 'Existing source builder reused only in isolated staging; generic recipes remain separate from Ember-specific masks/palettes/rotors'}
    pipeline.write_json(out/'report.json', report)
    return report
