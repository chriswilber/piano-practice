# Piano Practice Studio design

## Persistence and recovery (8 December 2026)

[Persistence architecture](design/persistence-and-recovery.md): explicit Save commits permanently, periodic local checkpoints recover unfinished work, common status exposes both outstanding-work measures. Browser-only architecture retained; cloud provider deferred.


## Chart-first lesson builder (8 December 2026)

[Lesson builder design](design/lesson-builder.md) prioritises chart-first contextual editing, lossless musical detail, independent presentation and practice prescription. Existing engine retained.


## Harmonic representation refinement (7 December 2026)

[Musical model v4](design/musical-model.md) separates harmonic timeline, voicing reference and resolved performance. Performance spans can contain structured interior harmonic changes without altering rhythm or sustained notes. Chart and current/next harmony consume harmonic segments; guidance/audio consume actual hits. Native add9; held-note onset rendering correction independent of playback. Candidate schema is design only; implementation and acceptance pending.


## Release 43 architectural baseline (7 December 2026)

Current normative requirements supersede conflicting historical descriptions below. Browser-only architecture and musical resolution remain unchanged. [Unified transport and recording](design/musical-preview-and-transport.md) uses one Play/Demo workspace; microphone capture extends Play, with one successful take per stage. [Action-oriented guidance](design/musical-guidance-and-technique-navigation.md) communicates strikes and meaningful complex holds, with lesson-local assistance defaults. [Navigation and presentation](design/application-navigation-and-ui.md) protects every unfinished session and applies shared 44px responsive controls and British English. [Library policy](design/library-consolidation.md) removes temporary migration while preserving local data. [Data management](design/data-exchange.md) separates content import, backup, history and guarded reset.

GitHub is authoritative. Definition of done for behavioural changes includes updating existing design, decisions, acceptance criteria and implementation references; retain historical evidence but mark superseded requirements. Release states are Committed (GitHub write), Published (verified Pages deployment), Accepted (correct loaded release physically tested by user). Display loaded metadata; do not infer caching failure from publication delay. Release 43 baseline 9be2c0016c39b6965dae847f26376ee5be32dc91 is committed; publication and physical acceptance not established by this reconciliation.


Piano Practice Studio helps a pianist turn exercises and songs into repeatable practice sessions, hear the intended accompaniment, and review progress. The primary practice device is an iPad. The README describes the current user workflow. The [implementation plan](IMPLEMENTATION-PLAN.md) owns outstanding work and acceptance criteria.

## Browser architecture

The app is a static web app hosted on GitHub Pages. It runs entirely in the browser with in-memory working state and browser-local persistence. There is no backend, account, API or automatic device sync.

- [index.html](../index.html) provides the app shell, localStorage persistence, session history, microphone recording, full backup and shared Web Audio synthesis.
- [music.js](../music.js) validates musical content and resolves a practice stage into a timed score, note events and a duration estimate.
- [lessons.js](../lessons.js) provides the lesson and rhythm libraries, editors, planner, structured player and content exchange. The player uses the resolved score for cues, demonstration and metronome timing.
- [content-library.js](../content-library.js) validates explicit imports and migrates older backups from the saved data. The [optional starter JSON](../content/studio-v1.json) is a standalone download.
- [sw.js](../sw.js) caches the app shell for offline use after an online visit. The app reads imported practice material from local storage. The [web app manifest](../manifest.webmanifest) supports installation.

## Lessons, rhythms and songs

The lesson library supports structured exercises, songs and timed written exercises. A structured lesson or song defines metre, tempo beat unit, permitted keys, default count-in, rhythms and practice stages. Authored voicing variations supply their own ordered sections and chord events, so a variation can prescribe different voicings across the progression. Sections can have their own instructions and accompaniment.

A chord event independently specifies harmonic root and quality, left-hand bass and register, right-hand inversion or custom pitches, and duration. G/B specifies G harmony over B and leaves the right-hand voicing open. An empty bass uses the root. Transposition shifts the harmony, prescribed bass and authored pitches together. Durations can be entered as bars, tempo beats, note values or ticks and resolve to integer ticks at 96 per crotchet.

Reusable patterns are defined per hand with subdivisions, rests, holds, simultaneous notes and accents. Right-hand patterns address voicing positions. Left-hand patterns distinguish prescribed bass and its octave from harmonic root, fifth and third. Authored rhythm resolution is per hand in chord → section → stage → lesson order, constrained by the variation's permitted choices where present. Chords can restart or continue pattern phase and explicitly carry a held note across a compatible boundary. Timed figures can add notes or replace a hand's accompaniment within the chord. Simplified block mode gives the right-hand voicing and prescribed bass for harmony practice.

