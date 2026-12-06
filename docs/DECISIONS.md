# Significant design decisions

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
