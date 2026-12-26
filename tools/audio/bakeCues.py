"""AUD-R19 build the four cues run won, skill unlocked, start of a run, refused (owner's picks by ear, 2026-12-26).

Usage, from the repo root: python tools/audio/bakeCues.py
Needs numpy and scipy. Every layer comes from an approved take; times are in ms, levels in dB of the layer's peak.
"""
import numpy as np

from bakeMarble import OUT, RATE, cut, fade_out, read, save, shift, soft_limit, soft_thump

TAKES = 'docs/sound/sound-effects/'
UNLOCK_WAIT = 600  # level up or biome plays in the same moment (as in the checkpoint cue)
# levelled by ear for the phone speaker, soft limit
DRIVE = {'victory': 1.01904, 'unlock': 0.91761, 'ui-go': 0.5503, 'nope': 0.82878}
G5, A5, C6, D6, E6 = 79, 81, 84, 86, 88

KALIMBA = cut('resultsNote-kalimba', 0.09, 2.6, -5, fade=0.5)
VIBRAPHONE = cut('resultsNote-vibraphone', 0.1, 2.2, -5, fade=0.5)
UKULELE = cut('ukuleleChord', 0.09, 1.9, -5, fade=0.3)
CORK = cut('marbleFly', 0, 0.16, -5)
CLICK = read(TAKES + 'ui-click.wav').mean(1)[int(0.02 * RATE):]
BLOCK = read(TAKES + 'gameplay/Woodblock.wav').mean(1)[int(0.115 * RATE):int(0.33 * RATE)]
THUMP = soft_thump()


def held(y, ms):
    return fade_out(y[:int(ms * RATE / 1000)], min(0.25, min(ms, len(y) * 1000 / RATE) / 2500))


def kalimba(midi, ms):
    return held(shift(KALIMBA, midi - 69.04), ms)


def vibraphone(midi, ms):
    return held(shift(VIBRAPHONE, midi - 71.1), ms)


def strum(semitones, ms):
    """The take is a G major chord: 5 = C, -2 = F, -7 = low C."""
    return held(shift(UKULELE, semitones - 0.15), ms)


def swell(y, ms):
    y = held(y, ms)
    return y[::-1] * np.linspace(0, 1, len(y)) ** 2  # backwards it grows into the next beat


def build(length_ms, layers):
    y = np.zeros(int(length_ms * RATE / 1000))
    for sound, at, db in layers:
        i = int(at * RATE / 1000)
        sound = sound[:len(y) - i]
        y[i:i + len(sound)] += sound / np.abs(sound).max() * 10 ** (db / 20)
    return fade_out(y, 0.03 if length_ms < 600 else 0.3)


def victory():
    """A little party: strums F, G, C with corks, the kalimba dances on top."""
    layers = [(THUMP, 0, -4)]
    for at, chord, tune in ((0, -2, (A5, C6)), (375, 0, (G5, D6))):
        layers += [(strum(chord, 330), at, -2), (strum(chord, 170), at + 188, -7), (CORK, at + 188, -7)]
        layers += [(kalimba(midi, 190), at + i * 188, -4 + i) for i, midi in enumerate(tune)]
    layers += [(kalimba(D6, 150), 655, -5), (swell(strum(5, 1900), 330), 420, -9), (THUMP, 750, -3)]
    layers += [(strum(5, 1700), 750, 0), (strum(-7, 1600), 756, -4), (kalimba(E6, 700), 750, -2), (kalimba(C6, 1500), 750, -3)]
    layers += [(kalimba(midi, 700), 1125 + i * 94, -7 + i) for i, midi in enumerate((G5, C6, E6))]
    return build(2500, layers + [(CORK, 1312, -10)])


def unlock():
    """A lock opens (click, clack), then ta-daa."""
    w = UNLOCK_WAIT
    return build(w + 1100, [
        (CLICK, w - 60, -5), (shift(CORK, 3), w + 40, -2), (kalimba(G5, 200), w + 130, -4), (vibraphone(G5, 200), w + 130, -8),
        (THUMP, w + 260, -6), (kalimba(C6, 800), w + 260, 0), (strum(5, 750), w + 260, -3), (vibraphone(C6, 800), w + 260, -7)])


def start():
    """One happy strum."""
    return build(520, [(CLICK, 0, -6), (THUMP, 0, -6), (strum(0, 480), 6, 0), (kalimba(G5, 420), 45, -5)])


def refused():
    """A knock on a closed door."""
    return build(300, [(shift(BLOCK, 7), 0, -3), (shift(BLOCK, 3), 100, 0), (shift(CORK, -9), 100, -8)])


if __name__ == '__main__':
    for name, cue in (('victory', victory), ('unlock', unlock), ('ui-go', start), ('nope', refused)):
        save(f'{OUT}{name}.wav', soft_limit(cue(), DRIVE[name]))
