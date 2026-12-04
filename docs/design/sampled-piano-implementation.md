# Sampled acoustic piano implementation

Priority P1. Agreed direction; sample selection and device acceptance outstanding. Parent: [audio design](audio.md). Preserve [central implementation plan](../IMPLEMENTATION-PLAN.md) priorities.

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

Open choices: sample pack, sample density, velocity layers, encoding, cache implementation details, memory budget, release envelope and gain defaults. Full pedal modelling remains a separate task.
