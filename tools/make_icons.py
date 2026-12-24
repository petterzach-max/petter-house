"""Home-screen icon: the little house in the hills, with a heart on the door."""
import os
from PIL import Image, ImageDraw
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'icons')
S = 2048
im = Image.new('RGB', (S, S), '#f3dcc0'); d = ImageDraw.Draw(im)
P = lambda *p: [(x * S / 100, y * S / 100) for x, y in p]
E = lambda x, y, rx, ry, c: d.ellipse([(x - rx) * S / 100, (y - ry) * S / 100, (x + rx) * S / 100, (y + ry) * S / 100], fill=c)
E(78, 23, 11, 11, '#fdf3dc')
E(16, 98, 62, 40, '#b9c0a0'); E(92, 104, 60, 42, '#94a37f')
d.polygon(P((26, 48), (50, 27), (74, 48), (74, 82), (26, 82)), fill='#fffaf0')
d.line(P((19, 51), (50, 23.5), (81, 51)), fill='#a9573d', width=int(S * .075), joint='curve')
for x, y in ((19, 51), (81, 51)): E(x, y, 3.75, 3.75, '#a9573d')
d.rounded_rectangle([S * .405, S * .545, S * .595, S * .86], radius=int(S * .095), fill='#5f7053')
E(47.4, 64.3, 3.1, 3.1, '#f3c9a3'); E(52.6, 64.3, 3.1, 3.1, '#f3c9a3'); d.polygon(P((44.7, 65.6), (55.3, 65.6), (50, 71.5)), fill='#f3c9a3')
E(50, 122, 90, 44, '#74866a')
for n, s in (('icon-512', 512), ('icon-192', 192), ('apple-touch-icon', 180)): im.resize((s, s), Image.LANCZOS).save(os.path.join(OUT, n + '.png'))
