# Chord chart and practice screen redesign

## Current presentation — Release 43

The [action-oriented guidance and lesson assistance requirements](musical-guidance-and-technique-navigation.md) supersede conflicting historical notation below. Show actual pitches, group simultaneous attacks, dash for no new strike, meaningful complex timing only. Random recall is an explicit exception to the earlier no-inversion-label rule. Lesson-local assistance defaults do not alter global preferences. Use [unified transport](musical-preview-and-transport.md). Physical acceptance remains open.


Agreed design from 5 December 2026. Release 11 implementation and browser results are recorded in [Chord chart and practice guidance](chord-chart.md). Physical iPad acceptance remains open. Development estimate: 5.2 PTUs (informal).

## Purpose
Teach independent performance using conventional chord charts with hints, not a new score notation. Musical model remains authoritative; playback uses the resolved score; hints are derived presentation with creator editorial overrides.

## Chart
Use prominent chord symbols separated by vertical bar lines, not tiles. Four bars per line by default, creator-configurable phrase breaks. Multiple chords positioned by duration, conventional repeat/end notation where supported. Smaller hints below relevant chord/beat; bar lines stop above hints. Existing colours, stationary chart where possible, subtle current bar/chord highlighting. Render in editor and practice from the model, not separate chart text.

## Hints
Generate candidates automatically for significant deviations from established accompaniment: octave pairs (D₂D₃), register drop (DD ↓8), passing bass (F♯ on 4), suspended fills (Sus2 fill, Sus4 on 3), subdivision changes (16ths), significant voicing/register changes and timed figures. Avoid repetitive hints. Creator can show/suppress individually, edit wording, restore generated wording, add custom hints and preview. Persist overrides against stable musical event identities; regenerate on edits, preserve applicable decisions and flag stale overrides. Generated pitch hints transpose; flag custom/edited pitch text for review. Relative hints should not leave a restart location ambiguous: absolute register available in guidance. Hints never affect sound. Generate intelligently, curate selectively, display sparingly.

## Current bar guidance
Below chart, retain play-along beat indicator and next chord. Show entire current bar, not disappearing instructions at mid-bar chord changes. LH on left, RH on right; align rhythm groups to common beat positions, highlight active chord/beat/group. Include all applicable voicings and rhythms for multi-chord bars. Optional creator notes on technique, expression and fingering. When stopped select any bar to inspect and restart from it (fresh count-in). Preserve timing and transport semantics.
Display notes ascending. For ordinary close-position RH triads use octave subscript on harmonic root only, normal weight: G₃ B D / B D G₄ / D G₄ B. Root position in sequence communicates inversion; no inversion labels or redundant rhythm names in practice view, retain in editor. Explicit octave numbers for rootless or nonstandard voicings where needed; LH octave pairs D₂ D₃. Existing rhythm grammar only: (MH) L (MH) L, L M H M, LMHM LMHM LMHM LMHM (display grouping; stored tokens follow parser), (BO) – – –. Show subdivisions and changes in correct temporal positions. Detailed rhythm belongs in guidance, concise reminders in chart.

## Display and duration
Three modes: chart + play-along + guidance; chart + play-along; chart only. Hints independently hideable. Persist preferences locally. Round displayed estimates to nearest five seconds, e.g. ~1 min 15 sec; internal timing unchanged.

## Reference lesson and verification
Life Before – Level 5 Expressive Practice is a standalone editable working arrangement, not a verified transcription. Reference second pass of supplied tutorial; eight bars plus closing G, 4/4, G major, 55 practice/65 target BPM, two repetitions, one count-in bar. Chord chart: G | Em | Am D7 | G G/B | Em | A | D | D7, closing G. Explore suspended fills, passing bass, flowing inversions, octave bass and octave drop D to D7, quaver/semiquaver changes. Exact voicings, registers and timings remain provisional; do not treat mockups as ground truth. Import standalone JSON, compare with tutorial, correct using lesson editor, verify chart/guidance follow edits. Manual JSON editing needed for ordinary corrections is an authoring gap. Local Chromium import and playback checks are recorded in the [acceptance evidence](chord-chart.md#acceptance-evidence). Do not replace existing lessons.

## Acceptance
Existing lessons render without reconstruction; multi-chord alignment and repeat notation accurate; current chord/bar/beat/group correct; hint generation, suppression, edits, custom hints and reset work and survive reload/export/import; transpose generated hints and flag stale overrides; whole-bar two-hand guidance aligned; root-only octave notation unambiguous with exceptions; bar inspection/restart and count-in correct; independent visibility preferences persist; duration formatting rounded; iPad portrait/landscape usable; existing audio, timing, progression and backwards compatibility preserved. Check same-key LH/RH overlap in existing Life Before Level 2 (G3 shown in both hands); verify intended arrangement rather than silently change it. Review source before extensions; optional fields and existing browser storage/content exchange retained. Record implementation decisions and tests in central plan.
