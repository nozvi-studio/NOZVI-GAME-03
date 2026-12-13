"""Synthesize an original UI squeeze and release with no audio input."""

import argparse
import math
import random
import struct
import wave
from pathlib import Path


SAMPLE_RATE = 48_000
CLIP_DURATION = 0.12
SQUEEZE_DURATION = 0.029
RELEASE_DECAY = 0.017
RELEASE_AIR = 0.16


def synthesize_pop() -> bytes:
    random_source = random.Random(48)
    body_phase = 0.0
    squeeze_phase = 0.0
    low_air = 0.0
    high_air = 0.0
    samples = []

    for frame in range(round(CLIP_DURATION * SAMPLE_RATE)):
        time = frame / SAMPLE_RATE
        noise = random_source.uniform(-1.0, 1.0)
        low_air += 0.075 * (noise - low_air)
        high_air += 0.29 * (noise - high_air)
        breath = high_air - low_air

        pressure = min(time / SQUEEZE_DURATION, 1.0)
        release_age = max(time - SQUEEZE_DURATION, 0.0)
        squeeze_envelope = math.sin(math.pi * pressure) * pressure**0.55
        squeeze_phase += math.tau * (270.0 + 105.0 * pressure) / SAMPLE_RATE
        squeeze = 0.065 * squeeze_envelope * (math.sin(squeeze_phase) + 1.4 * breath)

        rise = 1.0 - math.exp(-release_age / 0.005)
        decay = math.exp(-((release_age / RELEASE_DECAY) ** 1.45))
        lift = (1.0 - math.exp(-release_age / 0.004)) * math.exp(-release_age / 0.019)
        body_phase += math.tau * (440.0 + 315.0 * lift) / SAMPLE_RATE
        resonance = (
            0.75 * math.sin(body_phase)
            + 0.22 * math.sin(body_phase * 0.79 + 0.45)
            + 0.17 * math.sin(body_phase * 1.31 + 0.2)
        )
        flick = RELEASE_AIR * breath * math.exp(-release_age / 0.010)
        samples.append(squeeze + rise * decay * (resonance + flick))

    peak_scale = 32767 * 10 ** (-4 / 20) / max(map(abs, samples))
    return b"".join(struct.pack("<h", round(sample * peak_scale)) for sample in samples)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "output",
        nargs="?",
        type=Path,
        default=Path(__file__).with_name("ui-pop-synth-v2.wav"),
        help="Destination WAV path. An existing file is preserved.",
    )
    args = parser.parse_args()
    with args.output.open("xb") as destination:
        with wave.open(destination, "wb") as wav:
            wav.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
            wav.writeframes(synthesize_pop())
    print(args.output)


if __name__ == "__main__":
    main()
