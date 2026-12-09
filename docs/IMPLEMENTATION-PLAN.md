# Piano Practice Studio implementation plan

## Upcoming — persistence and recovery (8 December 2026)

[Agreed principles](design/persistence-and-recovery.md). After immediate lesson builder priority, audit recovery, design local checkpoints and common status, abstract persistence, then evaluate optional cloud provider. Implementation not yet authorised; coordinate draft lifecycle with builder.


## Release 96 — choose offbeats from the Rhythm Library

The chord editor offers its default, an explicit play-once override and compatible library rhythms. The optional starter material supplies Highest note on each offbeat for the left hand and All notes on each beat for both hands in 4/4. Previously saved copies of the offbeat rhythm still work.

## Release 95 — voicing rolls and chord-degree rhythms

In either hand, `N` plays the next voiced pitch from low to high and wraps at the end. Rests, holds and other attacks leave the roll position alone. A chord that continues the same rhythm keeps the roll position. A restart begins at the lowest pitch. Use `N:low` to reset within a pattern or `N:d3` to start at the lowest voiced third. Degree steps such as `d7` and `(d1+d5+d7+d9)` select pitches relative to the chord root, including in inversions. An explicitly requested degree must exist in the chord and voicing.

The optional starter material includes flexible rolls for both hands and an add9 degree pattern. Its D and D7 ending uses a roll that resets each bar, matching the original three-note sequence. Saved positional and bass patterns retain their definitions.

## Release 94 — make left-hand offbeats available in a fresh lesson (9 December 2026)

The left-hand chord rhythm chooser in 4/4 offers **Highest note on each offbeat**. Selecting it saves a reusable rhythm in the library. With a one-note voicing, the pattern plays that note at each offbeat within the chord.

## Release 93 — show held bass throughout the guidance (9 December 2026)

A bass note that lasts across beats is shown in a continuation lane from its initial strike to its release. This also works when the bass is played alongside another left-hand note on beat 1 and neither hand restrikes during the bar.

## Release 92 — avoid duplicate strikes on the same key (9 December 2026)

New chord spans start with the optional bass set to No notes. If the bass and left-hand voicing strike the same key together, guidance and playback treat it as one attack and use the longer key hold. Later attacks on the same pitch retain their own timing.

## Release 91 — open the rhythm named in a validation error (9 December 2026)

**Edit this rhythm** jumps to the exact chord and part currently blocking validation. A voicing-size error reports how many notes the part has and the sizes the rhythm accepts. Correcting one assignment can reveal another occurrence of the same incompatible rhythm elsewhere in the draft.

## Release 90 — keep draft bars editable during a validation error (9 December 2026)

The chart editor uses draft durations to navigate and edit bars while a musical validation error blocks preview. A last valid chart can remain visible while the editor shows the selected draft bar. Rhythm errors identify the bar, beat, chord and part.

## Release 89 — separate musical editors and copy individual items (9 December 2026)

Choose Chord, Technique, or Timed notes or fill in **Add to this bar** to show the relevant editor for the selected bar. Copy and paste a single chord, applied technique or timed note. A chord paste uses the destination span’s existing timing and keeps its techniques and timed notes. Technique and timed-note pastes preserve their offset from the chord start and get a fresh identity. The timed-note pitches retain their octaves when pasted onto another harmony.

## Release 88 — contextual bar additions (9 December 2026)

**Add to this bar** shows the fields for the selected chord, technique, or timed-note action. **Voicing root octave** is visible with generated voicings. When both hands use explicit notes or silence, the existing reference moves to the technique controls. **Chord duration** names the harmony length separately from the bass hold.

## Release 87 — independent left-hand bass (9 December 2026)

Each chord has matched left- and right-hand voicing controls and a separate left-hand bass. The bass can use a root or slash-bass preset with a register, explicit notes with octaves, or silence. Choose its own rhythm or play the notes once with a hold measured in tempo beats. A hold can span subsequent chords. The bass shares the left-hand guidance and piano pedal.

The optional starter download uses the bass part for its existing bass presets. Its compatibility flag retains its saved rhythm inheritance and replacement behaviour. The published v4 schema also supports the older chord entries.

## Release 86 — group bar authoring controls (9 December 2026)

**Add to this bar** groups chord insertion with shortcuts to techniques and timed notes or fills. Chord details follow in onset order, then the bar’s sustain pedal. **Add bar at end of section** adds one bar’s duration with an editable starter chord in the lesson key.

## Release 85 — preserve bar selection when editing pedal onsets (9 December 2026)

Clicking another bar after editing a pedal onset selects the target bar directly. The editor refreshes the chart when an onset changes and keeps the chart controls in place when the completed edit already matches the draft.

## Release 84 — full chord flexibility (9 December 2026)

In **Accompaniment and voicing**, choose a preset, **Explicit notes**, or **No notes** for each hand. Enter pitches with octaves and choose each hand’s rhythm. Use **Play all voicing notes once** to override an inherited rhythm with a block attack. In the Rhythm Editor, use `*` to play all the notes, `1` for the lowest note, or `(1+2)` to play the first two together. Existing left-hand bass patterns still use their bass, root, chord-tone and octave symbols.

Chord duration sets the boundary for each harmony. **Timed notes and fills** can add a note that starts within a chord and holds across later chords or sections in the arrangement. Enter another timed note when the same pitch needs a new attack. **Sustain pedal** under the selected bar takes down and up actions at beats or subdivisions. It controls the sounding duration of released keys for both hands. Playing instructions stay independent of the notes the demonstrator plays.

The content schema accepts a `voicing` object on chord entries with optional `lh` and `rh` pitch arrays. These are MIDI pitches in ascending order in the lesson key and transpose with the lesson. An empty array silences the chord voicing while timed material can still play. Omitted hands use the existing preset fields. `@block` in a chord's rhythm field plays that hand's voicing at the chord onset. Pedal offsets are measured from the start of each section and flattened onto one arrangement timeline at resolution. Legacy chord pedal actions play in their original positions and move to the section timeline when a lesson is saved from the builder.

