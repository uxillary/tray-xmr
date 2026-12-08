"""LW01 source artwork: small pixel-aligned SVG plates, no raster dependencies.

Run after prepare-workshop.py. Original plates and Squish remain untouched.
SVGs are replaceable with horizontal RGBA PNG strips via workshopScene.json.
"""
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "public/living-core/v3"


def rect(x, y, w, h, color, opacity=1):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{color}" opacity="{opacity}"/>'


def path(d, color, opacity=1):
    return f'<path d="{d}" fill="{color}" opacity="{opacity}"/>'


def save(name, width, height, frames):
    groups = ''.join(f'<g transform="translate({i * width} 0)">{body}</g>' for i, body in enumerate(frames))
    (OUT / f"{name}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{width * len(frames)}" height="{height}" viewBox="0 0 {width * len(frames)} {height}" shape-rendering="crispEdges">{groups}</svg>\n', encoding="utf-8")


def build():
    # Cool slatted clerestory, small signs of occupation, warm task lamp.
    a = rect(112, 18, 64, 35, '#271e1c') + rect(114, 20, 60, 31, '#776045')
    a += rect(116, 22, 56, 27, '#17292e') + rect(118, 24, 52, 23, '#30494b')
    a += path('M118 38h8v-5h8v3h9v-9h7v7h10v-4h10v17h-52z', '#233639')
    a += rect(118, 25, 2, 20, '#63807a') + rect(142, 22, 2, 27, '#8b7856')
    a += rect(116, 34, 56, 2, '#746247') + rect(113, 51, 62, 3, '#1e1b1b')
    a += rect(114, 50, 61, 1, '#9c7a4d')
    # Pixel-stepped light wedge: architectural illumination, never mining evidence.
    a += path('M119 54h47v5h-3v8h-3v8h-4v8h-4v9h-4v8h-5v9h-29v-10h1v-12h1v-12h1v-12h2z', '#6f8b7c', .08)
    a += path('M114 112h28v2h10v2h8v2h7v2h-53z', '#8f9d80', .1)
    # Notebook and pinned sketches; no text pretending to be operational data.
    a += rect(183, 36, 18, 20, '#241d19') + rect(184, 35, 16, 19, '#b49c70')
    a += path('M187 39h9v1h-9zm0 4h3v5h-3zm4 2h6v1h-6zm2 4h4v1h-4z', '#66563e')
    a += rect(191, 35, 2, 2, '#d3ac68')
    # Bent copper feed line down to the cradle; dark edge and interrupted highlights.
    a += path('M274 72h-4v7h-14v15h-17v3h20V82h14V75h1z', '#231d1a')
    a += path('M271 73h2v8h-16v15h-19v-2h17V79h16z', '#80603c')
    a += rect(256, 82, 1, 10, '#b18a50') + rect(260, 79, 9, 1, '#b18a50')
    for x, y in [(253, 91), (268, 77), (242, 92)]:
        a += rect(x, y, 5, 5, '#30251b') + rect(x + 1, y, 1, 5, '#aa8149')
    # Cable, hood and hand-painted stepped lamp pool.
    a += rect(209, 12, 1, 26, '#1c1817') + rect(210, 12, 1, 24, '#7a5937')
    a += path('M205 37h10v2h3v3h-16v-3h3z', '#2b2520')
    a += rect(203, 41, 14, 2, '#af8747') + rect(206, 43, 8, 2, '#e6bb72')
    a += path('M206 45h8v7h2v9h3v11h3v11h3v12h3v10h-36V95h3V83h3V72h3V61h3v-9h2z', '#d59b49', .065)
    a += path('M194 112h30v1h8v2h6v2h-50v-2h6z', '#d6a252', .12)
    # Low shelf, folded cloth and tin cup in the resting corner.
    a += rect(27, 93, 24, 3, '#241d1a') + rect(29, 96, 2, 13, '#463526') + rect(47, 96, 2, 13, '#463526')
    a += rect(28, 91, 22, 2, '#7b6244') + rect(30, 88, 13, 3, '#4e6460')
    a += rect(33, 88, 7, 1, '#7e8a70') + rect(45, 86, 4, 5, '#9d855e') + rect(49, 87, 2, 3, '#6c5439')
    save('architecture', 320, 144, [a])

    # Foreground silhouettes occlude floor edges, leaving the full footpath open.
    f = path('M0 126h28v3h28v3h36v2h141v-2h42v-3h45v15H0z', '#151515', .45)
    f += rect(4, 115, 20, 21, '#211e1b') + rect(6, 116, 16, 18, '#55412d')
    f += rect(6, 116, 16, 2, '#8e6b40') + path('M8 120h2v11H8zm10 0h2v11h-2z', '#302a22')
    f += rect(3, 123, 22, 2, '#9a7543') + rect(3, 130, 22, 2, '#6c5232')
    # Crate, rag, wrench and braided floor lead.
    f += rect(276, 119, 27, 17, '#211c19') + rect(278, 120, 23, 14, '#62462c')
    f += path('M279 122h21v2h-21zm0 6h21v2h-21z', '#9c7441')
    f += rect(283, 120, 2, 14, '#392d22') + rect(295, 120, 2, 14, '#392d22')
    f += path('M280 118h12v2h-2v3h-4v-2h-6z', '#435753') + rect(281, 118, 9, 1, '#6f8070')
    f += path('M256 131h8v-2h3v-3h-2v1h-2v-2h-2v4h-5z', '#998263')
    f += path('M298 102h3v10h4v9h-2v-8h-5v-3h-7v-2h7z', '#231f1c')
    f += path('M300 102h1v9h4v9h-1v-8h-5v-3h-7v-1h8z', '#745637')
    save('foreground', 320, 144, [f])

    # Eight hand-stepped flywheel positions with eccentric weight and piston.
    frames = []
    weights = [(16, 6), (22, 8), (25, 15), (22, 22), (16, 25), (9, 22), (6, 15), (9, 8)]
    for i, (x, y) in enumerate(weights):
        s = path('M7 1h16v2h4v4h3v17h-3v4H7v-3H3V8h4z', '#241e1a')
        s += path('M9 3h13v2h4v4h2v13h-3v4H9v-3H5V9h4z', '#9c7542')
        s += path('M10 5h11v2h4v15h-4v2H10v-3H7V10h3z', '#3a2c20')
        if i % 2:
            s += path('M9 8h3v3h3v3h3v-3h3V8h3v3h-3v3h-3v3h3v3h3v3h-3v-3h-3v-3h-3v3h-3v3H9v-3h3v-3h3v-3h-3v-3H9z', '#ad8247')
        else:
            s += rect(15, 5, 3, 20, '#ad8247') + rect(7, 14, 19, 3, '#ad8247')
        s += rect(x - 1, y - 1, 4, 4, '#d7ad65') + rect(14, 13, 5, 5, '#241f1b') + rect(15, 14, 3, 3, '#d1a05a')
        p = [0, 1, 3, 4, 4, 3, 1, 0][i]
        s += rect(6, 30, 22, 8, '#2c241c') + rect(7, 30, 20, 1, '#a67c43')
        s += rect(10 + p, 32, 10, 3, '#8c6a40') + rect(11 + p, 32, 8, 1, '#d0a566')
        s += rect(24, 31, 2, 6, '#5c4a32')
        frames.append(s)
    save('machinery', 32, 40, frames)

    frames = []
    for i in range(4):
        s = path('M221 108h17v1h5v2h5v2h-33v-2h6z', '#e8aa50', [.12, .18, .22, .16][i])
        s += path('M228 84h2v8h2v6h-2v-3h-2z', '#ffe2a0', [.6, .85, 1, .75][i])
        s += rect(233, 95, 2, 5, '#e7ae56') + rect(223, 99, 2, 3, '#f5cd7c')
        for j, (x, y) in enumerate([(242, 94), (255, 86), (265, 79)]):
            s += rect(x, y, 3, 2, '#ffcf78' if (i + j) % 4 < 2 else '#886137')
        # Sparse reflected light on the cradle rivets and nearby floorboards.
        s += rect(219, 114, 2, 1, '#f2bb65') + rect(238, 114, 2, 1, '#c38e45')
        s += rect(221 + i * 2, 121, 6, 1, '#bb8b4b', .4)
        frames.append(s)
    save('illumination', 320, 144, frames)

    frames = []
    for i in range(4):
        s = ''
        for j, (x, y) in enumerate([(127, 65), (146, 79), (133, 97), (205, 66), (216, 88)]):
            s += rect(x + (i + j) % 3, y - i * 2, 1, 1, '#c9ba8d', [.18, .32, .24, .14][(i + j) % 4])
        frames.append(s)
    save('atmosphere', 320, 144, frames)


if __name__ == '__main__':
    build()
    print('Built LW01: architecture, foreground, 8 machinery / 4 illumination / 4 dust frames.')
