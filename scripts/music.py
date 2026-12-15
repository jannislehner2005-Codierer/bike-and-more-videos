#!/usr/bin/env python3
"""Procedural background music (no API credits).

Usage:
  python3 scripts/music.py --out public/audio/music_x.wav --duration 50 --seed 20261216 [--style lofi|house|ambient] [--bed]

--bed writes the track at -31 LUFS (music bed under a -16 LUFS voice-over, as in all videos).
Without --bed the track is mastered to -16 LUFS for listening checks.
Deterministic: same seed + style + duration = same track.
"""
import argparse
import json
import subprocess
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000


# ---------------------------------------------------------------- theory
def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


MODES = {
    "minor": [0, 2, 3, 5, 7, 8, 10],
    "dorian": [0, 2, 3, 5, 7, 9, 10],
    "major": [0, 2, 4, 5, 7, 9, 11],
}
# progressions as scale degrees (0-based); chords are stacked thirds (7ths, optional 9th)
PROGS = {
    "minor": [[0, 5, 2, 6], [0, 3, 5, 4], [0, 5, 3, 4], [5, 6, 0, 0], [0, 2, 5, 6]],
    "dorian": [[0, 3, 0, 3], [0, 6, 5, 3], [1, 0, 3, 4]],
    "major": [[0, 5, 1, 4], [3, 2, 5, 0], [0, 3, 5, 4], [3, 4, 2, 5]],
}


def chord_pcs(mode, root_pc, degree, ninth):
    sc = MODES[mode]
    idx = [degree, degree + 2, degree + 4, degree + 6] + ([degree + 8] if ninth else [])
    return [root_pc + sc[i % 7] + 12 * (i // 7) for i in idx]


def voice(pcs, prev, lo=55, hi=79):
    """Pick octave placement of each pitch class minimising movement to previous voicing."""
    best, best_cost = None, 1e9
    base = [p % 12 for p in pcs]
    for shift in range(-1, 3):
        notes = []
        cur = lo + ((base[0] - lo) % 12) + 12 * shift
        for i, pc in enumerate(base):
            if i == 0:
                n = cur
            else:
                n = notes[-1] + ((pc - notes[-1]) % 12 or 12)
            notes.append(n)
        # rotate inversions
        for inv in range(len(notes)):
            v = sorted(notes[inv:] + [x + 12 for x in notes[:inv]])
            if v[0] < lo or v[-1] > hi:
                continue
            cost = (
                sum(min(abs(a - b) for b in prev) for a in v) if prev else abs(np.mean(v) - 66)
            )
            if cost < best_cost:
                best, best_cost = v, cost
    return best or sorted(notes)


# ---------------------------------------------------------------- synth helpers
def env_adsr(n, a, d, s, r, hold):
    t = np.arange(n) / SR
    e = np.zeros(n)
    a = max(a, 1e-3)
    e = np.where(t < a, t / a, s + (1 - s) * np.exp(-(t - a) / max(d, 1e-3)))
    rel = t > hold
    e[rel] *= np.exp(-(t[rel] - hold) / max(r, 1e-3))
    return e


def additive_saw(f, n, harmonics=24, detune_cents=0.0, phase=0.0, bright=1.0):
    t = np.arange(n) / SR
    f = f * 2 ** (detune_cents / 1200)
    out = np.zeros(n)
    for k in range(1, harmonics + 1):
        if f * k > 16000:
            break
        amp = (1 / k) * np.exp(-(k - 1) * 0.18 / bright)
        out += amp * np.sin(2 * np.pi * f * k * t + phase * k)
    return out


def rhodes(f, n, vel):
    """FM electric piano: 1:1 body + 14:1 tine transient."""
    t = np.arange(n) / SR
    idx = (1.6 + 1.6 * vel) * np.exp(-t * 3.2)
    mod = np.sin(2 * np.pi * f * t)
    body = np.sin(2 * np.pi * f * t + idx * mod)
    tine = np.sin(2 * np.pi * f * 14 * t) * np.exp(-t * 60) * 0.25 * vel
    amp = np.exp(-t * (1.1 + f / 900)) * (1 - np.exp(-t * 900))
    return (body * 0.8 + tine) * amp * vel


def pluck(f, n, vel):
    t = np.arange(n) / SR
    tri = 2 / np.pi * np.arcsin(np.sin(2 * np.pi * f * t))
    sq = np.sign(np.sin(2 * np.pi * f * 2.0 * t)) * 0.08
    return (tri + sq) * np.exp(-t * 7.0) * (1 - np.exp(-t * 2000)) * vel


def kick(n, vel):
    t = np.arange(n) / SR
    f = 46 + 95 * np.exp(-t * 32)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t * 7.5)
    click = np.random.randn(n) * np.exp(-t * 900) * 0.25
    return np.tanh((body + click) * 1.6) * vel


def snare(n, vel, rng):
    t = np.arange(n) / SR
    noise = bandpass(rng.standard_normal(n), 1400, 7000) * np.exp(-t * 18)
    tone = np.sin(2 * np.pi * 185 * t) * np.exp(-t * 28) * 0.6
    return (noise * 0.9 + tone) * vel


def hat(n, vel, rng, open_=False):
    t = np.arange(n) / SR
    noise = highpass(rng.standard_normal(n), 7000)
    return noise * np.exp(-t * (14 if open_ else 70)) * vel


def shaker(n, vel, rng):
    t = np.arange(n) / SR
    e = np.minimum(t / 0.012, 1) * np.exp(-t * 35)
    return bandpass(rng.standard_normal(n), 5000, 12000) * e * vel


def lowpass(x, fc, order=2):
    return sosfilt(butter(order, fc, "low", fs=SR, output="sos"), x, axis=0)


def highpass(x, fc, order=2):
    return sosfilt(butter(order, fc, "high", fs=SR, output="sos"), x, axis=0)


def bandpass(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), x, axis=0)


