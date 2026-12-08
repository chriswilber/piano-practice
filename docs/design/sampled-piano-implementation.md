# Sampled acoustic piano implementation

Priority P1. Implemented in Release 10 and revised in Release 74. iPad Safari, installed-app and listening acceptance remain open. Parent: [audio design](audio.md). Preserve [central implementation plan](../IMPLEMENTATION-PLAN.md) priorities.

## Objective and scope
Replace oscillator timbre with optional recordings of an acoustic grand piano, across existing demos. Keep synthesis immediately available, existing score resolution and Web Audio timing, metronome and count-in. No backend, automatic sync or sample data in user backups. Independent pedal modes, authored expression and advanced resonance are later tasks; this task establishes natural key release and voice management.

## Sample selection
Evaluate Salamander Grand Piano as a candidate, not a committed dependency. Verify licence/redistribution/attribution, range, velocity layers, compressed size, decoded memory and iPad sound. A reduced set with nearby-note pitch shifting is acceptable if listening tests support it. Document selection and measured budgets. Avoid unnecessary dependencies.

## Manifest and persistent cache
Use a versioned manifest identifying instrument, source/licence, version, download size, sample IDs, recorded MIDI pitches, velocity layers, URLs and expected size/integrity metadata. Prefer IndexedDB for compressed audio bytes, separate from user data and localStorage. Track partial installations, validate all required samples before marking ready, resume interrupted downloads where practical, remove obsolete versions and support removal/reinstall. Handle quota, failed downloads, decoding errors and browser eviction without touching practice data. Do not guarantee permanent browser storage.

## UI and availability
Global local instrument preference: synthesized piano or acoustic grand. Show install status, download size, progress, cancellation, reinstall/removal and preview. Obtain user agreement before substantial download. Keep synthesis available from first launch; if preferred samples unavailable, notify and fall back without silently changing preference. No network needed during installed playback. Existing content remains compatible.

## Instrument engine
Inspect current code first. Introduce common instrument interface for initialization/readiness, scheduled note onset with pitch/velocity, key release, cancellation and all-voices stop. Adapt synthesis without regression. Use existing Web Audio clock and scheduler; no duplicated musical logic. Sample playback selects appropriate pitch/velocity layer, using nearest suitable recorded pitch when necessary: playbackRate = 2^((targetMidiNote - sampleMidiNote)/12). Avoid excessive transposition. Schedule independent source/gain per voice. Separate onset, key hold, acoustic decay and release envelope. Preserve score holds and carry; handle repeated pitches independently, bound polyphony and avoid clipping. Clear active and scheduled voices on stop/restart/stage or instrument change; preserve transport semantics on pause/resume and tempo change.

## Runtime memory and Safari
Keep compressed bytes persistently, decoded buffers in memory. Prepare required buffers before transport starts, not at note onset. Preload reduced set if measured memory permits; otherwise bounded cache/selective loading. Show preparation state. Initialize/resume audio context from user gesture. Test Safari and installed iPad app, background/resume, offline relaunch, repeated sessions and storage pressure.

## Delivery sequence
1. Inspect existing engine, compare baseline on iPad speakers/headphones, evaluate samples/licence and measure compressed/decoded sizes.
2. Introduce instrument abstraction and regress synthesis.
3. Implement sample selection, scheduled playback, release and voice management.
4. Implement manifest, persistent cache, installation and recovery.
5. Add settings, progress, preview and fallback.
6. Run regression/device/listening acceptance; record evidence and update central plan.

## Acceptance
- Acoustic piano is a worthwhile audible improvement on identical passages through iPad speakers and headphones; notes, chords, arpeggios and registers sound natural; no obvious clicks, clipping or abrupt releases.
- Onsets, subdivisions, chord durations, count-in and metronome unchanged; no missing initial notes or unintended loop gaps.
- Installation progress, cancellation, reload persistence, offline playback, interrupted-download recovery, cache-loss fallback and removal work; sample installation does not increase practice backup size or affect personal data.
- Pause/resume/stop/restart, tempo/stage/instrument changes and repeated sessions work without stale voices or uncontrolled memory growth.
- iPad Safari and installed app work; synthesis and existing lessons, songs, plans and history remain compatible.
- Record sample licence, attribution, actual download and decoded memory sizes, device tests and user listening acceptance. Do not claim tests not performed.

## Release 10 implementation record

