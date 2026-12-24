# Review sheets and a motion check, read back from the encoded film. python3 film/review.py
import json, subprocess, sys
from pathlib import Path
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from sheets import sheet

FILM = Path(__file__).parent
TL = json.loads((FILM / 'timeline.json').read_text())
FPS = TL['fps']
MP4 = FILM / 'out/picture.mp4'
OUT = FILM / 'out/review'
TMP = OUT / 'frames'
TMP.mkdir(parents=True, exist_ok=True)
N = round(TL['duration'] * FPS)

def grab(indices):
    want = set(indices)
    dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', str(MP4), '-vf', 'scale=960:540:in_color_matrix=bt709',
                            '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
    out, i = {}, 0
    while len(raw := dec.stdout.read(960 * 540 * 3)) == 960 * 540 * 3:
        if i in want:
            out[i] = TMP / f'f{i:05d}.png'
            Image.frombytes('RGB', (960, 540), raw).save(out[i])
        i += 1
    dec.wait()
    assert dec.returncode == 0 and len(out) == len(want)
    return out

idx = lambda t: min(N - 1, round(t * FPS))

voice = [(f"{v['id']} {name} {t:.2f}s", idx(t)) for v in TL['voice']
         for name, t in (('start', v['start']), ('middle', v['start'] + v['duration'] / 2), ('end', v['start'] + v['duration']))]
spans = [('open', 0, 3.3)] + [(f"travel-ch{s['chapter']}", s['from'], s['to']) for s in TL['painting'] if s['move'] == 'travel'] + [
    ('dissolve-teas', 69.3, 71.4), ('tea-reveals', 71.4, 73.8), ('dissolve-end', 77.2, 79.0), ('fade-out', 83.4, TL['duration'])]
trans = []
for name, a, b in spans:
    ts = list(np.arange(a, b - 1e-6, 0.3)) + [b]
    trans.append((name, [(f'{name} {t:.2f}s', idx(t)) for t in ts]))

frames = grab([i for _, i in voice] + [i for _, group in trans for _, i in group])
sheet(OUT / 'voice-lines.jpg', 3, 640, [(l, frames[i]) for l, i in voice])
for k in range(0, len(trans), 4):
    items = []
    for name, group in trans[k:k + 4]:
        row = [(l, frames[i]) for l, i in group]
        row += [('', None)] * (-len(row) % 6)  # each transition starts on a new row
        items += row
    sheet(OUT / f'transitions-{k // 4 + 1}.jpg', 6, 400, items)
for f in TMP.iterdir():
    f.unlink()
TMP.rmdir()

# motion: mean absolute luma change between neighbouring frames
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(MP4), '-vf', 'scale=320:180', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'],
                     capture_output=True, check=True).stdout
v = np.frombuffer(raw, np.uint8).reshape(-1, 180, 320).astype(np.int16)
d = np.abs(np.diff(v, axis=0)).mean(axis=(1, 2))
print('frames', len(v))
print('per second mean diff:', ' '.join(f'{d[s * FPS:(s + 1) * FPS].mean():.2f}' for s in range(len(d) // FPS + 1)))
# a pop is one step far above both neighbours
pops = [(round((i + 1) / FPS, 2), round(float(d[i]), 2)) for i in range(2, len(d) - 2)
        if d[i] > 0.8 and d[i] > 2.2 * max(np.median(d[max(0, i - 6):i]), np.median(d[i + 1:i + 7]))]
print('isolated jumps:', pops)
