# Camada de texto (títulos cinéticos + legendas) no estilo do jogo, composta sobre base.mp4 com a narração.
import sys, subprocess, re, json
from PIL import Image, ImageDraw, ImageFont

S, VOICE, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
F = S + '/fonts/'
W, H, FPS, DUR = 1080, 1920, 30, 36.5
SILVER, GOLD = '#c8e6ff', '#ffb43a'
INK, MOON, BLOOD, FIRE, NIGHT, PANEL, LINE, MUTED = '#f5eefe', '#ffd23f', '#ff2e4d', '#ff8a2a', '#120a1f', '#1e1333', '#3d2a62', '#ac9dca'


def bungee(sz):
    return ImageFont.truetype(F + 'Bungee-Regular.ttf', sz)


def pix(sz, w='Bold'):
    f = ImageFont.truetype(F + 'PixelifySans.ttf', sz)
    f.set_variation_by_name(w)
    return f


_D = ImageDraw.Draw(Image.new('L', (1, 1)))


def tsize(font, s, sw=0):
    b = _D.textbbox((0, 0), s, font=font, stroke_width=sw)
    return b[2] - b[0], b[3] - b[1], b


def adv(font, s):
    return _D.textlength(s, font=font) if hasattr(_D, 'textlength') else font.getsize(s)[0]


