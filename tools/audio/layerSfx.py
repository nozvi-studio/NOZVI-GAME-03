"""Layer prepared SFX into one file, each at its own offset and peak. Standard library only.

Usage: python tools/audio/layerSfx.py OUT.wav FILE.wav@OFFSET_SEC@PEAK_DB [FILE.wav@OFFSET_SEC@PEAK_DB ...]
Input: 16-bit mono PCM WAV, one sample rate. Trim and fade raw takes with prepSfx.py first.
"""
import array
import sys
import wave


def load(path: str) -> tuple[int, array.array]:
    with wave.open(path, 'rb') as w:
        if w.getsampwidth() != 2 or w.getnchannels() != 1:
            raise SystemExit(f'{path}: 16-bit mono PCM only')
        return w.getframerate(), array.array('h', w.readframes(w.getnframes()))


def main() -> None:
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    mix: list[float] = []
    rate = 0
    for spec in sys.argv[2:]:
        path, offset, peak = spec.rsplit('@', 2)
        r, raw = load(path)
        if rate and r != rate:
            raise SystemExit(f'{path}: {r} Hz, expected {rate} Hz')
        rate = r
        top = max((abs(s) for s in raw), default=0)
        if top == 0:
            raise SystemExit(f'{path}: silent')
        start, gain = round(float(offset) * rate), 32767 * 10 ** (float(peak) / 20) / top
        mix.extend([0.0] * (start + len(raw) - len(mix)))
        for i, s in enumerate(raw):
            mix[start + i] += s * gain
    if max(abs(s) for s in mix) > 32767:
        raise SystemExit('the mix clips: lower the peaks')
    with wave.open(sys.argv[1], 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(array.array('h', (round(s) for s in mix)).tobytes())
    print(f'{sys.argv[1]}: {len(mix) / rate:.2f} s')


if __name__ == '__main__':
    main()
