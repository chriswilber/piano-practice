const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const {Music, ContentLibrary} = vm.runInNewContext(
    [read('music.js'), read('content-library.js'), '({Music, ContentLibrary})'].join('\n')
);
const starter = JSON.parse(read('content/studio-v1.json'));
const empty = ContentLibrary.prepare(null).music;
const install = (state, bundle, replace = false) =>
    ContentLibrary.merge(state, ContentLibrary.inspect(bundle, state), replace);
const json = value => JSON.parse(JSON.stringify(value));

test('the optional starter imports into empty and previously populated libraries', () => {
    const installed = install(empty, starter);
    assert.equal(installed.lessons.length, 8);
    assert.equal(installed.techniques.length, 2);
    assert.equal(starter.rhythms.length, 8);
    const previous = install(empty, JSON.parse(read('tests/fixtures/previous-starter.json')));
    for (const replace of [false, true]) {
        const combined = install(previous, starter, replace);
        for (const kind of ['rhythms', 'lessons', 'plans']) {
            for (const item of previous[kind]) {
                assert.deepEqual(combined[kind].find(next => next.id === item.id), item);
            }
        }
    }
});

const library = install(empty, starter);
function hits(id, stageId, key) {
    const lesson = library.lessons.find(item => item.id === id);
    const stage = stageId ? lesson.stages.find(item => item.id === stageId) : lesson.stages[0];
    const score = Music.resolve({...stage, key: key ?? stage.key},
        {...lesson, techniqueDefinitions: library.techniques}, library.rhythms);
    return json(Music.hits(score));
}

test('each starter stage produces in-range notes in every advertised key', () => {
    for (const lesson of library.lessons) {
        for (const stage of lesson.stages) {
            for (const key of lesson.keys) {
                const notes = hits(lesson.id, stage.id, key);
                assert.ok(notes.length, stage.name);
                assert.ok(notes.every(hit => hit.end > hit.tick && hit.notes.every(note => note >= 21 && note <= 108)),
                    stage.name);
            }
        }
    }
});

test('held bass continues while its upper octave plays the offbeats', () => {
    const left = hits('starter-build-a-pulse', 'offbeats').filter(hit => hit.hand === 'lh' && hit.tick < 384);
    assert.deepEqual(left.map(hit => [hit.tick, hit.end, hit.notes]), [
        [0, 384, [36]], [48, 96, [48]], [144, 192, [48]], [240, 288, [48]], [336, 384, [48]]
    ]);
});

test('the two fills resolve to their authored notes and release times', () => {
    const sus2 = hits('starter-practise-sus2').filter(hit => hit.technique && hit.tick < 384);
    assert.deepEqual(sus2.map(hit => [hit.tick, hit.end, hit.notes]), [
        [288, 384, [67]], [288, 312, [62]], [312, 336, [64]], [336, 360, [62]], [360, 384, [60]]
    ]);
    const chromatic = hits('starter-practise-chromatic');
    assert.deepEqual(chromatic.filter(hit => hit.technique).map(hit => [hit.tick, hit.end, hit.notes]), [
        [288, 312, [57]], [312, 336, [58]], [336, 384, [59]]
    ]);
    assert.ok(chromatic.find(hit => hit.hand === 'rh' && hit.tick === 384).notes.includes(60));
});
