"""LW02A: deterministic owner-art intake. Never writes to artwork/.

Pillow is already used by Ember's asset pipeline. --check validates only runtime
art, source hashes, clip geometry, alpha, palettes and reproducible frame roots.
No image generation, interpolation, screenshots or mining commands.
"""
import argparse
from collections import deque
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'artwork'
OUT = ROOT / 'public/living-core/v3'
NEAREST = Image.Resampling.NEAREST
PROVENANCE = ROOT / 'docs/design/lw02a-assets.json'

# Authored sheets are irregular: explicit row boundaries, not a guessed atlas.
CHAR_ROWS = [
    [(280, 0, 445, 174), (450, 0, 610, 174), (612, 0, 775, 174), (780, 0, 940, 174), (945, 0, 1100, 174)],
    [(100, 174, 263, 340), (275, 174, 435, 340), (450, 174, 605, 340), (612, 174, 770, 340), (780, 174, 935, 340), (950, 174, 1105, 340), (1110, 174, 1260, 340), (1284, 174, 1440, 340)],
    [(76, 672, 235, 844), (263, 672, 420, 844), (445, 672, 600, 844), (618, 672, 772, 844), (784, 672, 944, 844), (955, 672, 1110, 844), (1132, 672, 1290, 844), (1308, 672, 1467, 844)],
    [(54, 844, 214, 1010), (245, 844, 397, 1010), (432, 844, 590, 1010), (618, 844, 775, 1010), (790, 844, 950, 1010), (985, 844, 1143, 1010), (1155, 844, 1316, 1010), (1332, 844, 1488, 1010)],
]
GEARS = [(12, 4, 189, 186), (189, 4, 353, 186), (353, 4, 518, 186), (518, 4, 682, 186), (682, 4, 848, 186), (848, 4, 1018, 186)]
FANS = [(12, 202, 175, 359), (175, 202, 337, 359), (337, 202, 499, 359), (499, 202, 661, 359), (661, 202, 822, 359), (822, 202, 984, 359)]
PISTONS = [(4, 367, 150, 537), (150, 367, 296, 537), (296, 367, 442, 537), (442, 367, 590, 537), (590, 367, 736, 537), (736, 367, 887, 537)]


def source_hashes():
    return {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(SOURCE.glob('*.png'))}


def isolated(image, box, largest=False):
    crop = image.crop(box).convert('RGBA')
    alpha = crop.getchannel('A').point(lambda v: 255 if v >= 220 else 0)
    if largest:
        w, h = crop.size
        mask = bytearray(alpha.tobytes())
        biggest = []
        for start in range(w * h):
            if not mask[start]:
                continue
            mask[start] = 0
            queue, component = deque([start]), []
            while queue:
                k = queue.popleft()
                component.append(k)
                x, y = k % w, k // w
                neighbours = ([k-1] if x else []) + ([k+1] if x < w-1 else []) + ([k-w] if y else []) + ([k+w] if y < h-1 else [])
                for n in neighbours:
                    if mask[n]:
                        mask[n] = 0
                        queue.append(n)
            if len(component) > len(biggest):
                biggest = component
        data = bytearray(w * h)
        for k in biggest:
            data[k] = 255
        alpha = Image.frombytes('L', (w, h), bytes(data))
    crop.putalpha(alpha)
    bounds = crop.getbbox()
    if not bounds:
        raise ValueError(f'Empty source cell: {box}')
    return crop.crop(bounds)


def palette(image, colors):
    return image.convert('RGB').quantize(colors=colors, dither=Image.Dither.NONE)


def recolor(image, shared):
    alpha = image.getchannel('A')
    result = image.convert('RGB').quantize(palette=shared, dither=Image.Dither.NONE).convert('RGBA')
    result.putalpha(alpha)
    # Canonical transparent RGB prevents hidden matte colours in runtime files.
    result.paste((0, 0, 0, 0), mask=alpha.point(lambda a: 255 if a == 0 else 0))
    return result


def strip(cells):
    w, h = cells[0].size
    sheet = Image.new('RGBA', (w * len(cells), h))
    for i, cell in enumerate(cells):
        sheet.alpha_composite(cell, (i * w, 0))
    return sheet


