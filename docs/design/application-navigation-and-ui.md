# Application navigation and UI framework

## Current navigation and presentation — Release 43

Supersedes conflicting Home, session replacement, independent transport and presentation requirements below. Home secondary actions are History, Import into library, Backup/Restore and Settings; Technique library is a primary resource module. Practice home offers Resume practice and End session (existing review/save/discard). Changing current plan never changes an unfinished session. Starting another activity always requires Save and start new, Discard and start new, Resume existing session or Cancel, including untouched sessions. Failed save preserves existing session. Return after exit to originating module where known, otherwise Home. No nested practice sessions.

Shared presentation rules apply throughout: align labels with labels and controls with controls; centre standalone checkboxes against neighbouring controls; supporting text below controls without shifting alignment; consistent spacing and minimum 44 CSS px control height; responsive narrow-screen layouts. British English: practice noun, practise verb; application name Piano Practice Studio. Loaded release metadata appears unobtrusively bottom right on Home and bottom of Settings.

Acceptance (open): exercise every replacement choice with untouched and worked sessions, plan selection without replacement, failed save, origin return/fallback; inspect all editors, playback settings, assessment and selectors on phone/iPad portrait/landscape and desktop; verify actual loaded release, not repository head. Implementation: d74ce711d92d, 1593d56be466, 645070ee2eca, d4a2b63599b6, 945ae7131ada, 32b4570642e1.


Agreed 6 December 2026. Requirements, not implementation evidence. Supersedes conflicting navigation/presentation details in the library consolidation design; retains its data and migration requirements and the musical preview/transport separation.

## Home and module screens
Launch into a dedicated Home screen, including indication of an unfinished practice session. Practice is the dominant large dark-green tile with a white music stand/staff icon and relevant session/plan status. Below it, smaller full-width rows for Practice planner, Lesson library and Rhythm library; secondary links History, Data & review and Settings. No module content below the Home menu. Retain the existing warm neutral and green visual palette.
Each module has a dedicated screen with a clear title and Home control, not a persistent global menu or a resized version of the Home tiles. Within modules use contextual Back with destination label where helpful. Practice setup prioritises Resume practice when unfinished, current plan and Start practice, changing plan and individual lesson practice. Keep practice controls more prominent than demonstration controls.
Planner and library lists use compact cards, visible primary task actions (e.g. Start practice and Edit on a plan), and an ellipsis overflow for secondary actions (e.g. View, Duplicate, Export JSON, Delete). Preserve all existing functions. Destructive actions require appropriate confirmation and dependency checks. Consistent typography, spacing, icons, solid dark-green primary actions, outlined secondary actions and named contextual actions with right arrow. Touch-friendly, no hover dependence, responsive portrait/landscape/desktop. Consistent search/filter/sort where appropriate and useful empty states.

## Navigation principles
Home provides general navigation; modules provide task-specific navigation. Return to Home by default to change module. Cross-module navigation is an exception justified by the task in progress, not a general shortcut menu. Examples: planner to practice, lesson library to practice, practice setup to plan selection/management, completed practice to review, history to practise again. Preserve practice snapshots; do not mutate an active attempt through library editing. Contextual actions describe the task, not merely the destination. Examples are not an exhaustive whitelist; apply the principle to future workflows.

## Module autonomy and resource selection
The caller owns the association and its requirements, not the destination library contents or management workflow. Navigate according to intent, not anticipated implementation. A caller requests a resource with relevant constraints and current resource ID (if any); the destination owns browsing, compatibility, creation, editing, copying, validation and selection. Return a stable resource ID or cancellation; caller applies the association to its draft. Use shared library/editor functionality in standalone and contextual selection modes, not duplicate editors or bespoke creation shortcuts.
Lesson editor: one contextual action per rhythm association, labelled Choose rhythm if unassigned, Change rhythm if assigned. Both open Rhythm library selection mode, preselect current rhythm where applicable and initially show compatible hand/metre patterns. Preserve all applicable musical constraints and validate returned selection. User may browse, select existing, edit existing, create from scratch or copy an existing rhythm and edit the copy. Shared edits must identify impact and retain dependency safeguards. Creating a copy must not alter original. Saving a resource and assigning it are distinct: after saving, make it available for selection; only explicit Use selected rhythm (or equivalent) returns the association. Cancel returns without changing the association. Choose/change refers to association; Edit refers to underlying resource.
Practice planner: Add lesson opens Lesson library selection mode; Change lesson replaces an existing association. Same browse/create/copy/edit/select workflow and explicit return. Newly selected lesson is added/replaced in plan draft, ready for practice configuration. Current plan selection follows Choose plan / Change plan convention (retain existing meaningful wording where appropriate). Standalone library mode retains normal management functions and Home navigation; contextual mode identifies originating item and provides Return to lesson/plan, selection and cancellation.

