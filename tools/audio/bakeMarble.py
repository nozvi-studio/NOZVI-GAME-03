"""AUD-R16 rebuild the marble machine and Results sounds from the owner's raw takes (approved by ear 2026-12-26).

Usage, from the repo root: python tools/audio/bakeMarble.py [music-loop.wav]
Needs numpy and scipy. With a path it also cuts the loop of the machine music, from the lossless WAV that is kept out of git;
encode that file with tools/audio/encodeM4a.ps1 into public/audio/music/marble.m4a.
"""
import sys
import wave

import numpy as np
from scipy.signal import butter, resample, sosfiltfilt

RAW = 'docs/sound/sound-effects/marble/'
OUT = 'public/audio/sfx/'
MUSIC = 'docs/sound/music/marble/Plush Prize Chase.wav'
RATE = 48000
LOOP_SEC = (10.403, 50.409)  # 18 bars at 108 BPM
LOOP_FADE_SEC = 0.03
SIXTEENTH_SEC = 60 / 108 / 4  # the machine phrase runs in the tempo of its music


def read(path):
    with wave.open(path, 'rb') as w:
        assert w.getsampwidth() == 2 and w.getframerate() == RATE, path
        return np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, w.getnchannels()) / 32768


def save(path, y):
    y = y if y.ndim == 2 else y[:, None]
    assert np.abs(y).max() < 1, f'{path} clips'
    with wave.open(path, 'wb') as w:
        w.setnchannels(y.shape[1])
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(np.round(y * 32767).astype('<i2').tobytes())
    print(f'{path}: {len(y) / RATE:.2f} s, peak {20 * np.log10(np.abs(y).max()):.1f} dB')


def cut(name, start, end, peak_db, high_pass=None, low_pass=None, fade=0.02):
    y = read(f'{RAW}{name}_v1.wav').mean(1)[int(start * RATE):int(end * RATE)]
    for hz, kind in ((high_pass, 'high'), (low_pass, 'low')):
        if hz:
            y = sosfiltfilt(butter(2, hz, kind, fs=RATE, output='sos'), y)
    y = y * 10 ** (peak_db / 20) / np.abs(y).max()
    return fade_out(y, fade)


def fade_out(y, sec):
    n = int(sec * RATE)
    y = y.copy()
    y[-n:] *= np.linspace(1, 0, n)
    return y


def shift(y, semitones):
    return resample(y, int(len(y) / 2 ** (semitones / 12)))


def mix(length_sec, parts):
    y = np.zeros(int(length_sec * RATE))
    for sound, at, db in parts:
        i = int(at * RATE)
        sound = sound[:len(y) - i]
        y[i:i + len(sound)] += sound * 10 ** (db / 20)
    return fade_out(y, 0.1)


def music_loop(path):
    x = read(MUSIC)
    a, b = (int(t * RATE) for t in LOOP_SEC)
    n = int(LOOP_FADE_SEC * RATE)
    y = x[a:b].copy()
    t = np.linspace(0, np.pi / 2, n)[:, None]
    y[:n] = x[b:b + n] * np.cos(t) + y[:n] * np.sin(t)  # the end runs on under the start
    save(path, y)


def main():
    save(OUT + 'marble-launch.wav', cut('marbleLaunch', 0, 0.24, -6, high_pass=110))
    save(OUT + 'marble-peg.wav', cut('marblePeg', 0, 0.09, -13, low_pass=7000))  # up to 16 a second: quiet
    save(OUT + 'marble-bumper.wav', cut('marbleBumper', 0.115, 0.36, -8, low_pass=9000))
    save(OUT + 'marble-coin.wav', shift(cut('marbleCoin', 0, 0.62, -9, fade=0.1), -1.04))
    save(OUT + 'marble-fly.wav', cut('marbleFly', 0, 0.16, -8))
    save(OUT + 'marble-star.wav', shift(cut('marbleStar', 0, 0.5, -12, fade=0.35), -2.4))

    kalimba = cut('resultsNote-kalimba', 0.09, 2.2, -5, fade=0.4)
    chord = shift(cut('ukuleleChord', 0.09, 1.7, -5, fade=0.3), -1.15)
    short = [fade_out(shift(kalimba, st)[:RATE // 2], 0.1) for st in (-3.04, 0.96, 3.96)]
    save(OUT + 'marble-total.wav', mix(2.2, [
        *((note, i * SIXTEENTH_SEC, -6 + i * 1.5) for i, note in enumerate(short)),
        (shift(kalimba, 8.96), 3 * SIXTEENTH_SEC, -2), (chord, 3 * SIXTEENTH_SEC, -3)]))

    vibraphone = cut('resultsNote-vibraphone', 0.1, 1.6, -5, fade=0.4)
    save(OUT + 'new-best.wav', mix(1.6, [
        (shift(vibraphone, st), i * 0.15, -6 + i * 1.5) for i, st in enumerate((-4.15, 0.85, 2.85, 7.85))]))
    if len(sys.argv) > 1:
        music_loop(sys.argv[1])


if __name__ == '__main__':
    main()