## Release 83 — make rhythm save errors specific (9 December 2026)

Rhythm Editor reports the number of events entered and the number required by the metre, subdivision and length. It checks the pattern before checking whether the rhythm matches the originating lesson hand, metre and voicing. A 4/4 bar of quavers needs eight entries, including rests.

## Release 82 — add chords at bar level (9 December 2026)

**Add chord to this bar** sits above the individual chord editors and uses the same symbol picker as those editors. Inserting opens the new chord’s own accompaniment and voicing settings. Inserting on the beat of an older chart-only change turns that point into a regular chord entry. Other chart-only changes keep their original positions.

## Release 81 — enter each chord the same way (9 December 2026)

**Add chord** inserts a chord at a beat or subdivision inside the selected chord. Each entry drives the chart and authored playback and has its own accompaniment and voicing. A new chord continues a matching rhythm by default. Added timed notes can hold across a change within their section. Existing chart-only changes are still editable under **Legacy chart-only chord changes** on entries that contain them.

The starter example now uses Cadd9 and Am7/E as two regular chord entries. The private *Life Before* rebuild represents the switch from quavers to semiquavers as two D entries and preserves the authored pitches, onsets, release times and technique fingering. Rebuilding *Imagine* on the physical device is the user acceptance test. Both packages validated. The 19 engine and content checks, Chromium Lesson Builder suite and contextual rhythm suite passed.

## Release 80 — clarify chord changes over accompaniment (8 December 2026)

**Chord changes during this accompaniment** describes a change of harmony over a continuing authored accompaniment. The change updates the chart and block-chord playback. Authored playback still uses the opening chord and bass as its reference.

## Release 79 — order chord editing controls (8 December 2026)

Lesson Builder presents accompaniment, pedal, instructions and harmony before techniques and timed notes. **Add notes across selected bars…** opens independently and explains when a matching timed note is needed. The harmony section explains how chart symbols and block playback differ from authored accompaniment.

Chromium verified the section order, review without opening the timed notes editor, and availability when a matching note is added. The multi-bar preview and application regression and all 17 engine and content checks passed.

## Release 78 — musical authoring help in Lesson Builder (8 December 2026)

**Which tool should I use?** opens a brief guide in the Music area. It explains when to use a chord, a rhythm, a reusable technique or timed notes and fills. Chromium checked that the guide closes back to the same editor and leaves saved lesson and practice data intact.

## Release 77 — shorten timed-note actions (8 December 2026)

In **Timed notes and fills**, the **Action** menu shows **Add** and **Replace**. Add remains the default. Both options retain their playback behaviour.

## Release 71 — show the lesson target tempo in Practice (8 December 2026)

**Playback settings** shows the lesson target under the editable tempo in both Play and Demo when the lesson defines one. Practice continues at the current session tempo. Chromium verified that changing the session tempo leaves the displayed target intact and that a preview with no target omits the label. All 13 engine and content tests passed.

## Release 70 — confirm chart wording after a musical edit (8 December 2026)

A custom chart hint is checked against the chord’s musical context and the preview key. An accompaniment edit can flag a hint even when its wording still fits. In **Presentation**, **Keep wording** clears the flag by recording the current context. Subsequent musical edits can flag the hint again. The author’s wording, its position and the music are preserved.

Chromium verified that the flag clears, remains clear after save and reopen, and returns after a later accompaniment edit. All 13 engine and content tests passed.

## Release 69 — lesson preview tempo and rhythm assignment saving (8 December 2026)

The chart preview now starts at the lesson’s target tempo when one is set, and uses the lesson default otherwise. **Preview tempo**, beside **Preview key**, shows the BPM and lets the author switch between target and default for the current editing session. The chart uses that choice for bars, passages, individual chords and timed-note reviews. It does not write to lesson settings or practice history.

Lesson saves now register already-assigned rhythms that are missing from older practice rhythm lists. This resolves the “event and section rhythms must be permitted” error without altering the chord’s rhythm, notes or timing. The regression fixture reproduces the failed save with a chord rhythm missing from its arrangement list, then verifies the repaired list and preserved assignment.

Chromium checked the default fallback and measured half-second beats at a 120 BPM target and one-second beats at a 60 BPM default. The lesson builder and contextual rhythm editor browser suites passed, along with all 13 engine and content tests.

## Release 68 — rhythm previews and contextual copying (8 December 2026)

**Rhythm preview.** Reproduced the silence before changing the code. **Preview rhythm** opened an idle player. Its **Start demo** click then reached the editor, which redrew and stopped the player before the first offbeat. The preview button now starts the rhythm directly, and the preview transport handles its own controls. Preview uses the current draft, including unnamed rhythms, and plays the rhythm’s hand in isolation. Save still requires a name.

**Contextual copying.** **Browse or copy rhythms…** opens the compatible rhythms from the chooser. **Copy** opens a new draft. Saving stores it independently and selects it in the library, ready for **Use selected rhythm** to return it to the originating lesson draft.

**Arrangement authoring.** Arrangement settings show LH and RH defaults. Authors can choose rhythms directly wherever they are used. Older practice rhythm lists remain readable, and the builder registers assigned rhythms automatically. Validation checks the rhythm assigned to each chord against its voicing.

**Regression evidence.** Chromium verified standalone and contextual previews with both the synthesised piano and the installed acoustic grand, including unsaved changes and an invalid pattern. With F as the preview chord, the LH pattern `. F . F . F – –` scheduled C on 1&, 2& and 3&, with the last note held to the barline. The RH test verified individual attacks and a final hold. Contextual tests verified copy, independent save, explicit selection, retention of unsaved lesson and chord changes, and direct assignment outside an older arrangement’s rhythm list. The lesson builder and instrument audio browser suites passed, along with all 13 engine and content tests. The existing Imagine lesson can be retested on the physical device.

## Release 66 — space simultaneous notes in guidance (8 December 2026)

