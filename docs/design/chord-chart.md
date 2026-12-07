# Chord chart and practice guidance

## Current presentation — Release 43

Historical Release 11 implementation evidence below is not current acceptance. [Action-oriented guidance](musical-guidance-and-technique-navigation.md) supersedes internal rhythm tokens, blanket octave labels and ordinary continuation symbols. Random inversion recall explicitly labels requested inversion and starts chart-only with hints off; lesson-local assistance changes do not alter global preferences. [Unified transport](musical-preview-and-transport.md) supersedes independent demo controls.


Implemented in release 11. The score resolver and Web Audio transport remain the authority for musical content and timing.

## Musical display

- The practice chart covers one complete cycle of the current stage, including any chosen section or chord range. The editor previews the complete selected variation. Chords are positioned by ticks, including chords held over a bar line. Partial final bars retain their unused space.
- The chart has four bar slots per line by default. An authored break can end a phrase earlier or extend the line to up to eight bars. Authors can add starting and ending repeat signs and numbered ending brackets. These marks describe the chart. Playback follows the already-authored sequence and stage repeats. Bar-aligned excerpts inherit applicable source layout. Mid-bar excerpts start a fresh bar grid and omit source-bar markings.
- The practice chart stays mounted while playback moves its highlights. Current bar guidance shows every chord and both hands in rows aligned to beat and harmony boundaries. It uses the existing pattern tokens, actual timing and the same hold and replacement decisions as playback. Timed figures show the exact pitches. Chord and section instructions appear below the bar as playing notes.
- A close-position triad has an octave subscript on the harmonic root alone. Other voicings and timed figures use octaves on each pitch. Left-hand octave pairs retain both octaves. Player settings offer chart with beat indicator and guidance, chart with beat indicator, and chart alone. Hint visibility is independent. These display preferences stay with the browser.
- Select a bar with a tap, click, Enter or Space while stopped. **Start**, **Play demo**, and **Restart from selected bar** use that selection. Starts and explicit bar restarts use the stage count-in. A demo from a later bar rearticulates pitches still held when the count-in ends. **Resume** continues the paused transport. **Repeat stage** starts from the beginning.
- Estimate labels round to five seconds. Exact durations and time recorded in history continue to use the existing calculations.

## Authoring and compatibility

Optional variation `chart` metadata holds phrasing and repeat marks. Optional chord-local `chartHints` entries hold suppression, edited wording or custom notes and their offsets. A chord carries its decisions when reordered. Generated rules have IDs within the chord, and timed figures receive optional stable IDs when edited. The editor matches existing figures by musical content first and then by their position within the chord where the match is unambiguous. An edited hint whose event disappears remains available for review in the editor.

Hints are generated from octave bass entrances, register shifts, suspension changes, accompaniment changes and timed figures. Ordinary close-position inversion changes stay in the detailed guidance. A custom hint or edited wording records the musical basis and preview key. Changed musical evidence or a different key flags that wording for review. Automatically generated pitch names come from the current resolved key.

The optional fields round-trip through the existing lesson JSON and full backup paths. The app still reads content versions 1, 2 and 3. Structured lessons and songs get their charts automatically. Written lessons and older exercise timers retain their existing presentation. The chart and its CSS are cached with the browser-only app shell.

## Acceptance evidence

- Chromium verified proportional split bars, live bar and chord highlights, fixed guidance through a split bar, compact pitch formatting, and estimates rounded to five seconds.
- Chromium verified phrasing and repeat marks, editing, suppression, restoration, custom hints, review flags after note or key edits, and authoring settings after save, reload, export and import into a fresh browser.
- Chromium verified keyboard selection, restart count-in and held-note rearticulation, display preferences after reload, both iPad-sized orientations (820 × 1180 and 1180 × 820), and an offline editor reload.
- The attached private *Life Before* Level 5 expressive practice file imported locally. An unsaved chord edit regenerated its chart in the editor. Its nine bars and four timed figures rendered in the chart and guidance. Its complete resolved note-hit list matched release 10 exactly. Chromium also verified acoustic sample scheduling and pause for that stage. An original fixture covered transposition because the attached lesson declares one permitted key.
- Physical iPad Safari and installed-app acceptance, including touch readability and listening, remains open. Level 2 hand overlap and the tutorial transcription are still to be checked against their source material.