## Practice and review

A plan selects lessons and stages with prescribed variation, key, section or chord range, rhythm, tempo and repetition or time targets. Estimates use the same resolved score as playback and include count-ins, retry allowances, partial attempts and preparation, reset, transition and reflection time. Structured timed stages can end at the exact duration or round up to whole cycles. The current plan is saved locally. A lesson can also run its default stages directly. In 6/8 with a dotted-crotchet beat, there are two tempo beats per bar.

The player provides count-in, metronome, demo, per-hand playback, progress and current and upcoming harmony. Pause and resume preserve position. A restarted attempt gets a fresh count-in. The pianist confirms completion and can capture a take, rate the stage and add comments. History retains the lesson, plan and settings used so later library edits do not reinterpret a past session.

## Data exchange and audio

Full JSON backups move or restore the device's data, including saved recordings where present. Restore explicitly replaces the destination's data. Content JSON is a separate exchange format for lessons, rhythms and plans with their dependencies. It previews changes, keeps existing IDs by default and requires explicit replacement for differing records. Review text is for sharing feedback and excludes audio. The [content schema](../content-schema.json) and [example](../example-content.json) are the authoring references.

All generated piano playback uses the selected synthesised or sampled instrument through the shared Web Audio transport. The optional acoustic pack is stored in IndexedDB for offline use, with synthesis as a fallback. Per-instrument calibration feeds a common piano peak limiter and piano volume control. Metronome and count-in clicks have a separate volume control. The same local preferences are available in Settings and Playback settings, and changes are smoothed on the running audio graph. The transport still owns timing and note duration. Microphone capture remains independent of the output mixer. See [instrument audio and calibration](design/instrument-audio.md) for the signal path and verification.

## Working across chats

The architecture and design chat owns requirements, design choices, priorities and functional acceptance. The development chat reviews the source, implements scoped tasks, records verification and updates implementation status. GitHub is the shared source of truth. Update this design when behavior is agreed, record significant choices in [DECISIONS.md](DECISIONS.md), and keep outstanding work in the implementation plan. Before restarting either chat, commit the relevant updates. Reset at design or release milestones or when context becomes cumbersome. Start the replacement chat with its role, the repository, these documents and the next task.

## Detailed design workstreams

- [Musical model and authoring](design/musical-model.md)
- [Practice planning, playback and review](design/practice-workflow.md)
- [Browser persistence and content exchange](design/data-exchange.md)
- [Sampled piano, sustain and expression](design/audio.md)
- [Library consolidation and navigation](design/library-consolidation-implementation.md)

The central implementation plan remains authoritative for priorities and acceptance status. Detailed designs distinguish agreed direction from proposals and do not imply implementation or device verification.

## Agreed practice screen redesign (5 December 2026)

See [Chord chart and practice screen redesign](design/chord-chart-and-practice-screen.md) for the authoritative new presentation requirements, hint authoring, compact note notation, progressive disclosure and reference lesson. This supersedes earlier practice-screen presentation descriptions, not the musical model or timing engine.

## Agreed musical preview and transport separation (5 December 2026)

See [Musical preview and transport separation](design/musical-preview-and-transport.md). Share score resolution and scheduling, not activity state. Release 14 provides seekable passage demonstrations in the editor and practice screen, including unsaved edits, with independent demo controls and preserved practice state.

## Agreed application navigation and UI framework (6 December 2026)

See [Application navigation and UI framework](design/application-navigation-and-ui.md). Dedicated Home and module screens; Home for general navigation, contextual cross-module navigation only for the task in progress. The caller owns the association and constraints, the destination owns its resources and management workflow. Reuse library selection mode with explicit selection or cancellation, nested context preservation and independent resource saving. Separate navigation, draft and persisted state. This supersedes conflicting earlier navigation presentation, not the musical model, persistence or transport design.

## Unified musical workspace (agreed 6 December 2026)
Supersedes independent practice/demo transport requirements. One chart, guidance, selected start/end bars, shared tempo/key/voicing/rhythm/count-in/metronome/repetition settings and one transport. Stopped permits mode selection and Start; Running permits Pause and Stop; Paused permits Resume, Stop, tempo and repetition changes. Passage change while paused stops and resets position without discarding statistics. Mode changes never start playback. Demo plays both hands; Play defaults to LH & RH without machine notes, with LH only, RH only, LH user/RH machine and RH user/LH machine options. Machine-assisted Play remains Play. Demo and Play time contribute to total activity time; only Play contributes active playing time and eligible manually assessed full-stage repetitions/completion. Configuration and pause time excluded. Editor auditions reuse demo-only workspace without session assessment. Preserve recordings and backup compatibility; no historical migration requested.
