# Musical guidance and technique navigation

Agreed 6 December 2026, following physical iPad feedback on the Technique edition of Life Before. Presentation refinement; reuse existing resolved musical events, chart, assistance settings, technique library and transport. No schema or musical arrangement changes intended.

## Beat guidance

Retain Beat, Left hand and Right hand columns. Remove redundant chord labels beneath beat numbers (the chart already identifies harmony). Translate internal rhythm symbols into actual resolved note names: B means bass internally, not pitch B; L/M/H refer to voicing positions. Keep these symbols in rhythm authoring, not practice guidance.

Retain compact voicing reference at the start of a chord or when voicing changes, e.g. G₃ B D, with octave subscripts sufficient to identify register unambiguously. Beneath it show actual playing sequence, e.g. (BD) G. Parentheses mean simultaneous notes. Show G₂ for the LH bass strike and a dash for no new strike; do not imply release if a note remains held. Preserve existing active-note highlighting and timing cues, mapped to resolved notes. Handle slash bass, custom voicings, transposition, accidentals, octave crossings, rests and repeated notes correctly. Use explicit octave labels wherever compact notation would be ambiguous.

## Complex beat detail

Use compact duration-proportional horizontal note spans for complex figures and techniques, with aligned lanes for overlapping notes. A held note spans its actual duration; do not duplicate it as repeated strikes. Use musical subdivision labels (4 e & a for four semiquavers on beat 4 in 4/4), not decimal beat numbers. Support other subdivisions and metres without misleading labels. Keep ordinary rhythms compact; do not turn every beat into a piano roll. Derive all guidance from the same resolved events used for audio, including clipped/continuing notes across beat boundaries. Optional fingering is a circled number distinct from octave subscript, never inferred when absent. Preserve existing assistance controls; do not add duplicates.

### Reference wireframe (G major, bar 1)

![Agreed graphical beat guidance reference](musical-guidance-wireframe.svg)

Use this graphical reference for visual hierarchy, relative column widths, note duration spans and fingering circles. It is a static reference, not a working UI; adapt dimensions responsively.

```text
Beat   Left hand    Right hand
1      G₂           G₃ B D
                    (BD) G
2      –            (BD) G
3      –            (BD) G
4      –            Sus2 fill [link]
                    ┌───────────────────────┐
                    │       D₄ ⑤            │
                    └───────────────────────┘
                    ┌─────┬─────┬─────┬─────┐
                    │ A ② │ B ③ │ A ② │ G ① │
                    └─────┴─────┴─────┴─────┘
                       4     e     &     a
```

D4 held for 96 ticks, A3 B3 A3 G3 each 24 ticks at offsets 288,312,336,360 from bar start. Fingers 5 and 2,3,2,1 respectively. This is an illustrative rendering of existing authored content, not a new arrangement.

## Technique navigation

Revised 6 December 2026 by the [contextual technique navigation decision](../DECISIONS.md#contextual-technique-navigation--challenge-and-decision-6-december-2026), recorded at commit 197d7df2373592f4556de2d6b1df748029609c54. This supersedes contextual Demonstrate/Practise actions within the reference.

Use technique hint (Sus2 fill) as a compact link in both chart and beat guidance, resolving by stable technique ID to the full named resource (Sus2 semiquaver fill). Fall back to name if hint absent. Do not link inferred legacy figure labels to unrelated resources. Reuse existing technique reference UI, explanation and purpose. Opening reference while running pauses playback. Provide explicit Return to passage; preserve original session, selected passage, stage, position, tempo, musical choices, assistance settings and statistics, without automatic resume.

**Contextual practice:** return to the existing workspace and use its bar selection, looping and Demo/Play controls to demonstrate or practise the technique in its musical context. Existing transport and accounting rules apply unchanged.

**Independent learning:** leave the original session through existing session safeguards and start the dedicated technique lesson through the normal library/planner workflow. No automatic return to the original session is required. Standalone technique library actions remain available.

No nested practice sessions, additional transport, duplicate controls or special accounting. No engine, schema or storage changes envisaged. Ensure touch targets, keyboard access and compact iPad layout.

## Acceptance

- Import corrected Technique edition and verify bar 1 matches wireframe; G₂ not B, no repeated chord label, (BD) G not (MH) L.
- Verify beat 4 held D and four moving notes, proportional widths, correct finger labels and subdivision counts; compare resolved events and audio.
- Verify transposition, slash bass, custom voicing, octave crossings, rests, repeated notes, sustained notes across beats, legacy figures, other metres and absent fingering.
- Verify assistance toggles and active note highlighting without transport reset or statistics changes.
- Open technique from chart and beat guidance while stopped, paused and running; verify full name and correct ID, running playback pauses, and Return to passage preserves session, passage, position, settings and statistics without automatic resume. Reference viewing must not count as playing.
- After returning, use existing bar selection, looping and Demo/Play to practise the contextual fill; verify normal transport and accounting, including existing partial-stage completion rules.
- Leave the original session using existing safeguards and start the dedicated technique lesson through normal library/planner navigation. Verify existing save/discard/resume/cancel behaviour where applicable; no nested session or automatic return is expected. Verify no duplicate controls or special accounting.
- Test narrow screens, iPad touch, existing lessons, demo/play and editor preview regression. Record automated/browser evidence separately from physical device acceptance.

Inspect existing code first, estimate PTUs and reuse existing functionality. No content migration or schema change requested. Release 29 is broadly aligned according to the recorded decision; acceptance remains outstanding. Nested practice infrastructure is explicitly out of scope.
