# Browser persistence and content exchange

Status: agreed architecture; existing implementation plan reports browser storage and exchange implemented, device acceptance outstanding.

Static browser app with in-memory working state and local persistence. No backend, accounts or automatic sync. Manual export/import is the device transfer and backup mechanism. Distinguish full backup/restore (including recordings where present) from portable content bundles (lessons, songs, rhythms, plans and dependencies) and review text without recordings. Validate schema, IDs and dependencies, preview conflicts, keep existing IDs by default and require explicit replacement. Imported data is never executable. Preserve historical snapshots. Instrument samples are separate app resources and excluded from backups. MCP is deferred.

Acceptance: offline launch after initial visit on iPad Safari and installed app; full backup transfer with playable take; invalid/cancelled/unsavable restore preserves data; repeated content import is idempotent; explicit replacement preserves history. Measure recording storage pressure and recovery. Do not introduce a server to solve these issues. See [implementation plan](../IMPLEMENTATION-PLAN.md).
