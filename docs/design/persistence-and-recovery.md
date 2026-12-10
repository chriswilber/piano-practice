# Persistence and recovery — 8 December 2026

## Agreed architectural principles
1. Every explicit Save action commits the completed activity to permanent storage. No second save is required. Validate and commit locally immediately, then persist the committed snapshot to the configured permanent store; report success only on acknowledgement. Failure retains local changes and exposes retry. Save does not publish unrelated unfinished drafts.
2. Periodic local browser checkpoints facilitate recovery between saves, including incomplete or invalid editor drafts and unfinished practice. Checkpointing is not committing. Recover the activity as unfinished; preserve cancel and validation semantics. Checkpoint failures must be visible.
3. A common status banner continuously informs the user how much work has occurred since the last successful local checkpoint and permanent save, independently. Distinguish no changes, outstanding changes, saving, failure and unavailable storage. Do not equate elapsed idle time with work. Track revision coverage, activity units and successful timestamps. Never claim recoverability before successful local write or permanence before remote acknowledgement.

## Unsaved activities

Show a thin footer bar labelled **Unsaved activities** on every screen. Size its two contiguous segments by outstanding musical activity units. The label, status details and accessible text use plain language and keep the measurement internal.

- **Amber** shows outstanding work covered by a successful browser checkpoint.
- **Red** shows outstanding work still at risk because a successful browser checkpoint has yet to cover it.
- An empty bar indicates no outstanding work.

Use 300 units across the full width. Whenever work is at risk, show at least 3 CSS pixels of red, reserving space for it even if amber would otherwise fill the bar. Cap the displayed total at full width and keep tracking the full outstanding amount. A full amber bar is a quiet cue to save at the next natural break. The expanded details can say “You’ve built up a substantial amount of unsaved work. Save when you’re ready.” Use the cue without interrupting practice, and reserve stronger warnings for checkpoint and save failures.

A successful checkpoint moves only the covered red work to amber. A successful permanent save clears only the work it committed. Later edits and unfinished drafts remain outstanding. Failed writes leave the corresponding work outstanding. Use revision coverage to classify work, including concurrent changes and restored activity.

Tapping the bar shows whether work is checkpointed on this device or still at risk, the last successful checkpoint and permanent save, and any applicable storage errors and retry actions. State explicitly when permanent storage is unconfigured. Make status and failures available without relying on colour.

### Musical activity units

| Activity | Internal weight |
| --- | --- |
| Add, remove or change a lesson chord, including voicing, onset or duration | One per affected chord event |
| Add, remove or edit a fill or extra-note figure | One per affected figure |
| Change a lesson tempo, key or default rhythm | One per setting changed |
| Edit a rhythm pattern | One per affected beat |
| Add, remove or edit a practice-plan stage | One per affected stage |
| Complete a bar in Practice mode | One per pass |
| Listen to a complete bar in Demo mode within a practice session | One per pass. Practice repetition counts stay unchanged. |

Count an editor change when it is applied to the working draft. Changing multiple properties of the same chord in a single edit counts once. Applying that edit to four chord events counts four times. A four-bar passage practised twice counts eight times. Navigation, idle time, saving and checkpointing add zero units.

Test ordinary and saturated bars across screens and on iPad, including a single unit of red against a full amber bar, repeated checkpoints during a long practice session, the quiet save cue, and edits made while a write is in flight.

## Proposed architecture and sequencing
Browser-only application, no application server. Local working copy supports responsive offline operation. Separate activity drafts/checkpoints from committed application data and persistence service. First implement local lifecycle, recovery and status; then provider-independent persistence abstraction; then optional personal cloud storage. Until permanent provider exists, explicitly show not configured; do not describe browser storage as permanent. Preserve existing backup/export/import. Dropbox is a candidate, not a final provider decision. Evaluate OAuth PKCE, Safari/PWA behaviour, revision-conditional writes, recording storage and conflict recovery before implementation. No silent overwrite or automatic replacement of active work. Explicit Save initiates permanent commit; periodic checkpoints are local, not periodic cloud commits. Concurrent edits during upload remain outstanding. No reliance on browser unload for successful upload.

## Acceptance and open design
Test interrupted draft and practice recovery, cancel, invalid draft, local write failure, offline save, remote failure/retry, changes during upload, clean idle state, and unconfigured permanent storage. Audit current recovery coverage including recordings; do not assume existing checkpoint support. Define checkpoint cadence and nested-save behaviour during implementation design. Cloud provider and conflict UX remain open. The first coding phase is the local activity lifecycle, recovery and Unsaved activities bar. Preserve the lesson builder’s draft and validation behaviour.

## Future option: sync with a library file

**Status: agreed design direction, deferred behind current priorities.**

| Option | Role |
| --- | --- |
| Dropbox sync | Direct app-managed synchronisation. Keep it available as a separate option. |
| Sync with library file | User-initiated synchronisation through one shared file in an OS-synced folder, such as iCloud Drive or OneDrive. The OS and storage provider distribute the file between devices. |
| Backup/Restore | Independent snapshot for safekeeping, transfer or recovery. Restore deliberately replaces the local library. |

**Sync with library file** starts with **Choose file**. On first use in each browser or installed web app, selecting the shared library establishes the baseline revision. On iPhone and iPad, the manual flow asks the user to select the file when checking it and to choose the folder and filename when exporting. The flow works whether or not the system picker remembers the previous folder. Once exported, the app can report the export result. Delivery to other devices is handled by the storage provider.

Compare the selected file's revision with the last shared revision known to this device and the committed local library:

- If the shared revision is unchanged and the local library has changes, offer an export as the next revision.
- If only the shared library has changed, load the newer committed data without replacing an open draft.
- If both have changed, preserve both, combine independent changes such as a new practice session and a lesson edit, and ask the user to resolve conflicting edits before replacing either version.
- If neither has changed, report that there is nothing to export.

Local **Save**, **Save & exit** and recovery checkpoints continue to work independently of the file picker. The file-based workflow requires no provider API key or developer account from the user. Existing Dropbox functionality and Backup/Restore remain available.

## First Dropbox sync on a device with saved work

Release 111 adds a review for a device with saved work connecting to an existing Dropbox library for the first time. Open **Settings → Check Dropbox** to inspect how the two libraries will be combined.

The review includes lessons, rhythms, practice plans, techniques and practice sessions, including their recordings. Entries found on only one side are retained because a first connection has no shared history of deletions. Identical entries are included once. When an ID has different versions, the user chooses a version for that entry. Independent changes to learning allowances are combined, with a choice when both sides changed the same allowance differently from its default. The review offers both source snapshots as exports.

Apply validates the combined library and submits it against the Dropbox revision that was reviewed. A change to that revision requires a fresh review. The device library is updated after Dropbox acknowledges the write and only if the device library is still the one reviewed. Cancelling leaves both libraries in place.

Acceptance: create a history entry with a recording on an unconnected device, edit a lesson on the connected device, then review and apply the first sync. Both changes should be present on the newly connected device and in Dropbox. A second test should change the same lesson on both devices and verify the version choice, cancellation and rejection of a stale Dropbox revision.
