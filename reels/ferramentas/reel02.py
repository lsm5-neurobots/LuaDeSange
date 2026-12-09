# Reels 02: cenas com sprites reais do jogo (Cuspidor 3 formas, bestiário, Açougueiro) -> build2/base.mp4
import sys, os, subprocess, math, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance, ImageChops

S = sys.argv[1]
R2 = S + '/r2/'
B = S + '/build2/'
os.makedirs(B, exist_ok=True)
W, H, FPS = 1080, 1920, 30
F = S + '/fonts/'
INK, MOON, BLOOD, SILVER, GOLD = '#f5eefe', '#ffd23f', '#ff2e4d', '#c8e6ff', '#ffb43a'
random.seed(7)


def pix(sz, w='Bold'):
    f = ImageFont.truetype(F + 'PixelifySans.ttf', sz)
    f.set_variation_by_name(w)
    return f


_cache = {}


def spr(f, form, anim, i):
    k = (f, form, anim, i)
    if k not in _cache:
        _cache[k] = Image.open('%sspr/%s/%s/%s/%d.png' % (R2, f, form, anim, i)).convert('RGBA')
    return _cache[k]


NFR = {'idle': 8, 'spitJet': 9, 'walk': 8, 'intro': 10, 'attack': 11}


def fr_at(anim, t, fps=10):
    return int(t * fps) % NFR[anim]


GROUND = {'CUSP': 1000, 'ACOU': 1361}


def place(frame, im, cx, base_y, sc, ground):
    w, h = int(im.width * sc), int(im.height * sc)
    im2 = im.resize((w, h), Image.LANCZOS if sc < 1 else Image.NEAREST)
    x = int(cx - w / 2)
    y = int(base_y - ground * sc)
    frame.alpha_composite(im2, (x, y)) if x >= 0 and y >= 0 else frame.paste(im2, (x, y), im2)


def night():
    bg = Image.new('RGB', (W, H), '#05030a')
    g = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(g)
    for r in range(900, 0, -30):
        d.ellipse([W / 2 - r, H * 0.52 - r, W / 2 + r, H * 0.52 + r], fill=int(70 * (1 - r / 900)))
    tint = Image.new('RGB', (W, H), '#2a1446')
    return Image.composite(tint, bg, g).convert('RGBA')


NIGHT = night()


def red_bg():
    p = B + 'redbg.png'
    if not os.path.exists(p):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '6', '-i', R2 + 'clips/lua.mp4', '-frames:v', '1',
                        '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=26,eq=brightness=-0.18', p], check=True)
    return Image.open(p).convert('RGBA')


REDBG = red_bg()


def silhouette(im, rim='#5a2a8a', glow=18):
    a = im.getchannel('A')
    sil = Image.new('RGBA', im.size, (8, 5, 16, 0))
    sil.putalpha(a)
    halo = Image.new('RGBA', im.size, rim)
    halo.putalpha(a.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(glow)))
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    out.alpha_composite(halo)
    out.alpha_composite(sil)
    return out


def aura(im, color, blur=40, grow=21, alpha=0.9):
    a = im.getchannel('A').filter(ImageFilter.MaxFilter(grow)).filter(ImageFilter.GaussianBlur(blur))
    a = a.point(lambda v: int(v * alpha))
    g = Image.new('RGBA', im.size, color)
    g.putalpha(a)
    return g


def with_aura(im, color, **kw):
    out = aura(im, color, **kw)
    out.alpha_composite(im)
    return out


def dim(im, k):
    rgb = ImageEnhance.Brightness(im.convert('RGB')).enhance(k)
    rgb.putalpha(im.getchannel('A'))
    return rgb


def flash(frame, a):
    if a <= 0:
        return frame
    return Image.blend(frame, Image.new('RGBA', frame.size, (255, 255, 255, 255)), min(1, a))


SPARKS = [(random.uniform(150, 930), random.uniform(500, 1500), random.uniform(0, 6.28), random.uniform(5, 12)) for _ in range(26)]


def sparkles(frame, t, color):
    d = ImageDraw.Draw(frame)
    for x, y, ph, s in SPARKS:
        v = (math.sin(t * 5 + ph) + 1) / 2
        if v < 0.55:
            continue
        r = s * v
        d.polygon([(x, y - r * 2), (x + r * 0.4, y), (x, y + r * 2), (x - r * 0.4, y)], fill=color)
        d.polygon([(x - r * 2, y), (x, y - r * 0.4), (x + r * 2, y), (x, y + r * 0.4)], fill=color)