def text_img(parts, font, sw, shadow, maxw=1000):
    """parts: [(texto, cor)] numa linha. Contorno preto + sombra dura (o text-shadow do jogo)."""
    full = ''.join(p[0] for p in parts)
    w, h, b = tsize(font, full, sw)
    im = Image.new('RGBA', (w + shadow + 8, h + shadow + 8), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for dx, dy, col in ((shadow, shadow, '#000000'), (0, 0, None)):
        x = -b[0] + 4 + dx
        for s, c in parts:
            d.text((x, -b[1] + 4 + dy), s, font=font, fill=(c if col is None else col), stroke_width=sw, stroke_fill='#000000')
            x += adv(font, s)
    if im.width > maxw:
        im = im.resize((maxw, int(im.height * maxw / im.width)), Image.LANCZOS)
    return im


def stack(imgs, gap=6):
    w = max(i.width for i in imgs)
    h = sum(i.height for i in imgs) + gap * (len(imgs) - 1)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    y = 0
    for i in imgs:
        out.alpha_composite(i, ((w - i.width) // 2, y))
        y += i.height + gap
    return out


def title(lines):
    return stack([text_img([(txt, col)], bungee(sz), max(4, sz // 14), max(5, sz // 16)) for txt, col, sz in lines], 4)


def chip(txt, bg, fg='#1a0d00', sz=40):
    f = pix(sz)
    w, h, b = tsize(f, txt)
    im = Image.new('RGBA', (w + 52, h + 36), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([8, 8, w + 52, h + 36], fill='#000000')
    d.rectangle([0, 0, w + 44, h + 28], fill=bg, outline='#000000', width=4)
    d.text((22 - b[0], 14 - b[1]), txt, font=f, fill=fg)
    return im


# ---------- títulos (ini, fim, imagem, centro_y) ----------
TOPY = 190
T = [
    (0.10, 2.30, title([('VOCÊ ACHA QUE', INK, 70), ('SÓ POKÉMON', MOON, 112), ('TEM SHINY?', MOON, 112)]), 250),
    (2.30, 4.95, title([('OS ZUMBIS', INK, 92), ('TAMBÉM TÊM!', MOON, 122)]), TOPY),
    (4.95, 9.60, title([('3 FORMAS', MOON, 160)]), TOPY),
    (9.60, 13.15, title([('ENLUARADO', SILVER, 96), ('RARO', SILVER, 180)]), 230),
    (13.15, 14.45, title([('PLENILUNAR', GOLD, 96), ('ÉPICO', GOLD, 180)]), 230),
    (14.45, 16.65, title([('MUDA A COR', INK, 82), ('E A FORMA', GOLD, 132)]), TOPY),
    (16.65, 21.05, title([('MAIS FORTE', BLOOD, 140)]), TOPY),
    (21.05, 24.85, title([('NA LUA DE SANGUE', INK, 74), ('MAIS CHANCE', BLOOD, 120)]), TOPY),
    (24.85, 26.30, title([('MATOU?', BLOOD, 180)]), TOPY),
    (26.30, 29.40, title([('VAI PRO', INK, 88), ('BESTIÁRIO', MOON, 132)]), TOPY),
    (29.60, 33.40, title([('E OS CHEFES?', BLOOD, 120)]), TOPY),
    (34.30, 36.50, title([('QUER VER?', MOON, 160)]), 900),
]


def offline_card():
    """Números reais do relatório offline do jogo (8 h fora)."""
    w, h = 900, 300
    im = Image.new('RGBA', (w + 12, h + 12), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([12, 12, w + 12, h + 12], fill='#000000')
    d.rectangle([0, 0, w, h], fill=PANEL, outline=MOON, width=6)
    d.text((40, 34), 'ENQUANTO VOCÊ ESTAVA FORA · 8H', font=pix(34), fill=MOON)
    d.text((40, 100), '+70 Água   +50 Comida', font=pix(58), fill=INK)
    d.text((40, 180), '+15 Madeira', font=pix(58), fill=INK)
    d.text((470, 200), 'o squad seguiu lutando', font=pix(30, 'Medium'), fill=MUTED)
    return im


def endcard():
    return stack([text_img([('LUA DE SANGUE', BLOOD)], bungee(124), 9, 9),
                  text_img([('zumbis · idle · brasil', MOON)], pix(52), 4, 4)], 14)


C = [
    (11.00, 13.15, chip('+30% VIDA', SILVER, sz=52), 1520),
    (17.50, 21.05, chip('+60% VIDA', GOLD, sz=52), 470),
    (18.30, 21.05, chip('+50% DANO', BLOOD, '#ffffff', sz=52), 580),
    (19.40, 21.05, chip('GOLPES TURBINADOS', MOON, sz=44), 690),
    (34.90, 36.50, chip('comenta aí', MOON, sz=56), 1100),
]

# ---------- legendas ----------
VO_FILES = [str(i) for i in range(1, 11)]
VO_START = [0.15, 2.30, 4.95, 9.60, 13.15, 16.65, 21.05, 24.85, 29.50, 33.50]
LINES = [
    (0.15, 1.85, 'Você acha que | só *Pokémon* tem *shiny*?'),
    (2.30, 2.40, 'No Lua de Sangue, | os zumbis também têm!'),
    (5.11, 1.80, 'Todo zumbi pode vir | em três formas:'),
    (7.17, 0.55, 'comum,'),
    (7.77, 0.85, '*enluarado*...'),
    (8.67, 0.75, 'e *plenilunar*.'),
    (9.75, 3.10, 'O enluarado é *raro*: | ganha cores novas | e um brilho prateado.'),
    (13.30, 3.10, 'O plenilunar é *épico*: | muda a cor e até | a *forma* do corpo.'),
    (16.65, 4.10, 'E não é só visual: | ele vem com mais vida, | bate mais forte | e *turbina os golpes*.'),
    (21.20, 3.35, 'E na noite de ~Lua de Sangue~, | eles têm muito mais | chance de aparecer!'),
    (25.00, 4.10, 'Matou? | Fica registrado | no seu *bestiário*, | pra você se exibir.'),
    (29.67, 0.80, 'E os chefes?'),
    (31.40, 1.77, 'Esses têm uma | forma só deles.'),
    (33.66, 0.50, 'Quer ver?'),
    (34.97, 0.68, 'Comenta aí.'),
]
SUBF = pix(74)


def sub_img(s):
    parts = []
    for tok in re.split(r'(\*[^*]+\*|~[^~]+~)', s):
        if not tok:
            continue
        if tok[0] == '*':
            parts.append((tok[1:-1], MOON))
        elif tok[0] == '~':
            parts.append((tok[1:-1], BLOOD))
        else:
            parts.append((tok, INK))
    return text_img(parts, SUBF, 6, 5, maxw=1000)


SUBS = []
for t, d, line in LINES:
    chunks = [c.strip() for c in line.split('|')]
    lens = [len(re.sub(r'[*~]', '', c)) + 4 for c in chunks]
    tot = sum(lens)
    for c, L in zip(chunks, lens):
        e = t + d * L / tot
        SUBS.append((t, e, sub_img(c), 1730))
        t = e


def pop(age):
    if age < 0.10:
        return 0.70 + 0.4 * age / 0.10, min(1.0, age / 0.08)
    if age < 0.20:
        return 1.10 - 0.10 * (age - 0.10) / 0.10, 1.0
    return 1.0, 1.0


def place(frame, im, cy, sc=1.0, a=1.0):
    if sc != 1.0:
        im = im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.BILINEAR)
    if a < 1:
        im = im.copy()
        im.putalpha(im.getchannel('A').point(lambda v: int(v * a)))
    x, y = (W - im.width) // 2, int(cy - im.height / 2)
    if x < 0 or y < 0:
        im = im.crop((max(0, -x), max(0, -y), im.width, im.height))
        x, y = max(0, x), max(0, y)
    frame.alpha_composite(im, (x, y))


if len(sys.argv) > 4:  # prévia: salva um quadro no instante pedido
    tq = float(sys.argv[4])
    fr = Image.open(sys.argv[5]).convert('RGBA')
    for k, (s0, s1, im, cy) in enumerate(T + C + SUBS):
        if s0 <= tq < s1:
            place(fr, im, cy)
    fr.convert('RGB').save(OUT)
    sys.exit(0)

adel = ''.join('[%d:a]adelay=%d|%d[a%d];' % (i + 2, int(s * 1000), int(s * 1000), i) for i, s in enumerate(VO_START))
amix = ''.join('[a%d]' % i for i in range(len(VO_FILES))) + 'amix=inputs=%d:' % len(VO_FILES) + 'normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,apad,atrim=0:%.2f[aout]' % DUR
cmd = ['ffmpeg', '-v', 'error', '-y', '-i', S + '/build2/base.mp4',
       '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-']
for v in VO_FILES:
    cmd += ['-i', S + '/r2/vo/%s.mp3' % v]
cmd += ['-filter_complex', '[0:v][1:v]overlay=0:0:format=auto,format=yuv420p[v];' + adel + amix,
        '-map', '[v]', '-map', '[aout]', '-t', str(DUR), '-r', '30', '-c:v', 'libx264', '-crf', '17', '-preset', 'slow',
        '-profile:v', 'high', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', OUT]
p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
ALL = T + C + SUBS
NANIM = len(T) + len(C)
last_key, last_bytes = None, None
for n in range(int(DUR * FPS)):
    t = n / FPS
    act = [(k, it) for k, it in enumerate(ALL) if it[0] <= t < it[1]]
    key = tuple((k, round(min(t - it[0], 0.25), 3) if k < NANIM else 0) for k, it in act)
    if key != last_key:
        fr = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        for k, (s0, s1, im, cy) in act:
            if k < NANIM:
                sc, a = pop(t - s0)
                place(fr, im, cy, sc, a)
            else:
                place(fr, im, cy)
        last_bytes = fr.tobytes()
        last_key = key
    p.stdin.write(last_bytes)
p.stdin.close()
p.wait()
print('ok', OUT, p.returncode)
