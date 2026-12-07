# Browser persistence and content exchange

## Current data management and reset — Release 43

Import into library handles portable content and optional starter material; Backup/Restore handles full application data; History owns review-text export. Settings offers Reset application and full backup before reset. Require typing RESET exactly, block active sessions and incompatible operations, clear app-owned local data/preferences/downloaded instrument samples, retain installed shell, return to Home with empty library and no automatic starter import. Do not clear unrelated origin data. Acceptance: cancel/wrong confirmation leaves data intact; backup then reset and restore including recordings; block active session/editor/incompatible operation; verify samples and preferences cleared, installed app retained and offline shell works; no starter reload. Implementation: d74ce711d92d, af4931675b74, 1197f37e56f6, 3d8462737ad6, b6eecb3b75fd. Physical acceptance open.


Status: agreed architecture; existing implementation plan reports browser storage and exchange implemented, device acceptance outstanding.

Static browser app with in-memory working state and local persistence. No backend, accounts or automatic sync. Manual export/import is the device transfer and backup mechanism. Distinguish full backup/restore (including recordings where present) from portable content bundles (lessons, songs, rhythms, plans and dependencies) and review text without recordings. Validate schema, IDs and dependencies, preview conflicts, keep existing IDs by default and require explicit replacement. Imported data is never executable. Preserve historical snapshots. Instrument samples are separate app resources and excluded from backups. MCP is deferred.

Acceptance: offline launch after initial visit on iPad Safari and installed app; full backup transfer with playable take; invalid/cancelled/unsavable restore preserves data; repeated content import is idempotent; explicit replacement preserves history. Measure recording storage pressure and recovery. Do not introduce a server to solve these issues. See [implementation plan](../IMPLEMENTATION-PLAN.md).
