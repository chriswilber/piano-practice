# Musical content and authoring

Status: agreed design baseline; existing implementation plan reports source paths present, device acceptance outstanding.

Lessons include structured exercises, songs and unstructured timed exercises. Author name, objectives, instructions, success criteria, key/allowed keys, metre/beat unit, tempo, count-in, voicing variants, permitted/default rhythms and practice prescription. Provide graphical authoring, editing, duplication and preview. External learning references are a proposed optional field.

Chord events independently define harmony, prescribed bass (default root), RH inversion/custom pitches and register, and explicit duration. Support major/minor/diminished/augmented/dominant seventh/major seventh/minor seventh, sharps/flats and applicable inversions. G/B does not prescribe RH inversion; G/A is valid; D7 may use RH F# A C over LH D. Transpose harmony, bass and authored pitches together; never silently optimize voicings. Durations can span bars or fractions of beats; standalone rhythmic slashes in charts are not a universal grammar. Full chart parsing is deferred.

Named variants are complete authored voicing sequences, not blanket inversions. Example smooth C–Am–F–G: C E G / C E A / C F A / B D G. Planner selects a variant; player may offer permitted alternatives without mutating content.

Reusable rhythm definitions specify hand, metre, subdivision, length, events, compatibility, accents and instructions. RH L/M/H address ordered pitches; parentheses mean simultaneous, dash hold, dot rest. Use numbered positions internally for larger voicings. Examples: (LMH) – – –; quaver L M H M L M H M; crotchet (MH) L (MH) L; 3/4 L (MH) (MH); 6/8 L M H M H M. LH B is prescribed bass, R harmonic root, F fifth above root, O octave above bass. Respect prescribed bass by default. Display pattern name and notation, optionally resolved pitches.

Songs share the model, with named sections, ranges, variable durations, authored rhythms and learning arrangements. Resolve per hand chord > section > stage > lesson; deliberate block simplification may override. Restart phase by default, allow continuation and explicit compatible carry. Subdivision changes do not alter tempo. Reusable repeated sections and transition practice are desired; verify current support before treating them as implemented. Full score editing and independent melodic voices are deferred.

Acceptance: exercise slash/non-chord bass, rootless voicing, transposition, uneven durations, section/chord overrides, block mode, rhythm phase and carry, and section/range selection. Verify authoring and display against actual source before identifying gaps. See [implementation plan](../IMPLEMENTATION-PLAN.md).