| Item | Delivered |
| --- | --- |
| Source | Salamander Grand Piano V3, Alexander Holm. The full instrument has 16 velocity layers. This pack uses the 30 layer-8 recordings from [Jan Forst’s MP3 distribution, v1.0.5](https://www.npmjs.com/package/@audio-samples/piano-mp3-velocity8/v/1.0.5). |
| Licence | [CC BY 3.0 Unported](https://creativecommons.org/licenses/by/3.0/) permits redistribution and adaptation with credit. [Attribution and modifications](../../audio/salamander-v1/ATTRIBUTION.md) are shipped with the pack and credited in the app. |
| Coverage | A0–C8, sampled every minor third. The nearest sample is at most one semitone away inside that range. Existing hand levels and accents affect gain. Pitches over two semitones from the nearest recording use synthesis. |
| Download | 2,405,544 bytes of mono MP3 at 64 kbps and 32 kHz, served from the app origin on demand. Long recorded tails are faded and capped at 12 seconds. |
| Decoded buffers | About 50.1 MiB at 44.1 kHz or 54.5 MiB at 48 kHz for the full mono float32 bank, excluding browser and audio graph overhead. Decoding resamples to the audio context rate. |
| Availability | The service worker caches the small versioned manifest and engine with the app shell. IndexedDB holds verified compressed samples, including partial downloads. The ready marker is written after every sample decodes. Preparation checks the current installation and reuses the decoded bank while it remains valid. |
| Scheduling | Both existing schedulers call the selected instrument with their original Web Audio timestamps, hit end times and levels. Metronome and count-in keep their oscillator path. Samples use independent sources for repeated pitches, a short attack ramp and 160–250 ms key release. Recorded decay is finite. The sampler steals the oldest overlapping voice above 32 voices with a short fade, and its output uses a soft knee to control stacked peaks. |
| Storage and lifecycle | Preference is local to the browser and synthesis is the default. Downloads require confirmation. Stop and transport changes cancel pending onsets, and normal completion allows release tails. Downloads and instrument settings live outside practice data and backups. |

Independent sustain arrived in [Release 73](sustain-pedal.md).

## Release 10 acceptance evidence

- FFmpeg decoded all 30 MP3s. The manifest byte counts and SHA-256 hashes matched the shipped assets.
- Headless Chromium decoded the complete pack at 44.1 kHz into 52,517,320 bytes of mono float32 buffers. Repeated previews reused the decoded bank.
- Chromium passed first-launch synthesis, missing-pack fallback, download cancellation followed by partial reuse, offline relaunch and sample playback, removal, and preservation of the selected instrument across fallback. Full backup exports were byte-for-byte identical before installation, after installation and after removal.
- Chromium passed preview onset and pitch mapping, legacy exercise demo start and stop, and a structured demo with four count-in beats at 60 BPM, a simultaneous first chord, cancellation on pause, and resumption.
- Pending on iPad Safari and the installed app: compare identical passages on speakers and headphones, assess low and high registers and release sound, and exercise background/resume, storage pressure and repeated sessions. Exhaustive loop, tempo-change and cross-version update acceptance also remains open.

## Release 74 · Eight-second sample bank

[Architecture decision](../DECISIONS.md#acoustic-piano-sample-duration-8-december-2026) ·
[Listening comparison](https://chriswilber.github.io/piano-practice/audio/comparison/)

The 30 decoded source files in Jan Forst's v1.0.5 distribution run 3.881–24.999 seconds. This is the same source distribution used for Release 10. The previous app bank has 19 recordings at twelve seconds, two between eight and twelve seconds and nine below eight seconds. The new bank caps the 21 longer recordings at eight seconds and reuses all nine shorter recordings byte-for-byte. A0–C8 remains covered at at most one semitone of pitch shift. The single velocity layer, mono 32 kHz/64 kbps MP3 format, and instrument gain are unchanged.

For the 21 longer notes, decode the source to 32 kHz mono signed 16-bit PCM. Apply the FFmpeg filter `atrim=end=8,afade=t=out:st=7:d=1:curve=hsin` and encode with `libmp3lame -b:a 64k`. Use decoded PCM duration to exclude encoder padding when checking the cap. The new manifest records the byte count and SHA-256 digest for each shipped asset.

| Measure | Previous bank | Revised bank |
| --- | ---: | ---: |
| Full sample download | 2,405,544 bytes | 1,746,888 bytes |
| Download with all nine reusable samples cached | — | 1,361,724 bytes |
| Decoded mono float32 buffers at 44.1 kHz | 52,517,320 bytes | 37,973,308 bytes |
| Decoded mono float32 buffers at 48 kHz | 57,161,716 bytes | 41,331,496 bytes |
| Offline Chromium preparation at 44.1 kHz | 462 ms | 323 ms |
| Offline Chromium preparation at 48 kHz | 404 ms | 351 ms |

Preparation figures are representative single readings from headless Chromium with a fresh audio context and samples already in IndexedDB. They include storage reads, hash validation and decoding. The memory figures count PCM payload only. Network download times and iPad preparation times depend on the device and connection.

Settings offers a confirmed, resumable update. The ready v1 pack continues to play online or offline during partial installs. Version 2 becomes ready only after every asset passes integrity validation and decoding. The same IndexedDB transaction publishes readiness and removes the superseded cache. Practice data, instrument selection, and volume settings are outside the cache migration.

The browser regression verifies a seeded v1 installation offline, a failed download and offline fallback, resumption with reuse of nine samples, v2 offline playback, and v1 cache removal. The instrument audio tests cover dry notes, repeated voices, pedal damping, resumed tails, mixer levels and synthesis fallback. Both manifests passed file hash and coverage checks. In the A/B render, the opening chord measured −26.8 dBFS RMS in both versions over the first second. Its revised tail faded out around eight seconds. Both comparison clips receive the same 6 dB gain for listening.

Physical acceptance remains open. On iPad, use the A/B page with speakers and headphones. Check the long decay first, then listen for damping of the previous harmony during the legato changes. Try the updated pack in an authored lesson with the pedal down across a barline and an explicit pedal lift.
