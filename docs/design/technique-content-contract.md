# Technique content contract

## v4 harmonic timeline refinement

The [v4 musical model](musical-model.md) and [candidate schema](harmonic-content-schema-v4.json) supersede v3 content format for the next implementation. Technique windows remain performance-span-local; validate active harmony throughout the window and reject incompatible harmonic root/quality changes or mismatched performance root. Preserve independent note durations and existing replacement semantics. The Sus2 fill is a decoration and need not declare a harmonic change. No runtime change yet.


Status: supported by runtime importer; acceptance testing ongoing. The complete candidate schema is [technique-content-schema.json](technique-content-schema.json). Existing version 3 bundles gain optional techniques; missing means empty. Existing fields remain valid. All IDs are stable. Include associated lesson and rhythm dependencies in standalone bundles. Technique-to-example-lesson and lesson-to-technique references may form a cycle; validate after merging the entire bundle.

## Technique record

```json
{
  "id": "sus2-semiquaver-fill",
  "name": "Sus2 semiquaver fill",
  "category": "decoration",
  "description": "A held fifth with four moving semiquavers.",
  "instructions": "Hold the fifth while playing degrees 2, 3, 2, 1.",
  "purpose": "The fifth anchors the harmony; the second adds tension, the third restores major colour and the root resolves.",
  "applicability": "Major root-position triads; suggested fingering subject to ergonomics.",
  "reference": "User-supplied tutorial explanation, Life Before level 5",
  "hint": "Sus2 fill",
  "lesson": "sus2-fill-practice",
  "hand": "RH",
  "ticks": 96,
  "qualities": [
    ""
  ],
  "inversions": [
    0
  ],
  "allowCustom": false,
  "notes": [
    {
      "offset": 0,
      "ticks": 96,
      "interval": 7,
      "finger": 5
    },
    {
      "offset": 0,
      "ticks": 24,
      "interval": 2,
      "finger": 2
    },
    {
      "offset": 24,
      "ticks": 24,
      "interval": 4,
      "finger": 3
    },
    {
      "offset": 48,
      "ticks": 24,
      "interval": 2,
      "finger": 2
    },
    {
      "offset": 72,
      "ticks": 24,
      "interval": 0,
      "finger": 1
    }
  ]
}
```

## Application on a chord event

```json
{
  "techniques": [
    {
      "id": "fill-1",
      "technique": "sus2-semiquaver-fill",
      "hand": "RH",
      "offset": 288,
      "ticks": 96
    }
  ]
}
```

Offsets and durations are integer ticks, 96 per crotchet. Intervals are semitones from the resolved harmonic root in the selected hand's root register, not the lowest voicing pitch. Major quality is the empty string, matching existing chord schema. Application duration must equal technique duration in the initial implementation (no stretching). Hand must match. Applications replace the selected hand over the full window, including rests; other hand unaffected. Each note is independently timed. Note offsets plus durations must fit the technique window. Applications must fit chord bounds; overlapping same-hand applications or overlapping legacy replacement figures are rejected. Validate quality, inversion, custom voicing permission and keyboard range after transposition. Optional finger numbers are suggestions; fingeringByRoot maps resolved chord root spelling to authored alternative finger number for that note. No inferred fingering. The example lesson ID is a placeholder for the content author to supply, not an existing verified resource. No automatic starter loading. Legacy literal figures remain supported; optional fingers align with notes.

The schema describes structural requirements. Runtime validation must additionally enforce cross-record references and musical constraints not expressible in JSON Schema. 

## Practice stage validation

Structured and song lesson stages require explicit `key`, `tempo`, `count` and `mode`. The key must belong to the lesson's `keys` array. Plan activity stages follow the same rule according to their referenced lesson type; JSON Schema cannot resolve this cross-record condition. Unstructured stages require timed completion and do not require musical settings. Do not assume implicit inheritance of these fields. Validation reports refer to the merged candidate library; no changes are committed if validation fails. The standalone Node validator uses the same importer and musical engine: `node tools/validate-content.cjs content.json` (optionally supply a full backup as a second argument to resolve existing dependencies).
