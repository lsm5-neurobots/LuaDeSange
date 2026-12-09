# Camada de texto (títulos cinéticos + legendas) no estilo do jogo, composta sobre base.mp4 com a narração.
import sys, subprocess, re, json
from PIL import Image, ImageDraw, ImageFont

S, VOICE, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
F = S + '/fonts/'
W, H, FPS, DUR = 1080, 1920, 30, 32.5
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
    (0.10, 3.40, title([('UM JOGO', INK, 92), ('100% VIBE CODE', MOON, 104)]), TOPY),
    (3.40, 6.00, title([('O NOME DELE', INK, 70), ('LUA DE', BLOOD, 190), ('SANGUE', BLOOD, 190)]), 900),
    (6.00, 8.40, title([('JOGOS DE NAVEGADOR', INK, 66), ('VOLTARAM', MOON, 132)]), TOPY),
    (8.40, 10.60, title([('ENTÃO FIZ', INK, 88), ('O MEU', MOON, 140)]), TOPY),
    (10.60, 11.95, title([('O QUE EU', INK, 96), ('MAIS CURTO', MOON, 110)]), TOPY),
    (11.95, 12.40, title([('ZUMBI', BLOOD, 200)]), TOPY),
    (12.40, 13.10, title([('ZUMBI', BLOOD, 150), ('E IDLE!', MOON, 150)]), TOPY),
    (13.10, 14.50, title([('VOCÊ', INK, 96), ('GERENCIA', MOON, 140)]), TOPY),
    (14.50, 17.40, title([('O SQUAD JOGA', INK, 88), ('ATÉ OFFLINE', MOON, 116)]), TOPY),
    (17.40, 20.10, title([('PRA QUEM ESTUDA', INK, 76), ('E TRABALHA', MOON, 124)]), TOPY),
    (20.10, 22.10, title([('UM TOQUE', INK, 92), ('BEM NOSSO', MOON, 118)]), TOPY),
    (22.10, 23.60, title([('ZUMBIS', BLOOD, 150), ('???', MOON, 90)]), TOPY),
    (23.60, 26.75, title([('EM BREVE', BLOOD, 150)]), TOPY),
    (26.75, 32.50, title([('QUAL MECÂNICA', INK, 90), ('VOCÊ QUER VER?', MOON, 96)]), TOPY),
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
    (6.00, 8.40, chip('NOV/2026 · COMEÇO', MUTED, NIGHT), 470),
    (8.40, 10.60, chip('HOJE', MOON), 470),
    (23.80, 26.75, chip('nos próximos vídeos', PANEL, INK), 960),
    (15.60, 17.40, offline_card(), 1240),
    (27.40, 32.50, chip('comenta aí', MOON, sz=56), 1560),
]

# ---------- legendas ----------
VO_FILES = ['1', '2', '3', '4n', '5n', '6', '8']
VO_START = [0.15, 3.47, 6.09, 10.66, 13.12, 20.25, 26.90]
# legendas: (início, duração da fala, texto com | entre os pedaços); *amarelo* ~vermelho~
LINES = [
    (0.15, 3.05, 'Tô fazendo um jogo inteiro | só no *vibe code*.'),
    (3.47, 2.35, 'O nome dele é | ~Lua de Sangue~.'),
    (6.09, 4.30, 'Os jogos de navegador | voltaram com tudo... | então decidi | fazer o meu.'),
    (10.80, 2.12, 'Com o que eu mais curto: | ~zumbi~ e *idle*!'),
    (13.27, 3.68, 'Aqui você *gerencia*, | e o seu squad joga | até quando você tá *offline*.'),
    (17.85, 2.15, 'Feito pra quem estuda | e trabalha, igual eu.'),
    (20.25, 6.35, 'E com um toque | *bem nosso*: | ~zumbis~ e lugares | que você vai reconhecer... | mas isso eu mostro | nos próximos vídeos.'),
    (26.90, 3.45, 'Comenta aí: | qual *mecânica* | você quer ver primeiro?'),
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
cmd = ['ffmpeg', '-v', 'error', '-y', '-i', S + '/build/base.mp4',
       '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-']
for v in VO_FILES:
    cmd += ['-i', S + '/vo/%s/%s.mp3' % (VOICE, v)]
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
