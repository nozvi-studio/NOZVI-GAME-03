"""AUD-R19 how loud a sound is to the ear and on a phone speaker (the numbers in docs/sound/SOUND-METHOD.md).

Usage, from the repo root: python tools/audio/loudness.py [file.wav ...]     (no file: every game sound)
Needs numpy and scipy, 16-bit WAV at 48 kHz. Compare the numbers with each other only: they are not LUFS.
"""
import glob
import sys

import numpy as np
from scipy.signal import butter, sosfilt

from bakeMarble import OUT, RATE, read

WINDOW_SEC = 0.2


def ear(y):
    """The loudest 200 ms in dB; what lies above 1.7 kHz counts more, as it does for the ear."""
    y = np.pad(y, (0, max(0, int(WINDOW_SEC * RATE) - len(y))))
    y = sosfilt(butter(2, 60, 'highpass', fs=RATE, output='sos'), y)
    y = y + 0.585 * sosfilt(butter(1, 1700, 'highpass', fs=RATE, output='sos'), y)
    n = int(WINDOW_SEC * RATE)
    power = np.cumsum(np.r_[0, y ** 2])
    return 10 * np.log10(((power[n:] - power[:-n]) / n).max() + 1e-12)


def phone(y):
    """The same without the lows that a small speaker cannot play."""
    return ear(sosfilt(butter(4, 450, 'highpass', fs=RATE, output='sos'), y))


if __name__ == '__main__':
    for path in sys.argv[1:] or sorted(glob.glob(OUT + '*.wav')):
        sound = read(path).mean(1)
        print(f'{path.replace(chr(92), "/").split("/")[-1]:24} {len(sound) / RATE:5.2f} s   ear {ear(sound):6.1f}   phone {phone(sound):6.1f}')
