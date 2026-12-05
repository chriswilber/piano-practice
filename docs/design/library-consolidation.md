# Library consolidation and navigation redesign

Agreed direction, 5 December 2026. Consolidate legacy Exercise library into Lesson library and separate musical content from executable code. Provide create, edit, duplicate, delete and export for lessons, rhythms and practice plans; reuse existing editors. Use the existing JSON schema for optional user imports, with stable IDs and validation. Save imported content locally for offline use and preserve local edits and deletions across upgrades. App installation and startup do not load practice material.

Migrate supplied and personal legacy exercises and weekly plans safely and idempotently, preserve history and recordings, remove redundant legacy interfaces and playback paths after verification; retain older backup import compatibility. Block deletion that would break references, explain dependencies, confirm deletion, never cascade automatically. Preserve history snapshots.

Four primary navigation options: Practice (music stand with stave and notes, visually prominent), Practice planner (calendar), Lesson library (open book), Rhythm library (waveform). Use consistent offline monochrome SVG icons, descriptive subtitles, secondary History, Data & review and existing settings. Responsive iPad portrait/landscape.

Practice: proposed explicit remembered current plan, name/stage count/estimate, start/resume, choose another plan, individual lesson using default stages without permanent plan. Starting from planner selects current plan; deleting selected plan clears selection. Never silently discard unfinished session.

Preserve existing musical model, chord chart/hints/guidance, timing, audio, count-in, variations, history, recordings, backup/import/export and offline operation. Acceptance: migration without loss or duplicates; no broken references; CRUD all three libraries; deleted supplied content does not reappear; history survives edits/deletion; plan selection persists; individual lesson practice; old/new backup restore; regression tests and iPad portrait/landscape offline checks.

Audit legacy source before implementation; identify conversion gaps, produce implementation plan and PTU estimate. Directory layout, dependency deletion policy and current-plan interaction details are proposed design defaults for review. Update central documentation and README during implementation. Release 12 implements this design. See the [implementation record](library-consolidation-implementation.md) for the chosen defaults and acceptance results. Physical iPad acceptance remains open.