Pitch-addition reviews use the standard guidance table styling. Compact figures allocate space for the note labels while retaining their rhythmic positions. A figure can scroll within its cell on a narrow screen. Chromium verified that the simultaneous strike and following note have a visible gap at tablet and phone widths. All 13 engine and content tests passed.

## Release 65 — one timed-note editor (8 December 2026)

**Timed notes and fills** is the in-app editor for timed figures, including simultaneous pitches and exact off-grid onsets. The separate text box was removed. The lesson JSON format is unchanged. Chromium verified that an edited export can be imported as a replacement without changing practice history. All 13 engine and content tests passed.

## Release 64 — put rhythm choices with practice settings (8 December 2026)

Lesson settings retains the LH and RH accompaniment defaults. The editable rhythm lists are under **Practice → Practice rhythm choices**. Existing lesson data, automatic inclusion of assigned rhythms and arrangement restrictions retain their behaviour. Chromium verified the new location and that editing the choices keeps the disclosure and scroll position in place. All 13 engine and content tests passed.

## Release 63 — keep rhythm permission edits in place (8 December 2026)

Changes to the lesson and arrangement rhythm lists refresh the related choices without rebuilding the builder. Chromium verified that changing a permitted rhythm keeps Lesson settings open, retains the edited control, and leaves the scroll position in place. All 13 engine and content tests passed.

## Release 62 — show pitch addition targets before review (8 December 2026)

**Add pitches across selected bars…** shows the target bar numbers alongside the pitch inputs as soon as the panel opens. The label and review share the same selection logic. Chromium verified that the label follows changes to the selected bars, including a selection with a missing match, before opening the review.

## Release 61 — lesson settings and section navigation (8 December 2026)

Lesson LH and RH defaults sit in **Lesson settings** above the arrangement and chart. Arrangement defaults live in **Arrangement settings**, and section settings sit beside the section chooser. The chooser ends with **Create new section**, which appends a section to the arrangement and focuses its name. **Move section earlier** and **Move section later** sit below the chooser and retain the edited section after moving it. Chromium verified creation from a section in the middle of the workflow, appending, renaming, both reorder directions, chart position and saving. All 13 engine and content tests passed.

## Release 60 — edit timed notes in place (8 December 2026)

Each timed figure has an editable row for hand, onset, length, notes and accompaniment. Onsets use chart beat and subdivision labels such as `4e` and `4&`. Chords spanning barlines use bar-prefixed onsets such as `3:1&`. Positions outside named subdivisions retain exact tick offsets such as `3+5t`. Valid edits update the draft, preserving figure IDs and metadata. Incomplete rows block save and audition until corrected or removed.

**Add notes across selected bars…** identifies the source by hand, onset and notes. Review, Hear and Apply remain separate actions. Missing matches and notes already sounding at the onset reject the whole operation and identify the bar. Chromium verified editing and reopening, exact note attacks and durations, simultaneous notes with independent row lengths, audition previews, atomic rejection, keyboard controls, and tablet and phone layouts. All 13 existing engine and content tests passed.

## Release 57 — left-to-right accompaniment controls (8 December 2026)

Lesson, arrangement, section, chord, stage and playback rhythm fields display left hand before right hand. Lesson and arrangement defaults occupy separate rows so optional arrangement choices cannot interrupt the lesson pair.

## Release 56 — audition directly on the lesson builder chart (8 December 2026)

Play this bar, Play passage and Hear proposed passage use the existing editor chart and scheduler. Pause, Continue, Stop and playback position sit directly under the chart, with volume in a disclosure. The editable bar and selection stay in place. The editor's existing guidance disclosure remains available during playback. The practice player continues to serve practice, demonstration and library previews.

## Release 55 — instrument audio and volume (8 December 2026)

Estimated 6 PTUs before editing. Two each for signal routing and calibration, preferences and sample status, and verification and release. Both instruments share a calibrated piano path. Piano and click volumes persist locally and can be adjusted during playback. Settings shows the selected instrument description and acoustic sample status separately. Application and service worker cache version 55 ship together.

The existing Node regressions and Chromium lesson-builder, audio, offline and fake-microphone checks passed. Physical iPad listening and acceptance remain with the user. The [audio design and verification record](design/instrument-audio.md) includes measurements and the outstanding listening checks.

## Next priority — chart-first lesson builder (8 December 2026)

[Lesson builder design and acceptance](design/lesson-builder.md) is delivered in Release 46. Estimated 9 PTUs before implementation: 3 for chart navigation and lossless draft validation, 4 for contextual editing, presentation and multi-bar fills, and 2 for regression and release. The v4 resolver and scheduler are reused.

### Release 54 — one lesson builder chart during playback (8 December 2026)

Lesson builder auditions highlight the sounding chord on the editable chart. The preview provides transport, beat position and guidance below the original chart. The editor retains bar selection and owns preview key, arrangement and accompaniment. Starting playback leaves the scroll position in place. Chromium verified the single chart, sounding chord, selected range and cleanup on stop. All 13 existing engine and content tests passed.

### Release 53 — start lesson passage previews immediately (8 December 2026)

**Play passage** and **Hear proposed passage** start the preview transport on the initiating click. An explicit bar selection sets the playback bounds, including a one-bar selection. Chromium verified scheduled piano notes from both actions, the selected range, and the untouched practice history. All 13 existing engine and content tests passed.

### Release 52 — lesson chart selection highlight (8 December 2026)

Selected bars use a full-cell green fill. The keyboard focus outline remains visible. Chromium verified the selected bar, multiple selection and keyboard focus styling.

### Release 51 — name rhythm defaults in the lesson builder (8 December 2026)

The first rhythm option names the pattern and its source, such as **Octave on four offbeats (lesson default)**. It follows the effective section, arrangement or lesson setting. Individual rhythm choices remain available below it. Chromium verified the label changes between lesson and section defaults as settings change. All 13 existing engine and content tests passed.

### Release 50 — live chord summaries (8 December 2026)