def reverb_ir(seconds, rng, damp=6000):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)) * np.exp(-t * 6.9 / seconds)[:, None]
    ir = lowpass(ir, damp)
    ir[: int(0.012 * SR)] = 0  # pre-delay
    return ir / np.sqrt(np.sum(ir**2))


def place(buf, sig, start, pan=0.0, gain=1.0):
    """Add mono/stereo signal into stereo buffer at sample start with equal-power pan."""
    if start >= len(buf):
        return
    sig = sig[: len(buf) - start]
    if sig.ndim == 1:
        l = np.cos((pan + 1) * np.pi / 4)
        r = np.sin((pan + 1) * np.pi / 4)
        buf[start : start + len(sig), 0] += sig * l * gain
        buf[start : start + len(sig), 1] += sig * r * gain
    else:
        buf[start : start + len(sig)] += sig * gain


# ---------------------------------------------------------------- composer
STYLES = {
    # bpm range, swing, drum density, lowpass, instruments
    "lofi": dict(bpm=(80, 92), swing=0.58, lp=9500, keys="rhodes", crackle=True, ninth=True),
    "house": dict(bpm=(112, 120), swing=0.52, lp=15000, keys="pluck", crackle=False, ninth=False),
    "ambient": dict(bpm=(70, 80), swing=0.5, lp=12000, keys="rhodes", crackle=False, ninth=True),
}


