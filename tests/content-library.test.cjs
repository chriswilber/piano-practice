const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const {Music,ContentLibrary} = vm.runInNewContext(
    read('music.js') + '\n' + read('content-library.js') + '\n({Music,ContentLibrary})'
);
const starter = () => JSON.parse(read('tests/fixtures/previous-starter.json'));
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
    const migrated = ContentLibrary.prepare(old);
    assert.equal(JSON.stringify(old),before);
    assert.equal(JSON.stringify(migrated.history),JSON.stringify(history));
    assert.equal(migrated.currentPlanId,'legacy-plan-weekly');

    const [first,second] = element(migrated.music,'plans',migrated.currentPlanId).activities;
    assert.equal(first.lesson,original.id);
    assert.equal(first.stages[0].minutes,3.25);
    assert.equal(element(migrated.music,'lessons',first.lesson).type,'unstructured');
    assert.equal(migrated.music.lessons.length,3);
    assert.equal(element(migrated.music,'lessons',second.lesson).considerations,'Fingering for this week.');
    assert.equal(element(migrated.music,'lessons','legacy-personal').minutes,.05);
    assert.equal(ContentLibrary.prepare(migrated),migrated);
});

test('migration reuses written mirrors and preserves existing planner stages', () => {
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
    const upgraded = ContentLibrary.prepare(input);
    const converted = element(upgraded.music,'lessons',mirror.id);
    assert.equal(converted.type,'unstructured');
    assert.equal(upgraded.music.lessons.length,1);
    const stage = upgraded.music.plans[0].activities[0].stages[0];
    assert.equal(stage.id,'old-stage');
    assert.equal(stage.variation,converted.stages[0].variation);

    mirror.reference = 'https://example.com/my-exercise';
    const customised = ContentLibrary.prepare(input);
    assert.equal(element(customised.music,'lessons',mirror.id).reference,mirror.reference);
    assert.equal(element(customised.music,'lessons',mirror.id).type,'unstructured');
});

test('fresh installs are empty until import and saved edits and deletions are preserved', () => {
    const current = ContentLibrary.prepare(null);
    Music.validateState(current.music);
    assert.equal(current.music.lessons.length,0);
    assert.equal(current.music.plans.length,0);
    assert.equal(current.music.rhythms.length,1);
    const bundle = starter();
    current.music = ContentLibrary.merge(current.music,ContentLibrary.inspect(bundle,current.music));
    current.music.plans = [];
    current.music.lessons = current.music.lessons.filter(item => item.id !== 'legacy-e0');
    element(current.music,'lessons','lesson-ballad').instructions = 'Personal instructions.';
    const previous = {...current,suppliedSeen:{lessons:['legacy-e0'],rhythms:[],plans:[]}};
    const upgraded = ContentLibrary.prepare(previous);
    assert.equal(upgraded.music.plans.length,0);
    assert.equal(element(upgraded.music,'lessons','legacy-e0'),undefined);
    assert.equal(element(upgraded.music,'lessons','lesson-ballad').instructions,'Personal instructions.');
    assert.equal(ContentLibrary.prepare(upgraded),upgraded);
});

test('converted broken-chord rhythms hold independent notes until the chord changes', () => {
    const empty = ContentLibrary.prepare(null).music;
    const state = ContentLibrary.merge(empty,ContentLibrary.inspect(starter(),empty));
    const lesson = element(state,'lessons','legacy-e5');
    const score = Music.resolve(lesson.stages[0],lesson,state.rhythms);
    const hits = Music.hits(score);
    assert(hits.some(hit => hit.hand === 'rh' && hit.tick === 48 && hit.end === 384));
    assert(hits.some(hit => hit.hand === 'lh' && hit.tick === 192 && hit.end === 384));
});

test('first Dropbox sync keeps independent lessons, sessions and recordings and deduplicates copies', () => {
    const device = ContentLibrary.prepare(null);
    const dropbox = ContentLibrary.prepare(null);
    const lesson = element(starter(),'lessons','lesson-ballad');
    dropbox.music = ContentLibrary.merge(dropbox.music,ContentLibrary.inspect(starter(),dropbox.music));
    device.history = [{id:'ipad',title:'At the piano',sections:[{duration:1}],notes:['Quietly'],ratings:[],
        sectionAudio:['data:audio/wav;base64,UklGRg==']}];
    dropbox.history = structuredClone(device.history);
    dropbox.history.push({id:'laptop',title:'Earlier',sections:[{duration:1}],notes:[],ratings:[]});
    device.history.push({id:'new',title:'Later',sections:[{duration:1}],notes:[],ratings:[],
        sectionAudio:['data:audio/wav;base64,TkVX']});
    const plan = ContentLibrary.reconcileFirstConnection(device,dropbox);
    assert.equal(plan.conflicts.length,0);
    const merged = plan.resolve([]);
    assert.equal(element(merged.music,'lessons',lesson.id).name,lesson.name);
    assert.equal(merged.history.length,3);
    assert.equal(merged.history.find(session => session.id === 'new').sectionAudio[0],'data:audio/wav;base64,TkVX');
    assert.equal(plan.summary['practice sessions'].same,1);
});

test('first Dropbox sync requires a choice for two versions of the same lesson', () => {
    const device = ContentLibrary.prepare(null);
    device.music = ContentLibrary.merge(device.music,ContentLibrary.inspect(starter(),device.music));
    const dropbox = structuredClone(device);
    const lesson = element(device.music,'lessons','lesson-ballad');
    lesson.name = 'Device version';
    element(dropbox.music,'lessons',lesson.id).name = 'Dropbox version';
    const plan = ContentLibrary.reconcileFirstConnection(device,dropbox);
    assert.equal(plan.conflicts.length,1);
    assert.throws(() => plan.resolve([]),/Choose a version/);
    assert.equal(element(plan.resolve(['device']).music,'lessons',lesson.id).name,'Device version');
    assert.equal(element(plan.resolve(['dropbox']).music,'lessons',lesson.id).name,'Dropbox version');
});

test('section accompaniment is removed from saved lessons and imports', () => {
    const bundle = starter();
    const {music} = ContentLibrary.prepare();
    const lesson = element(bundle,'lessons','lesson-ballad');
    const section = lesson.variations[0].sections[0];
    const originalEvent = JSON.stringify(section.events[0]);
    section.lh = 'obsolete-lh';
    section.rh = 'obsolete-rh';
    const imported = ContentLibrary.inspect(bundle,music).lessons.find(row => row.item.id === lesson.id).item;
    assert.equal(imported.variations[0].sections[0].lh,undefined);
    assert.equal(imported.variations[0].sections[0].rh,undefined);
    const loaded = ContentLibrary.prepare({schemaVersion:5,history:[],music:{...bundle,allowances:music.allowances}});
    const restored = element(loaded.music,'lessons',lesson.id).variations[0].sections[0];
    assert.equal(restored.lh,undefined);
    assert.equal(restored.rh,undefined);
    assert.equal(JSON.stringify(restored.events[0]),originalEvent);
    assert.equal(section.rh,'obsolete-rh');
});