Accompaniment and voicing edits read the changed field directly, including fields nested in a disclosure. The chord summary is generated on creation and refreshed from valid draft settings. Invalid edits retain the last valid summary with a separate error. Chromium verified initial generation, bass and inversion edits, invalid duration recovery, and persistence of a custom voicing. All 13 existing engine and content tests passed.

### Release 49 — chord suggestions in the symbol field (8 December 2026)

The symbol field filters suggestions directly for opening chords and harmony changes. The list overlays the form without moving other controls. It supports touch, arrow keys, Enter and Escape. Direct entry is available, and incomplete searches are validated on leaving the field. Chromium coverage checks the field position, keyboard selection, touch selection and saved slash chords. All 13 existing engine and content tests passed.

### Release 48 — rhythm dropdowns in the lesson builder (8 December 2026)

Lesson, arrangement, section, chord and lesson-stage rhythm controls show the current choice and applicable library rhythms in place. The first entry restores inheritance. **Create new rhythm…** opens the rhythm editor with the hand and metre prefilled. Save returns to the original field and selects the new rhythm. Cancel returns with the previous selection. Chromium coverage checks alignment, selection and inheritance, both return paths, and preservation of the lesson draft. All 13 existing engine and content tests passed.

### Release 47 — searchable chord symbols (8 December 2026)

The lesson builder offers **Choose chord** for opening chords and harmony changes. The list uses the engine's chord qualities, filters as the author types and offers slash basses after a slash. Filtering leaves the musical draft intact until a symbol is selected. Direct entry remains available. The Chromium regression covers prefix and forgiving text search, keyboard selection, slash bass, chart updates and saved lesson data. All 13 existing engine and content checks passed.

### Release 46 — chart-first authoring (8 December 2026)

- **Music.** The chart selects the bar to edit. Section and arrangement navigation, contextual chord and accompaniment controls, timed notes, instructions and technique applications remain in the same workspace. Multiple selection can target non-adjacent bars. **Review affected bars** shows the proposed notes, and **Hear proposed passage** auditions the result through the following bar before **Apply to these bars** changes the draft.
- **Presentation and Practice.** Presentation retains the selection and exposes per-bar hints, orphan review, line breaks and initial practice display. Repeat and ending markings remain under advanced chart markings. Practice contains stage settings and estimates. Display choices do not alter the score.
- **Drafts and structure.** Invalid input displays an error and retains the last valid chart. Existing save remains an atomic validation and storage operation. Bar operations work on complete bars bounded by authored chords within a section. Advanced chord operations are available for passages that cross those boundaries. Fixed stage ranges are guarded from bar-level changes that would shift their targets. Section and arrangement rhythm restrictions retain their existing semantics.
- **Automated verification.** `node --test tests/*.test.cjs tests/technique-regression.cjs` passed all 13 checks. `tests/lesson-builder.browser.cjs` passed in headless Chromium, using a 768 × 1024 touch viewport and a 390 px layout check. The browser workflow created an eight-bar chart with accompaniment, compared full saved snapshots on opening and saving the structured and song starter lessons, rejected invalid chord and ending input with the chart intact, verified cancel, and ran unsaved demo start/stop and export/import inspection. A synthetic fill fixture added exactly two attacks with the intended pitches, start and end times. All other hits, harmonies, held bass, the final bar, hints, plans, practice history and the stored recording snapshot matched the baseline.
- **Delivery gates.** App shell and offline cache are version 46. GitHub Pages publication is tracked separately from the repository change. Physical iPad acceptance is open. Edit the private Imagine lesson in place, select only the intended F-fill bars, audition through the following bar, save and verify the final-bar exception. No private lesson content was used as a repository fixture.

## Harmonic representation and held-note guidance — Release 45 (7 December 2026)

Implement in two independently verified increments: (1) onset-based guidance rendering only, no musical hit changes; (2) v4 harmonic timeline and add9 across resolver, chart, editor, validator, import/export and content. Normative [musical model](design/musical-model.md), [candidate schema](design/harmonic-content-schema-v4.json), [guidance](design/musical-guidance-and-technique-navigation.md). Estimate PTUs before coding. Capture private Imagine fixture baseline hit tuples and regression fixtures before changing engine; compare exact onset/end/pitch/hand/accent, duration and count-in. Test C/F held bass, all add9 inversions, independent root/slash changes, transposition, chart-only, seek/loop, block mode, invalid changes, editor and import round trip, Sus2 fill and existing rhythm/carry. Rewrite starter/examples and affected lessons explicitly; preserve history/statistics/recordings and dependent plans, agree replacement workflow before destructive operations. Do not publish private lesson to public repository. Record automated/browser evidence and user physical acceptance separately. Release 45 implements this contract. See the release entry below and [v4 lesson conversion](LESSON-CONVERSION-V4.md).


## Release 43 reconciliation — current acceptance gate (7 December 2026)

