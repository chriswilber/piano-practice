# Sampled acoustic piano implementation

Priority P1. Implemented in app release 10. iPad Safari, installed-app and listening acceptance remain open. Parent: [audio design](audio.md). Preserve [central implementation plan](../IMPLEMENTATION-PLAN.md) priorities.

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

## Implementation record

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

Full pedal modelling remains a separate task.

## Acceptance evidence

- FFmpeg decoded all 30 MP3s. The manifest byte counts and SHA-256 hashes matched the shipped assets.
- Headless Chromium decoded the complete pack at 44.1 kHz into 52,517,320 bytes of mono float32 buffers. Repeated previews reused the decoded bank.
- Chromium passed first-launch synthesis, missing-pack fallback, download cancellation followed by partial reuse, offline relaunch and sample playback, removal, and preservation of the selected instrument across fallback. Full backup exports were byte-for-byte identical before installation, after installation and after removal.
- Chromium passed preview onset and pitch mapping, legacy exercise demo start and stop, and a structured demo with four count-in beats at 60 BPM, a simultaneous first chord, cancellation on pause, and resumption.
- Pending on iPad Safari and the installed app: compare identical passages on speakers and headphones, assess low and high registers and release sound, and exercise background/resume, storage pressure and repeated sessions. Exhaustive loop, tempo-change and cross-version update acceptance also remains open.
