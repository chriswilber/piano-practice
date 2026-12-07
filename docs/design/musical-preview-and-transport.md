# Musical preview and transport separation

## Current requirements — Release 43 reconciliation (7 December 2026)

The original Release 14 requirements and verification below are historical; independent demo/practice transports and independent demo settings are superseded by the unified workspace decision of 6 December and integrated recording decision of 7 December. One chart, passage, tempo, repetition, count-in, metronome, highlighting, guidance and transport serve Play and Demo. Editor previews use the same musical resolution with unsaved validated edits, demo only, without practice accounting.

In Play mode, Play starts ordinary practice; Play & record starts the same transport with microphone capture after permission. Pause / Continue controls both playback and capture; Stop and natural completion finalise capture. No independent recording transport. One take per stage; ordinary Play leaves it unchanged; replacement is committed only after successful capture, preserving the previous take on denial, failure or empty audio. Demo and editor previews cannot record. Preserve review playback, history snapshots and existing accounting: Demo contributes elapsed activity but not active playing time or eligible completion; pauses/configuration excluded.

Acceptance (open): compare ordinary and recorded playback for identical passage/count-in/tempo/repetitions/click/guidance; test permission denial, empty/error capture, pause/continue, stop while paused, natural completion, replacement, ordinary playback retaining take, stage isolation, review/history/backup round trip and Demo/editor exclusion. Test navigation and settings changes during capture, including paused passage changes; no orphaned microphone or capture. Verify physical iPad and browser separately. Implementation: 2e7d8f8d871e, 3cca09657935; Release 43 baseline 9be2c0016c39b6965dae847f26376ee5be32dc91.


Agreed 5 December 2026. Implemented in release 14. Physical iPad acceptance remains open.

## Purpose and current gap

Support bar-by-bar authoring from instructional videos, particularly Life Before, without needing a piano or a practice plan. The current stage preview plays a whole stage once with both hands and click. The practice player shares transport controls between demo and practice; restart can switch to practice and increment retries, while resume acts on the existing transport. Source inspection supports these concerns; the reported device behaviour has not been reproduced interactively.

## Requirements

- Reuse the resolved score, chord chart and Web Audio scheduling engine; separate demonstration and practice activity state. Only one audible transport at a time.
- Provide a reusable demonstration component in the lesson editor and practice screen. Play, pause, resume, stop, previous/next bar, seek by tapping a chart bar, selectable inclusive bar range and repeat range. Show cursor, bar and elapsed/total time. Play after seeking starts at the selected bar; resume without seeking continues from the paused position; restart starts at the selected bar, not the paused position. Keep demonstration mode throughout these actions.
- Provide independent demo tempo, hand selection (both/RH/LH/metronome), metronome and subdivision controls, and loop settings. Shared musical settings are key, variation, arrangement and rhythm selection; chart and guidance use the same score. Practice tempo, position, count-in, repetitions, completion and recording remain practice-specific. Demo count-in may be independently configured or disabled.
- Preserve practice position and settings while auditioning a passage; returning to practice resumes the prior position. Demo actions must not modify practice active time, retries, repetitions, completion, achieved tempo, settings-used snapshots or recordings. Do not silently discard an unfinished attempt. Clearly distinguish demonstration and practice controls.
- In the lesson builder provide Play this chord, Play this bar and Play passage, using validated unsaved edits and their dependencies without saving or creating a plan. Bar preview includes both hands, multiple chords and timed figures. Invalid edits produce actionable errors without changing saved content.
- Keep existing chart hints, guidance, offline operation, instruments, timing, content and backup compatibility. Cancel scheduled notes and clicks on seek, stop, mode switch or navigation; preserve correct pattern phase and timing at range boundaries.

## Acceptance

1. In the editor change the first D7 in Life Before from F#3 A3 C4 to A3 C4 F#4; audition unsaved chord, bar 3 and bars 2–4, compare, cancel and verify saved lesson unchanged. The arrangement is provisional, not a verified transcription.
2. Seek back to bar 3 during or after pausing a demo; play/restart from bar 3, pause/resume without seeking, step bars, stop and loop bars 3–4. Verify correct highlighting, note timing, range boundaries and no stray voices.
3. Change demo tempo, hand selection and click independently of practice. Pause practice at bar 6, audition bars 5–6 repeatedly, return and resume at the saved practice position. Verify all practice statistics and settings remain unaffected by demo activity.
4. Test multi-chord bars, timed figures, transposition, rhythm phase/carry, 6/8, sampled and fallback audio, offline use and existing practice/recording/history behaviour. Check iPad portrait and landscape, touch targets and accessible control labels.
5. Record automated/browser evidence and outstanding physical iPad acceptance separately. Estimate PTUs before implementation; update central plan and README when delivered.



## Implementation and estimate

Estimated effort was 6 PTUs. Both activities use the existing Web Audio scheduler.
Each has its own transport and controls, and starting one pauses or stops the
other. The demo chart has its own cursor. Passage playback clips the full
resolved hit list so rhythm phase, carried notes and timed figures survive
range boundaries. Demo settings are session-local. No content or backup schema
change was required.

The lesson builder validates the draft before opening a preview. A later edit
invalidates the open preview so the next audition uses a fresh resolution.

## Verification

- Chromium imported the private Level 5 fixture and auditioned the unsaved
  D7 voicing A3 C4 F♯4, bar 3, and bars 2–4. Invalid pitches produced an error,
  and Cancel left the saved lesson byte-for-byte intact.
- Chromium tested seek to bar 3, restart, bar stepping, stop, pause/resume
  and range looping. It checked that seeking cancelled scheduled playback.
  Demo tempo, hand and click controls were independent. Practice paused at
  bar 6, demo loops played bars 5–6, and practice resumed at bar 6 with
  identical saved statistics, settings and recording data across the audition.
- Automated coverage checks transposition, 6/8, rhythm continuation,
  carried hits and timed figures at a clipped range boundary.
- Chromium checked portrait and landscape at iPad viewport sizes, saved
  practice history, synthesized fallback and sampled grand playback offline.
  Physical iPad audio, touch and Home Screen checks remain open.