Baseline [9be2c001](https://github.com/chriswilber/piano-practice/commit/9be2c0016c39b6965dae847f26376ee5be32dc91). Committed: yes. Published: not independently verified. Accepted: outstanding, user-owned physical testing. Historical entries below retain evidence, not current requirements; Release 24 automatic replacement of untouched sessions is superseded by Release 41. Release 14 independent transports superseded by Release 19 and 43. Release 34 temporary migration superseded by Release 39. Earlier regression and visual gates remain open.

| Acceptance area | Implementation reference | Current gate |
| --- | --- | --- |
| Integrated recording | 2e7d8f8d871e, 3cca09657935 | P0: shared count-in, passage, tempo, repetitions, guidance, pause/continue, stop and natural completion; denied/failed/empty replacement retains old take; ordinary Play retains take; Demo/editor exclusion; review and backup. |
| Session lifecycle | 645070ee2eca, d4a2b63599b6, 1593d56be466 | P0: all four choices including untouched session; plan selection independent; failed save; origin return. |
| Guidance and recall | 83b993768343, f970dced1767, c86a2ad190d8 | P1: ordinary strikes/dashes, complex held fifth, random prompts, lesson-local assistance and Demo. |
| Library and starter | d7af257db7e0, cfd084889cd3, 9f6bfaf37b50 | P0: explicit import, no temporary migration, distinct sustain variants, preserve local data/history. |
| Data and reset | d74ce711d92d, 1197f37e56f6, 3d8462737ad6 | P0: backup/restore, typed confirmation, guards, empty library, samples/preferences removed, installed shell retained. |
| Presentation and release | 945ae7131ada, 32b4570642e1 | P1: shared alignment, 44px controls, British English, responsive layouts, loaded release label. |

Source-review follow-ups for Code Development (not runtime-confirmed):
- lessons.js openTechnique blocks reference access when capture exists, whereas agreed contextual navigation pauses playback and preserves position. Decide whether to allow synchronized pause of capture and reference or explicitly agree a recording-specific exception; do not silently change design.
- lessons.js paused settings handler calls stopPractice/display(false); verify passage and settings changes cannot leave a paused recorder orphaned or allow capture to span unintended attempts. Verify microphone permission pending, navigation and finalisation guards.
- index.html resetApplication explicitly checks active session/editor, but verify other incompatible operations (including pending instrument download/import) are excluded and reset failure does not leave an inconsistent state.
- Lesson assistance source uses assistanceDefault === 'chart' for chart-only/hints-off; verify authoring and import/export support configurable lesson defaults rather than only the supplied recall fixture.
- Full application-wide British English, CSS alignment and actual starter content validation have not been independently audited here.

Design and decisions updated in existing documents; no application code or release increment. Documentation reconciliation is required for future behavioural releases. Do not close acceptance on source review or infer cache defects from publication delays.


The original baseline was reviewed at `eced50b098e9e0e1fd98dec8075e5be415ac8180`. Release 12 implements [library consolidation and navigation](design/library-consolidation-implementation.md). Release 13 makes starter material a manual import. Release 11 implements the [chord chart and current bar guidance](design/chord-chart.md). Release 10 implements the sampled piano. See the [sampled piano implementation record](design/sampled-piano-implementation.md#acceptance-evidence) for verification and remaining device acceptance.

## Current implementation

| Area | Source evidence | Status and gap |
| --- | --- | --- |
| Lesson and rhythm libraries | [lessons.js](../lessons.js) manages exercises, songs, patterns, variations and stages. [content/](../content) contains the supplied data bundles. [music.js](../music.js) validates references, hand, metre and voicing size. | Implemented, including dependency-aware deletion and archive. Browser verification passed. Touch acceptance on physical iPad remains open. |
| Slash chords and song accompaniment | [music.js](../music.js) parses slash bass, resolves independent voicing and duration, applies rhythm precedence and generates timed hits. [example-content.json](../example-content.json) includes a slash-chord plan and song. | Implemented, including transposition, per-chord bass octave, pattern phase/carry and timed notes. End-to-end display, timing and audible results remain unverified. |
| Plans, timing and player | `Music.estimate` and `Music.resolve` share score timing. [lessons.js](../lessons.js) builds practice stages and schedules playback with the Web Audio clock. [index.html](../index.html) handles session review and persistence. | Implemented, including retries, stage confirmation, plan and lesson snapshots and optional takes. Safari timing, recording and history round trips remain unverified. |
| Local data and sharing | [index.html](../index.html) uses localStorage and full JSON backup/restore. [lessons.js](../lessons.js) previews and validates content imports. [sw.js](../sw.js) caches the versioned app shell. | Implemented. Recording size can plausibly exhaust localStorage because recordings are stored with the JSON state. Browser limits and recovery behavior need measurement. |
| Piano and pedal | [piano-instrument.js](../piano-instrument.js) supplies synthesis and optional Salamander Grand samples. The shared transport schedules both instruments. | Sampled piano arrived in Release 10. [Authored pedal](design/sustain-pedal.md) arrived in Release 73. [Release 74 caps samples at eight seconds](design/sampled-piano-implementation.md#release-74--eight-second-sample-bank). Physical iPad listening remains open. |
| Chord chart and bar guidance | [chord-chart.js](../chord-chart.js) derives measures, hints and hand guidance from the resolved score. [lessons.js](../lessons.js) connects the lesson editor and practice player. | Implemented in release 11. See [acceptance evidence](design/chord-chart.md#acceptance-evidence). |

## Prioritized work and acceptance

1. **P0 · Accept the existing practice workflow.** Import the example library and slash-chord plan. Play G/B → D/F♯ with different right-hand voicings and verify the bass, harmony, cues and timings in the original and a permitted transposition. Include a non-chord slash bass, a custom voicing, unequal durations, changing section/chord rhythms, block mode, and an LH timed replacement that leaves RH intact. Check a 6/8 count-in at dotted-crotchet tempo, a timed stage rounded to whole cycles, and an estimate with retries and overhead. Pause/resume and restart, record and replace a take, save results, edit the source lesson, and confirm History still shows the original practice.
2. **P0 · Accept transfer and offline operation.** On iPad Safari and in the installed app, verify a launch offline after the initial online load. Transfer a full backup to a second browser and check plans, history and a playable recording. Confirm a cancelled, invalid or unsavable restore preserves the saved data. Reimport the same content without duplicates, check conflicts are kept by default, and confirm explicit replacement leaves earlier practice snapshots intact. Exercise storage pressure with recordings and record the observed limits and recovery behavior.
3. **P1 · Improve piano tone and note release.** The selectable acoustic grand, browser-local installation and synthesis fallback are implemented. Compare identical passages with both instruments on iPad speakers and headphones. On iPad, verify playback after download and offline relaunch, recovery after cache loss or failed download, no change to backup size from samples, and consistent note onsets and metronome timing. Confirm pause, stop, restart and mode changes clear voices cleanly and rapid repeated pitches do not accumulate excessive level.
4. **P1 · Independent sustain.** Release 73 adds timed pedal up and down to the lesson builder, both instruments and optional practice guidance. See the [release record](design/sustain-pedal.md).
5. **P2 · Extend expression and authoring.** Add articulation that changes key-hold time independently of subdivision length, plus velocity/accent and hand balance controls. Consider opt-in top-note emphasis. Demonstrate contrasting articulation and dynamics on one pattern without changing its onset grid. If new fields enter content files, ensure existing lessons keep their playback defaults and new settings round-trip through content and backup exports.

Keep acceptance evidence here as work lands. Additional expression controls remain open design choices.

## Chord chart and practice screen (5 December 2026)

Release 11 implements the [agreed redesign](design/chord-chart-and-practice-screen.md). The [implementation record](design/chord-chart.md#acceptance-evidence) covers the local Level 5 import, transposition fixture, browser layout checks, editor curation, restart and content round-trip. Physical iPad acceptance and verification against the tutorial remain open. Existing P0 acceptance remains outstanding.


## Library consolidation and navigation (5 December 2026)

Release 12 implements the [agreed consolidation](design/library-consolidation.md).
The [migration plan and acceptance evidence](design/library-consolidation-implementation.md)
record legacy conversion decisions, verification of backup and offline
behaviour, and the remaining physical iPad checks.

## Musical preview and transport separation (5 December 2026)

Release 14 implements [the agreed package](design/musical-preview-and-transport.md)
at an estimated 6 PTUs. Automated and Chromium verification passed. Physical
iPad acceptance remains open. See the [acceptance record](design/musical-preview-and-transport.md#verification).

## Application navigation and UI framework (6 December 2026)

Agreed, awaiting implementation. Next scoped development package: [requirements and acceptance criteria](design/application-navigation-and-ui.md). Review current shell, library editors and navigation state; estimate PTUs before implementation. Deliver dedicated Home/module layouts, shared visual conventions and progressive disclosure, reusable contextual library selection, nested draft preservation, independent save/selection and unsaved-change protection. Reuse existing functionality where possible. Preserve musical preview and practice separation, local data and backward compatibility. Run all six acceptance scenarios in the detailed design plus regression tests; record browser evidence and outstanding physical iPad checks separately. Update README and implementation status on completion. Existing P0 device and transfer acceptance remains outstanding.

### Release 16 implementation increment

Direct main commits authorised for pre-production. Dedicated Home, contextual lesson and rhythm selection stack, independent saves, initial navigation guards and compact card actions implemented. Source inspection only; automated, browser and physical iPad tests not run. Acceptance remains open, including stage and permitted rhythm selection, compatibility/voicing constraints, contextual headings, browser Back behaviour, and preservation of compatible stage settings when replacing lessons. No claim of full package completion.

### Release 17 — contextual rhythm selection defect

Reported on release 16 (c43d092): new plan → new lesson → create RH rhythm → select → save lesson fails with “default rhythm must be permitted”. Source review identified a duplicate form read replacing arrays captured by the contextual callback. Removed the redundant read and resolve permitted arrays at assignment time. Musical validation unchanged. Fix committed; Chromium and iPad retest pending. Verify the lesson saves, the selected rhythm is permitted, and the saved lesson can be selected back into the original plan draft.

### UI density refinement — pending

Physical iPad feedback identifies oversized library cards and inline expanding action rows. Implement the [compact library and planner presentation refinement](design/application-navigation-and-ui.md#compact-library-and-planner-presentation--refinement-6-december-2026), including reference wireframe, floating overflow menus, module heading hierarchy and removal of redundant Back at standalone module roots. Apply consistently to lesson/rhythm libraries and planner, including contextual selection. Record before/after screenshots, row density, zero menu reflow and regression evidence; do not close outstanding navigation or physical iPad acceptance on source inspection alone.

### Release 18 — compact presentation

Shared list rows, heading/action alignment, search, contextual selection controls, fixed viewport-clamped overflow menus, outside tap/Escape dismissal, arrow-key focus, destructive styling and root Back visibility implemented. Existing action handlers retained; standalone lesson Practise added using existing startLesson. App and cache version 18. Source review completed. Local Chromium isolated presentation fixture (768 × 1024 CSS px, nine synthetic lessons, same font and data) showed 2 fully visible rows in reconstructed old layout and 9 in compact layout; row offsets/heights unchanged when opening a fixed menu. This is illustrative fixture evidence, not a measurement of the actual old/new app; baseline reconstruction differs from the reported five rows. Repository checkout unavailable in browser environment due to DNS failure, so full application screenshots, actual density counts, keyboard/touch/action regression and physical iPad acceptance remain pending. Fixture screenshots supplied in development chat. Existing navigation acceptance remains open.

## Unified musical workspace (agreed 6 December 2026)
Supersedes independent practice/demo transport requirements. One chart, guidance, selected start/end bars, shared tempo/key/voicing/rhythm/count-in/metronome/repetition settings and one transport. Stopped permits mode selection and Start; Running permits Pause and Stop; Paused permits Resume, Stop, tempo and repetition changes. Passage change while paused stops and resets position without discarding statistics. Mode changes never start playback. Demo plays both hands; Play defaults to LH & RH without machine notes, with LH only, RH only, LH user/RH machine and RH user/LH machine options. Machine-assisted Play remains Play. Demo and Play time contribute to total activity time; only Play contributes active playing time and eligible manually assessed full-stage repetitions/completion. Configuration and pause time excluded. Editor auditions reuse demo-only workspace without session assessment. Preserve recordings and backup compatibility; no historical migration requested.

Release 19 implementation committed directly to main (8 PTUs authorised). Source review only. Acceptance pending: one chart/transport, state gating, shared settings, all five hand modes, passage bounds and looping, paused tempo/repetition changes, partial-stage assessment exclusion, demo accounting, editor auditions, recordings and iPad compactness. Browser and physical device tests not performed. No claim of acceptance completion.

### Release 20 — iPhone starter import defect
Physical iPhone test opened the optional starter JSON in iOS document preview rather than downloading. Replace download link with on-demand fetch into existing import preview, validation and explicit confirmation. Local file import retained. Source review only; physical iPhone retest pending. Starter package remains separate from app installation.

### Release 21 — authored playback inheritance
New stage defaults retain empty inherited variation/RH/LH values. Resolver uses explicit stage variation or authored default (first variation for legacy lessons), variation rhythm default then lesson rhythm, with authored chord/section precedence retained. Removed first-permitted rhythm fallback. Planner copies authored stages unchanged; session selectors distinguish inherited stage and explicit lesson defaults. Playback settings labels simplified. Source review only; test private Rising D7 lesson, new plan, explicit overrides and reset, both modes and section/chord patterns. Existing explicit IDs cannot be distinguished from previously implicit IDs; no automatic rewrite. Runtime acceptance pending.

### Release 22 — musical choice presentation
Show current musical choice once, contextual restoration actions only for differing defaults, and muted Lesson default / Practice plan variation / Current session variation labels. Remove precedence paragraph. Source review only; runtime acceptance pending. ContentLibrary.emptyState already contains no user rhythms, lessons or plans, only hidden lh-silence engine sentinel. Existing browser data retained; investigate reported populated rhythm library on a genuinely fresh install before changing storage. No automatic deletion.

### Resource primary action refinement — pending

Implement [resource primary actions](design/application-navigation-and-ui.md#resource-primary-actions--refinement-6-december-2026). Physical iPhone feedback confirms floating overflow presentation is approaching the intended design, but Edit is still the visible lesson action. Make Practise primary for active lessons, Start practice primary for plans, Edit primary for rhythms and selection primary in contextual mode. Move administrative actions into overflow as specified; retain reversible Archive/Restore behaviour and existing dependencies. Verify direct practice, contextual selection, archive/restore and responsive menu behaviour; record runtime and physical-device evidence separately. No data migration requested.

### Release 23 — resource primary actions
Implemented the resource primary action refinement from ce83672cdc6d5042e317e6ba83ce3d5f156964bc in lessons.js (15d670dd3147b3b414ebc72659f29b0cda536d9a). Executed the actual row template with stub button rendering for six cases: active lesson, archived lesson, plan, standalone rhythm, contextual lesson and contextual rhythm. All six passed primary-action and overflow management checks, including Archive/Restore where applicable. Existing startLesson/startPlan handlers, active-session guard, selection/return handlers, archive flag, filtering and floating menu code unchanged. Archived lessons expose management via overflow only. No storage or CSS changes. Browser/device checks of navigation, draft preservation, touch targets, narrow layouts, menu reflow and dependency behaviour remain pending; template checks are not end-to-end browser tests.

### Release 24 — resolve unfinished practice at launch
Reported iPad defect: start guard blocked new practice when an internal session existed, even without recorded work. Validate requested plan first; replace untouched session automatically; otherwise show named existing/new sessions and Save and start new, Discard and start new, Resume existing session, Cancel. Save commits existing history before clearing session; failed history write leaves session intact. Recording guard retained. Configuration-only changes do not count as recorded work; demo activity, assessment, notes, recordings and transport use do. Ten executable sessionHasWork predicate cases passed (empty, configuration only, play, demo, note, empty rating, recording, confirmation, overall note, settings used). Browser dialog and end-to-end save/discard/resume/cancel checks pending. No schema changes.

## Technique library and progressive assistance — initial implementation; verification pending

Implement [the agreed technique design](design/technique-library.md) incrementally. Inspect existing timed figures, chart guidance and practice settings first; estimate PTUs and reuse existing engine and transport. Initial acceptance fixture is the sus2 semiquaver fill. Preserve legacy content and history; record automated, browser and physical iPad acceptance separately.


Initial implementation includes technique storage and content exchange, library and editor, chord applications, named chart hints, authored fingering, inline references, display controls during playback and planner example selection. Source review has corrected application removal and standalone practice binding. Automated fixture and browser regression checks have not been executed; physical iPad acceptance remains pending. Do not interpret committed source as verified functionality.

## Musical guidance and technique navigation — release 29, acceptance pending

Implement [the agreed presentation refinement](design/musical-guidance-and-technique-navigation.md) following physical iPad feedback. Reuse resolved notes, chart, assistance controls and technique reference; translate internal rhythm tokens, retain voicing reference, render complex durations and optional fingering, and preserve practice state during contextual navigation. No engine, schema or storage changes intended. Record acceptance evidence against the revised design; nested-session infrastructure is out of scope.

### Release 29 — musical guidance increment

Estimate 9 PTUs excluding nested practice infrastructure. Reviewed written design and SVG. Implemented resolved pitch sequences, duration lanes, finger circles, subdivision labels, responsive columns and contextual technique reference dialog. Opening pauses existing transport and retains workspace; no auto-resume. Existing transport is a singleton and previewStage replaces it; independent contextual practice also invokes startLesson/startPlan and session replacement safeguards. The original proposal deferred demonstration and independent practice within the reference pending safe suspension/restoration; that requirement is now superseded by the decision below. Source inspection only; no execution, screenshot or physical acceptance evidence yet. Wireframe comparison, active highlighting, other metres, narrow screens and regression tests remain open. No schema or engine changes.

### Contextual technique navigation — scope reconciliation (6 December 2026)

The [recorded decision](DECISIONS.md#contextual-technique-navigation--challenge-and-decision-6-december-2026) at commit 197d7df2373592f4556de2d6b1df748029609c54 removes the proposed additional 3–4 PTUs for nested session management. The original 9 PTU estimate remains an estimate, not measured effort. Release 29 is broadly aligned, subject to acceptance. Reference opens by stable ID and pauses running playback; return preserves position, passage, settings and statistics without automatic resume. Contextual demonstration/practice uses existing bar selection, looping and Demo/Play. Independent technique learning starts a dedicated session after leaving the original through existing safeguards. No nested sessions, extra transport, duplicate controls or special accounting. The revised [design and acceptance criteria](design/musical-guidance-and-technique-navigation.md#acceptance) supersede the earlier contextual audition/independent-return requirement. Verify reference navigation, ordinary contextual practice and normal independent-session safeguards separately, alongside existing guidance and regression tests. No implementation or acceptance completion claimed by this documentation update.

### Compact musical notation refinement — 7 December 2026

Physical iPad feedback confirms the repaired complex beat display and removal of duplicate inline reference, but full-width boxed notes are too prominent. Implement the revised [design](design/musical-guidance-and-technique-navigation.md) and [SVG visual baseline](design/musical-guidance-wireframe.svg): same playable-note typography throughout, compact text lanes and continuation arrows, smaller aligned subdivision labels, opening voicing beneath RH heading, explicit octave only when needed, fingering in technique reference only, circled information icon on whole-hint tap targets. Supersedes earlier boxed duration lanes and in-guidance fingering acceptance. Preserve existing resolved events, active highlighting, contextual navigation and session accounting. No engine, schema, storage or transport changes. Compare actual rendered screenshot with updated SVG and record regression and physical iPad acceptance separately. Estimate incremental PTUs; acceptance pending.

Compact notation implementation: estimated 5 incremental PTUs. Source changes committed for header voicing, compact timing lanes, continuation arrows, actual onset labels, uniform playable typography, information links and fingering moved to contextual reference. No engine or session changes. Fresh checkout attempted; DNS resolution of github.com failed in execution environment. No executable or rendered screenshot evidence obtained; visual release gate remains open. Application/service worker version unchanged pending verification. Further checks required for dense subdivisions, unusual registers, narrow widths and existing practice regression.

### Release 33 — secondary navigation and data management
Estimated 2 incremental PTUs. Home secondary navigation now History, Import into library, Backup/Restore, Settings. Dedicated import and backup views reuse existing previewImport, exportData, restore and exportReview handlers; review export is in History. Existing responsive wrapping and Home navigation retained. Source review only; runtime import/restore regression and physical iPad/iPhone acceptance pending. No data format, storage, engine or session changes.

### Release 34 — practice return and migrated exercises
Return to launch module after save/discard or leaving active practice; in-memory origin defaults to Home. Optional targeted exercise upgrade uses seven existing structured starter lessons, preserves IDs and archive state, includes dependent plan stage defaults and validates the candidate atomically through existing import preview/confirmation. Random inversion recall and generic song practice remain written exercises. No automatic replacement or history migration. Source review only; device acceptance and import validation against actual user library pending.

### Release 35 — recall and starter material cleanup
Structured inversion recall added to starter and targeted upgrade; session prompts shuffled, chart shows inversion, assistance defaults to chart only and hints off, user can change display without altering global preference. Generic song practice removed from starter only. Rhythm audit found same onset patterns with different holdToChordEnd semantics; retained and renamed held variants rather than changing playback or IDs. Existing local content untouched until explicit import. Runtime validation and physical acceptance pending.

### Release 39 — remove temporary exercise migration
Removed the targeted exercise upgrade UI, import branch and bundle. Current structured starter material remains available via normal import. Existing local data, history and backup/restore are unchanged. Source review only; publication and device acceptance pending.

### Release 40 — action-oriented guidance
Suppress continuation-only rows and same-pitch restrike overlap in ordinary guidance. Retain independent held pitches alongside moving attacks and proportional timing for complex figures. No playback changes. Acceptance: bass D3 on beats 1/3, dash on 2/4; Sus2 held fifth with four moving semiquavers; passing bass and simultaneous chord strikes. Source review only; runtime and device acceptance pending.

### Release 41 — unfinished session safeguards
Practice home offers End session via existing review. Every replacement requires explicit save/discard/resume/cancel even with no recorded work. Selecting current plan remains independent of starting practice. Source review only; verify selection, cancellation, saving, discarding and resume on device.

### Release 42 — shared form alignment
Shared CSS aligns labels, input controls, checkboxes and supporting text across playback, lesson/rhythm/technique/plan editors and stage assessment. Single-column narrow-screen layout, explicit hidden-field preservation and consistent minimum control height. Practice plan selector action spacing. Source review only; visual acceptance across modules and viewport sizes pending.

### Release 43 — integrated practice recording
Play & record uses normal practice transport after microphone permission; pause/continue pauses/resumes capture, stop and natural completion finalise take. Previous successful take retained until replacement audio is read. Demo/preview recording unavailable. Existing recording playback and history unchanged. Source review only; microphone permissions, count-in, guidance, pause, replacement and natural completion require runtime acceptance.

### Release 44 — held-note attack labels (increment 1)
Continuation lanes suppress the pitch label when the original onset precedes the current guidance row. No musical engine or content changes. Three synthetic predicate checks (held bass, repeated bass, Sus2) passed using mirrored attack/continuation logic; source onset guard verified. Actual renderer/browser and private fixture runtime verification remain outstanding, as does physical acceptance. v4 harmonic representation is a separate pending increment; no content conversion required for release 44.


### Release 45 — harmonic timelines and held-note guidance

The chart and transport chord indicator follow structured harmonic segments. Authored playback and note guidance follow performance spans and resolved hits. Block mode plays canonical root-position voicings at each harmonic onset in multi-harmony spans and preserves the original voicing path for single-harmony spans. The lesson builder supports ordered in-span changes with slash basses and previews unsaved edits. Content exports and new imports use v4. Full backups retain their existing envelope and historical session snapshots. Existing content stays on the device until the user explicitly edits or replaces it.

Automated coverage includes add9 inversions, transposition, non-beat and multi-bar 6/8 changes, passage clipping, block mode, offset validation and atomic import, dependent plans, historical recordings, held-note guidance and technique windows. Baseline comparison matched authored hit tuples for 18 existing public stages and, separately, 124 private note tuples in each of the source key and a transposed test key. Headless Chromium passed starter and private package import, unsaved harmonic changes, preview playback and pause/stop controls, saving, export/reimport and chart-only display with hints off. The private package is delivered separately. Physical device acceptance remains open.
