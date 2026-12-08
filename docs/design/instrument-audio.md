# Instrument audio and volume

## Signal path

Both instrument voices use their existing envelopes and velocity mappings. Synth
voices feed a fixed gain of 0.40 and sample voices feed a fixed gain of 1.70. The
synth path also handles missing packs and out-of-range sample pitches. The two
inputs sum into a shared piano soft limiter, followed by the piano volume gain.
The limiter is linear through 0.70 amplitude and bends smoothly toward 0.84.
This replaces the former sample-only waveshaper and reserves headroom for an
accented click at full volume (0.14). It uses no look-ahead. Extreme stacks can
still activate the nonlinear part of the curve.

The metronome and count-in share a separate gain. Both gains follow the same
device-local settings shown in Settings and Playback settings. Defaults are
100% piano and 65% metronome. An 8 ms time constant smooths live changes,
including transitions to and from zero. The scheduler continues to submit notes
and clicks at mute so unmuting needs no restart. The preferences are independent
of lesson, session and recording data.

Settings shows a description for the currently selected instrument and a
separate status for the acoustic sample pack. The manifest supplies the pack
size. Installed samples and their readiness marker stay in IndexedDB when
switching instruments.

## Calibration measurements

The Chromium test renders the production signal paths at 48 kHz. It compares
ungated K-weighted RMS in dBFS over equal 3.5 s windows, using the same notes,
onsets, durations and typical accented playback levels for both instruments.
Unity instrument gains initially differed by 11–15 dB in the four musical
passages. The fixed trims bring the differences within 2.1 dB across those
passages while leaving the normal peaks below the soft knee.

| Passage | Synth weighted dBFS | Grand weighted dBFS | Synth sample peak dBFS | Grand sample peak dBFS |
| --- | ---: | ---: | ---: | ---: |
| Single notes, A1 to C6 | −34.99 | −34.08 | −25.70 | −19.59 |
| Full chords | −28.36 | −27.80 | −14.63 | −11.07 |
| Broken chords | −30.50 | −29.11 | −18.65 | −15.82 |
| Sustained accompaniment | −26.54 | −28.63 | −13.52 | −12.76 |
| 32 overlapping notes with accented click | −23.65 | −23.72 | −7.87 | −5.20 |
| Extreme stack of 32 identical notes with accented click | −11.20 | −12.46 | −0.46 | −1.14 |

These are digital measurements. The sustained passage favours the synth and
the grand has stronger transients in these examples. Perceived balance, tone
and audible artefacts still need a listening check on iPad.

## Verification

- **Automated** — 12 Node tests and the technique resolver fixture passed.
  Offline Web Audio renders verify the calibrated balance, sample peaks,
  independent mute, and linear piano volume scaling.
- **Chromium** — settings show the selected instrument and correct pack status.
  A real sample download survives switching to synth, restarting and going
  offline. Offline grand rendering succeeds. Missing samples trigger synthesis.
  The lesson builder regression adjusts both sliders during playback and
  observes continued transport and preserved practice data. A rhythm preview
  reads the same slider values and schedules notes. A fake microphone
  verifies recording through volume changes, pause, continue and stop, including
  a scheduled count-in with the regular metronome disabled.
- **Physical iPad pending** — listen to equivalent material on both instruments,
  including loud chords and overlapping notes. Check slider sweeps and mute for
  audible clicks, and confirm offline sound and microphone recording on-device.
