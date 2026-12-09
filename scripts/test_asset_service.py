import contextlib
import io
from pathlib import Path
import tempfile
import unittest

from PIL import Image, ImageDraw

import asset_pipeline as pipeline
from asset_service import Service, suggestions
from test_asset_pipeline import sprite


class WorkflowTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root/'art').mkdir(); (self.root/'scripts').mkdir()
        for name in ('actor','machine','actor-copy','concept'):
            sprite().save(self.root/f'art/{name}.png')
        Image.new('RGB',(80,36),'#773322').save(self.root/'art/room.png')
        config = {'sourceRoots':['art'],'output':'.asset-pipeline','referencePatterns':['concept'],
                  'scene':{'canvas':[40,18],'ground':[0,16,40,16]},
                  'runtime':{'library':'public/living-core/library'},'assets':{},
                  'layerDefaults':{'character':{'constraints':{'cell':[16,16],'pivot':[8,16]}}},
                  'budgets':{'maxFrames':64,'maxAtlasWidth':8192,'maxPixels':1048576,'maxRuntimeBytes':262144}}
        pipeline.write_json(self.root/'scripts/asset-pipeline.json',config)
        self.service=Service(self.root)
        self.call('describe')
        self.actor={'layer':'character','cell':[16,16],'pivot':[8,16], 'grid':{'counts':[2,1]},'name':'small-actor','frameMs':250}

    def call(self,action,**args):
        with contextlib.redirect_stdout(io.StringIO()):
            return self.service.dispatch({'action':action,**args})

    def configure(self,source,spec):
        self.call('save',ids=[source],spec=spec)
        return self.call('process',ids=[source])

    def asset(self,data,source='art/actor.png'):
        return next(a for a in data['assets'] if a['source']==source)

    def test_character_full_lifecycle_and_reversible_promotion(self):
        original=(self.root/'art/actor.png').read_bytes()
        ready=self.asset(self.configure('art/actor.png',self.actor))
        self.assertEqual(ready['state'],'awaiting-approval')
        self.assertEqual(ready['rendererClip']['width'],16)
        self.assertEqual(self.asset(self.call('approve',ids=['art/actor.png']))['state'],'approved')
        self.assertEqual(self.asset(self.call('promote',ids=['art/actor.png']))['state'],'promoted')
        library=self.root/'public/living-core/library'
        index=pipeline.read_json(library/'index.json')
        self.assertTrue(index[ready['key']]['active'])
        self.assertFalse(index[ready['key']]['activeWorkshop'])
        promoted=pipeline.read_json(library/ready['key']/'manifest.json')
        self.assertEqual(set(promoted['artifacts']),{'atlas.png'})
        self.assertEqual(promoted['approval']['manifestHash'],ready['manifestHash'])
        self.assertEqual(self.asset(self.call('withdraw',ids=['art/actor.png']))['state'],'approved')
        self.assertFalse(pipeline.read_json(library/'index.json')[ready['key']]['active'])
        self.assertEqual(original,(self.root/'art/actor.png').read_bytes())
        self.assertFalse((self.root/'src/workshopScene.json').exists())

    def test_reference_rejection_and_reusable_presets(self):
        data=self.call('describe')
        self.assertEqual(self.asset(data,'art/concept.png')['state'],'reference')
        self.call('preset',name='small-character',spec=self.actor)
        self.assertEqual(self.call('describe')['presets']['small-character'],self.actor)
        self.assertEqual(self.asset(self.call('reject',ids=['art/actor.png']))['state'],'rejected')
        self.assertEqual(self.asset(self.call('reference',ids=['art/machine.png']),'art/machine.png')['state'],'reference')
        self.call('reference',ids=['art/actor.png','art/room.png'])
        self.assertEqual(self.asset(self.call('describe'))['state'],'reference')

    def test_machinery_and_background_workflows(self):
        machine={'layer':'machinery','cell':[8,10],'grid':{'counts':[2,1]},'fit':'preserve','allowEdgeContact':True,'frameMs':500}
        a=self.asset(self.configure('art/machine.png',machine),'art/machine.png')
        self.assertEqual(a['manifestData']['frames'],2)
        room={'layer':'background','cell':[40,18],'fit':'stretch'}
        a=self.asset(self.configure('art/room.png',room),'art/room.png')
        self.assertIn('composition.png',a['manifestData']['artifacts'])

    def test_batch_configuration_approval_and_cache(self):
        ids=['art/actor.png','art/actor-copy.png']
        self.call('save',ids=ids,spec=self.actor)
        self.call('process',ids=ids)
        self.call('approve',ids=ids)
        self.call('describe')
        self.assertEqual(pipeline.read_json(self.root/'.asset-pipeline/diagnostics.json')['processed'],0)
        with self.assertRaises(ValueError):
            self.call('save',ids=['art/actor.png','art/room.png'],spec=self.actor)

    def test_approval_invalidation_and_atomic_batch_rejection(self):
        self.configure('art/actor.png',self.actor)
        with self.assertRaises(ValueError): self.call('approve',ids=['art/actor.png','art/machine.png'])
        self.assertFalse((self.root/'.asset-pipeline/approvals.json').exists())
        self.call('approve',ids=['art/actor.png'])
        data=self.configure('art/actor.png',{**self.actor,'frameMs':500})
        self.assertFalse(self.asset(data)['approved'])
        with self.assertRaises(ValueError): self.call('promote',ids=['art/actor.png'])
        self.call('approve',ids=['art/actor.png'])
        image=sprite();image.putpixel((3,3),(0,255,0,255));image.save(self.root/'art/actor.png')
        self.assertFalse(self.asset(self.call('process',ids=['art/actor.png']))['approved'])

    def test_path_action_and_profile_constraints(self):
        for action,args in [('process',{'ids':['../outside.png']}),('shell',{}),('preset',{'name':'../escape','spec':{}})]:
            with self.subTest(action=action),self.assertRaises(ValueError): self.call(action,**args)
        data=self.configure('art/actor.png',{**self.actor,'cell':[32,32],'constraints':{'cell':[32,32]}})
        self.assertEqual(self.asset(data)['state'],'needs-attention')

    def test_suggestions_are_cached_non_destructive_hints(self):
        data=self.call('describe');a=self.asset(data)
        self.assertEqual(len(a['suggestion']['boxes']),2)
        self.assertIn(a['suggestion']['confidence'],['high','medium','low'])
        path=self.root/'.asset-pipeline/suggestions.json';stamp=path.stat().st_mtime_ns
        self.call('describe');self.assertEqual(stamp,path.stat().st_mtime_ns)


