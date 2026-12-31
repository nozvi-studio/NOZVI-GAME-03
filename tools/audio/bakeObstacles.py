"""AUD-R21 AUD-R22 build the sounds of the timed obstacles (owner's picks by ear, 2026-12-31: bomb 2, storm 1, hedge 1,
gate 2, spikes 1, coconut 1).

Usage, from the repo root: python tools/audio/bakeObstacles.py
Needs numpy and scipy. Every layer comes from an approved take, but the soft blob and the puff of the blast, which are
synthesized. Times are in seconds, levels in dB of the layer's peak.
"""
import numpy as np
from scipy.signal import butter, sosfiltfilt

from bakeCues import BLOCK, CLICK, CORK, THUMP
from bakeMarble import OUT, RATE, cut, fade_out, layered, read, save, shift, soft_limit

PEG = cut('marblePeg', 0, 0.09, -5, low_pass=7000)
CRACK = read('docs/sound/sound-effects/skins/eggCrack_v1.wav').mean(1)[int(0.295 * RATE):int(0.4 * RATE)]
NOISE_SEED, NOISE_SKIP = 7, 21600  # the noise of the approved version starts here
# levelled by ear and phone (loudness.py), soft limit
DRIVE = {'bomb-tick-3': 0.49228, 'bomb-tick-2': 0.59349, 'bomb-tick-1': 0.659, 'bomb-blast': 0.94561,
         'storm-warn': 0.3808, 'storm-close': 0.98022, 'hedge-warn': 0.263, 'hedge-up': 0.3941,
         'gate-shut': 0.42635, 'spike-up': 0.57484, 'coconut-roll': 0.48337}


def blob(start_hz, end_hz, sec):
    """A round soft pop: the pitch slides down; the overtones let a phone play it."""
    t = np.arange(int(sec * RATE)) / RATE
    turn = 2 * np.pi * np.cumsum(end_hz + (start_hz - end_hz) * np.exp(-t / (sec / 4))) / RATE
    y = np.sin(turn) + 0.35 * np.sin(2 * turn) + 0.12 * np.sin(3 * turn)
    return fade_out(y * np.minimum(1, t / 0.004) * np.exp(-t / (sec / 3.2)), 0.02)


def puff(sec):
    noise = np.random.default_rng(NOISE_SEED).standard_normal(NOISE_SKIP + int(sec * RATE))[NOISE_SKIP:]
    y = sosfiltfilt(butter(2, (500, 2600), 'band', fs=RATE, output='sos'), noise)
    t = np.arange(len(y)) / RATE
    return fade_out(y * np.minimum(1, t / 0.003) * np.exp(-t / (sec / 4)), 0.03)


def build(sec, layers):
    return fade_out(layered(sec, layers), min(0.06, sec / 4))


def bomb_tick(count, gap, sec):
    """One second of a toy clock: tick, tock, more of them in every second."""
    layers = []
    for i in range(count):
        layers += [(shift(PEG, -7 if i % 2 else -3), i * gap, -2), (shift(CLICK, 5 if i % 2 else 9), i * gap, 0)]
    return build(sec, layers)


def bomb_blast():
    """A balloon pops."""
    return build(0.45, [(CORK, 0, 0), (shift(CORK, -12), 0.003, 0), (CRACK, 0, -4), (blob(900, 420, 0.22), 0.01, -5), (puff(0.3), 0, -7)])


def storm_warn():
    """Knocks run round the board for the 2 s of the warning, faster and louder."""
    layers, at, gap, i, last = [], 0.0, 0.26, 0, 1.86
    while at < last:
        step = (0, 3, 5, 3)[i % 4]
        layers += [(shift(BLOCK, 7 + step), at, -13 + 13 * at / last), (shift(CORK, step), at, -17 + 13 * at / last)]
        at += gap
        gap = max(0.075, gap * 0.88)
        i += 1
    return build(2.0, layers)


def storm_close():
    return build(0.5, [(THUMP, 0, -7), (shift(BLOCK, 7), 0, 0), (shift(BLOCK, 12), 0.035, -1), (shift(CORK, -5), 0, -1), (shift(CORK, 0), 0.05, -3)])


def hedge_warn():
    """Two soft pops, twice."""
    return build(1.7, [(shift(CORK, step), at + wait, db) for at, db in ((0, -4), (1.3, -1)) for wait, step in ((0, -5), (0.15, -2))])


def hedge_up():
    """Six blocks jump up, one after the other."""
    return build(0.5, [(THUMP, 0, -6)] + [(shift(CORK, step), i * 0.042, -4 + i * 0.8) for i, step in enumerate((-8, -5, -1, 2, 4, 7))])


def gate_shut():
    """A lock snaps shut."""
    return build(0.2, [(shift(CLICK, 3), 0, -2), (shift(CORK, 3), 0.05, 0), (shift(PEG, -9), 0.05, -6)])


def spike_up():
    return build(0.18, [(shift(CORK, 5), 0, 0), (shift(PEG, -4), 0.02, -6)])


def coconut_roll():
    """It rolls over wood, one knock for each cell of its way (90 ms), and goes away."""
    layers = []
    for i in range(13):
        layers += [(shift(BLOCK, 5 + (0, 2, 1, 3)[i % 4]), i * 0.088, -1 - i * 0.85), (shift(CORK, -9), i * 0.088, -9 - i * 0.85)]
    return build(1.3, layers)


CUES = {
    'bomb-tick-3': lambda: bomb_tick(2, 0.5, 0.7), 'bomb-tick-2': lambda: bomb_tick(3, 0.333, 0.86), 'bomb-tick-1': lambda: bomb_tick(5, 0.2, 0.95),
    'bomb-blast': bomb_blast, 'storm-warn': storm_warn, 'storm-close': storm_close, 'hedge-warn': hedge_warn, 'hedge-up': hedge_up,
    'gate-shut': gate_shut, 'spike-up': spike_up, 'coconut-roll': coconut_roll,
}

if __name__ == '__main__':
    for name, cue in CUES.items():
        save(f'{OUT}{name}.wav', soft_limit(cue(), DRIVE[name]))
