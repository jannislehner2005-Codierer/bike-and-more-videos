# Synthesize a short, crisp mechanical ratchet click (mono 48 kHz WAV).
import math, random, struct, wave, sys
sr = 48000
n = int(sr * 0.06)
random.seed(7)
out = []
for i in range(n):
    t = i / sr
    env_fast = math.exp(-t / 0.0025)
    env_slow = math.exp(-t / 0.012)
    noise = (random.random() * 2 - 1) * env_fast * 0.6
    ring = (math.sin(2 * math.pi * 3650 * t) * 0.55 + math.sin(2 * math.pi * 6100 * t) * 0.35 + math.sin(2 * math.pi * 1900 * t) * 0.25) * env_slow
    out.append(noise + ring * 0.8)
peak = max(abs(x) for x in out)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes(b''.join(struct.pack('<h', int(x / peak * 0.5 * 32767)) for x in out))
