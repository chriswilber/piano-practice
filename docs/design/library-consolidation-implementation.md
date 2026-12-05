# Library consolidation implementation plan

Estimated effort is 7 PTUs, including migration and regression checks.

1. Move supplied material into a versioned content bundle using the existing content format. Load that bundle through the same validation and merge path used for imports. Track supplied IDs already seen so additions can arrive on upgrade and deliberate deletions stay deleted.
2. Convert legacy exercises and weekly plans in memory before writing a single validated backup snapshot. Reuse lesson IDs where content matches. Preserve old plan snapshots as separately editable lessons where their wording differs. Keep history snapshots and recordings intact.
3. Build on the existing library editors for view, edit, duplicate, export and dependency-aware deletion. Replace the legacy menus with the Practice hub and four primary navigation entries.
4. Test clean load, repeat migration of releases 2–4 backups, edit and deletion across upgrades, dependency checks, selection, session resume, audio and chart regressions, import/export and offline use.

The audit found two legacy playback paths. The structured player already reads the shared score model. The old Exercise playback hard-codes selectable phrases and holds newly struck notes to the end of the bar, even when an intervening note is struck. Existing ordinary rhythm holds extend just the immediately preceding note group. Add the optional `holdToChordEnd` rhythm property to express the older release behaviour in the current engine. Default legacy demonstrations convert at 4/4 with the original pitches and rhythm choices. Other metres can be authored in the lesson editor. Free-form exercise instructions stay as written lessons.

The old editor allowed durations outside the current timed lesson limits. Accept the historical range for written/timed material so migration can retain it. Normal structured timed stages retain the existing range and cycle rounding. The optional `exactTime` stage setting preserves the original weekly-plan timer duration independently of the demo cycle. Release 4 generated a parallel set of written lesson mirrors. Upgrade an untouched mirror to its supplied structured equivalent and preserve independently edited copies. Historical sessions already contain their own snapshots and need no conversion.


## Implementation decisions

- The manifest lists bundles relative to `content/`. Release 12 ships one atomic
  bundle in the existing portable format. New supplied IDs can be published
  by changing the manifest and its JSON bundles. Automatic updates leave IDs
  previously seen alone. An explicit import can re-add a deleted item or
  replace an existing definition.
- The bootstrap validates supplied bundles before merging them into browser
  storage. If conversion or validation fails, the previous saved JSON remains
  available for recovery. Full backups now use version 5. The app still accepts
  the legacy full-backup formats and portable content versions 1–3.
- The visible rhythm library supports deletion. The internally required
  **No accompaniment** rhythm remains a selector option. Existing library
  editors and reference validation handle both supplied and personal material.
- Practice settings and the current plan are stored locally. Session progress
  can be resumed after navigating away within the open app. End and save a
  session to retain it across app restarts.

## Acceptance evidence

- Run `node --test tests/content-library.test.cjs` for conversion of legacy exercises and weekly snapshots, preservation of recorded history, upgrade of written mirrors and their planner stages, supplied additions and deletions, and the original staggered note releases. All four tests passed.
- A fixture built from the release 11 seed verified release 4 migration and a legacy-only restore. It covered custom wording, original plan ordering and duration, a locally edited supplied lesson, and recording data. Repeat conversion yielded the same library and invalid data left the input intact.
- Chromium passed create, view, edit, duplicate and delete for the three libraries. It verified blocked rhythm and lesson deletions, current plan selection across reload, planner selection on start, clearing a deleted selection, individual written practice and its metronome, and resuming after choosing another plan.
- Chromium verified the structured chart and both piano sounds, restored old and new full backups, and checked that recorded history survived source deletion. The app reloaded offline with the saved library. The navigation fit portrait and landscape at iPad dimensions and a narrow phone viewport.
- Physical iPad testing, including Home Screen behaviour, touch layout and microphone playback, remains open.