## Context and persistence
Support nested contextual navigation (plan draft -> lesson library/editor -> rhythm library/editor -> lesson draft -> plan draft). Maintain a navigation context stack or equivalent, retaining originating draft, selection, scroll position, return destination and completion intent. Separate navigation state, editing state and persisted data. Browser Back must respect contextual return and unsaved-change protection. Home escape must protect all affected drafts; save/discard/continue editing as appropriate. Do not silently save/discard on navigation. Saved library resources remain independently persisted even if the originating lesson/plan is later cancelled; no cascading rollback. Cancelling selection leaves the association unchanged, but does not undo explicitly saved library changes. Preserve unfinished practice position, statistics and snapshots across navigation; maintain independent demo/practice state and single audible transport. Do not regress offline operation, existing local data, imports/exports, history or backup compatibility. Implementation details and full page vs modal presentation are delegated to development, subject to these behaviours.

## Acceptance
1. Launch Home; Practice clearly dominates, unfinished session visible; enter each module and confirm Home menu disappears, clear title and Home return. Verify compact planner cards, overflow actions and destructive safeguards.
2. From a new lesson choose a rhythm; from an existing association change rhythm; preselection and compatibility work. Browse and select existing without editing. Create from scratch, copy and edit without modifying original, and edit shared resource with impact safeguards. Explicit selection returns correct ID; cancellation preserves association. Verify standalone library retains management functions.
3. From an unsaved plan add a lesson, create lesson, choose rhythm, create/copy rhythm, save and select it, return to lesson, save and select lesson, return to plan. Preserve all drafts, selections and scroll positions; repeat with cancellation at each level. Change existing lesson without losing unrelated plan configuration; validate affected configuration.
4. Save a rhythm then cancel lesson; rhythm remains. Save lesson then cancel plan; lesson remains. Cancel unsaved resource creation; no resource created. Save resource but select another; only selected ID is associated.
5. Exercise Home, contextual Back and browser Back with clean/dirty and nested drafts; no silent loss or implicit save. Resume unfinished practice with unchanged position/statistics; demo and practice remain separate.
6. Verify touch targets, visual hierarchy and layout on iPad portrait/landscape and desktop. Test existing musical preview, practice, library CRUD, dependency validation, history, backup/import/export and offline regression. Record automated/browser evidence separately from physical iPad acceptance.

## Compact library and planner presentation — refinement, 6 December 2026

Physical iPad screenshots show oversized cards and inline expanding action rows. Hiding buttons alone does not improve information density. This refinement supersedes the earlier compact-card wording.

Use a single compact list with subtle row separators for Lesson library, Rhythm library and Practice planner, with resource name and relevant metadata/description on the left and primary actions plus vertical ellipsis aligned on the right. Avoid large per-item card padding, unnecessary blank space and separate action rows on sufficiently wide screens. Keep comfortable touch targets (at least 44 CSS px for interactive targets), allow wrapping on narrow screens, and retain all existing actions. Home is the only general navigation control at standalone module root; contextual Back/Return is shown only when it has a distinct destination. Make the module title the dominant heading and application name secondary. Align New lesson (or equivalent) with module heading where space allows; use a compact search field with accessible label.

Overflow is an anchored floating menu, not an inline disclosure or expanding row. Opening/closing it must not change row height, list position or scroll position. Use a vertical ellipsis without a disclosure triangle, readable menu labels, optional meaningful icons, distinct destructive styling, dismissal on outside tap/Escape and appropriate keyboard/focus handling. Keep menus within viewport, including bottom rows. Preserve confirmation and dependency checks. In contextual selection mode retain selection controls and originating context; do not confuse selecting with editing.

Reference wireframe (illustrative, not exact pixel specification):

```text
⌂ Home                                      Piano Practice Studio

Lesson library                                      [+ New lesson]
[ Search lessons…                                                ]

┌─────────────────────────────────────────────────────────────────┐
│ Classic Ballad Progression                        [Edit]  ⋮    │
│ Structured exercise · Chord fluency                             │
│ Change voicings with a steady pulse.                            │
├─────────────────────────────────────────────────────────────────┤
│ Ballad with a changing accompaniment               [Edit]  ⋮    │
│ Song · Chord fluency                                            │
│ Change voicings with a steady pulse.                            │
├─────────────────────────────────────────────────────────────────┤
│ Flowing chords in 6/8                              [Edit]  ⋮    │
│ Structured exercise · Chord fluency                             │
│ Change voicings with a steady pulse.                            │
├─────────────────────────────────────────────────────────────────┤
│ Inversion warm-up                                 [Edit]  ⋮    │
│ Unstructured exercise · Existing exercises                     │
├─────────────────────────────────────────────────────────────────┤
│ Two common notes                                  [Edit]  ⋮    │
│ Unstructured exercise · Existing exercises                     │
└─────────────────────────────────────────────────────────────────┘

Floating menu anchored to the selected row's ⋮:
                         ┌─────────────────┐
                         │ View            │
                         │ Practise        │
                         │ Duplicate       │
                         │ Archive         │
                         │ Export JSON     │
                         │ Delete          │
                         └─────────────────┘
```

