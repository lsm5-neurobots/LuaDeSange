import json, sys, os, subprocess
d = sys.argv[1]; out = sys.argv[2]
st = json.load(open(os.path.join(d, 'stamps.json')))
fr = sorted(f for f in os.listdir(d) if f.endswith('.jpg'))
lines = []
for i, f in enumerate(fr):
    dur = (st[i+1] - st[i]) if i + 1 < len(st) else 1/30
    lines.append("file '%s'\nduration %.4f" % (os.path.join(d, f).replace(os.sep, '/'), dur))
lines.append("file '%s'" % os.path.join(d, fr[-1]).replace(os.sep, '/'))
open(os.path.join(d, 'list.txt'), 'w').write('\n'.join(lines))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', os.path.join(d, 'list.txt'), '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '14', '-preset', 'fast', out], check=True)
