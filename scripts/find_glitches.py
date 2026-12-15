# Finds isolated broken frames: frame differs strongly from both neighbours while the neighbours agree.
import subprocess, sys
import numpy as np
W, H = 108, 192
src = sys.argv[1]
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", f"scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
d = lambda a, b: float(np.abs(fr[a] - fr[b]).mean())
bad = []
for i in range(1, len(fr) - 1):
    dp, dn, pn = d(i, i - 1), d(i, i + 1), d(i - 1, i + 1)
    if dp > 6 and dn > 6 and pn < 0.5 * min(dp, dn):
        bad.append((i, round(dp, 1), round(dn, 1), round(pn, 1)))
# runs of 2 broken frames: i and i+1 both off vs i-1 and i+2
for i in range(1, len(fr) - 2):
    if d(i, i - 1) > 6 and d(i + 1, i + 2) > 6 and d(i - 1, i + 2) < 0.5 * min(d(i, i - 1), d(i + 1, i + 2)) and d(i, i + 1) < 3:
        bad.append((i, "pair", i + 1))
print(len(fr), "frames; suspects:", bad)
