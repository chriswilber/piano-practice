# Release 73 · Sustain pedal

[Architecture decision](../DECISIONS.md#sustain-pedal-architecture-8-december-2026)

## Authoring and practice

In the lesson builder, select a bar, open **Sustain pedal** in the desired span and choose **Add pedal action**. Pick **Pedal down** or **Pedal up** and edit the onset. Use `4&` for a subdivision, `2:1e` for a position in a span that crosses bars, or `1+5t` for beat 1 plus five ticks. A crotchet has 96 ticks. The builder auditions draft actions before Save.

Guided display shows the exact pedal cues beside the relevant beat and indicates when a bar starts with the pedal already down. **Show sustain pedal guidance** in Playback settings controls these cues independently of the note guidance.

## Timing and playback

- In v4 content, an optional `pedalActions` array stores `{offset, action}` on the span. Offsets are integer ticks from span start, from zero through the last tick of the span. Use offset zero of the following span for a boundary action. Actions apply to both hands in authored and block modes. They run in increasing tick order and retain array order at equal offsets.
- The arrangement begins with the pedal up. Notes released while the pedal is down decay until the next lift or the end of the playback cycle. A lift damps released keys. Held keys continue sounding. At the same tick, key releases precede pedal actions. Place a lift and repress just after a new attack for legato pedalling.
- An excerpt inherits the pedal position at its entrance. A bar selection or seek within a score restores released notes still ringing at that point as decaying tails. A stage authored to start later resolves its own notes and inherits the preceding pedal position. Voicings, rhythms, harmony changes and playback tempo retain their written timing.
- Each loop returns to the same entry state. Pausing or stopping clears scheduled audio. Resume uses the score position to restore the relevant tails. Measure and chord boundaries leave the pedal state in place.

## Acceptance

Engine regressions cover releases, coincident actions, passages, guidance and import validation. Chromium checks cover draft authoring, invalid onset correction, preview tails, save and optional practice cues. Offline rendering tests measure sustained, damped and resumed sound with both synthesis and the sampled grand. Physical iPad listening remains open.
