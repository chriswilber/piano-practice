const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname,'..');
const sandbox = vm.createContext({});
const sources = ['music.js','content-library.js'].map(file => fs.readFileSync(path.join(root,file),'utf8'));
vm.runInContext(sources.join('\n')+'; Object.assign(globalThis,{Music,ContentLibrary});',sandbox);
const {Music,ContentLibrary} = sandbox;
const copy = value => JSON.parse(JSON.stringify(value));
const fixture = require('./fixtures/previous-starter.json');
const starter = require('../content/studio-v1.json');
const silence = {id:'lh-silence',name:'No accompaniment',hand:'LH',metre:'',unit:'',
    notation:'.',bars:1,accents:[],sizes:[],description:'',archived:false};
const example = copy(fixture.lessons.find(lesson => lesson.id === 'lesson-harmonic-timeline'));
example.id = 'mixed-phrase-regression';
const original = example.variations[0].sections[0];
original.events[0].figures = [
    {id:'timed-shape',hand:'RH',mode:'replace',offset:48,ticks:48,notes:[4],noteSpellings:['E4']}
];
original.fills = [{hand:'RH',offset:340,unit:'semiquaver',slots:[['B♭3'],'hold',[],['C4']]}];
fixture.lessons.push(example);

const comparableHits = (score,fn) => copy(fn(score));
let cases = 0;
for (const bundle of [fixture,starter]) {
    const rhythms = [silence,...bundle.rhythms.filter(rhythm => rhythm.id !== silence.id)];
    for (const original of bundle.lessons.filter(lesson => lesson.type !== 'unstructured')) {
        const updated = ContentLibrary.currentLesson(original);
        assert.equal(ContentLibrary.currentLesson(updated),updated,'conversion must be idempotent');
        const resolve = (stage,lesson) => Music.resolve(stage,{...lesson,techniqueDefinitions:bundle.techniques},rhythms);
        for (const prescribed of original.stages) for (const key of original.keys) {
            const stage = {...prescribed,key};
            const before = resolve(stage,original);
            const after = resolve(stage,updated);
            assert.equal(before.ticks,after.ticks,original.id);
            assert.deepEqual(comparableHits(after,Music.hits),comparableHits(before,Music.hits),original.id);
            assert.deepEqual(comparableHits(after,Music.soundingHits),comparableHits(before,Music.soundingHits),original.id);
            cases++;
        }
    }
}

const backup = {schemaVersion:5,currentPlanId:'',history:[],music:{
    version:Music.version,lessons:[example],rhythms:[silence,...fixture.rhythms.filter(rhythm => rhythm.id !== silence.id)],
    techniques:fixture.techniques,plans:[],allowances:Music.allowances
}};
const loaded = ContentLibrary.prepare(backup);
assert.equal(ContentLibrary.prepare(loaded),loaded);
const lesson = loaded.music.lessons[0];
const part = lesson.variations[0].sections[0];
assert(!Object.hasOwn(part,'fills'));
assert(!Object.hasOwn(part.events[0],'figures'));
assert.deepEqual(copy(part.customPhrases),original.fills);
assert.deepEqual(copy(part.events[0].customPhrases),original.events[0].figures);

// Create a held-bass movement over an unchanged right-hand voicing.
const event = part.events[0];
Object.assign(event,{chord:{root:'E',quality:'m'},ticks:384,bassOctave:2,bassPart:{rhythm:'@block'}});
delete event.customPhrases;
delete part.customPhrases;
const stage = {...Music.stageDefaults(lesson),key:lesson.key,mode:'authored',firstChord:1,lastChord:1,rh:'',lh:''};
const resolve = () => Music.resolve(stage,lesson,loaded.music.rhythms);
const before = comparableHits(resolve(),Music.hits);
event.bassChanges = [{offset:288,note:'G'}];
const after = comparableHits(resolve(),Music.hits);
assert.deepEqual(after.filter(hit => hit.hand === 'lh').map(hit => [hit.tick,hit.end,hit.notes]),[[0,288,[40]],[288,384,[43]]]);
assert.deepEqual(after.filter(hit => hit.hand === 'rh'),before.filter(hit => hit.hand === 'rh'));
assert.throws(() => Music.resolveBassChanges({...event,bassChanges:[{offset:0,note:'G'}]},lesson,lesson.key),/after the chord starts/);
stage.key = 'D';
assert.equal(Music.resolveBassChanges(event,lesson,'D')[0].pitch,45,'bass moves with the transposed lesson');
stage.key = lesson.key;

part.customPhrases = [{hand:'RH',offset:0,unit:'semiquaver',slots:[['B3'],[]],mode:'replace'}];
assert.deepEqual(comparableHits(resolve(),Music.hits).filter(hit => hit.hand === 'rh').map(hit=>hit.notes),[[59]]);
console.log('Custom phrase migration and playback verified across '+cases+' stage/key cases.');
