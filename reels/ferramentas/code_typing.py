# Cena 1: código real do jogo sendo "digitado" (frames PNG 1080x1200)
import sys, os
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]; src = sys.argv[2]; n = int(sys.argv[3])
os.makedirs(out, exist_ok=True)
code = open(src, encoding='utf-8').read().split('\n')
code = [l.rstrip() for l in code if l.strip()][:40]
code = [l[:46] for l in code]
mono = ImageFont.truetype('C:/Windows/Fonts/consola.ttf', 30)
W, H = 1080, 1200
NIGHT, PANEL, LINE, INK, MUTED, MOON, BLOOD, COSMIC, FIRE = '#120a1f', '#1e1333', '#3d2a62', '#f5eefe', '#ac9dca', '#ffd23f', '#ff2e4d', '#3ed4ff', '#ff8a2a'
KW = {'export', 'function', 'const', 'let', 'return', 'if', 'for', 'import', 'from', 'interface', 'type', 'new', 'else', 'await', 'async'}
total = sum(len(l) + 1 for l in code)
def color_line(d, x, y, s):
    import re
    for tok in re.findall(r'\s+|//.*|[A-Za-z_]\w*|\d+|.', s):
        c = INK
        if tok.startswith('//'): c = MUTED
        elif tok in KW: c = BLOOD
        elif tok.isdigit(): c = FIRE
        elif tok[:1] in "'\"`": c = MOON
        elif tok[:1].isupper(): c = COSMIC
        d.text((x, y), tok, font=mono, fill=c); x += d.textlength(tok, font=mono) if hasattr(d, 'textlength') else mono.getsize(tok)[0]
for f in range(n):
    k = int(total * min(1, (f / (n * 0.92)) ** 0.9))
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle if hasattr(d, 'rounded_rectangle') else None
    d.rectangle([40, 40, W - 40, H - 40], fill=PANEL, outline='#000000', width=6)
    d.rectangle([40, 40, W - 40, 110], fill='#2a1b46')
    for i, c in enumerate([BLOOD, MOON, '#6fdc7a']): d.ellipse([70 + i * 40, 62, 94 + i * 40, 86], fill=c)
    d.text((210, 58), os.path.basename(src), font=mono, fill=MUTED)
    y, left = 140, k
    shown = []
    for l in code:
        if left <= 0: break
        shown.append(l[:left]); left -= len(l) + 1
    shown = shown[-30:]
    for i, l in enumerate(shown):
        d.text((70, y), str(i + 1).rjust(2), font=mono, fill=LINE)
        color_line(d, 130, y, l); y += 34
    if (f // 8) % 2 == 0 and shown:
        cx = 130 + mono.getsize(shown[-1])[0]; d.rectangle([cx + 2, y - 34, cx + 18, y - 4], fill=MOON)
    im.save(os.path.join(out, '%04d.png' % f))
