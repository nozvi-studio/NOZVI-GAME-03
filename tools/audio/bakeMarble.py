"""AUD-R16 rebuild the marble machine and Results sounds from the owner's raw takes (approved by ear 2026-12-26).

Usage, from the repo root: python tools/audio/bakeMarble.py [music-loop.wav]
Needs numpy and scipy. With a path it also cuts the loop of the machine music, from the lossless WAV;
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
BANNER_DRIVE, COINS_IN_DRIVE = 0.765, 0.429  # levelled by ear, just under the total
EGG_DRIVE, EGG_CEILING = 0.8985, 0.84  # as loud to the ear as the total, soft limit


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


def egg_pocket():
    """The rarest pocket, a small jackpot (owner: version 6, 2026-12-26): knock on the egg, three kalimba notes up in the
    tempo of the music, an open chord (F# with a G#: the egg still has to open), then the creature inside turns over."""
    kalimba = cut('resultsNote-kalimba', 0.09, 2.2, -5, fade=0.4)
    chord = fade_out(shift(cut('ukuleleChord', 0.09, 1.7, -5, fade=0.3), -1.15)[:int(0.9 * RATE)], 0.35)
    cork, glass = cut('marbleFly', 0, 0.16, -5), cut('marblePeg', 0, 0.09, -5, low_pass=7000)
    inside = read(RAW + 'marbleEgg-knock_v1.wav').mean(1)  # synthesized with sfx-skill, layers in the .json beside it
    knock, creature = fade_out(inside[:int(0.16 * RATE)], 0.03), inside[int(0.165 * RATE):]
    t = np.arange(int(0.2 * RATE)) / RATE
    thump = np.sin(2 * np.pi * np.cumsum(130 + 230 * np.exp(-t / 0.03)) / RATE) * np.exp(-t / 0.055)
    n = int(0.4 * RATE)
    swell = fade_out(chord[:n], 0.35)[::-1] * np.linspace(0, 1, n) ** 2  # the chord backwards grows into the arrival

    def note(midi, sec):
        return fade_out(shift(kalimba, midi - 69.04)[:int(sec * RATE)], min(0.12, sec / 2.5))

    arrival = 4 * SIXTEENTH_SEC
    layers = [(knock, 0, -1), (cork, 0.004, -3), (thump, 0.002, -4), (glass, 0, -8), (swell, arrival - 0.4, -9)]
    for i, midi in enumerate((66, 70, 73)):  # F#4 A#4 C#5, each with its octave
        layers += [(note(midi, 0.26), (i + 1) * SIXTEENTH_SEC, -6 + i), (note(midi + 12, 0.2), (i + 1) * SIXTEENTH_SEC, -13 + i)]
    layers += [(chord, arrival, -1), (note(78, 0.8), arrival, -2), (note(80, 0.8), arrival + 0.012, -4),
               (thump, arrival, -9), (creature, arrival + 0.23, -11)]
    y = np.zeros(int(1.45 * RATE))
    for sound, at, db in layers:  # every layer at its own peak level
        i = int(at * RATE)
        sound = sound[:len(y) - i]
        y[i:i + len(sound)] += sound / np.abs(sound).max() * 10 ** (db / 20)
    y = fade_out(y, 0.25)
    return EGG_CEILING * np.tanh(y / np.abs(y).max() * EGG_DRIVE / EGG_CEILING)


def soft_limit(y, drive):
    return EGG_CEILING * np.tanh(y / np.abs(y).max() * drive / EGG_CEILING)


def layered(length_sec, layers):
    """Every layer (sound, at, db) at its own peak level."""
    y = np.zeros(int(length_sec * RATE))
    for sound, at, db in layers:
        i = int(at * RATE)
        sound = sound[:len(y) - i]
        y[i:i + len(sound)] += sound / np.abs(sound).max() * 10 ** (db / 20)
    return y


def one_coin(semitones, sec):
    return fade_out(shift(cut('marbleCoin', 0, 0.62, -9, fade=0.1), semitones - 1.04)[:int(sec * RATE)], sec / 1.6)


COIN_STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]  # F# G# A# C# D# and on: the notes of the machine music


def banner_open():
    """The total banner opens: a pop at once, then coins are counted, faster and higher, until the chord of the total
    at 0.69 s, when the number seems to stand still (it slows down: the last steps are not seen)."""
    chord = shift(cut('ukuleleChord', 0.09, 1.7, -5, fade=0.3), -1.15)
    cork = cut('marbleFly', 0, 0.16, -5)
    t = np.arange(int(0.2 * RATE)) / RATE
    thump = np.sin(2 * np.pi * np.cumsum(130 + 230 * np.exp(-t / 0.03)) / RATE) * np.exp(-t / 0.055)
    n = int(0.4 * RATE)
    swell = fade_out(chord[:n], 0.16)[::-1] * np.linspace(0, 1, n) ** 2
    layers = [(cork, 0, 0), (thump, 0, -4), (fade_out(chord[:int(0.3 * RATE)], 0.12), 0.006, -4), (swell, 0.29, -8)]
    at, gap = 0.17, 0.058
    for i, step in enumerate(COIN_STEPS):
        layers.append((one_coin(step - 12, 0.09), at, -8 + i * 0.5))
        at, gap = at + gap, gap * 0.96
    return soft_limit(fade_out(layered(0.8, layers), 0.08), BANNER_DRIVE)


def coins_in():
    """Eight coins run to the counter (total banner, duplicate skin): starts `coinsInLeadMs` (0.25 s) before the first
    one lands, then one every 60 ms, each a step higher; the last one rings."""
    kalimba = cut('resultsNote-kalimba', 0.09, 2.2, -5, fade=0.4)
    layers = [(one_coin(-12 + i % 3, 0.06), i * 0.036, -13 + i * 0.6) for i in range(7)]  # they set off
    for i in range(8):
        layers.append((one_coin(COIN_STEPS[i] - 12, 0.12 if i < 7 else 0.42), 0.25 + 0.06 * i, -6 + i * 0.8))
    layers.append((fade_out(shift(kalimba, 90 - 69.04)[:int(0.42 * RATE)], 0.12), 0.67, -7))
    return soft_limit(fade_out(layered(1.1, layers), 0.08), COINS_IN_DRIVE)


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
    save(OUT + 'marble-egg.wav', egg_pocket())
    save(OUT + 'marble-banner.wav', banner_open())
    save(OUT + 'marble-coins-in.wav', coins_in())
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
