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

Use technique hint (Sus2 fill) as a compact link in both chart and beat guidance, resolving by stable technique ID to the full named resource (Sus2 semiquaver fill). Fall back to name if hint absent. Do not link inferred legacy figure labels to unrelated resources. Reuse existing technique reference UI, explanation, purpose, Demonstrate and Practise technique actions. Provide explicit Return to passage. Preserve original session, selected passage, stage, position, tempo, musical choices, assistance settings and statistics. Opening reference while running should safely pause playback; returning must not auto-resume. Audition/independent practice must not overwrite original session or count as original stage completion; reuse existing session safeguards and accounting, identify any gaps before implementing. No second transport or duplicate technique library. Ensure touch targets, keyboard access and compact iPad layout.

## Acceptance

- Import corrected Technique edition and verify bar 1 matches wireframe; G₂ not B, no repeated chord label, (BD) G not (MH) L.
- Verify beat 4 held D and four moving notes, proportional widths, correct finger labels and subdivision counts; compare resolved events and audio.
- Verify transposition, slash bass, custom voicing, octave crossings, rests, repeated notes, sustained notes across beats, legacy figures, other metres and absent fingering.
- Verify assistance toggles and active note highlighting without transport reset or statistics changes.
- Open technique from chart and beat guidance, verify full name and correct ID; demonstrate, return and verify original session state. Test independent practice and return without loss or double counting.
- Test narrow screens, iPad touch, existing lessons, demo/play and editor preview regression. Record automated/browser evidence separately from physical device acceptance.

Inspect existing code first, estimate PTUs and reuse existing functionality. No content migration or schema change requested. If contextual independent practice requires substantial new session infrastructure, flag it and deliver core guidance/reference navigation first.
