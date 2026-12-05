const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const {Music,ContentLibrary} = vm.runInNewContext(
    read('music.js') + '\n' + read('content-library.js') + '\n({Music,ContentLibrary})'
);
const starter = () => JSON.parse(read('content/studio-v1.json'));
const element = (state,kind,id) => state[kind].find(item => item.id === id);

test('legacy exercises and weekly snapshots migrate without changing recorded history', () => {
    const bundle = starter();
    const original = element(bundle,'lessons','legacy-e0');
    const exercise = {id:'e0',title:original.name,exercise:original.instructions,variations:original.considerations,duration:3};
    const personal = {id:'personal',title:'My practice',exercise:'Play slowly.',variations:'Relax the hand.',duration:.05};
    const recording = 'data:audio/wav;base64,UklGRg==';
    const history = [{id:'past',sections:[exercise],notes:['Past note'],ratings:['Fluent'],sectionAudio:[recording]}];
    const old = {library:[exercise,personal],history,plans:[{
        id:'weekly',title:'Weekly practice',week:'2026-11-30',
        sections:[{...exercise,duration:3.25},{...personal,variations:'Fingering for this week.'}]
    }]};
    const before = JSON.stringify(old);
    const migrated = ContentLibrary.prepare(old,bundle);
    assert.equal(JSON.stringify(old),before);
    assert.equal(JSON.stringify(migrated.history),JSON.stringify(history));
    assert.equal(migrated.currentPlanId,'legacy-plan-weekly');

    const [first,second] = element(migrated.music,'plans',migrated.currentPlanId).activities;
    assert.equal(first.lesson,original.id);
    assert.equal(first.stages[0].minutes,3.25);
    assert.equal(first.stages[0].exactTime,true);
    assert.equal(element(migrated.music,'lessons',second.lesson).considerations,'Fingering for this week.');
    assert.equal(element(migrated.music,'lessons','legacy-personal').minutes,.05);
    assert.equal(ContentLibrary.prepare(migrated,bundle),migrated);
});

test('upgrading an untouched written mirror also migrates its existing planner stages', () => {
    const bundle = starter();
    const original = element(bundle,'lessons','legacy-e4');
    const exercise = {id:'e4',title:original.name,exercise:original.instructions,variations:original.considerations,duration:original.minutes};
    const mirror = {id:original.id,name:original.name,type:'unstructured',category:'Existing exercises',
        instructions:original.instructions,considerations:original.considerations,minutes:original.minutes,
        reference:'',archived:false,variations:[]};
    mirror.stages = [{...Music.stageDefaults(mirror),id:'old-stage'}];
    const state = {version:3,lessons:[mirror],rhythms:bundle.rhythms,allowances:Music.allowances,
        plans:[{id:'planner',name:'Planner',target:0,activities:[{
            id:'activity',name:'Activity',lesson:mirror.id,stages:mirror.stages
        }]}]};
    const input = {schemaVersion:4,library:[exercise],plans:[],history:[],music:state};
    const upgraded = ContentLibrary.prepare(input,bundle);
    const converted = element(upgraded.music,'lessons',mirror.id);
    assert.equal(converted.type,'structured');
    const stage = upgraded.music.plans[0].activities[0].stages[0];
    assert.equal(stage.id,'old-stage');
    assert.equal(stage.variation,converted.stages[0].variation);

    mirror.reference = 'https://example.com/my-exercise';
    const customised = ContentLibrary.prepare(input,bundle);
    assert.equal(element(customised.music,'lessons',mirror.id).reference,mirror.reference);
    assert.equal(element(customised.music,'lessons',mirror.id).type,'unstructured');
});

test('supplied content adds new IDs and preserves local edits and deletions', () => {
    const bundle = starter();
    const current = ContentLibrary.prepare(null,bundle);
    current.music.plans = [];
    current.music.lessons = current.music.lessons.filter(item => item.id !== 'legacy-e0');
    element(current.music,'lessons','lesson-ballad').instructions = 'Personal instructions.';
    const nextBundle = starter();
    nextBundle.lessons.push({...nextBundle.lessons.at(-1),id:'new-lesson',name:'New supplied lesson'});
    const upgraded = ContentLibrary.prepare(current,nextBundle);
    assert.equal(upgraded.music.plans.length,0);
    assert.equal(element(upgraded.music,'lessons','legacy-e0'),undefined);
    assert.equal(element(upgraded.music,'lessons','lesson-ballad').instructions,'Personal instructions.');
    assert.equal(element(upgraded.music,'lessons','new-lesson').name,'New supplied lesson');
    const before = JSON.stringify(upgraded);
    nextBundle.lessons.push(nextBundle.lessons.at(-1));
    assert.throws(() => ContentLibrary.prepare(upgraded,nextBundle),/duplicate/i);
    assert.equal(JSON.stringify(upgraded),before);
});

test('converted broken-chord rhythms hold independent notes until the chord changes', () => {
    const state = ContentLibrary.prepare(null,starter()).music;
    const lesson = element(state,'lessons','legacy-e5');
    const score = Music.resolve(lesson.stages[0],lesson,state.rhythms);
    const hits = Music.hits(score);
    assert(hits.some(hit => hit.hand === 'rh' && hit.tick === 48 && hit.end === 384));
    assert(hits.some(hit => hit.hand === 'lh' && hit.tick === 192 && hit.end === 384));
});