def build():
    hashes = source_hashes()
    chibi = Image.open(SOURCE / 'chibi-spritesheet.png').convert('RGBA')
    mechanics = Image.open(SOURCE / 'steampunk-spritesheet.png').convert('RGBA')
    room = Image.open(SOURCE / 'ember-workshop.png').convert('RGBA').resize((320, 144), NEAREST)
    # Shared environment palette includes the machine family. Character remains
    # its own warm 32-colour palette; transparent background/glow never trains it.
    color_samples = Image.new('RGB', (512, 256), '#30251b')
    color_samples.paste(room.convert('RGB'), (0, 0))
    for i, box in enumerate(GEARS[:3]):
        color_samples.paste(isolated(mechanics, box).resize((64, 64), NEAREST).convert('RGB'), (i * 64, 160))
    environment_palette = palette(color_samples, 64)
    raw_chars = [[isolated(chibi, box, largest=True) for box in row] for row in CHAR_ROWS]
    opaque_colors = [rgb[:3] for row in raw_chars for cell in row for rgb in cell.getdata() if rgb[3] == 255]
    character_samples = Image.new('RGB', (256, (len(opaque_colors) + 255) // 256), opaque_colors[0])
    character_samples.putdata(opaque_colors + [opaque_colors[0]] * (character_samples.width * character_samples.height - len(opaque_colors)))
    character_palette = palette(character_samples, 32)
    records = {}

    def save(file, image, source, cells, frames=1, cell_size=None, pivot=None):
        image.save(OUT / file, optimize=True)
        records[file] = {'source': source, 'sourceCells': cells, 'size': list(image.size), 'frames': frames, 'cell': list(cell_size or image.size)}
        if pivot:
            records[file]['pivot'] = pivot

    def character(name, indices):
        cells, source_cells = [], []
        for row, index in indices:
            body = raw_chars[row][index]
            # One common 1/5 sampling scale preserves authored squash/proportions.
            size = (round(body.width / 5), round(body.height / 5))
            body = recolor(body.resize(size, NEAREST), character_palette)
            # Ground-facing planes receive a restrained ambient shade, using
            # the same orange palette rather than a global tint or CSS filter.
            shaded = body.copy()
            pixels = shaded.load()
            for y in range(max(0, body.height-7), body.height):
                for x in range(body.width):
                    r,g,b,a = pixels[x,y]
                    if a:
                        pixels[x,y] = (round(r*.94), round(g*.90), round(b*.90), a)
            body = recolor(shaded, character_palette)
            assert body.width <= 32 and body.height <= 32
            cell = Image.new('RGBA', (32, 32))
            cell.alpha_composite(body, ((32 - body.width) // 2, 32 - body.height))
            cells.append(cell)
            source_cells.append(CHAR_ROWS[row][index])
        save(f'squish-{name}.png', strip(cells), 'chibi-spritesheet.png', source_cells, len(cells), (32, 32), [16, 32])

    character('idle', [(0, i) for i in range(5)])
    character('walk', [(1, i) for i in range(8)])
    character('tend', [(3, i) for i in [1, 2, 3, 4, 5, 6]])
    character('inspect', [(2, i) for i in [0, 6, 7]])
    character('rest', [(2, 5)])
    character('notice', [(2, i) for i in [0, 1]])
    character('stretch', [(2, i) for i in [0, 2, 3]])
    character('quiet', [(2, 6)])

    # Separate the original crystal facets from their environment. Its original
    # cradle and room lanterns remain ambient scenery. Only this mask can light.
    mask = Image.new('L', room.size)
    ImageDraw.Draw(mask).polygon([(224, 64), (232, 72), (233, 86), (227, 94), (222, 94), (215, 87), (215, 77)], fill=255)
    crystal = room.copy()
    crystal.putalpha(mask)
    dormant = crystal.copy()
    px = dormant.load()
    for y in range(144):
        for x in range(320):
            r, g, b, a = px[x, y]
            if a:
                luminance = (r * 3 + g * 5 + b * 2) // 10
                px[x, y] = (int(35 + luminance * .22), int(29 + luminance * .16), int(24 + luminance * .12), a)
    # The base holds the same dormant silhouette: no bright core if a plate
    # disappears during loading. Use independently gated light for the highlights.
    room.alpha_composite(dormant)
    room = recolor(room, environment_palette)
    save('lw02a-workshop.png', room, 'ember-workshop.png', [[0, 0, 1870, 841]])
    save('lw02a-crystal-dormant.png', recolor(dormant, environment_palette), 'ember-workshop.png', [[1256, 374, 1363, 549]])
    save('lw02a-crystal-lit.png', recolor(crystal, environment_palette), 'ember-workshop.png', [[1256, 374, 1363, 549]])
    # Keep the original foreground rocks as an actual occluding plane. Actor feet
    # remain above it; no new scenery is drawn into the walking corridor.
    foreground = Image.new('RGBA', (320, 144))
    foreground.paste(room.crop((0, 126, 320, 144)), (0, 126))
    edge_mask = Image.new('L', room.size)
    ImageDraw.Draw(edge_mask).polygon([(0,116),(13,119),(27,126),(293,126),(307,119),(319,116),(319,143),(0,143)], fill=255)
    foreground = room.copy()
    foreground.putalpha(edge_mask)
    foreground.paste((0,0,0,0), mask=edge_mask.point(lambda a: 255 if a == 0 else 0))
    save('lw02a-foreground.png', foreground, 'ember-workshop.png', [[0, 736, 1870, 841]])

    for name, boxes, cell_size, scale in [('machinery', GEARS, (40, 40), .22), ('fan', FANS, (30, 30), .18), ('piston', PISTONS, (26, 32), .19)]:
        cells = []
        # A shared extent/scale per strip keeps housings stable between poses.
        for box in boxes:
            body = isolated(mechanics, box)
            body = recolor(body.resize((round(body.width * scale), round(body.height * scale)), NEAREST), environment_palette)
            cell = Image.new('RGBA', cell_size)
            cell.alpha_composite(body, ((cell_size[0] - body.width) // 2, cell_size[1] - body.height))
            cells.append(cell)
        # The generated housings drift by a source pixel between poses. Lock the
        # first housing; retain only the genuinely moving wheel/blades/piston.
        motion = Image.new('L', cell_size)
        draw = ImageDraw.Draw(motion)
        if name == 'machinery':
            draw.ellipse((10, 11, 31, 32), fill=255)
        elif name == 'fan':
            draw.ellipse((4, 4, 26, 26), fill=255)
        else:
            draw.rectangle((9, 7, 20, 23), fill=255)
        stable = []
        for cell in cells:
            frame = cells[0].copy()
            frame.paste(cell, (0, 0), motion)
            stable.append(frame)
        if name in ['machinery', 'fan']:
            # Animate the room's own rotor, retaining its exact housing, pipes,
            # perspective and surrounding pixels. No second machine silhouette.
            x, y = (239, 33) if name == 'machinery' else (198, 1)
            cx, cy, radius = (16, 20, 8) if name == 'machinery' else (15, 14, 10)
            housing = room.crop((x, y, x + cell_size[0], y + cell_size[1]))
            rotor = housing.crop((cx-radius, cy-radius, cx+radius+1, cy+radius+1))
            disc = Image.new('L', rotor.size)
            ImageDraw.Draw(disc).ellipse((0, 0, rotor.width-1, rotor.height-1), fill=255)
            stable = []
            for i in range(6):
                frame = housing.copy()
                frame.paste(rotor.rotate(-60*i, resample=NEAREST), (cx-radius, cy-radius), disc)
                stable.append(frame)
        save(f'lw02a-{name}.png', strip(stable), 'steampunk-spritesheet.png', boxes, len(stable), cell_size)
        if name in ['machinery', 'fan']:
            records[f'lw02a-{name}.png']['source'] = 'ember-workshop.png'
            records[f'lw02a-{name}.png']['sourceCells'] = []
            records[f'lw02a-{name}.png']['roomRotor'] = [x+cx, y+cy, radius]

    # Compact reflected/conduit lights registered to the new environment.
    lights = []
    for frame in range(4):
        plate = Image.new('RGBA', (320, 144))
        draw = ImageDraw.Draw(plate)
        for i, (x, y) in enumerate([(239, 96), (248, 82), (263, 74)]):
            draw.rectangle((x, y, x+1, y), fill=(237, 191, 112, 192 if (i + frame) % 4 < 2 else 64))
        draw.line((217 + frame, 105, 232 + frame, 105), fill=(237, 191, 112, [32, 64, 128, 64][frame]))
        # Stepped pools and reflected edges, never a blurred or global halo.
        draw.polygon([(213,104),(237,104),(242,107),(236,110),(211,110),(206,107)], fill=(237,191,112,[32,64,64,32][frame]))
        draw.line((216,101,235,101), fill=(237,191,112,128))
        draw.line((203,94,203,102), fill=(237,191,112,64))
        lights.append(plate)
    save('lw02a-illumination.png', strip(lights), 'LW01 registered pixel accents', [], 4, (320, 144))
    dust = []
    for i in range(4):
        points = ''.join(f'<rect x="{x+(i+j)%2}" y="{y-i}" width="1" height="1" fill="#d1a05a" opacity=".22"/>' for j,(x,y) in enumerate([(108,61),(116,79),(179,72),(191,87)]))
        dust.append(f'<g transform="translate({320*i} 0)">{points}</g>')
    (OUT/'lw02-dust.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="144" shape-rendering="crispEdges">'+''.join(dust)+'</svg>\n')
    fallback = room.copy()
    for file, xy in [('lw02a-machinery.png', (239, 33)), ('lw02a-fan.png', (198, 1))]:
        record = records[file]
        fallback.alpha_composite(Image.open(OUT / file).crop((0, 0, *record['cell'])), xy)
    fallback.alpha_composite(Image.open(OUT / 'squish-idle.png').crop((0, 0, 32, 32)), (62, 86))
    save('lw02a-fallback.png', fallback, 'composite of normalized owner artwork', [])
    PROVENANCE.write_text(json.dumps({'sources': hashes, 'assets': records}, indent=2) + '\n', encoding='utf-8')
    validate()


def validate():
    record = json.loads(PROVENANCE.read_text(encoding='utf-8'))
    assert source_hashes() == record['sources'], 'Owner sources changed; review intake before rebuilding'
    palettes = {'character': set(), 'environment': set()}
    for file, asset in record['assets'].items():
        image = Image.open(OUT / file)
        assert image.mode == 'RGBA' and list(image.size) == asset['size'], file
        w, h = asset['cell']
        assert image.size == (w * asset['frames'], h), file
        if 'roomRotor' in asset:
            cx,cy,r = asset['roomRotor']
            x,y = (239,33) if 'machinery' in file else (198,1)
            room = Image.open(OUT/'lw02a-workshop.png')
            for i in range(asset['frames']):
                for py in range(h):
                    for px in range(w):
                        if (px-(cx-x))**2 + (py-(cy-y))**2 > (r+1)**2:
                            assert image.getpixel((i*w+px,py)) == room.getpixel((x+px,y+py)), (file,'housing seam',i,px,py)
        alpha = set(image.getchannel('A').getdata())
        assert alpha <= ({0, 32, 64, 128, 192, 255} if 'illumination' in file else {0, 255}), (file, alpha)
        if 'fallback' not in file and 'illumination' not in file:
            family = 'character' if file.startswith('squish-') else 'environment'
            palettes[family].update(rgb[:3] for rgb in image.getdata() if rgb[3])
        if file.startswith('squish-'):
            distinct = set()
            for i in range(asset['frames']):
                frame = image.crop((i*w, 0, (i+1)*w, h))
                distinct.add(frame.tobytes())
                bounds = frame.getbbox()
                assert bounds and bounds[3] == 32 and bounds[0] >= 0 and bounds[2] <= 32, (file, i, bounds)
            assert len(distinct) == asset['frames'], f'{file}: duplicate extracted poses'
        assert (OUT / file).stat().st_size < (96000 if file in ['lw02a-workshop.png', 'lw02a-fallback.png'] else 20000), file
    assert len(palettes['character']) <= 32
    assert len(palettes['environment']) <= 64
    assert sum((OUT / file).stat().st_size for file in record['assets']) < 300000, 'Runtime intake exceeds 300KB budget'
    print(f"Validated LW02A: {len(record['sources'])} untouched sources; {len(record['assets'])} small RGBA assets; 32px fixed roots; binary alpha; shared palettes.")


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    if parser.parse_args().check:
        validate()
    else:
        build()
