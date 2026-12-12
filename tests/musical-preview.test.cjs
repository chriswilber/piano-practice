const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const Music = vm.runInNewContext(read('music.js') + '\nMusic');

test('a passage inherits resolved rhythm phase, held notes and timed figures', () => {
    const bundle = JSON.parse(read('tests/fixtures/previous-starter.json'));
    const lesson = bundle.lessons.find(item => item.id === 'lesson-six-eight');
    const events = lesson.variations[0].sections[0].events;
    events[0].ticks = 72;
    events[1].phase = 'continue';
    events[1].figures = [{hand:'LH',mode:'add',offset:30,ticks:60,notes:[0]}];
    const stage = {...lesson.stages[0],key:'G'};
    const score = Music.resolve(stage,lesson,bundle.rhythms);
    const passage = Music.passage(score,120,150);
    assert.equal(passage.ticks,30);
    assert.equal(passage.gridOffset,120);
    const left = passage.playbackHits.find(hit => hit.hand === 'lh');
    assert.equal(left.tick,0);
    assert.equal(left.end,30);
    assert.equal(left.notes[0],score.events[1].figures[0].pitches[0]);
    assert.equal(passage.playbackHits.find(hit => hit.hand === 'rh').tick,0);
    assert(passage.playbackHits.every(hit => hit.tick >= 0 && hit.end <= 30));
    assert.equal(score.ticks,936);
});
