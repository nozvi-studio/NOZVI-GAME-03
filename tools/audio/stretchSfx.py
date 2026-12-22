"""Make a prepared SFX slower or faster without changing its pitch (overlap-add with best-match search). Standard library only.

Usage: python tools/audio/stretchSfx.py IN.wav OUT.wav FACTOR   (1.25 = 25 % longer)
Input: 16-bit mono PCM WAV from prepSfx.py.
"""
import array
import math
import sys
import wave

FRAME_SEC, SEARCH_SEC, STEP = 0.04, 0.01, 4  # window, search range around each source position, search / compare stride


def main() -> None:
    src, dst, factor = sys.argv[1], sys.argv[2], float(sys.argv[3])
    with wave.open(src, 'rb') as w:
        if w.getsampwidth() != 2 or w.getnchannels() != 1:
            raise SystemExit('16-bit mono PCM only')
        rate, x = w.getframerate(), array.array('h', w.readframes(w.getnframes()))
    size = round(FRAME_SEC * rate) // 2 * 2
    hop, reach = size // 2, round(SEARCH_SEC * rate)
    total = round(len(x) * factor)
    x = x + array.array('h', bytes(2 * (size * 2 + reach)))  # room for the last windows
    win = [0.5 - 0.5 * math.cos(2 * math.pi * i / size) for i in range(size)]
    out, at = [0.0] * (total + size), 0
    for i in range(hop):  # full level on the very first half window: keep the attack
        out[i] = x[i] * (1 - win[i])
    pos = 0
    while at < total:
        for i in range(size):
            out[at + i] += x[pos + i] * win[i]
        at += hop
        want, ideal = pos + hop, round(at / factor)
        best, score = ideal, -math.inf
        for c in range(max(0, ideal - reach), min(len(x) - size, ideal + reach) + 1, STEP):
            s = sum(x[want + i] * x[c + i] for i in range(0, hop, STEP)) if want + hop <= len(x) else 0
            if s > score:
                best, score = c, s
        pos = best
    with wave.open(dst, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(array.array('h', (max(-32767, min(32767, round(v))) for v in out[:total])).tobytes())
    print(f'{dst}: {total / rate:.2f} s')


if __name__ == '__main__':
    main()