def label(frame, txt, cx, cy, col, sz=46):
    f = pix(sz)
    d = ImageDraw.Draw(frame)
    w = d.textlength(txt, font=f)
    d.text((cx - w / 2, cy), txt, font=f, fill=col, stroke_width=5, stroke_fill='#000')


def ease(x):
    x = max(0, min(1, x))
    return x * x * (3 - 2 * x)


# ---------- cenas: (nome, dur, fn(t_local, t_abs) -> RGBA) ----------
def s1(t, T):  # silhueta entrando
    fr = NIGHT.copy()
    im = silhouette(spr('CUSP', 'comum', 'walk', fr_at('walk', t)))
    place(fr, im, 560, 1500, 1.00 + 0.06 * t / 2.3, GROUND['CUSP'])
    return fr


def s2(t, T):  # revela comum -> flash -> plenilunar
    fr = NIGHT.copy()
    i = fr_at('idle', t)
    tf = 1.10
    if t < tf:
        c = spr('CUSP', 'comum', 'idle', i)
        a = ease(t / 0.35)
        im = Image.blend(silhouette(c), c, a) if a < 1 else c
        place(fr, im, 560, 1500, 1.04, GROUND['CUSP'])
    else:
        p = with_aura(spr('CUSP', 'plenilunar', 'idle', i), GOLD, alpha=0.75)
        place(fr, p, 560, 1500, 1.04 + 0.08 * max(0, 1 - (t - tf) / 0.2), GROUND['CUSP'])
        sparkles(fr, t, '#ffe9a8')
    return flash(fr, 1 - abs(t - tf) / 0.12 if abs(t - tf) < 0.12 else 0)


LIT = [(7.17, 'comum', 'COMUM', INK), (7.77, 'enluarado', 'ENLUARADO', SILVER), (8.67, 'plenilunar', 'PLENILUNAR', GOLD)]


def s3(t, T):  # 3 formas lado a lado, acendendo
    fr = NIGHT.copy()
    xs = [195, 540, 885]
    for (lt, form, txt, col), x in zip(LIT, xs):
        im = spr('CUSP', form, 'idle', fr_at('idle', t + x / 300))
        on = T >= lt
        sc = 0.52
        if on:
            age = T - lt
            sc *= 1 + 0.12 * max(0, 1 - age / 0.18)
            if form != 'comum':
                im = with_aura(im, SILVER if form == 'enluarado' else GOLD, blur=26, grow=13, alpha=0.7)
        else:
            im = dim(im, 0.28)
        place(fr, im, x - int(127 * sc / 0.52 * 0.52), 1260, sc, GROUND['CUSP'])
        if on:
            label(fr, txt, x, 1300, col, 54)
    return fr


def s4(t, T):  # enluarado: raro, brilho prateado
    fr = NIGHT.copy()
    im = with_aura(spr('CUSP', 'enluarado', 'idle', fr_at('idle', t)), '#9fd8ff', blur=46, grow=25, alpha=0.8)
    place(fr, im, 540, 1500, 0.98 + 0.10 * t / 3.55, GROUND['CUSP'])
    sparkles(fr, t, '#e6f6ff')
    return fr


def s5(t, T):  # plenilunar: épico, muda cor e forma (zoom nas pústulas)
    fr = NIGHT.copy()
    tc, tz = 14.45 - 13.15, 15.45 - 13.15
    i = fr_at('idle', t)
    if t < tc:
        im = spr('CUSP', 'comum', 'idle', i)
    else:
        im = with_aura(spr('CUSP', 'plenilunar', 'idle', i), GOLD, blur=44, grow=23, alpha=0.8)
    z = 1 + 0.75 * ease((t - tz) / 0.5)
    # zoom em direção ao tronco (pústulas): desloca pra manter o ponto (0.55w, 0.40h) do sprite perto do centro
    sc = 0.98 * z
    cx = 540 - (0.62 - 0.5) * im.width * sc * (z - 1) / 0.75 * 0.9
    by = 1500 + (z - 1) / 0.75 * 520
    place(fr, im, cx, by, sc, GROUND['CUSP'])
    if t >= tc:
        sparkles(fr, t, '#ffe9a8')
    return flash(fr, 1 - abs(t - tc) / 0.12 if abs(t - tc) < 0.12 else 0)


def s6(t, T):  # mais forte: cospe em loop sobre a rua vermelha
    fr = REDBG.copy()
    n = int(t * 12)
    i = n % 9
    im = with_aura(spr('CUSP', 'plenilunar', 'spitJet', i), '#ff7a2a', blur=40, grow=21, alpha=0.6)
    shake = 10 if i in (5, 6) else 0
    place(fr, im, 500 + random.uniform(-shake, shake), 1560 + random.uniform(-shake, shake), 0.95, GROUND['CUSP'])
    return fr


