# Audio design: sampled piano and sustain

The sampled instrument arrived in Release 10. Explicit sustain arrived in Release 73. Physical iPad listening acceptance remains open.

Use optional sampled acoustic piano playback with existing synthesis as fallback. Evaluate Salamander Grand Piano, verifying licence, attribution, size, register, velocity layers and iPad performance. Retain existing Web Audio timing where practical; introduce additional libraries only if justified. Cache samples locally (IndexedDB is a candidate), support offline playback after download and recover from failed downloads or eviction. Exclude samples from practice exports. No backend.

The [sustain decision](../DECISIONS.md#sustain-pedal-architecture-8-december-2026) separates note onset, key hold, acoustic release and pedal state. See the [sustain release record](sustain-pedal.md) for authoring, event ordering and transport behaviour.

Articulation changes key hold without changing onset timing. Later add velocity, accents, independent hand balance and optional top-note emphasis.

## Implementation and acceptance
1. Compare existing sound on iPad speakers and headphones; evaluate sample candidates.
2. Implement selectable samples, user-gesture audio startup, download progress and fallback. Verify offline relaunch, cache-loss recovery, unchanged timing and backup size.
3. Verify authored pedal actions with adjacent harmonies, rests, held notes, loops and transport cancellation.
4. Add articulation and dynamics; demonstrate contrast without timing changes and preserve old content defaults and export round trips.

The [sampled piano implementation record](sampled-piano-implementation.md#implementation-record) documents the selected pack, licence, cache and memory measurements.

Detailed development task: [Sampled acoustic piano implementation](sampled-piano-implementation.md).
