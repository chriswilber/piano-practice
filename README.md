# Piano Practice Studio

[Open Piano Practice Studio](https://chriswilber.github.io/piano-practice/)

Piano Practice Studio gives you a plan to work through at the piano. Practise
chord inversions, progressions, and broken-chord patterns with a timer,
metronome, and playable examples. Save notes and recordings so you can hear
your progress and decide what to practise next.

## Build a lesson and plan

1. Open **Lesson library**. Start with **Classic Ballad Progression**, the
   example song, or the 6/8 exercise. Choose **New lesson** to write an
   exercise or song, or create a timed lesson with written instructions.
2. In a structured lesson, set the key, metre, tempo, and count-in. Add
   voicing variations and sections, then enter chords in order. Give each
   chord a duration in bars, tempo beats, note values, or ticks. Enter a
   slash chord such as `G/B` to fill the Bass field with B. The right-hand
   inversion stays independent. Leave Bass blank to use the chord root.
   For custom voicings, enter pitches such as `F#4 A4 C5` over D7.
3. Open **Rhythm library** to create or preview a reusable rhythm pattern.
   Use one event per subdivision. `(MH)` plays both notes together, `–`
   sustains, and `.` rests. For a four-note right-hand voicing, use numbered
   positions such as `(1+4)`. The left hand uses `B` for the prescribed bass,
   `R` for the harmonic root, `F` for its fifth, `T` for its third, and
   `O` for the octave above the prescribed bass. Choose the rhythms each lesson permits.
4. Give the lesson default practice stages and preview them. In **Practice
   planner**, add the lesson with its default stages, then choose the
   repetitions or time, tempo, variation, section or chord range, and rhythm
   for each stage. The estimate includes count-ins, retries, and learning
   time. The planner flags sessions that exceed your target.

Open **Timed fills and passing notes** on a chord to add notes at a
particular time without shortening the chord. Write one figure per line,
for example `LH replace 3.5 0.5 F#3`. This plays F♯3 half a beat before the
end of a four-beat chord. `replace` interrupts the pattern in that hand
only. `add` plays alongside it. Time is measured in tempo beats from the
start of the chord. The player lists the figures under **Timed notes**.
Use **Bass octave** on an individual chord when the bass should move to a
different register, or enter a chord such as `Dsus4` for a sustained
suspension.

Chord rhythm overrides take priority over section settings, followed by the
stage and lesson defaults. Use **Simplified block chords** to practise
the harmony without the authored accompaniment. Archived definitions remain
available to plans that already reference them.

## Practise and review

1. In **Practice planner**, choose **Start practice session** beside a plan.
   **Start** runs the count-in and metronome. **Play demo** plays the same
   score. The player shows the current chord, the notes and rhythm for each
   hand, and what comes next. The bar display shows when each chord changes
   and how much of it remains. In 6/8, a dotted-crotchet tempo counts two main
   beats per bar.
2. Use **Playback and practice settings** to hear one hand at a time or
   adjust a permitted key, voicing, rhythm, or tempo for this session.
   **Pause** and **Resume** keep your place. **Restart attempt** begins
   again with a count-in and records an explicit retry.
3. Optionally record a take and listen back. **Re-record section** replaces
   it when the new recording is ready. Enter the cycles you completed,
   confirm the stage yourself, and add your rating and comments.
4. Choose **End session** to add overall feedback and save. **History**
   shows results and recordings using the lesson and plan as they were
   when you practised.

Existing plans and demos are available through **Weekly plans** in the
planner and **Exercise library** in the lesson library.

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
The JSON file includes plans, history, and available recordings. Open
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

For authoring outside the app, start with the [example content file](example-content.json)
and use the [content schema](content-schema.json) for field names.
The app also checks musical compatibility and references when importing.
The example includes a song with changing accompaniment and a slash-chord
plan. The slash-chord example plays G/B and D/F♯ for two beats each, then
offers a transposed voicing stage, a passing bass note, and a four-bar D chord.

## Project documentation

- [Design](docs/DESIGN.md) covers the app architecture, musical model, and design and development workflow.
- [Implementation plan](docs/IMPLEMENTATION-PLAN.md) tracks current status, priorities and acceptance criteria.
- [Decisions](docs/DECISIONS.md) records significant choices and their rationale.

### Demo piano sound

Open **Data & review → Piano sound** to download the optional acoustic grand
(2.41 MB), select it for demos, or preview either instrument. After installation
the samples play offline in the same browser or installed app. Browser storage
can be cleared or evicted. If that happens, demos use synthesis and tell you
that the acoustic pack is unavailable. You can resume a partial download,
reinstall the pack, or remove it here. Practice backups exclude the instrument.

[Sample attribution and licence](audio/salamander-v1/ATTRIBUTION.md)

### Chord charts and bar guidance

Structured practice stages show a chord chart above the beat indicator and
left- and right-hand bar guidance. Select a bar while stopped to inspect it or
restart there. **Playback and practice settings** controls which guidance and
hints appear. In the Lesson builder, open **Chord chart and hints** to preview
the variation, set phrase breaks and edit the generated hints.