CARDS = [Image.open(R2 + 'clips/card%d.png' % i).convert('RGBA') for i in range(3)]


def s8(t, T):  # bestiário: carta vira comum -> enluarado -> plenilunar
    fr = NIGHT.copy()
    flips = [26.35, 27.70]
    idx = sum(1 for f in flips if T >= f)
    sq = 1.0
    for f in flips:
        if abs(T - f) < 0.12:
            sq = abs(T - f) / 0.12
            idx = sum(1 for g in flips if T >= g)
    c = CARDS[idx]
    sc = 1.30
    w, h = int(c.width * sc * max(0.04, sq)), int(c.height * sc)
    ci = c.resize((w, h), Image.LANCZOS)
    glow = [None, '#9fd8ff', '#ffb43a'][idx]
    if glow:
        g = Image.new('RGBA', (w + 160, h + 160), (0, 0, 0, 0))
        ImageDraw.Draw(g).rectangle([80, 80, 80 + w, 80 + h], fill=glow)
        g = g.filter(ImageFilter.GaussianBlur(40))
        fr.alpha_composite(g, (540 - (w + 160) // 2, 1000 - (h + 160) // 2))
    fr.alpha_composite(ci, (540 - w // 2, 1000 - h // 2))
    if idx == 2:
        sparkles(fr, t, '#ffe9a8')
    return fr


BLACK = Image.new('RGBA', (W, H), (0, 0, 0, 255))


def s9(t, T):  # chefe nas sombras
    fr = BLACK.copy()
    i = min(9, int(t / 3.6 * 10))
    im = silhouette(spr('ACOU', 'normal', 'intro', i), rim='#c0182e', glow=22)
    a = ease((t - 0.4) / 1.6)
    if a > 0:
        im.putalpha(im.getchannel('A').point(lambda v: int(v * a)))
        place(fr, im, 560, 1560, 0.80, GROUND['ACOU'])
    return fr


def s10(t, T):  # meio segundo iluminado e corta pro preto
    if not (0.25 <= t < 0.95):
        return BLACK.copy()
    fr = BLACK.copy()
    im = spr('ACOU', 'normal', 'attack', min(10, int((t - 0.25) * 14)))
    red = Image.new('RGBA', im.size, (255, 40, 40, 255))
    lit = ImageChops.multiply(im, red)
    lit = Image.blend(lit, im, 0.45)
    lit.putalpha(im.getchannel('A'))
    lit = with_aura(lit, '#ff1e3c', blur=50, grow=25, alpha=0.6)
    sh = 14 * max(0, 1 - (t - 0.25) / 0.3)
    place(fr, lit, 560 + random.uniform(-sh, sh), 1560 + random.uniform(-sh, sh), 0.80, GROUND['ACOU'])
    return fr


SCENES = [('a1', 2.30, s1), ('a2', 2.65, s2), ('a3', 4.65, s3), ('a4', 3.55, s4), ('a5', 3.50, s5),
          ('a6', 4.40, s6), ('a7', 3.80, None), ('a8', 4.55, s8), ('a9', 4.00, s9), ('a10', 3.10, s10)]
enc = ['-r', '30', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '15', '-preset', 'fast', '-an']
T0 = 0.0
only = sys.argv[2:] or None
for name, dur, fn in SCENES:
    out = B + name + '.mp4'
    if only and name not in only:
        T0 += dur
        continue
    if fn is None:  # cena 7: gravação real da Lua de Sangue
        fc = ('[0:v]crop=909:1010:820:70,scale=1080:1200:flags=lanczos,split[f1][f2];'
              '[f2]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=30,eq=brightness=-0.3[bg];'
              '[bg][f1]overlay=0:360,format=yuv420p')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '0', '-t', str(dur), '-i', R2 + 'clips/lua.mp4', '-filter_complex', fc, '-t', str(dur)] + enc + [out], check=True)
    else:
        p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '%dx%d' % (W, H), '-r', '30', '-i', '-'] + enc + [out], stdin=subprocess.PIPE)
        for n in range(int(round(dur * FPS))):
            t = n / FPS
            p.stdin.write(fn(t, T0 + t).convert('RGBA').tobytes())
        p.stdin.close()
        p.wait()
    print('ok', name, round(T0, 2))
    T0 += dur
with open(B + 'concat.txt', 'w') as f:
    for s in SCENES:
        f.write("file '%s.mp4'\n" % s[0])
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', B + 'concat.txt', '-c', 'copy', B + 'base.mp4'], check=True)
print('total', T0)
