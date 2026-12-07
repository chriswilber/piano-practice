const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const {Music:M,ContentLibrary:C,ChordChart:Chart} = vm.runInNewContext(
    ['music.js','content-library.js','chord-chart.js'].map(read).join('\n') +
    '\nconst esc = value => String(value); ({Music,ContentLibrary,ChordChart})'
);
const serial = value => JSON.parse(JSON.stringify(value));
const bundle = () => JSON.parse(read('content/studio-v1.json'));
const fixture = () => {
    const lesson = bundle().lessons.find(item => item.id === 'lesson-harmonic-timeline');
    return {lesson,stage:lesson.stages[0],span:lesson.variations[0].sections[0].events[0]};
};

test('all add9 inversions retain four ascending chord pitches', () => {
    const {lesson,span} = fixture();
    assert.equal(M.parseChordSymbol('F#add9/A#').chord.quality,'add9');
    const expected = [[60,64,67,74],[64,67,74,84],[67,74,84,88],[74,84,88,91]];
    for (let inversion=0; inversion<4; inversion++) {
        assert.deepEqual(serial(M.eventNotes({...span,inversion},lesson,'C').rh),expected[inversion]);
    }
});

test('independent root and slash-bass changes in a multi-bar 6/8 span', () => {
    const {lesson,stage,span} = fixture();
    Object.assign(lesson,{metre:'6/8',beatUnit:'dotted crotchet'});
    span.ticks = 576;
    span.harmonyChanges[0].offset = 179;
    span.harmonyChanges.push({offset:333,chord:{root:'D',quality:'7'}});
    const score = M.resolve({...stage,key:'F'},lesson,[]);
    assert.deepEqual(serial(score.harmonies.map(h => [h.start,h.end,h.name,h.spanIndex])),
        [[0,179,'Fadd9',0],[179,333,'Dm7/A',0],[333,576,'G7',0]]);
    assert.equal(score.events.length,1);
    assert.equal(score.countTicks,288);
    delete span.harmonyChanges;
    assert.deepEqual(serial(M.hits(score)),serial(M.hits(M.resolve({...stage,key:'F'},lesson,[]))));
    const slice = M.passage(score,288,400);
    assert.deepEqual(serial(slice.harmonies.map(h => [h.start,h.end,h.name])),[[0,45,'Dm7/A'],[45,112,'G7']]);
    assert(M.passage(score,288,400).playbackHits.every(hit => hit.tick === 0 && hit.end === 112));
    const chart = Chart.make(score,lesson.variations[0],'F');
    assert.deepEqual(serial(chart.measures.map(bar => bar.segments.map(s => s.harmony.name))),
        [['Fadd9','Dm7/A'],['Dm7/A','G7']]);
    assert.match(Chart.markup(chart),/class="chart-symbol"[^>]*>Dm7\/A</);
});

test('block mode revoices multi-harmony spans and retains the authored single-span voicing', () => {
    const {lesson,stage,span} = fixture();
    span.custom = [4,7,11,14];
    const blockStage = {...stage,mode:'block',firstChord:1,lastChord:1};
    const score = M.resolve(blockStage,lesson,[]);
    assert.deepEqual(serial(M.hits(score).map(h=>[h.hand,h.tick,h.end,h.notes])),[
        ['rh',0,192,[60,64,67,74]], ['lh',0,192,[36]],
        ['rh',192,384,[69,72,76,79]], ['lh',192,384,[40]]
    ]);
    assert.equal(M.passage(score,200,300).playbackHits[1].notes[0],40);
    delete span.harmonyChanges;
    assert.deepEqual(serial(M.hits(M.resolve(blockStage,lesson,[]))[0].notes),[64,67,71,74]);
});

test('invalid harmonic changes fail atomically with an indexed path', () => {
    for (const changes of [
        [{offset:0,chord:{root:'C',quality:''}}],
        [{offset:384,chord:{root:'C',quality:''}}],
        [{offset:24.5,chord:{root:'C',quality:''}}],
        [{offset:24,chord:{root:'C',quality:'9'}}],
        [{offset:24,chord:{root:'C',quality:''},bass:'Q'}],
        [{offset:24,chord:{root:'C',quality:''},symbol:'F'}],
        [{offset:24,chord:{root:'C',quality:''}},{offset:24,chord:{root:'F',quality:''}}],
        [{offset:48,chord:{root:'C',quality:''}},{offset:24,chord:{root:'F',quality:''}}]
    ]) {
        const incoming = bundle(), initial = C.prepare().music;
        incoming.lessons[0].variations[0].sections[0].events[0].harmonyChanges = changes;
        const before = JSON.stringify(initial);
        assert.throws(() => C.merge(initial,C.inspect(incoming,initial)),error =>
            error.report.some(item => item.path.match(/variations\[0\]\.sections\[0\]\.events\[0\]\.harmonyChanges\[\d\]$/)));
        assert.equal(JSON.stringify(initial),before);
    }
});

