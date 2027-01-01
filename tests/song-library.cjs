const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname,'..');
const sandbox = vm.createContext({});
const sources = ['music.js','content-library.js'].map(file => fs.readFileSync(path.join(root,file),'utf8'));
vm.runInContext(sources.join('\n')+'; Object.assign(globalThis,{Music,ContentLibrary});',sandbox);
const {Music,ContentLibrary} = sandbox;
const plain = value => JSON.parse(JSON.stringify(value));
const priorContent = plain(require('./fixtures/previous-starter.json'));
const optionalStarter = plain(require('../content/studio-v1.json'));
const silence = ContentLibrary.prepare(null).music.rhythms[0];

function scoreOutput(lesson,stage,rhythms) {
    const score = Music.resolve(stage,lesson,rhythms);
    return plain({
        hits:Music.hits(score), sounding:Music.soundingHits(score), harmonies:score.harmonies,
        hints:score.positionedHints, tempo:score.secondsPerTick, ticks:score.ticks, count:score.countTicks
    });
}

function formatBundle(music) {
    const {rhythms,songs,lessons,techniques,plans} = music;
    return {format:'piano-studio-content',version:Music.version,rhythms,songs,lessons,techniques,plans};
}

const observed = [];
for (const bundle of [priorContent,optionalStarter]) {
    const {lessons,plans,techniques=[]} = bundle;
    const rhythms = [silence,...bundle.rhythms.filter(item => item.id !== silence.id)];
    const oldMusic = {version:Music.version,lessons,plans,techniques,rhythms,allowances:Music.allowances};
    const history = [{sections:[{duration:60}],notes:[],ratings:[],id:'historic'}];
    const backup = {schemaVersion:5,music:oldMusic,history,currentPlanId:plans[0]?.id || ''};
    Music.validateState(oldMusic);
    const migrated = ContentLibrary.prepare(backup);
    assert.equal(ContentLibrary.prepare(migrated),migrated,'migration is idempotent');
    assert.equal(migrated.history,history,'existing history is kept as recorded');
    assert.equal(migrated.currentPlanId,backup.currentPlanId);
    assert.deepEqual(plain(migrated.music.plans),plans,'all plan references and overrides survive');
    for (const oldLesson of lessons) {
        const saved = Music.get(migrated.music.lessons,oldLesson.id);
        assert(saved);
        if (oldLesson.type === 'song') {
            assert(saved.songId);
            assert.equal(saved.variations,undefined);
            const song = Music.get(migrated.music.songs,saved.songId);
            assert(song);
            assert.deepEqual(plain(song.variations),plain(ContentLibrary.currentLesson(oldLesson).variations));
        } else assert.equal(saved.songId,undefined);
        const current = Music.lessonWithSong(saved,migrated.music);
        for (const stage of oldLesson.stages) {
            assert.deepEqual(scoreOutput({...oldLesson,techniqueDefinitions:techniques},stage,rhythms),
                scoreOutput({...current,techniqueDefinitions:techniques},stage,rhythms));
            observed.push(stage.id);
        }
    }
    for (const plan of plans) {
        const before = Music.planStages(plan,oldMusic).map(row => scoreOutput(row.lesson,row.stage,row.rhythms));
        const after = Music.planStages(plan,migrated.music).map(row => scoreOutput(row.lesson,row.stage,row.rhythms));
        assert.deepEqual(plain(after),plain(before));
        observed.push(plan.id);
    }

    const fresh = ContentLibrary.prepare(null).music;
    const restored = ContentLibrary.merge(fresh,ContentLibrary.inspect(formatBundle(migrated.music),fresh));
    assert.deepEqual(plain(restored.songs),plain(migrated.music.songs));
    assert.deepEqual(plain(restored.lessons),plain(migrated.music.lessons));
    const legacyImport = ContentLibrary.merge(fresh,ContentLibrary.inspect(bundle,fresh));
    assert.deepEqual(plain(legacyImport.songs),plain(migrated.music.songs));
    const reconciled = ContentLibrary.reconcileFirstConnection(backup,migrated);
    assert.equal(reconciled.conflicts.length,0,'the same pre- and post-migration library reconciles cleanly');
    assert.deepEqual(plain(reconciled.resolve([]).music.songs),plain(migrated.music.songs));
}

const fresh = ContentLibrary.prepare(null).music;
const linkedLibrary = ContentLibrary.merge(fresh,ContentLibrary.inspect(priorContent,fresh));
const linked = linkedLibrary.lessons.find(item => item.songId);
assert(linked);
const song = Music.get(linkedLibrary.songs,linked.songId);
const copy = {...plain(song.variations[0]),id:'level-two',name:'Level 2'};
song.variations.push(copy);
const secondLesson = {...plain(linked),id:'second-lesson',stages:[{...plain(linked.stages[0]),variation:'level-two',section:''}]};
linkedLibrary.lessons.push(secondLesson);
const part = copy.sections[0];
part.chartHints = [...(part.chartHints || []),{id:'level-two-cue',offset:0,text:'Level 2 cue'}];
const levelTwo = Music.lessonWithSong(secondLesson,linkedLibrary);
const score = Music.resolve(levelTwo.stages[0],levelTwo,linkedLibrary.rhythms);
assert.equal(score.positionedHints.find(hint => hint.id === 'level-two-cue').text,'Level 2 cue');
const first = Music.lessonWithSong(linked,linkedLibrary);
assert(!Music.resolve(first.stages[0],first,linkedLibrary.rhythms).positionedHints.some(hint => hint.id === 'level-two-cue'));
assert.equal(linkedLibrary.lessons.find(item => item.id === 'second-lesson').variations,undefined);
Music.validateState(linkedLibrary);
assert.throws(()=>Music.lessonWithSong({...linked,songId:'unavailable'},linkedLibrary),/missing song/);
console.log('Song migration preserved '+observed.length+' lesson stages and practice plans. Song sharing, import and Dropbox reconciliation passed.');