Use large activity tiles only on Home; compact scannable lists in libraries/planner; spacious grouped controls in editors; large readable musical information in player. Planner retains visible Start practice and Edit. Rhythm rows show relevant rhythm metadata rather than lesson metadata. Practise is a contextual lesson action as already agreed; retain existing actions and permissions.

Additional acceptance: compare before/after at the same iPad portrait viewport and text scale with the same data. Aim to fit at least six ordinary lesson rows where the reported layout showed five, without clipping information or reducing touch targets; long descriptions may wrap. Verify menu opening causes zero list reflow, dismissal and action execution, viewport edge positioning, keyboard and touch operation, standalone and contextual modes, and equivalent compact presentation in all three modules. Capture before/after screenshots and report actual visible row counts; physical iPad acceptance remains separate from browser emulation.

## Unified musical workspace (agreed 6 December 2026)
Supersedes independent practice/demo transport requirements. One chart, guidance, selected start/end bars, shared tempo/key/voicing/rhythm/count-in/metronome/repetition settings and one transport. Stopped permits mode selection and Start; Running permits Pause and Stop; Paused permits Resume, Stop, tempo and repetition changes. Passage change while paused stops and resets position without discarding statistics. Mode changes never start playback. Demo plays both hands; Play defaults to LH & RH without machine notes, with LH only, RH only, LH user/RH machine and RH user/LH machine options. Machine-assisted Play remains Play. Demo and Play time contribute to total activity time; only Play contributes active playing time and eligible manually assessed full-stage repetitions/completion. Configuration and pause time excluded. Editor auditions reuse demo-only workspace without session assessment. Preserve recordings and backup compatibility; no historical migration requested.

## Resource primary actions — refinement, 6 December 2026

The primary action reflects the intended use of a resource, not its administration. Supersedes earlier visible Edit actions and the earlier wireframe's action labels. In standalone Lesson library, make Practise the sole visible primary row action for active lessons; move Edit into the existing floating ellipsis menu alongside View, Duplicate, Archive, Export JSON and Delete. In Practice planner, Start practice is the sole visible primary row action; move Edit into overflow, preserving other actions. Rhythm library retains Edit as primary because rhythms are authored resources rather than standalone practice sessions. In contextual selection mode, selection is primary; preserve existing explicit selection/return semantics, compatibility and originating draft. Do not start practice from a selection workflow. Keep compact row layout, touch targets and zero menu reflow.

Reference wireframe (illustrative):

```text
Lesson library                         [+ New lesson]
[ Search lessons…                                    ]
┌─────────────────────────────────────────────────────┐
│ Life Before – Level 5 Expressive                    │
│ Practice (Rising D7)              [Practise]   ⋮    │
│ Song · Songs                                       │
└─────────────────────────────────────────────────────┘
                                      ┌──────────────┐
                                      │ View         │
                                      │ Edit         │
                                      │ Duplicate    │
                                      │ Archive      │
                                      │ Export JSON  │
                                      │ Delete       │
                                      └──────────────┘
```

Retain Archive for now as a reversible retirement mechanism, not a transfer to another storage location or a storage-saving operation. Existing implementation sets an archived flag; archived resources are hidden by default and generally excluded from new associations, while existing references remain. Show archived exposes them and Restore reverses retirement. Preserve dependency safeguards and existing archived-resource behaviour; no deletion or migration of archived data requested. Keep Archive/Restore in overflow and Show archived low prominence. Do not offer Practise as primary on archived lessons; preserve management and restoration access.

Acceptance: active lesson row offers Practise directly and opens the selected lesson's practice workflow; Edit and other management actions remain accessible through floating overflow. Plan row offers Start practice directly, with Edit in overflow. Rhythm row retains Edit. Contextual selection remains primary and returns correct resource without losing drafts. Verify archived resources remain hidden by default, can be shown/restored, and existing references remain valid. Check narrow iPhone and iPad layouts, no menu reflow, accessible touch targets, no regression to practice/session protection.
