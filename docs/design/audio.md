# Audio design: sampled piano and sustain

The sampled instrument is implemented in release 10. iPad acceptance and independent sustain remain open. See the [implementation plan](../IMPLEMENTATION-PLAN.md).

Use optional sampled acoustic piano playback with existing synthesis as fallback. Evaluate Salamander Grand Piano, verifying licence, attribution, size, register, velocity layers and iPad performance. Retain existing Web Audio timing where practical; introduce additional libraries only if justified. Cache samples locally (IndexedDB is a candidate), support offline playback after download and recover from failed downloads or eviction. Exclude samples from practice exports. No backend.

Separate note onset, key hold, acoustic release and pedal state. Implement pedal-off and per-chord modes first; per-chord is proposed for broken chords. Released keys continue sounding under pedal until clearance, with natural release at harmony changes. Preserve explicit score holds and carry. Handle repeated pitches, bass decay, rests, loops, voice limits, clipping and transport cancellation. Evaluate per-bar, continuous and authored pedal modes later.

Articulation changes key hold without changing onset timing. Later add velocity, accents, independent hand balance and optional top-note emphasis.

## Implementation and acceptance
1. Compare existing sound on iPad speakers and headphones; evaluate sample candidates.
2. Implement selectable samples, user-gesture audio startup, download progress and fallback. Verify offline relaunch, cache-loss recovery, unchanged timing and backup size.
3. Implement pedal-off/per-chord; verify adjacent harmonies, repeated notes, rests, bass, holds, carry, loops and clean pause/stop/restart.
4. Add articulation and dynamics; demonstrate contrast without timing changes and preserve old content defaults and export round trips.
5. Evaluate further pedal modes and authored expression after listening acceptance.

Open decisions include pedal timing and default levels. The [sampled piano implementation record](sampled-piano-implementation.md#implementation-record) documents the selected pack, licence, cache and memory measurements.

Detailed development task: [Sampled acoustic piano implementation](sampled-piano-implementation.md).
