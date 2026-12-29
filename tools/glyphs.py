"""Optional conversion of Ma Shan Zheng outlines into metal inlays and signage.

Run with fontTools and the original MaShanZheng-Regular.ttf from Google
Fonts. The resulting contour data is checked in for normal offline builds.
"""

import json
from math import ceil, hypot, sqrt
from pathlib import Path
from sys import argv
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont


class Outline(BasePen):
    def __init__(self, glyphs):
        super().__init__(glyphs)
        self.paths = []
        self.current = []

    def _moveTo(self, p):
        self.current = [p]

    def _lineTo(self, p):
        self.current.append(p)

    def _qCurveToOne(self, p, end):
        x, y = self.current[-1]
        # Bound quadratic interpolation error in design units.
        bend = hypot(x - 2*p[0] + end[0], y - 2*p[1] + end[1])
        count = max(1, ceil(sqrt(bend / 9.0)))
        for i in range(1, count + 1):
            u = i / count
            s = 1.0 - u
            a = s*s*x + 2*u*s*p[0] + u*u*end[0]
            b = s*s*y + 2*u*s*p[1] + u*u*end[1]
            self.current.append((a, b))

    def _closePath(self):
        self.paths.append(self.current)
        self.current = []

    def coordinates(self):
        points = [point for path in self.paths for point in path]
        xs, ys = zip(*points)
        centre = [(min(x) + max(x)) * 0.5 for x in (xs, ys)]
        scale = 1000.0 / max(max(x) - min(x) for x in (xs, ys))
        for contour in self.paths:
            flat = []
            for p in contour:
                xy = [round((v-c)*scale) for v, c in zip(p, centre)]
                if xy != flat[-2:]:
                    flat.extend(xy)
            if flat[:2] == flat[-2:]:
                del flat[-2:]
            if len(flat) >= 6:
                yield flat


def convert(file, symbols):
    font = TTFont(file)
    source = font.getGlyphSet()
    cmap = font.getBestCmap()
    data = {}
    for char in dict.fromkeys(symbols):
        pen = Outline(source)
        source[cmap[ord(char)]].draw(pen)
        data[char] = list(pen.coordinates())
    return data


if __name__ == "__main__":
    output = Path(__file__).parent.parent / "assets" / "inlay.json"
    points = convert(argv[1], "回澜流火奔雷折梅落霞渡归雁楼茶酒听雨客栈观星台寒月藏锋")
    output.write_text(json.dumps(points, ensure_ascii=False, separators=(",", ":"))+"\n")
