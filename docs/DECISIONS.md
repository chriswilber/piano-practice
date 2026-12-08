# Significant design decisions

## Acoustic piano sample duration (8 December 2026)

Agreed target: retain the existing 30 sampled pitches, nearest-pitch playback (maximum one semitone across the standard 88-key keyboard), single velocity layer and mono MP3 encoding. Use up to eight seconds of natural sample decay, with a gentle fade where truncation is necessary; do not artificially extend shorter originals. Verify existing and source sample durations before replacing assets. Estimated decoded sample memory ceiling is 42.34 MB at 44.1 kHz mono float32, excluding overhead; actual memory depends on AudioContext sample rate. Validate download size, preparation time, audible decay and sustain behaviour on iPad. Revisit velocity layers with expressive dynamics; stereo and increased pitch density are not priorities. Feature squad owns implementation and testing; no code or asset changes authorised by this architecture record.


## Sustain pedal architecture (8 December 2026)

Agreed: model sustain pedal independently of pitch, authored key duration, rhythm and dynamics. Two fundamental timed actions, pedal down and pedal up, at any musical position, independent of hands; state persists until changed. Authoring interface must support inserting/editing actions and practice guidance must be able to communicate them. Player distinguishes key release from sound release: pedal down sustains released notes subject to natural decay; pedal up damps released notes while held keys continue sounding. Legato pedal change is new chord attack followed by pedal up and down while new keys remain held. No implicit pedal change at every chord boundary. Do not alter authored key durations to simulate pedal. Feature squad owns schema, timing/order, playback implementation, guidance, seeking/looping/transport behaviour, tests and release; optional combined change-pedal authoring shortcut is a proposal, not a requirement. No implementation authorised here.


## Persistence principles (8 December 2026)

Every Save commits to permanent storage; periodic local checkpoints protect unfinished work; common status distinguishes work since checkpoint and permanent save. [Persistence and recovery](design/persistence-and-recovery.md). Provider and implementation details remain open.


## Lesson builder priority (8 December 2026)

Agreed chart-first authoring, complete musical definition independent of display, progressive complexity and lossless editing. Private Imagine edit is primary physical usability test. Defer dynamics engine. [Interaction and acceptance specification](design/lesson-builder.md).


## Harmony, voicing and performance (7 December 2026)

Agree native add9 and independent structured harmonic changes within performance spans. Initial chord is the default performance reference; subsequent harmonic changes do not restart or revoice performance. Chart symbols are fundamental information, not hints. Keep existing rhythm and technique mechanisms; no independent voicing timeline in this increment. Correct held-note guidance independently, labelling each actual attack once. Adopt clean v4 lesson contract, explicit content rewrite rather than new legacy adapters; protect history/statistics/recordings and never silently delete local content. [Normative contract and acceptance](design/musical-model.md), [candidate schema](design/harmonic-content-schema-v4.json), [guidance](design/musical-guidance-and-technique-navigation.md). No implementation authorised by this record.


## Release 43 reconciliation — agreed 7 December 2026

- Recording extends the single practice transport, not a separate activity. Play & record, shared Pause/Continue and Stop, natural completion, successful replacement only, one take per stage, no Demo/editor capture. Preserve accounting. See [transport](design/musical-preview-and-transport.md); 2e7d8f8d871e, 3cca09657935.
- Guidance describes actions rather than event lifetimes; ordinary holds implicit, complex timing only when useful. Lesson-local initial assistance and random structured inversion recall do not change global preferences. See [guidance](design/musical-guidance-and-technique-navigation.md); 83b993768343, f970dced1767.
- Every unfinished session requires explicit resolution before replacement, superseding Release 24 automatic replacement of untouched sessions. Plan selection independent; End session opens review; origin return with Home fallback. See [navigation](design/application-navigation-and-ui.md); 645070ee2eca, d4a2b63599b6, 1593d56be466.
- Pre-production: remove temporary exercise migration, retain local content and history, structured optional starter, distinguish sustain variants. See [library](design/library-consolidation.md); d7af257db7e0, cfd084889cd3, 9f6bfaf37b50.
- Separate History, Import into library, Backup/Restore and Settings; guarded typed RESET with backup offer, remove app data/preferences/samples but retain installed shell. See [data exchange](design/data-exchange.md); d74ce711d92d, 1197f37e56f6, 3d8462737ad6.
- Shared form alignment, responsive 44px minimum controls, British English, unchanged app name. Loaded release displayed on Home and Settings. See [navigation](design/application-navigation-and-ui.md); 945ae7131ada, 32b4570642e1.
- Committed, Published and Accepted are distinct. User owns physical acceptance; documentation reconciliation is part of definition of done for behavioural releases. GitHub authoritative. Publication delays alone do not establish caching defects.

Baseline: 9be2c0016c39b6965dae847f26376ee5be32dc91. No code changes or release increment; acceptance remains open.