class GridTests(unittest.TestCase):
    def test_named_animation_contract_carries_holds_and_enforces_count_and_timing(self):
        config={'assets':{'art/a.png':{'layer':'character','name':'walk','cell':[16,16],'pivot':[8,16],'grid':{'counts':[2,1]}}},
                'animationContracts':{'walk':{'frames':2,'frameMs':500,'sequence':[0,0,1],'cell':[16,16],'pivot':[8,16]}}}
        spec=pipeline.recipe_for(config,{'source':'art/a.png'})
        _,manifest=pipeline.extract(sprite(),spec)
        self.assertEqual(manifest['sequence'],[0,0,1])
        self.assertEqual(manifest['frameMs'],500)
        with self.assertRaisesRegex(ValueError,'timing'):
            pipeline.extract(sprite(),{**spec,'frameMs':250})

    def test_irregular_rows_excluded_cells_offsets_and_preserve(self):
        im=Image.new('RGBA',(34,22));draw=ImageDraw.Draw(im)
        draw.rectangle((2,2,5,6),fill='red');draw.rectangle((2,12,5,16),fill='blue')
        spec={'layer':'prop','cell':[8,10],'fit':'preserve','grid':{'counts':[4,2],'cell':[8,10],'offset':[1,1],'rowCounts':[2,1],'exclude':[1]}}
        frames,manifest=pipeline.extract(im,spec)
        self.assertEqual(manifest['sourceBoxes'],[[1,1,9,11],[1,11,9,21]])
        self.assertEqual(frames[0].getpixel((1,1)),(255,0,0,255))
        with self.assertRaisesRegex(ValueError,'analysis budget'):
            pipeline.frame_boxes(im,{'grid':{'counts':[8192,8192]}})

    def test_alpha_threshold_requires_explicit_loss_budget(self):
        im=sprite();im.putpixel((2,2),(255,128,0,100))
        spec={'layer':'prop','cell':[8,10],'grid':{'counts':[2,1]},'binaryAlpha':True}
        with self.assertRaises(ValueError):pipeline.extract(im,spec)
        frames,_=pipeline.extract(im,{**spec,'alphaThreshold':220,'maxAlphaLoss':.5})
        self.assertEqual(set(frames[0].getchannel('A').getdata()),{0,255})
        with self.assertRaisesRegex(ValueError,'budget'):
            pipeline.extract(im,{**spec,'alphaThreshold':220,'maxAlphaLoss':0})


if __name__=='__main__': unittest.main()