test('technique windows use active harmony and reject a change of root or quality within the window', () => {
    const {lesson,stage,span} = fixture();
    const technique = {id:'fill',name:'Fill',lesson:lesson.id,hand:'RH',ticks:48,category:'Fill',description:'',
        instructions:'',purpose:'',qualities:['add9','maj7'],inversions:[0],notes:[{offset:0,ticks:48,interval:7}]};
    lesson.techniqueDefinitions = [technique];
    span.techniques = [{id:'use',technique:'fill',hand:'RH',offset:168,ticks:48}];
    assert.throws(() => M.resolve(stage,lesson,[]),/crosses a change/);
    span.techniques[0].offset = 192;
    assert.throws(() => M.resolve(stage,lesson,[]),/match the performance root/);
    span.harmonyChanges[0].chord = {root:'C',quality:'maj7'};
    assert(M.hits(M.resolve(stage,lesson,[])).some(hit=>hit.technique==='fill' && hit.tick===192));
    span.custom = [0,4,11];
    assert.throws(() => M.resolve(stage,lesson,[]),/incompatible chord or voicing/);
    technique.allowCustom = true;
    assert(M.hits(M.resolve(stage,lesson,[])).some(hit=>hit.technique==='fill'));
});

test('guidance labels one held bass onset and retains genuine restrikes and the release boundary', () => {
    const {lesson,stage,span} = fixture();
    span.ticks = 768;
    span.harmonyChanges[0].offset = 299;
    span.lh = 'offbeat';
    span.figures = [{hand:'LH',mode:'add',offset:0,ticks:528,notes:[0]}];
    const rhythm = {id:'offbeat',name:'Offbeat octave',hand:'LH',metre:'4/4',unit:'quaver',bars:1,
        notation:'. O . O . O . O',sizes:[],accents:[]};
    const score = M.resolve(stage,lesson,[rhythm]);
    const chart = Chart.make(score,lesson.variations[0],'C');
    Chart.prepareGuidance(chart);
    const both = [0,1].map(bar => Chart.guidance(chart,bar));
    assert.equal((both[0].match(/>C₂<span class="chart-continuation"/g)||[]).length,1);
    assert.equal((both[0].match(/>C₃</g)||[]).length,4);
    assert(!/>C₂/.test(both[1]));
    assert.match(both[1],/data-from="480" data-to="528"[^>]*><span class="chart-continuation"/);
    assert.equal((both[0].match(/data-guidance-start/g)||[]).length,4);
});

test('v3 backup opens with its recorded snapshots and v4 import keeps dependent plan references', () => {
    const incoming = bundle();
    const state = C.merge(C.prepare().music,C.inspect(incoming,C.prepare().music),true);
    const existing = M.copy(state);
    existing.version = 3;
    const target = existing.lessons.find(item=>item.id==='lesson-harmonic-timeline');
    delete target.variations[0].sections[0].events[0].harmonyChanges;
    const plan = {id:'dependent',name:'Dependent plan',target:5,
        activities:[{id:'practice',name:'Practice',lesson:target.id,stages:M.copy(target.stages)}]};
    existing.plans.push(plan);
    const history = [{id:'old',sections:[{duration:5,studio:{lesson:{obsolete:true}}}],notes:['old'],
        ratings:['old'],sectionAudio:['data:audio/wav;base64,UklGRg=='],stageResults:[{completed:2}]}];
    const backup = {schemaVersion:5,music:existing,currentPlanId:existing.plans[0]?.id || '',history};
    assert.equal(C.prepare(backup),backup);
    const replacement = C.merge(existing,C.inspect(incoming,existing),true);
    assert.equal(replacement.version,4);
    assert.deepEqual(serial(replacement.plans),serial(existing.plans));
    assert.equal(C.prepare({...backup,music:replacement}).history,history);
    assert.throws(()=>C.inspect({...incoming,version:3},existing),/Convert older lesson packages/);
});