def compose(duration, seed, style):
    rng = np.random.default_rng(seed)
    st = STYLES[style]
    mode = rng.choice(["minor", "dorian", "major"], p=[0.45, 0.25, 0.30])
    root_pc = int(rng.integers(0, 12))
    prog = PROGS[mode][rng.integers(len(PROGS[mode]))]
    bpm = float(rng.uniform(*st["bpm"]))
    beat = 60 / bpm
    bar = 4 * beat
    nbars = int(np.ceil((duration + 1.5) / bar))
    total = int((nbars * bar + 3.0) * SR)

    pad = np.zeros((total, 2))
    keys = np.zeros((total, 2))
    bass = np.zeros((total, 2))
    drums = np.zeros((total, 2))
    kick_env = np.zeros(total)

    def s(tsec):
        return int(round(tsec * SR))

    def swung(step16):  # 16th-step -> seconds with swing on off-8ths
        eighth = step16 // 2
        off = step16 % 2
        return eighth * beat / 2 + (off * beat / 2 * (st["swing"] * 2 - 0.5) if off else 0)

    prev = None
    intro_bars = 2
    outro_bars = 2
    # pre-render drum one-shots
    K = kick(s(0.6), 1.0)
    for b in range(nbars):
        t0 = b * bar
        deg = prog[b % len(prog)]
        pcs = chord_pcs(mode, root_pc, deg, st["ninth"] and rng.random() < 0.6)
        v = voice(pcs, prev)
        prev = v
        section_drums = intro_bars <= b < nbars - outro_bars
        busy = (b // 4) % 2 == 1  # alternate 4-bar phrases for variation

        # --- pad: detuned additive saws, slow swell, long release
        n = s(bar + 1.2)
        e = env_adsr(n, 0.6, 1.5, 0.75, 0.7, bar)
        for i, m in enumerate(v):
            f = mtof(m)
            for dc, pan in ((-7, -0.6), (6, 0.6), (0, 0.0)):
                w = additive_saw(f, n, 18, dc, rng.uniform(0, 6.28), bright=0.7)
                place(pad, w * e * 0.045, s(t0), pan)

        # --- keys
        if st["keys"] == "rhodes":
            # comp rhythm: hit on 1, anticipations on "and of 2"/"4"
            hits = [(0, 0.95)] + ([(6, 0.6)] if rng.random() < 0.6 else []) + (
                [(11, 0.7)] if busy else [(10, 0.55)]
            )
            for step, vel in hits:
                tt = t0 + swung(step)
                dur = s(bar * (0.9 if step == 0 else 0.45))
                for j, m in enumerate(v):
                    vv = vel * rng.uniform(0.85, 1.05)
                    sig = rhodes(mtof(m), dur, vv) * env_adsr(dur, 0.002, 9, 1, 0.08, dur / SR - 0.1)
                    place(keys, sig * 0.11, s(tt + j * rng.uniform(0.008, 0.02)), rng.uniform(-0.35, 0.35))
        else:  # pluck arpeggio 16ths
            pattern = [0, 2, 1, 3, 2, 1, 3, 2]
            for step in range(16):
                if not busy and step % 2:
                    continue
                m = v[pattern[step % 8] % len(v)] + 12
                tt = t0 + swung(step)
                sig = pluck(mtof(m), s(0.5), rng.uniform(0.6, 0.9))
                place(keys, sig * 0.09, s(tt), 0.4 * np.sin(step * 0.8))

        # --- bass (root of chord, octave 2)
        if b >= intro_bars - 1 and b < nbars - 1:
            r = v[0] % 12 + 36
            if r < 36:
                r += 12
            bass_hits = [(0, 1.0, 1.6), (7, 0.7, 0.5), (10, 0.8, 0.9)] if style != "house" else [
                (2, 0.9, 0.35), (6, 0.9, 0.35), (10, 0.9, 0.35), (14, 0.9, 0.35)]
            for step, vel, dbeats in bass_hits:
                n = s(dbeats * beat + 0.08)
                t = np.arange(n) / SR
                f = mtof(r + (12 if (style == "house" and step == 14) else 0))
                sig = np.sin(2 * np.pi * f * t) + 0.18 * np.sin(4 * np.pi * f * t)
                sig = np.tanh(sig * 1.4) * env_adsr(n, 0.006, 0.6, 0.6, 0.05, n / SR - 0.06) * vel
                place(bass, sig * 0.32, s(t0 + swung(step)))

        # --- drums
        if section_drums:
            if style == "house":
                kicks = [0, 4, 8, 12]
                snares = [4, 12]
                hats = [2, 6, 10, 14]
            else:
                kicks = [0, 7, 10] if busy else [0, 10]
                snares = [4, 12]
                hats = list(range(0, 16, 2)) + ([5, 13] if busy else [])
            for k in kicks:
                st_ = s(t0 + swung(k))
                place(drums, K * 0.55 * rng.uniform(0.9, 1.0), st_)
                ke = np.exp(-np.arange(s(0.35)) / SR * 9)
                kick_env[st_ : st_ + len(ke)] = np.maximum(kick_env[st_ : st_ + len(ke)], ke[: max(0, total - st_)])
            for k in snares:
                place(drums, snare(s(0.4), 1, rng) * 0.24, s(t0 + swung(k) + rng.uniform(0, 0.012)), 0.08)
            for k in hats:
                vel = 0.55 if k % 4 == 2 else 0.35
                place(drums, hat(s(0.15), vel, rng) * 0.11, s(t0 + swung(k) + rng.uniform(-0.004, 0.006)), 0.3)
            if style == "house" or busy:
                for k in range(1, 16, 2):
                    place(drums, shaker(s(0.12), rng.uniform(0.3, 0.5), rng) * 0.07, s(t0 + swung(k)), -0.35)

    # --- sidechain duck (kick pumps pad/keys/bass)
    duck = 1 - 0.38 * kick_env
    duck_b = 1 - 0.6 * kick_env
    pad *= duck[:, None]
    keys *= (1 - 0.15 * kick_env)[:, None]
    bass *= duck_b[:, None]

    # --- intro filter sweep on pad
    sweep_end = intro_bars * bar
    pad_lp = lowpass(pad, 900)
    w = np.clip(np.arange(total) / SR / max(sweep_end, 0.1), 0, 1)[:, None]
    pad = pad_lp * (1 - w) + pad * w

    music = pad + keys + bass
    ir = reverb_ir(2.6 if style != "house" else 1.6, rng)
    wet = fftconvolve(pad * 0.6 + keys * 0.9 + drums * 0.12, ir, axes=0)[:total] * 0.55
    mix = music + drums + wet

    if st["crackle"]:
        crack = np.zeros((total, 2))
        pops = rng.random(total) < 18 / SR
        crack[pops, 0] = rng.uniform(-1, 1, pops.sum())
        crack[:, 1] = np.roll(crack[:, 0], 23)
        crack = bandpass(crack, 1500, 9000) * 0.25
        hiss = lowpass(rng.standard_normal((total, 2)), 6000) * 0.0025
        mix += crack + hiss

    mix = highpass(mix, 28)
    mix = lowpass(mix, st["lp"])
    # gentle glue: soft clip after normalising
    mix /= np.max(np.abs(mix)) + 1e-9
    mix = np.tanh(mix * 1.15) / np.tanh(1.15)
    # tail fade
    n_end = s(duration + 1.5)
    fade = np.ones(total)
    fade[n_end - s(2.0) : n_end] = np.linspace(1, 0, s(2.0)) ** 2
    fade[n_end:] = 0
    mix = mix * fade[:, None]
    mix = mix[:n_end]
    info = dict(seed=seed, style=style, mode=str(mode), root_pc=root_pc, bpm=round(bpm, 1), bars=nbars, prog=list(map(int, prog)))
    return mix, info


def loudness_normalise(src, dst, target, fade_in):
    meas = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", src, "-af", "ebur128", "-f", "null", "-"],
        capture_output=True, text=True,
    ).stderr
    i_vals = [l.split()[1] for l in meas.splitlines() if l.strip().startswith("I:")]
    cur = float(i_vals[-1])
    gain = target - cur
    af = f"volume={gain:.2f}dB" + (f",afade=t=in:d={fade_in}" if fade_in else "")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", src, "-af", af, "-ar", str(SR), "-c:a", "pcm_s16le", dst], check=True)
    return cur


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--duration", type=float, required=True)
    ap.add_argument("--seed", type=int, required=True)
    ap.add_argument("--style", default="lofi", choices=list(STYLES))
    ap.add_argument("--bed", action="store_true", help="normalise to -31 LUFS music bed")
    a = ap.parse_args()
    mix, info = compose(a.duration, a.seed, a.style)
    with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
        wavfile.write(tmp.name, SR, (mix * 0.89 * 32767).astype(np.int16))
        loudness_normalise(tmp.name, a.out, -31.0 if a.bed else -16.0, 0.6 if a.bed else 0)
    print(json.dumps(info))


if __name__ == "__main__":
    main()
