import subprocess, os, sys, json
S = sys.argv[1]; C = S + '/clips/'; B = S + '/build/'; P = 'C:/Users/lucas/Desktop/CerebroNB/LuadeSangue/jogo/prints/'
FG_Y, FG_W, FG_H = 360, 1080, 1200
# (nome, fonte, ini, dur, crop x,y,w,h, extra_fg_filter, tipo)
SEG = [
 ('s1',  'code',               0,    3.40, None, '', 'code'),
 ('s2',  None,                 0,    2.60, None, '', 'black'),
 ('s3a', P+'3-abrigo.png',     0,    1.30, (0, 0, 1280, 900), '', 'img'),
 ('s3b', P+'5-expedicao-warning.png', 0, 1.10, (0, 118, 1280, 700), '', 'img'),
 ('s3c', C+'create.mp4',       1.0,  2.20, (180, 60, 900, 1000), 'eq=gamma=1.12:contrast=1.08:saturation=1.2', 'v'),
 ('s4',  C+'exp.mp4',          6.2,  2.50, (900, 70, 909, 1010), '', 'v'),
 ('s5a', C+'exp.mp4',          22.4, 1.40, (700, 70, 909, 1010), '', 'v'),
 ('s5b', C+'exp.mp4',          23.8, 2.90, (760, 70, 909, 1010), '', 'v'),
 ('s5c', C+'exp.mp4',          31.6, 2.70, (820, 70, 909, 1010), '', 'v'),
 ('s6a', C+'maps.mp4',         0.3,  2.00, (556, 482, 362, 170), '', 'sil'),
 ('s6b', C+'maps.mp4',         2.3,  1.50, (964, 500, 362, 170), '', 'sil'),
 ('s6c', C+'exp.mp4',          45.4, 3.15, (500, 70, 909, 1010), 'gblur=sigma=22,eq=brightness=-0.08', 'v'),
 ('s8',  C+'shelter.mp4',      5.6,  5.75, (475, 80, 810, 900), 'eq=brightness=-0.05', 'end'),
]
def run(args):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-y'] + args)
    if r.returncode: sys.exit('ffmpeg falhou: ' + ' '.join(args[-1:]))
enc = ['-r', '30', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '15', '-preset', 'fast', '-an']
for name, src, t0, dur, cr, extra, kind in SEG:
    out = B + name + '.mp4'
    if kind == 'code':
        # fundo: fogueira desfocada; frente: editor
        fc = ('[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=28,eq=brightness=-0.22[bg];'
              '[bg][1:v]overlay=0:%d:shortest=1,trim=duration=%.2f,setpts=PTS-STARTPTS' % (FG_Y, dur))
        run(['-ss', '6', '-t', str(dur + 0.5), '-i', C + 'shelter.mp4', '-framerate', '30', '-i', B + 'code/%04d.png', '-filter_complex', fc] + enc + [out])
        continue
    if kind == 'black':
        run(['-f', 'lavfi', '-i', 'color=c=black:s=1080x1920:r=30:d=%.2f' % dur] + enc + [out]); print('ok', name); continue
    x, y, w, h = cr
    inp = ['-loop', '1', '-t', str(dur), '-i', src] if kind == 'img' else ['-ss', str(t0), '-t', str(dur), '-i', src]
    flags = 'neighbor' if kind in ('sil',) else 'lanczos'
    if kind == 'img':
        fc = ('[0:v]crop=%d:%d:%d:%d,scale=1080:-1:flags=lanczos,split' % (cr[2], cr[3], cr[0], cr[1]) + '[f1][f2];[f2]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=30,eq=brightness=-0.3[bg];[bg][f1]overlay=0:(H-h)/2-40,format=yuv420p')
    elif kind == 'sil':
        fg = '[0:v]crop=%d:%d:%d:%d,scale=1080:-1:flags=neighbor[fg];' % (w, h, x, y)
        fc = (fg + '[0:v]crop=1200:1080:360:0,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=30,eq=brightness=-0.3[bg];'
              '[bg][fg]overlay=0:(H-h)/2-80,format=yuv420p')
    else:
        fgx = ',' + extra if extra else ''
        fc = ('[0:v]crop=%d:%d:%d:%d,scale=%d:%d:flags=%s%s,split[f1][f2];' % (w, h, x, y, FG_W, FG_H, flags, fgx) +
              '[f2]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=30,eq=brightness=-0.3[bg];'
              '[bg][f1]overlay=0:%d' % FG_Y)
        if kind == 'end':
            fc += ',tpad=stop_mode=clone:stop_duration=4,trim=duration=%.2f' % dur
        fc += ',format=yuv420p'
    run(inp + ['-filter_complex', fc, '-t', str(dur)] + enc + [out])
    print('ok', name)
with open(B + 'concat.txt', 'w') as f:
    for s in SEG: f.write("file '%s.mp4'\n" % s[0])
run(['-f', 'concat', '-safe', '0', '-i', B + 'concat.txt', '-c', 'copy', B + 'base.mp4'])
json.dump([[s[0], s[3]] for s in SEG], open(B + 'segs.json', 'w'))