| Decision | Rationale |
| --- | --- |
| Static browser app with in-memory working state and localStorage | A personal practice tool can run offline after the first online load. Browser-local data and manual JSON transfer supersede server-side persistence and automatic sync. |
| Separate full backups from content bundles and review text | A backup restores one device's whole practice state. Content bundles share reusable definitions with dependency validation and explicit conflict handling. Review text shares feedback without recordings. |
| Model harmony, prescribed bass, right-hand voicing and duration independently | Slash harmony, rootless voicings and variable chord lengths can coexist. Transposition preserves their musical relationships and rhythm patterns can choose root and bass independently. |
| Resolve rhythms and timing from a shared score | Estimates, player cues and demos can use the same metre and tempo. Section and chord overrides preserve authored accompaniment while stage choices and block mode support focused practice. |
| Capture practice snapshots and use self-assessment | Results should remain interpretable after a plan or lesson changes. Playback progress and the pianist's assessment serve different purposes. |
| Keep audio rendering in the browser | The proposed acoustic samples and pedal improvements can use the existing Web Audio clock. Local sample caching and synthesized fallback preserve offline usefulness. Sample pack, cache technology and any audio library are open implementation choices. |
| Keep architecture and development chats separate and use GitHub for handoff | Requirements and acceptance can evolve alongside implementation. Committed documents let either chat restart with a compact, current context. |
| Conventional chord chart with generated, creator-curated hints | Teach independent performance; suppress/edit/add hints without changing musical content. |
| Whole-bar guidance in LH/RH columns, compact root-only octave notation | Avoid mid-bar instruction changes and redundant inversion/rhythm labels; retain precise pitches internally. |
| Progressive disclosure and rounded duration display | Independent hint visibility and guidance modes; round estimates to five seconds without changing timing. |
| Life Before standalone working arrangement as authoring acceptance case | Compare and correct in editor; provisional interpretation, not verified transcription or replacement of existing lessons. |
| Consolidate legacy Exercise library into Lesson library; separate musical content from executable application code | Agreed 5 December 2026. Use the current lesson model for exercises, songs and written practice; load reusable musical material from data files. Retire the separate Exercise library after migration. Preserve user content and history; migration and legacy plan handling require detailed design and acceptance before removal. |
| Separate demonstration and practice activity state; reuse musical preview in editor and player | Agreed 5 December 2026. Seek and loop passages, audition unsaved edits, and preserve practice position and statistics during demos. See [design and acceptance](design/musical-preview-and-transport.md). |
| Dedicated Home; contextual cross-module navigation by exception | Agreed 6 December 2026. Practice dominates Home; modules have dedicated screens and task-specific navigation, not persistent global menus. |
| Module autonomy and reusable contextual library selection | Caller owns association and constraints, destination owns resource management; choose/change association is distinct from editing resource. Return selected stable ID or cancellation. |
| Nested navigation context and independent resource persistence | Preserve originating drafts and practice state; explicitly saved resources survive cancellation of parent drafts. Separate navigation, editing and persisted state. See [design](design/application-navigation-and-ui.md). |

## Unified musical workspace (agreed 6 December 2026)
Supersedes independent practice/demo transport requirements. One chart, guidance, selected start/end bars, shared tempo/key/voicing/rhythm/count-in/metronome/repetition settings and one transport. Stopped permits mode selection and Start; Running permits Pause and Stop; Paused permits Resume, Stop, tempo and repetition changes. Passage change while paused stops and resets position without discarding statistics. Mode changes never start playback. Demo plays both hands; Play defaults to LH & RH without machine notes, with LH only, RH only, LH user/RH machine and RH user/LH machine options. Machine-assisted Play remains Play. Demo and Play time contribute to total activity time; only Play contributes active playing time and eligible manually assessed full-stage repetitions/completion. Configuration and pause time excluded. Editor auditions reuse demo-only workspace without session assessment. Preserve recordings and backup compatibility; no historical migration requested.

## Contextual technique navigation — challenge and decision (6 December 2026)

**Challenge:** Development identified that contextual demonstration replaces the singleton transport and independent technique practice starts a new session. A nested suspend/restore mechanism was proposed at an additional estimated 3–4 PTUs. The user challenged the need: existing bar selection, looping and Demo/Play already support focused practice of a technique in its musical context. A pianist needing more fundamental technique work should leave the current session and undertake the dedicated technique lesson.

**Decision:** Do not introduce nested practice sessions or a second transport. Technique hints in chart and beat guidance open the full reference by stable ID, pausing running playback. Return to passage preserves the original session, passage, position, settings and statistics without automatic resume. Use existing bar selection, looping and Demo/Play for contextual demonstration and practice. For independent technique learning, leave the original session using existing safeguards and start the dedicated technique lesson through the normal library/planner workflow. No duplicate controls or special accounting rules.

**Impact:** Supersedes contextual Demonstrate/Practise actions in the musical guidance design. Removes the proposed additional 3–4 PTUs; the original 9 PTU estimate remains an estimate, not measured effort. Release 29 reference dialog broadly follows this decision; runtime acceptance remains outstanding. Architecture should reconcile the detailed design and acceptance criteria; no engine, schema or storage changes are requested.
