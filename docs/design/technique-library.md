# Technique library and progressive practice assistance

## Current guidance refinement — Release 43

The [current musical guidance design](musical-guidance-and-technique-navigation.md) supersedes conflicting guidance below: action-oriented notation, fingering in technique reference only, ordinary holds implicit, complex timing only when helpful. Contextual reference pauses the shared transport and returns without auto-resume; contextual audition uses the existing workspace, not nested sessions. Lesson-local assistance defaults may hide hints and notes initially. Physical acceptance open.


Agreed design direction, 6 December 2026. Extend the existing app; do not replace the musical engine, chart, transport or practice planner.

## Resources and workflow
A Technique is a reusable learning resource: stable ID, name, category (decoration, accompaniment, transition etc.), explanation of what it is, how to play, why it works, applicability, source reference, optional fingering and a playable example/associated lesson. Provide a dedicated Technique library with search, view, Demonstrate, Practise and Add to practice plan; administrative actions in overflow. Reuse lesson practice and contextual selection/navigation. Capture tutorial-derived techniques through content JSON import/export, including dependencies, validation, conflict preview, archive and backup compatibility. No automatic migration of existing figures into named techniques.

## Musical behaviour
A decoration application references a technique, hand, chord-relative onset and duration. Resolve into existing timed add/replace figures, with relative pitches anchored to harmony rather than lowest voicing note. Explicitly define supported chord qualities, register/voicing applicability and transposition; reject incompatible applications clearly. Preserve underlying rhythm outside the replacement window and other hand throughout. Independent note durations and overlapping notes must work. Current music.js resolveFigures accepts separate overlapping figures; timedHits filters underlying pattern hits by replacement overlap. Verify boundary behaviour and audible note release; do not introduce a second scheduler. Keep legacy literal figures supported. Optional finger numbers 1–5 per note and hand, with authored alternatives where transposition changes ergonomics; do not infer fingering silently.

## Practice guidance
Reuse chord chart and bar/beat guidance. Chart retains harmony and adds compact named decoration hint (e.g. Fill · beat 4). Selected/current beat shows exact resolved pitches, subdivisions, simultaneous notes, holds and optional finger numbers for each hand. Derive guidance from the same resolved events as audio, not independently authored text. Selecting hint opens technique reference and allows audition/loop of passage using existing workspace; preserve active practice position/statistics when returning. Technique practice uses associated lesson, normal planner and history. Support progressive assistance: chord chart and technique hints, note detail, optional fingering, existing visual timing and metronome. Reuse existing settings, allow easy reduction/restoration without changing musical arrangement or interrupting transport (metronome is a separate audio setting). Do not add redundant controls. Follow existing compact UI and navigation conventions.

## Initial technique and acceptance fixture
Sus2 semiquaver fill, RH, major root-position example: on beat 4 of G, hold D4 (finger 5) for 96 ticks while A3 B3 A3 G3 (suggested fingers 2 3 2 1) sound for 24 ticks each. Relative intervals 7 held, moving 2 4 2 0; replace RH only. Underlying quaver seesaw (MH) L repeated four times per 4/4 bar. The fifth anchors harmony, second adds tension, third restores major colour, root resolves. Provide isolated practice and contextual example in an original generic progression; verify G, C, F and applicable transpositions. Fingering is suggested, not mandatory. Source: user-supplied tutorial explanation, Life Before level 5. 

## Acceptance and scope
1. Create/import a technique, demonstrate and practise its example, add associated lesson to plan; verify dependency round trip and safe archive/delete.
2. Apply fill to a chord, verify exact onsets 288/312/336/360 and held fifth ends at 384 without retrigger, no RH seesaw in beat 4, unchanged LH and beats 1–3. Test transpose, incompatible voicing, boundary, pause/seek/loop and demo/play.
3. Verify chart hint and beat detail agree with audio, optional fingers, simultaneous notes and holds; toggle guidance while running without resetting position or stats.
4. Verify contextual reference return, existing lessons/imports/backups, offline operation and history snapshots. Test narrow screens and physical iPad separately.
5. Inspect existing implementation first, estimate PTUs and identify gaps before coding; prefer incremental delivery. Record automated/browser evidence and outstanding physical acceptance in implementation plan. No claim that the full tutorial arrangement is verified.
