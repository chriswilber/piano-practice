# Musical guidance and technique navigation

## Held-note onset correction (7 December 2026)

Render each resolved attack once at its actual onset. Independently held notes overlapping other same-hand attacks use one labelled onset and an aligned continuation lane without repeated pitch labels; continuation ends at actual release. Ordinary sustained notes need no continuation marks. Genuine restrikes retain fresh labels even at same pitch; do not deduplicate by pitch alone. At a selected passage or bar boundary distinguish an already-held pitch from a new authored attack; playback rearticulation for seeking is not a new authored onset. Use actual hit identity/timing, not per-beat clipped fragments, and preserve simultaneous groups, active highlighting, compact layout and subdivision alignment. Imagine C bar: one C2 onset, four C3 offbeat attacks; F bar one F2 onset and three C3 offbeat attacks, including final bar. Sus2 held fifth plus four moving semiquavers remains legible. No change to resolved hits or audio for this defect. Main chart uses independent harmonic segments; all symbols visible regardless of assistance. See [musical model](musical-model.md). Acceptance open.


## Current action-oriented guidance and assistance — Release 43

Release 40 (83b993768343) refines the notation below: communicate required pianist actions, not internal event lifetimes. Notes continue unless otherwise indicated; dash means no new strike, repeated strikes show the pitch again, simultaneous attacks are grouped. Suppress ordinary continuation arrows and redundant subdivision labels; use proportional timing and held-note lanes only when they clarify genuinely overlapping complex figures. The existing sus2 wireframe remains the complex-figure baseline, not a requirement for ordinary beats.

Initial assistance is a configurable lesson default. Structured random inversion recall shows shuffled chord/inversion prompts, chart only and hints hidden initially; guidance and Demo remain available on demand. Changes in that lesson must not modify global display preferences. Acceptance: D3 on beats 1 and 3, dashes on 2 and 4; held fifth with four moving semiquavers; passing bass, simultaneous strikes, repeated pitches and mixed metres; recall prompts reveal no pitches initially, can reveal assistance and demonstrate, and leave global preferences unchanged. Implementation references: f970dced1767, 5ef9b336b82a, c86a2ad190d8, 83b993768343. Physical acceptance open.


Agreed 6 December 2026, following physical iPad feedback on the Technique edition of Life Before. Presentation refinement; reuse existing resolved musical events, chart, assistance settings, technique library and transport. No schema or musical arrangement changes intended.

## Beat guidance

Retain Beat, Left hand and Right hand columns. Remove redundant chord labels beneath beat numbers (the chart already identifies harmony). Translate internal rhythm symbols into actual resolved note names: B means bass internally, not pitch B; L/M/H refer to voicing positions. Keep these symbols in rhythm authoring, not practice guidance.

Retain compact voicing reference beneath the Right hand heading, e.g. G₃ B D, for the opening voicing of the displayed bar. Show a changed voicing at the relevant beat if it changes mid-bar. Show actual playing sequences, e.g. (BD) G. Parentheses mean simultaneous notes. Show G₂ for LH bass strike and a dash for no new strike, not necessarily release. Preserve active-note highlighting and timing cues. Handle slash bass, custom voicings, transposition, accidentals, octave crossings, rests and repeated notes. Explicit octave labels only where the hand-position reference and compact notation cannot identify register unambiguously.

## Complex beat detail — compact notation refinement (7 December 2026)

Supersedes the earlier full-width boxed duration lanes and fingering circles in practice guidance. Physical iPad feedback confirms the corrected graphical rendering but finds it visually disproportionate.

Use the same font family, size and weight for every playable note in both hands and ordinary/complex beats. No button-like boxes, backgrounds or borders around individual complex notes (existing active-note highlighting remains). Keep spacing comparable to ordinary note sequences; do not stretch figures across the column. Use compact aligned text lanes for overlapping events, with a horizontal continuation line and arrow for a sustained note where needed to clarify duration. Align note onsets and continuation endpoints with actual resolved timing; do not imply a repeated strike or a pedal instruction. The technique reference explains physical fingering and holding; no fingering numbers in bar guidance, even if authored. Retain fingering information in the technique reference.

