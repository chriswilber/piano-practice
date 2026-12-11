# Chart-first Lesson Builder

## Control inventory and placement

| Existing control | Location in the chart-first builder |
| --- | --- |
| Arrangement and section selectors, naming, order and instructions | Above the chart in arrangement and section settings |
| Lesson, arrangement and section rhythm defaults, compatible rhythm library, practice permissions | Existing settings and library workflow |
| Preview key, tempo, selected-bar and passage audition, volume and pause/stop | Chart toolbar and Demo transport |
| Bar copy, paste, move, deletion and section append | Existing chart and section commands |
| Chord symbol, movable onset, duration and units, carry and rhythm phase | Chords, in chronological order |
| Left- and right-hand preset or explicit pitch voicings, octaves and rhythm overrides | **Voicing and timing** in the chord editor |
| Independent pivot/preset or explicit bass pitches, octave, rhythm and hold | Bass, with controls bound to the original span |
| Instructions, legacy chart-only changes, copy/paste/reorder/duplicate/remove, chord audition | Chord detail |
| Chord-relative techniques and custom notes, technique octave, copy and paste | Techniques and Custom notes, using the existing span-relative editors |
| Section-relative fills, positions, subdivision and holds | Fills, using the existing timed fill editor |
| Independent pedal onset, direction, add and remove | **Expression → Pedal**, with selection mirrored in the playing guide |
| Chart hints, line breaks and advanced markings | Presentation |
| Practice stages and lesson settings | Existing pages of the builder |

## Implementation boundaries

The builder uses the existing arrangement format, edit commands, resolver and audio scheduler. Bass entries edit the original bass fields at the associated chord onset. The independent hold can outlast that chord. Section-relative fills keep their original timing. Opening or collapsing the panes is a view action, and the Demo starts from the current draft.

The Demo guide uses resolver tick intervals for highlights and shows a continuation for a chord whose key release falls after the next beat. Each pedal action has a separate cue. Up and down at the same tick appear in authored order, alongside the note attacks at that tick. Highlighting is part of the builder view and does not schedule or reschedule audio.

## Release 112 verification

| Check | Result |
| --- | --- |
| Open, save unchanged, reopen and compare harmony, attacks, key releases, sounding releases and ordered pedal | Passed with the synthetic chart-first fixture |
| Two-beat chord hold versus repeated one-beat chords | Passed in the guide and resolved hit comparison |
| One-field chord and bass edits preserve the other hand, bass hold, offbeats and pedal | Passed |
| 768 × 1024 touch-enabled layout, bar navigation, simultaneous collapse and reopen, draft and selection retention | Passed in Chromium |
| Demo opens the two panes and highlights the offbeat, fill, chord and matching same-onset pedal cues | Passed in Chromium |
| Existing lesson builder, chord flexibility, contextual rhythm, persistence, instrument and sample-bank browser checks | Passed in Chromium |
| Node regressions, technique resolver and both bundled content validators | Passed |
| Physical iPad and private Imagine arrangement | Pending user acceptance |

The chart-first browser test runs with `CHROMIUM_PATH` and `BUILDER_TEST_URL` set against a local HTTP server. Its fixture is generated from bundled example data and contains original synthetic parts.

## Release 113 chord notation

- Enter a slash symbol such as `G/B` in **Chord symbol**. The written bass is saved as optional `chartBass` and transposes with the harmony. Older lessons without the field retain their existing chart spelling. Editing **Bass** preserves that spelling. Set the actual bass pitch in **Bass**.
- Choose **Add to bar → Chord repeat** and enter a beat or subdivision inside the preceding chord's duration. That chord can hold across several beats while its repeat marks trigger fresh attacks in each voiced chord hand. The repeat offsets follow the source chord and do not create additional chord spans or restart the bass pattern. You can remove an individual repeat from the chord detail.
- For `Cadd9 / / Cmaj7` in 4/4, start the Cmaj7 on beat 4 and add repeats on beats 2 and 3 inside the Cadd9. The two slashes stay linked to the Cadd9 voicing. Chart-only legacy harmony changes require an authored chord change before adding a repeat under the new symbol.

## Release 114 slash-bass playback

A written slash such as `G/B` supplies B at the chord onset when the bass is inherited. The default uses the bass octave and is resolved at playback without adding an authored bass entry. Explicit bass pitches, rhythms and silence take precedence. A bass already sounding at the change can supply the inversion without a fresh bass attack.

The playing guide compares the written slash with the lowest sounding pitch at the chord change, including key and pedal holds. It shows an advisory for a disagreement and plays the authored notes. Later passing notes and explicit silence do not trigger the advisory.

## Builder Demo, independent chord starts and bar hints

Build and Presentation share a passage timeline directly below the chart. Selecting a bar sets the default Demo range to that bar. The Start and End handles can set a passage anywhere in the arrangement using the current draft. The chart shades the selected span, including partial bars. In Build, the bar heading, editor and guidance follow the playhead together, and scrubbing keeps a collapsed bar view closed. Focusing a bar editing control pauses an active Demo. Pause, resume, restart, seek and loop stay within the chosen passage. Demo uses the shared playback scheduler without updating practice state.

Practice places its passage timeline below the chart, followed by Play/Demo controls, Playback settings and collapsible bar guidance. Range handles select whole bars. Dragging the playhead inspects the chart and guidance, and active playback resumes at the new position on release. Skipped music earns no practice time or completed-bar credit. The playhead is locked while recording.

Chord positions can be edited directly. An explicit start is measured in ticks from the section start. Moving a chord preserves its duration and the positions of the other chords. Overlapping chord notes remain in the authored playback and guidance. Chart symbols follow their own onsets and the chart marks periods of overlap.

Custom bar hints use section-relative ticks so they can be placed over a chord, fill or rest. Existing chord hints retain their attachment unless moved outside the chord, when the wording and visibility carry over to a bar hint. Bar operations move or copy positioned hints with their bars.
