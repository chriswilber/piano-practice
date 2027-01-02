# Piano Practice Studio

[Open Piano Practice Studio](https://chriswilber.github.io/piano-practice/)

Piano Practice Studio gives you a plan to work through at the piano. Practise
chord inversions, progressions, and broken-chord patterns with a timer,
metronome, and playable examples. Save notes and recordings so you can hear
your progress and decide what to practise next.

## Recover work and sync devices

In an editor, **Save** keeps the form open at the current position. **Save &
exit** saves and returns to the library or the calling form. **Cancel**
discards changes made since the last save.

The **Unsaved activities** footer shows work that is at risk in red and
browser-checkpointed work in amber. Open it to recover unfinished work after a
restart. Connect Dropbox in Settings to save completed work across devices.
[Setup and acceptance details](docs/design/persistence-release-72.md)

## Author sustain pedal

Select a bar in Lesson Builder and open **Sustain pedal**. Add **Pedal down** and **Pedal up** at beat positions such as `4&`. Use `1+5t` for precise timing shortly after the beat. For a legato change, strike the new chord, lift the pedal, then press it again while the new keys are held. Use **Show sustain pedal guidance** in Playback settings to control the cues. [Timing and transport details](docs/design/sustain-pedal.md)

## Navigation

Home is the launcher. Open a dedicated module and use Home to change tasks. An unfinished practice session is indicated on Home. In the lesson builder, Choose rhythm or Change rhythm opens contextual rhythm selection for lesson defaults and chord/section overrides. Save library resources independently, then explicitly select them to return to the originating draft. In the planner, Add lesson and Change lesson open the lesson library. Changing a lesson replaces its lesson-specific stages after confirmation. Cancel selection leaves the original association unchanged.

## Build a lesson and plan

1. Open **Lesson library**. If you imported the starter material, start with
   **Build major and minor triads**, then try **Keep common notes in chord changes** and
   **Build an accompaniment pulse**. Choose **New lesson** to write an
   exercise or song, or create a timed lesson with written instructions.
2. In a structured lesson, set the key, metre, tempo, and count-in. Add
   stages for different exercises or keys, and sections to divide a stage into passages.
   Use **Add stage with new music** for a separate exercise, or duplicate a stage
   in **Practice** to reuse its music in another key. Song arrangements are edited
   from the **Song library**. Enter chords in order and give each
   chord a duration in bars, tempo beats, note values, or ticks. Enter a
   slash chord such as `G/B` to fill the Bass field with B. The right-hand
   inversion stays independent. Leave Bass blank to use the chord root.
   In **Accompaniment and voicing**, choose a preset, **Explicit notes**, or
   **No notes** for each hand. Enter pitches with octaves, such as `F#4 A4 C5`.
3. Assign each hand a rhythm. Use **Rhythm library** to create or preview patterns.
   Choose a subdivision and slot count, then set each slot to Play, Hold or Rest.
   A Play slot with no note selector plays the whole voicing. `(1+2)` plays the two
   lowest notes together. Left-hand bass presets use `B` for bass, `R` for root, `F` for fifth, `T` for third and
   `O` for the octave above the bass.
4. Give the lesson default practice stages and preview them. In **Practice
   planner**, add the lesson with its default stages, then choose the
   repetitions or time, tempo, section or chord range, and rhythm
   for each stage. The estimate includes count-ins, retries, and learning
   time. The planner flags sessions that exceed your target. Use the **Stage**
   selector during practice to jump between exercises and keep separate results.

Open **Timed notes and fills** on a chord to enter a hand, onset, length
in tempo beats and pitches. **Add** plays alongside the accompaniment and
can hold a note through a chord change. **Replace** interrupts the pattern
for that hand within the chord.
Use **Bass octave** on an individual chord when the bass should move to a
different register, or enter a chord such as `Dsus4` for a sustained
suspension.

Chord rhythm overrides take priority over section settings, followed by the
stage and lesson defaults. Use **Simplified block chords** to practise
the harmony without the authored accompaniment. Archived definitions remain
available to plans that already reference them.

## Practise and review

1. Open **Practice**, choose a current practice plan, and select **Start
   practice**. Starting a plan from **Practice planner** also selects it.
   To practise a lesson by itself, choose it under **Practise an individual
   lesson**. The app uses its default stages.
2. **Start** runs the count-in and metronome for a structured stage. **Demonstration** plays the same score with its own tempo, hands and click. The chord chart and bar guidance show the
   rhythm and voicing for each hand. Written lessons offer a timer and an
   optional metronome.
3. Use **Practice and shared musical settings** to hear one hand at a time or
   adjust a permitted key, voicing, rhythm, or tempo. **Pause** and
   **Resume** keep your place. Select a bar while stopped to start an
   attempt from that bar with a fresh count-in.
4. Optionally record a take, enter the cycles you completed and add your
   rating and comments. **End session** opens the overall review. **History**
   keeps the ratings, notes and recordings with the practice material as it
   was when you played it.

Open **Demonstration** to hear a passage. Tap a bar on the demo chart to
seek, or choose an inclusive first and last bar and enable **Repeat demo
range**. **Restart demo** starts at the selected bar. **Resume demo**
continues from where you paused. Return with the practice **Resume**
button to continue your attempt.

In the Lesson builder, **Play this chord** auditions the chord row. Under
**Chord chart and hints**, select a bar and choose **Play this bar** or
**Play passage**. All three use the current unsaved draft.

Use **Resume practice** on the Practice home screen to return to an unfinished
session in the open app. A session stays open while you browse the libraries
or choose the next plan. Finish and save it before closing or updating the app.

The original exercises are in **Lesson library**. Older weekly plans move to
**Practice planner** on upgrade or when you restore an older backup. A lesson
or rhythm in use can be archived or removed from its dependents before deletion.
Deleting a plan leaves its lessons available.

## Read and write chord voicings

The bold note in an exercise or demo guide is the chord root, wherever it
appears in the voicing. In an exercise you write, use a chord name followed
by the notes in parentheses, such as `G (B D G)`. You can also write the
notes alone for familiar voicings with a clear root, or type `**G**` around
a note to mark the root yourself.

## Install on your iPad

Open the app in Safari and choose **Share → Add to Home Screen**. Turn on
**Open as Web App** if offered. Open it from the Home Screen once while
online to make it available offline. On a computer or Android, use
**Install app** if your browser offers it, or use the app in a browser tab.

When an update has downloaded, choose **Restart to complete the upgrade**.
Finish and save any open practice session or edits first. Your saved data
stays on the device when the app restarts.

## Back up, transfer, or share a review

Practice data is saved in the browser or installed app you use. To back it
up or move it to another device, choose **Data & review → Export full backup**.
The JSON file includes your libraries, current plan selection, history and available recordings. Open
**Import full backup** on the destination to load it. Importing replaces the
practice data on that device, so export a backup there first if you want
to keep its current data.

For a weekly review, choose **Data & review → Export review text**. You can
share that file with a teacher or use it to plan next week’s practice. It
includes your practice feedback and leaves out the audio.

## Import and share lesson content

Use **Export JSON** on a lesson, rhythm, or plan, or **Export library** to
share a collection. Lesson and plan exports include the rhythms they use.
Under **Data & review → Import content JSON**, select the file and review
the preview. Matching IDs are kept unless you explicitly choose to replace
them. A full backup is separate and restores the entire local copy.

For older lesson exports, see [Converting lessons to v4](docs/LESSON-CONVERSION-V4.md).

For authoring outside the app, start with the [example content file](example-content.json)
and use the [content schema](content-schema.json) for field names.
The app also checks musical compatibility and references when importing.
A fresh install starts with an empty library. Choose **Import optional starter material** under **Import into library**
to preview eight lessons, eight rhythms and two techniques. You can also import
the [starter JSON](content/studio-v1.json) from a file. The app saves imported
material locally for subsequent sessions and offline use.
The example includes a song with changing accompaniment and a slash-chord
plan. The slash-chord example plays G/B and D/F♯ for two beats each, then
offers a transposed voicing stage, a passing bass note, and a four-bar D chord.

## Project documentation

- [Design](docs/DESIGN.md) covers the app architecture, musical model, and design and development workflow.
- [Implementation plan](docs/IMPLEMENTATION-PLAN.md) tracks current status, priorities and acceptance criteria.
- [Decisions](docs/DECISIONS.md) records significant choices and their rationale.

### Piano sound and volume

Choose an instrument under **Settings → Piano sound** and preview it there.
The synthesised piano requires no additional download. Acoustic grand uses
recordings of a real piano and needs the optional sample pack for offline
playback. Settings shows its download size and installation status. You can
resume, cancel, reinstall or remove the pack, and switching to the synthesised
piano keeps any samples already installed. If the acoustic samples are
unavailable, playback uses synthesis and displays a message. If the previous pack
is installed, choose **Update acoustic piano** to get the eight-second bank.
The previous pack remains available offline until the update finishes.
[Listen to both banks](https://chriswilber.github.io/piano-practice/audio/comparison/).

**Piano volume** and **Metronome volume** are also available under **Playback
settings**. Set either slider to its minimum to mute that sound. Metronome
volume includes the count-in. These preferences stay on the device and apply
across practice, demonstration and previews. Practice backups exclude the
instrument samples and volume preferences.

[Sample attribution and licence](audio/salamander-v1/ATTRIBUTION.md)

### Chord charts and bar guidance

Structured practice stages show a chord chart above the beat indicator and
left- and right-hand bar guidance. Select a bar while stopped to inspect it or
restart there. **Practice and shared musical settings** controls which guidance and
hints appear. In the Lesson builder, open **Chord chart and hints** to preview
the variation, set phrase breaks and edit the generated hints.

## Unified musical workspace (agreed 6 December 2026)
Supersedes independent practice/demo transport requirements. One chart, guidance, selected start/end bars, shared tempo/key/voicing/rhythm/count-in/metronome/repetition settings and one transport. Stopped permits mode selection and Start; Running permits Pause and Stop; Paused permits Resume, Stop, tempo and repetition changes. Passage change while paused stops and resets position without discarding statistics. Mode changes never start playback. Demo plays both hands; Play defaults to LH & RH without machine notes, with LH only, RH only, LH user/RH machine and RH user/LH machine options. Machine-assisted Play remains Play. Demo and Play time contribute to total activity time; only Play contributes active playing time and eligible manually assessed full-stage repetitions/completion. Configuration and pause time excluded. Editor auditions reuse demo-only workspace without session assessment. Preserve recordings and backup compatibility; no historical migration requested.