Use smaller, secondary subdivision labels aligned below moving notes where needed, e.g. 4 e & a on beat 4. Derive labels and alignment from actual resolved timing; do not assume every beat has four or three subdivisions. Use unambiguous compact notation for other authored figures and metres. Preserve resolved pitches, durations, rests, cross-beat continuation and active highlighting. No changes to audio, pedal behaviour or musical content.

### Reference wireframe (G major, bar 1)

![Agreed compact graphical beat guidance reference](musical-guidance-wireframe.svg)

The SVG is the visual acceptance baseline for compactness, identical playable-note typography, voicing placement, aligned note lanes and information icon. Adapt responsively without stretching the figure.

```text
Beat   Left hand    Right hand
                    G₃ B D
1      G₂           (BD) G
2      –            (BD) G
3      –            (BD) G
4      –            D────→
                    A B A G    Sus2 fill ⓘ
                    4 e & a
```

D4 held for 96 ticks, A3 B3 A3 G3 each 24 ticks at offsets 288,312,336,360 from bar start. No octave suffix on D or moving notes in this unambiguous context. Fingers 5 and 2,3,2,1 remain in technique reference. Existing arrangement unchanged.

## Technique navigation

Revised 6 December 2026 by the [contextual technique navigation decision](../DECISIONS.md#contextual-technique-navigation--challenge-and-decision-6-december-2026), recorded at commit 197d7df2373592f4556de2d6b1df748029609c54. This supersedes contextual Demonstrate/Practise actions within the reference.

Use technique hint (Sus2 fill) as a compact link in both chart and beat guidance, resolving by stable technique ID to the full named resource (Sus2 semiquaver fill). Use a circled information i icon instead of the diagonal arrow in both chart and beat guidance; the entire hint and icon form one accessible tap target opening the existing reference dialog. Keep the hint beside the compact figure where space permits, wrapping if necessary. No duplicate inline reference. Fall back to name if hint absent. Do not link inferred legacy figure labels to unrelated resources. Reuse existing technique reference UI, explanation and purpose. Opening reference while running pauses playback. Provide explicit Return to passage; preserve original session, selected passage, stage, position, tempo, musical choices, assistance settings and statistics, without automatic resume.

**Contextual practice:** return to the existing workspace and use its bar selection, looping and Demo/Play controls to demonstrate or practise the technique in its musical context. Existing transport and accounting rules apply unchanged.

**Independent learning:** leave the original session through existing session safeguards and start the dedicated technique lesson through the normal library/planner workflow. No automatic return to the original session is required. Standalone technique library actions remain available.

No nested practice sessions, additional transport, duplicate controls or special accounting. No engine, schema or storage changes envisaged. Ensure touch targets, keyboard access and compact iPad layout.

## Acceptance

- Import corrected Technique edition and verify bar 1 matches wireframe; G₂ not B, no repeated chord label, (BD) G not (MH) L; voicing beneath RH heading, with mid-bar changes indicated at the relevant beat.
- Verify beat 4 compact D continuation arrow above A B A G, aligned subdivisions, same note font size and weight as ordinary beats, compact spacing, no boxes or fingering in guidance, and no unnecessary octave suffix. Compare resolved events and audio; verify fingering remains in technique reference.
- Verify transposition, slash bass, custom voicing, octave crossings, rests, repeated notes, sustained notes across beats, legacy figures, other metres and absent fingering.
- Verify assistance toggles and active note highlighting without transport reset or statistics changes.
- Open technique from chart and beat guidance while stopped, paused and running; verify circled i and whole-hint tap target, no duplicate inline reference, full name and correct ID, running playback pauses, and Return to passage preserves session, passage, position, settings and statistics without automatic resume. Reference viewing must not count as playing.
- After returning, use existing bar selection, looping and Demo/Play to practise the contextual fill; verify normal transport and accounting, including existing partial-stage completion rules.
- Leave the original session using existing safeguards and start the dedicated technique lesson through normal library/planner navigation. Verify existing save/discard/resume/cancel behaviour where applicable; no nested session or automatic return is expected. Verify no duplicate controls or special accounting.
- Test narrow screens, iPad touch, existing lessons, demo/play and editor preview regression. Record automated/browser evidence separately from physical device acceptance.

Inspect existing code first, estimate PTUs and reuse existing functionality. No content migration or schema change requested. Release 29 is broadly aligned according to the recorded decision; acceptance remains outstanding. Nested practice infrastructure is explicitly out of scope.
