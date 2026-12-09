"""Synthetic fixtures exercise processing failures without touching production art."""
import contextlib
import io
from pathlib import Path
import tempfile
import unittest

from PIL import Image, ImageDraw

import asset_pipeline as pipeline


def sprite():
    image = Image.new('RGBA', (16, 10))
    draw = ImageDraw.Draw(image)
    draw.rectangle((2, 2, 5, 7), fill='#ff8800')
    draw.rectangle((10, 3, 13, 7), fill='#ffaa00')
    return image


class ExtractionTests(unittest.TestCase):
    def spec(self, **extra):
        return {'layer': 'character', 'cell': [32, 32], 'pivot': [16, 32],
                'constraints': {'cell': [32, 32], 'pivot': [16, 32]},
                'grid': {'counts': [2, 1]}, 'scale': 1, **extra}

    def test_common_scale_pivot_alpha_and_sequence(self):
        frames, manifest = pipeline.extract(sprite(), self.spec())
        self.assertEqual([frame.getbbox()[3] for frame in frames], [32, 32])
        self.assertEqual([frame.getbbox()[2]-frame.getbbox()[0] for frame in frames], [4, 4])
        self.assertEqual(manifest['sequence'], [0, 1])
        self.assertEqual(frames[0].getpixel((14, 26)), (255, 136, 0, 255))
        self.assertEqual(frames[0].getpixel((0, 0)), (0, 0, 0, 0))

    def test_invalid_grid_gutter_and_overlap(self):
        for spec in [self.spec(grid={'counts': [3, 1]}),
                     self.spec(grid={'counts': [2, 1], 'margin': [2, 0]}),
                     {'layer': 'icon', 'cell': [32, 32], 'boxes': [[0, 0, 8, 10], [4, 0, 12, 10]]}]:
            with self.subTest(spec=spec), self.assertRaises(ValueError):
                pipeline.extract(sprite(), spec)

    def test_empty_duplicate_clipped_and_malformed_frames(self):
        empty = Image.new('RGBA', (16, 10))
        duplicate = sprite(); duplicate.paste(duplicate.crop((0, 0, 8, 10)), (8, 0))
        clipped = sprite(); clipped.putpixel((0, 2), (255, 0, 0, 255))
        for image in [empty, duplicate, clipped]:
            with self.assertRaises(ValueError):
                pipeline.extract(image, self.spec())
        with self.assertRaises(ValueError):
            pipeline.extract(sprite(), self.spec(scale=20))
        with self.assertRaises(ValueError):
            pipeline.extract(sprite(), self.spec(pivot=[15, 32]))

    def test_missing_frames_and_partial_alpha_are_not_silenced(self):
        with self.assertRaisesRegex(ValueError, 'missing'):
            pipeline.extract(sprite(), self.spec(sequence=[0]))
        image = sprite(); image.putpixel((2, 2), (255, 136, 0, 128))
        with self.assertRaisesRegex(ValueError, 'partial alpha'):
            pipeline.extract(image, self.spec(binaryAlpha=True))

    def test_solid_background_preserves_enclosed_foreground_color(self):
        image = Image.new('RGBA', (8, 8), 'white')
        ImageDraw.Draw(image).rectangle((2, 2, 5, 5), fill='red')
        image.putpixel((3, 3), (255, 255, 255, 255))
        result = pipeline.remove_background(image, {'mode': 'solid', 'colors': [[255,255,255]], 'maxRemovedFraction': .9})
        self.assertEqual(result.getpixel((0, 0))[3], 0)
        self.assertEqual(result.getpixel((3, 3)), (255,255,255,255))

    def test_checker_requires_exact_pattern_and_removal_budget(self):
        image = pipeline.checker((8, 8), 2)
        ImageDraw.Draw(image).rectangle((2, 2, 5, 5), fill='red')
        rule = {'mode': 'checker', 'tile': 2, 'colors': [[221,221,221],[153,153,153]]}
        self.assertEqual(pipeline.remove_background(image.copy(), rule).getpixel((0, 0))[3], 0)
        with self.assertRaisesRegex(ValueError, 'pattern'):
            pipeline.remove_background(image.copy(), {**rule, 'tile': 3})
        with self.assertRaisesRegex(ValueError, 'budget'):
            pipeline.remove_background(image.copy(), {**rule, 'maxRemovedFraction': .1})

    def test_background_aspect_and_flattened_layer_protection(self):
        with self.assertRaisesRegex(ValueError, 'aspect'):
            pipeline.extract(Image.new('RGB', (100, 100)), {'layer': 'background', 'cell': [320,144], 'fit': 'stretch'})
        with self.assertRaisesRegex(ValueError, 'Stretch'):
            pipeline.extract(sprite(), self.spec(fit='stretch', allowEdgeContact=True))


class BatchTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root/'art').mkdir(); (self.root/'scripts').mkdir()
        sprite().save(self.root/'art/clip.png')
        sprite().save(self.root/'art/duplicate.png')
        (self.root/'art/broken.png').write_bytes(b'not png')
        self.config = {'sourceRoots': ['art'], 'output': '.asset-pipeline',
                       'budgets': {'maxFrames': 64, 'maxAtlasWidth': 8192, 'maxPixels': 1048576, 'maxRuntimeBytes': 262144},
                       'assets': {'art/clip.png': {'pack': 'EA03', **ExtractionTests().spec()}}}
        self.save_config()

    def save_config(self):
        pipeline.write_json(self.root/'scripts/asset-pipeline.json', self.config)

    def run_batch(self, **kwargs):
        with contextlib.redirect_stdout(io.StringIO()):
            return pipeline.run(self.root, **kwargs)

    def test_inventory_duplicates_errors_and_previews(self):
        before = {p.name: p.read_bytes() for p in (self.root/'art').iterdir()}
        result = self.run_batch()
        self.assertEqual(result['summary'], {'discovered': 3, 'ready': 1, 'flagged': 2})
        inventory = pipeline.read_json(self.root/'.asset-pipeline/inventory.json')['images']
        clip = next(r for r in inventory if r['source'] == 'art/clip.png')
        self.assertEqual(clip['duplicates'], ['art/duplicate.png'])
        self.assertTrue((self.root/'.asset-pipeline'/clip['sourcePreview']).exists())
        ready = next(r for r in result['assets'] if r['status'] == 'ready')
        folder = (self.root/'.asset-pipeline'/ready['manifest']).parent
        for name in ['contact', 'animation', 'native', 'magnified', 'transparency', 'guides']:
            self.assertTrue((folder/f'{name}.png').is_file())
        with Image.open(folder/'animation.png') as animation:
            self.assertEqual(animation.n_frames, 2)
        self.assertEqual(before, {p.name: p.read_bytes() for p in (self.root/'art').iterdir()})

    def test_cache_invalidation_source_config_and_output_damage(self):
        result = self.run_batch()
        ready = next(r for r in result['assets'] if r['status'] == 'ready')
        manifest_path = self.root/'.asset-pipeline'/ready['manifest']
        initial = manifest_path.stat().st_mtime_ns
        self.run_batch()
        self.assertEqual(manifest_path.stat().st_mtime_ns, initial)
        self.assertEqual(pipeline.read_json(self.root/'.asset-pipeline/diagnostics.json')['processed'], 0)
        (manifest_path.parent/'atlas.png').write_bytes(b'corrupt')
        self.run_batch()
        self.assertEqual(pipeline.read_json(self.root/'.asset-pipeline/diagnostics.json')['processed'], 1)
        manifest = pipeline.read_json(manifest_path)
        manifest['pivot'] = [99, 99]
        pipeline.write_json(manifest_path, manifest)
        self.run_batch()
        self.assertEqual(pipeline.read_json(manifest_path)['pivot'], [16, 32])
        self.config['assets']['art/clip.png']['frameMs'] = 500; self.save_config()
        changed = self.run_batch()
        self.assertNotEqual(ready['key'], next(r['key'] for r in changed['assets'] if r['status'] == 'ready'))
        altered = sprite(); altered.putpixel((3, 3), (0,255,0,255)); altered.save(self.root/'art/clip.png')
        self.assertNotEqual(changed, self.run_batch())

    def test_pack_run_and_removed_source_catalog(self):
        self.run_batch()
        (self.root/'art/clip.png').unlink()
        result = self.run_batch(pack='EA02')
        self.assertFalse(any(r['source'] == 'art/clip.png' for r in result['assets']))

    def test_identical_sources_keep_distinct_manifest_identities(self):
        self.config['assets']['art/duplicate.png'] = self.config['assets']['art/clip.png'].copy()
        self.save_config()
        result = self.run_batch()
        ready = [r for r in result['assets'] if r['status'] == 'ready']
        self.assertEqual(len(ready), 2)
        self.assertNotEqual(ready[0]['manifest'], ready[1]['manifest'])
        for record in ready:
            manifest = pipeline.read_json(self.root/'.asset-pipeline'/record['manifest'])
            self.assertEqual(record['source'], manifest['id'])

    def test_near_duplicates_are_candidates_only(self):
        altered = sprite(); altered.putpixel((3, 3), (255,137,0,255)); altered.save(self.root/'art/near.png')
        self.run_batch()
        records = pipeline.read_json(self.root/'.asset-pipeline/inventory.json')['images']
        clip = next(r for r in records if r['source'] == 'art/clip.png')
        self.assertTrue(any(r['source'] == 'art/near.png' for r in clip['nearDuplicates']))

    def test_approval_requires_ready_current_hashes(self):
        self.run_batch()
        with contextlib.redirect_stdout(io.StringIO()):
            pipeline.approve(self.root, ids=['art/clip.png'])
            with self.assertRaises(ValueError):
                pipeline.approve(self.root, ids=['art/broken.png'])
        approvals = pipeline.read_json(self.root/'.asset-pipeline/approvals.json')
        old_key = approvals['art/clip.png']['processingKey']
        self.config['assets']['art/clip.png']['frameMs'] = 500; self.save_config()
        changed = self.run_batch()
        ready = next(r for r in changed['assets'] if r['status'] == 'ready')
        self.assertNotEqual(old_key, ready['key'])
        self.assertFalse((self.root/'public').exists())

    def test_budget_failure_and_unsafe_roots(self):
        self.config['budgets']['maxRuntimeBytes'] = 1; self.save_config()
        self.assertEqual(self.run_batch()['summary']['ready'], 0)
        self.config['output'] = 'public'; self.save_config()
        with self.assertRaises(ValueError):
            self.run_batch()
        with self.assertRaises(ValueError):
            pipeline.inside(self.root, '../escape')

    def test_uncertain_classification_and_similarity_candidates(self):
        self.config['classifiers'] = [{'pattern': 'duplicate', 'pack': 'EA01'}, {'pattern': 'duplicate', 'pack': 'EA02'}]
        self.save_config(); self.run_batch()
        records = pipeline.read_json(self.root/'.asset-pipeline/inventory.json')['images']
        duplicate = next(r for r in records if r['source'] == 'art/duplicate.png')
        self.assertEqual(duplicate['classification'], 'uncertain')
        self.assertEqual(duplicate['candidates'], ['EA01', 'EA02'])


if __name__ == '__main__':
    unittest.main()
