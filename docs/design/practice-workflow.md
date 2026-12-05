# Practice planning, playback and review

Status: agreed design baseline; existing implementation plan reports source paths present, device acceptance outstanding.

Planner prescribes a subset of lesson choices: key, variant, section/range, RH/LH rhythm, arrangement, tempo, count-in, repetitions or time, retries, instructions and success criteria. Provide defaults, quick addition, reordering and duplication. Introduce one new challenge at a time; available variants are not prescribed variants. Player overrides must not alter source lesson or original prescription.

Estimate from the same score used for playback. Include musical time, prescribed configurations, repetitions, count-ins, retries, preparation, transitions, reset and reflection. Illustrative defaults: 20s preparation, 15s configuration change, 10s retry reset, 30s reflection, one extra attempt. Four bars 4/4 at 60 crotchets/min = 16s; four bars 6/8 at 60 dotted crotchets/min = 8s. Three configurations, four cycles per attempt, two attempts, one-bar count-in and these overheads total 518s (9-minute allocation). These are planning assumptions, not measured performance. Prefer repetitions for structured work and timed practice for free exercises; finish phrases rather than cut off mid-cycle.

Player is iPad-friendly: current/upcoming chord, actual notes and voicing, rhythm name/notation and changes, beat/bar, duration, tempo and progress; start/pause/resume/restart, stage navigation, demo and metronome. Count-in zero/one/two bars; proposed defaults one in 4/4, 3/4, 6/8 and two in 2/4. First chord visible, audible/visual accents; fresh count-in on start/restart/new stage or tempo restart, not uninterrupted loops. Shared timing engine for cues, audio and metronome. RH/LH/both/metronome-only demo.

History records date, plan/stage, estimated and actual duration, settings, tempo, repetitions/retries, completion, self-assessment, notes and optional takes. Preserve snapshots after source edits. Do not infer accuracy from playback completion. Automatic assessment/adaptation and MIDI are deferred.

Acceptance: verify estimate, compound metre, retries, whole-cycle timed stage, pause/resume/restart, stage overrides, recording replacement, history snapshots and user confirmation on iPad. Review gaps in source before scheduling new implementation. See [implementation plan](../IMPLEMENTATION-PLAN.md).

## Updated presentation decision (5 December 2026)

The agreed [chord chart and practice screen redesign](chord-chart-and-practice-screen.md) supersedes the earlier player presentation paragraph: conventional full chart with curated hints, whole-bar LH/RH guidance, existing play-along, compact root-only octave notation, optional guidance and hints, bar inspection/restart and rounded displayed estimates. Timing, history and review requirements remain unchanged.
