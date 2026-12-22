"""Prepare a raw SFX take for the game: cut, mix to mono, fade, level the peak. Standard library only.

Usage: python tools/audio/prepSfx.py IN.wav OUT.wav --start 0.10 --end 0.46 [--fade 0.04] [--peak -4]
Input: 16-bit PCM WAV. Times are seconds in the raw take. Prep rules: docs/sound/README.md.
"""
import argparse
import array
import wave

ATTACK_SEC = 0.002  # just enough to avoid a click at the cut


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument('src')
    p.add_argument('dst')
    p.add_argument('--start', type=float, required=True)
    p.add_argument('--end', type=float, required=True)
    p.add_argument('--fade', type=float, default=0.04)
    p.add_argument('--peak', type=float, default=-4.0)
    a = p.parse_args()
    with wave.open(a.src, 'rb') as w:
        if w.getsampwidth() != 2:
            raise SystemExit('16-bit PCM only')
        rate, ch = w.getframerate(), w.getnchannels()
        raw = array.array('h', w.readframes(w.getnframes()))
    mono = [sum(raw[i:i + ch]) / ch for i in range(0, len(raw), ch)][round(a.start * rate):round(a.end * rate)]
    top = max((abs(s) for s in mono), default=0)
    if top == 0:
        raise SystemExit('the cut is silent')
    gain = 32767 * 10 ** (a.peak / 20) / top
    n, attack, fade = len(mono), max(1, round(ATTACK_SEC * rate)), max(1, round(a.fade * rate))
    out = array.array('h', (round(s * gain * min(1, i / attack, (n - 1 - i) / fade)) for i, s in enumerate(mono)))
    with wave.open(a.dst, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(out.tobytes())
    print(f'{a.dst}: {n / rate:.2f} s, gain x{gain:.2f}')


if __name__ == '__main__':
    main()
