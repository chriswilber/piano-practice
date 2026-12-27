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
const bundle = () => JSON.parse(read('tests/fixtures/previous-starter.json'));
const fixture = () => {
    const lesson = bundle().lessons.find(item => item.id === 'lesson-harmonic-timeline');
    const section = lesson.variations[0].sections[0];
    const [opening,closing] = section.events;
    const span = {...opening,ticks:opening.ticks+closing.ticks,
        harmonyChanges:[{offset:opening.ticks,chord:closing.chord,bass:closing.bass}]};
    section.events = [span];
    return {lesson,stage:lesson.stages[0],span};
};

test('generated hand voicings use independent octaves and preserve other pitch references', () => {
    const {lesson,span} = fixture();
    const chord = {...span,chord:{root:'F',quality:''},octave:3,bassOctave:2,
        inversion:1,lhInversion:0,bass:'F',bassPart:{rhythm:'@block'},
        figures:[{hand:'RH',mode:'add',offset:0,ticks:24,notes:[2]}]};
    const original = M.eventNotes(chord,lesson,'C');
    const edited = {...chord,lhOctave:2,rhOctave:4,rhTechniqueOctave:5};
    const notes = M.eventNotes(edited,lesson,'C');
    assert.deepEqual(serial(original.lh),[53,57,60]);
    assert.deepEqual(serial(original.rh),[57,60,65]);
    assert.deepEqual(serial(notes.lh),[41,45,48]);
    assert.deepEqual(serial(notes.rh),[69,72,77]);
    assert.deepEqual(serial(notes.bassNotes),[41]);
    assert.equal(notes.rhTechniqueRoot,77);
    assert.deepEqual(serial(M.resolveFigures(edited,notes)[0].pitches),[55]);
    const explicit = M.eventNotes({...edited,voicing:{lh:[48],rh:[53,57,60]}},lesson,'C');
    assert.deepEqual(serial([explicit.lh,explicit.rh]),[[48],[53,57,60]]);
});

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
        [{offset:24,chord:{root:'C',quality:'13'}}],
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
    assert.equal((both[0].match(/>C₂<\/span><span class="chart-continuation"/g)||[]).length,1);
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

function pedalFixture() {
    const {lesson,stage,span} = fixture();
    const section = lesson.variations[0].sections[0];
    delete span.harmonyChanges;
    const other = {...M.copy(span),chord:{root:'F',quality:''},inversion:0,custom:null,
        figures:[{id:'new-note',hand:'RH',mode:'replace',offset:0,ticks:96,notes:[0]}],
        pedalActions:[{offset:5,action:'up'},{offset:6,action:'down'},{offset:192,action:'up'}]};
    span.figures = [{id:'released-note',hand:'RH',mode:'replace',offset:0,ticks:72,notes:[0]}];
    span.pedalActions = [{offset:24,action:'down'}];
    section.events = [span,other];
    return {lesson,stage:{...stage,lastChord:0},span,other};
}

test('legato pedal releases old notes across the barline and preserves the new key', () => {
    const {lesson,stage} = pedalFixture();
    const score = M.resolve(stage,lesson,[]);
    const rhythm = M.hits(score);
    const playback = M.soundingHits(score);
    const timing = notes => serial(notes.filter(note => note.hand === 'rh')
        .map(({tick,end,soundEnd}) => [tick,end,soundEnd ?? end]));
    assert.deepEqual(timing(rhythm),[[0,72,72],[384,480,480]]);
    assert.deepEqual(timing(playback),[[0,72,389],[384,480,576]]);
    assert.equal(playback.find(note => note.hand === 'lh').soundEnd,389);
    const slice = M.passage(score,384,576);
    assert.equal(slice.initialPedalDown,true);
    assert.deepEqual(timing(slice.playbackHits),[[0,0,5],[0,96,192]]);
    assert.equal(slice.playbackHits.find(note => note.hand === 'rh').elapsedTicks,384);
    assert.deepEqual(serial(slice.pedal),[{tick:5,action:'up'},{tick:6,action:'down'}]);
    const section = lesson.variations[0].sections[0];
    section.pedalActions = M.sectionPedalActions(section);
    for (const event of section.events) delete event.pedalActions;
    const migrated = M.resolve(stage,lesson,[]);
    assert.deepEqual(serial(migrated.pedal),serial(score.pedal));
    assert.deepEqual(serial(M.soundingHits(migrated)),serial(playback));
    const second = M.resolve({...stage,firstChord:2},lesson,[]);
    assert.equal(second.initialPedalDown,true);
    assert.deepEqual(timing(M.soundingHits(second)),[[0,96,192]]);
});

test('same-tick actions preserve author order and down follows coincident key releases', () => {
    const {lesson,stage,span,other} = pedalFixture();
    span.pedalActions[0].offset = 72;
    other.pedalActions = [{offset:0,action:'up'},{offset:0,action:'down'}];
    let score = M.resolve(stage,lesson,[]);
    assert.deepEqual(serial(score.pedal.map(entry => entry.action)),['down','up','down']);
    const right = score => M.soundingHits(score).filter(note => note.hand === 'rh');
    assert.equal(right(score)[0].soundEnd,undefined);
    assert.equal(right(score)[1].soundEnd,score.ticks);
    other.pedalActions.reverse();
    score = M.resolve(stage,lesson,[]);
    assert.equal(right(score)[1].soundEnd,undefined);
});

test('pedal guides show exact positions and carry, and can be hidden', () => {
    const {lesson,stage} = pedalFixture();
    const score = M.resolve(stage,lesson,[]);
    const chart = Chart.make(score,lesson.variations[0],'C');
    Chart.prepareGuidance(chart);
    assert.match(Chart.guidance(chart,0),/1e · Pedal down/);
    assert.match(Chart.guidance(chart,1),/Pedal already down/);
    assert.match(Chart.guidance(chart,1),/1\+5t · Pedal up/);
    assert.doesNotMatch(Chart.guidance(chart,1,false),/Pedal/);
});

test('pedal data round-trips and invalid actions identify their span and row', () => {
    const document = bundle();
    const {lesson,span} = pedalFixture();
    document.lessons = [lesson];
    document.plans = [];
    const base = C.prepare().music;
    const imported = C.merge(base,C.inspect(document,base),false);
    assert.deepEqual(serial(imported.lessons[0].variations[0].sections[0].events[0].pedalActions),serial(span.pedalActions));
    span.pedalActions[0].offset = span.ticks;
    assert.throws(() => C.merge(base,C.inspect(document,base),false), /pedalActions\[0\].*within this span/);
    span.pedalActions[0] = {offset:1,action:'half'};
    assert.throws(() => C.merge(base,C.inspect(document,base),false), /pedalActions\[0\].*choose pedal down or pedal up/);
});

test('new chord drives its next rhythm strike while a timed bass holds across the change', () => {
    const {lesson,stage,span} = fixture();
    const section = lesson.variations[0].sections[0];
    const rh = {id:'rh-flow',name:'Flow',hand:'RH',metre:'4/4',unit:'crotchet',bars:1,
        notation:'1 2 3 4',sizes:[4],accents:[]};
    const lh = {id:'lh-offbeats',name:'Offbeats',hand:'LH',metre:'4/4',unit:'quaver',bars:1,
        notation:'. O . O . O . O',sizes:[],accents:[]};
    const {harmonyChanges,...opening} = span;
    section.events = [
        {...opening,ticks:288,rh:rh.id,lh:lh.id,figures:[{id:'bass',hand:'LH',mode:'add',offset:0,ticks:384,notes:[0]}]},
        {...opening,chord:{root:'C',quality:'maj7'},ticks:96,rh:rh.id,lh:lh.id,phase:'continue'}
    ];
    const score = M.resolve(stage,lesson,[rh,lh]);
    assert.deepEqual(serial(score.harmonies.map(segment=>[segment.name,segment.start])),[['Cadd9',0],['Cmaj7',288]]);
    const hits = M.hits(score);
    assert.deepEqual(serial(hits.find(hit=>hit.hand==='rh' && hit.tick===288).notes),[71]);
    assert.deepEqual(serial(hits.filter(hit=>hit.hand==='lh').map(hit=>[hit.tick,hit.end,hit.notes])),
        [[0,384,[36]],[48,96,[48]],[144,192,[48]],[240,288,[48]],[336,384,[48]]]);
    assert.equal(M.passage(score,288,384).playbackHits.find(hit=>hit.notes[0]===36).end,96);
    const firstOnly = M.resolve({...stage,lastChord:1},lesson,[rh,lh]);
    assert.equal(M.hits(firstOnly).find(hit=>hit.mode==='add').end,288);
});

test('an explicit rhythm hold carries across a compatible continuing chord', () => {
    const {lesson,stage,span} = fixture();
    const {harmonyChanges,...opening} = span;
    const lh = {id:'lh-held',name:'Held bass',hand:'LH',metre:'4/4',unit:'crotchet',bars:1,
        notation:'B – – –',sizes:[],accents:[]};
    lesson.variations[0].sections[0].events = [
        {...opening,ticks:192,lh:lh.id,carry:true},
        {...opening,ticks:192,lh:lh.id,phase:'continue'}
    ];
    const holds = M.hits(M.resolve(stage,lesson,[lh])).filter(hit=>hit.hand==='lh');
    assert.deepEqual(serial(holds.map(hit=>[hit.tick,hit.end])),[[0,384]]);
});

test('each hand selects pitches independently while a fingered bass and one pedal cross the harmony change', () => {
    const {lesson,stage,span} = fixture();
    const variation = lesson.variations[0];
    const section = variation.sections[0];
    const opening = {...span,ticks:288,harmonyChanges:[],voicing:{lh:[48],rh:[52,55,62]},
        lh:'offbeats',rh:'chords',instructions:'You may omit D4 on beats 2 and 3.',
        bassPart:{notes:[36],ticks:384},bassOctave:2};
    const closing = {...opening,ticks:96,chord:{root:'C',quality:'maj7'},voicing:{lh:[48],rh:[52,55,59]},
        phase:'continue',instructions:'',bassPart:{notes:[]}};
    const next = {...opening,ticks:384,voicing:{lh:[48,55],rh:[64,67]},
        lh:'selected',rh:'chords',instructions:'',phase:'restart',
        bassPart:{notes:[36,41],ticks:384}};
    section.events = [opening,closing];
    section.pedalActions = [{offset:1,action:'down'}];
    variation.sections.push({...section,id:'next',events:[next],pedalActions:[{offset:48,action:'up'}]});
    const rhythm = (id,hand,unit,notation) => ({id,name:id,hand,metre:'4/4',unit,bars:1,notation,accents:[],sizes:[]});
    const rhythms = [
        rhythm('offbeats','LH','quaver','. H . H . H . H'),
        rhythm('chords','RH','crotchet','* * * *'),
        rhythm('selected','LH','quaver','1 . 2 . (1+2) . 2 .')
    ];
    const score = M.resolve(stage,lesson,rhythms);
    const notes = M.hits(score);
    const lane = (hand,from,to) => serial(notes.filter(hit => hit.hand === hand && hit.tick >= from && hit.tick < to)
        .map(hit => [hit.tick,hit.end,hit.notes]));
    assert.deepEqual(lane('rh',0,384),[
        [0,96,[52,55,62]], [96,192,[52,55,62]], [192,288,[52,55,62]], [288,384,[52,55,59]]
    ]);
    assert.deepEqual(lane('lh',0,384),[
        [0,384,[36]], [48,96,[48]], [144,192,[48]], [240,288,[48]], [336,384,[48]]
    ]);
    assert.deepEqual(lane('lh',384,768),[
        [384,432,[48]], [384,768,[36,41]], [480,528,[55]], [576,624,[48,55]], [672,720,[55]]
    ]);
    assert.deepEqual(serial(score.pedal),[{action:'down',tick:1},{action:'up',tick:432}]);
    assert.equal(M.pedalDownBefore(score,384),true);
    const sounding = M.soundingHits(score);
    assert.equal(sounding.find(hit => hit.tick === 192 && hit.notes.includes(62)).soundEnd,432);
    assert.equal(sounding.find(hit => hit.tick === 384 && hit.notes.includes(36)).end,768);
    assert.equal(sounding.find(hit => hit.tick === 384 && hit.notes.includes(36)).soundEnd,undefined);
    const slice = M.passage(score,288,384);
    assert.equal(slice.playbackHits.filter(hit=>hit.notes.includes(36)).length,1);
    const chart = Chart.make(score,variation,lesson.key);
    Chart.prepareGuidance(chart);
    assert.match(Chart.guidance(chart,0),/You may omit D4 on beats 2 and 3/);
    assert.match(Chart.markup(chart),/Cmaj7/);
    assert.match(Chart.guidance(chart,1),/Pedal already down/);
    assert.deepEqual(serial(M.hits(M.resolve(stage,serial(lesson),serial(rhythms)))),serial(notes));

    next.voicing.lh = [];
    next.bassPart = {notes:[36,41],rhythm:'selected'};
    assert.deepEqual(serial(M.hits(M.resolve(stage,lesson,rhythms)).filter(hit => hit.tick >= 384 && hit.hand === 'lh')
        .map(hit => [hit.tick,hit.notes])),[[384,[36]],[480,[41]],[576,[36,41]],[672,[41]]]);
    next.voicing.rh = [];
    assert.deepEqual(serial(M.hits(M.resolve(stage,lesson,rhythms)).filter(hit => hit.tick >= 384 && hit.hand === 'rh')),[]);
});

test('rhythm validation identifies the arrangement bar, beat and part', () => {
    const {lesson,stage,span} = fixture();
    span.rh = 'three-notes-only';
    const rhythm = {id:span.rh,name:'Three notes only',hand:'RH',metre:'4/4',unit:'crotchet',
        bars:1,notation:'* * * *',accents:[],sizes:[3]};
    assert.throws(() => M.resolve(stage,lesson,[rhythm]),
        /Bar 1, beat 1 · Cadd9 · right hand: Three notes only: incompatible voicing size/);
});


test('the same left-hand key sounds once when the chord and bass strike together', () => {
    const {lesson,stage,span} = fixture();
    span.voicing = {lh:[48,55],rh:[52,62]};
    span.bassPart = {notes:[48],ticks:384};
    span.ticks = 384;
    delete span.harmonyChanges;
    const score = M.resolve(stage,lesson,[]);
    assert.deepEqual(serial(M.soundingHits(score).filter(hit => hit.hand === 'lh').flatMap(hit => hit.notes)),[48,55]);
    const chart = Chart.make(score,lesson.variations[0],lesson.key);
    Chart.prepareGuidance(chart);
    assert.doesNotMatch(Chart.guidance(chart,0),/C₃C₃/);
});


test('a bass held through one chord shows continuation on each beat, even without offbeats', () => {
    const {lesson,stage,span} = fixture();
    span.voicing = {lh:[48],rh:[52,55,62]};
    span.bassPart = {notes:[36],ticks:384};
    span.ticks = 384;
    delete span.harmonyChanges;
    const score = M.resolve(stage,lesson,[]);
    const chart = Chart.make(score,lesson.variations[0],lesson.key);
    Chart.prepareGuidance(chart);
    const guidance = Chart.guidance(chart,0);
    assert.equal((guidance.match(/>C(?:<span class="chart-octave">)?₂(?:<\/span>)?<\/span><span class="chart-continuation"/g) || []).length,1);
    assert.equal((guidance.match(/aria-label="continues"/g) || []).length,3);
    assert.match(guidance,/data-from="288" data-to="384"[^>]*><span class="chart-continuation" aria-label="held to release"/);
    assert.equal(M.hits(score).filter(hit => hit.notes.includes(36)).length,1);
});

test('rolls follow voiced pitch order and grouped degrees follow the harmony', () => {
    const {lesson,stage,span} = fixture();
    const chord = {...span,chord:{root:'C',quality:'add9'},harmonyChanges:[],rh:'roll'};
    lesson.variations[0].sections[0].events = [chord];
    const rhythm = {id:'roll',name:'Roll',hand:'RH',metre:'4/4',unit:'quaver',bars:1,
        notation:'N N N N N N N N',sizes:[],accents:[]};
    const pitches = () => serial(M.hits(M.resolve(stage,lesson,[rhythm])).filter(hit => hit.hand === 'rh').map(hit => hit.notes));
    chord.voicing = {rh:[52,55,60,62]};
    assert.deepEqual(pitches().flat(),[52,55,60,62,52,55,60,62]);
    rhythm.notation = 'N:d1 N N N N N N N';
    assert.deepEqual(pitches().flat(),[60,62,52,55,60,62,52,55]);
    rhythm.notation = 'N N N N N N N N';
    chord.voicing.rh = [52,55];
    assert.deepEqual(pitches().flat(),[52,55,52,55,52,55,52,55]);
    chord.voicing.rh = [52];
    assert.deepEqual(pitches().flat(),Array(8).fill(52));
    chord.voicing.rh = [52,55,59,60,62];
    chord.chord.quality = 'maj9';
    rhythm.notation = 'd1 . d5 . d7 . (d1+d5+d7+d9) (d1+d5+d7+d9)';
    assert.deepEqual(pitches(),[[60],[55],[59],[60,55,59,62],[60,55,59,62]]);
});

test('guidance labels right-hand on-beat chords and offbeats', () => {
    const {lesson,stage,span} = fixture();
    const variation = lesson.variations[0];
    const section = variation.sections[0];
    section.events = [{...span,ticks:384,harmonyChanges:[],rh:'guidance-timing',
        voicing:{lh:[],rh:[52,55,62]},bassPart:{notes:[]}}];
    const rhythm = {id:'guidance-timing',name:'Guidance timing',hand:'RH',metre:'4/4',unit:'quaver',
        bars:1,notation:'* . . * * * * .',accents:[],sizes:[]};
    const chart = Chart.make(M.resolve(stage,lesson,[rhythm]),variation,lesson.key);
    Chart.prepareGuidance(chart);
    const html = Chart.guidance(chart,0);
    assert.doesNotMatch(html,/chart-voicing/);
    assert.match(html,/data-guidance-octaves checked/);
    const row = tick => html.replace(/<span class="chart-octave">([^<]+)<\/span>/g,'$1').match(new RegExp('data-guidance-start="'+tick+'"[^>]*>(.*?)</tr>','s'))?.[1];
    assert.match(row(0),/<th scope="row">1<\/th>.*data-from="0" data-to="48">\(E₃ G₃ D₄\)/);
    assert.match(row(0),/\(E₃ G₃ D₄\)<\/span><div class="chart-subdivision-label">1<\/div>/);
    assert.match(row(288),/\(E₃ G₃ D₄\)<\/span><div class="chart-subdivision-label">4<\/div>/);
    assert.match(row(96),/data-from="144" data-to="192".*class="chart-subdivision-label">&(amp;)?<\/span>/s);
    assert.match(row(192),/data-from="192".*data-from="240".*class="chart-subdivision-label">&(amp;)?<\/span>/s);
});

test('a movable fill extends a section independently of its last chord', () => {
    const {lesson,stage,span} = fixture();
    const variation = lesson.variations[0];
    const section = variation.sections[0];
    const chord = {...span,ticks:288,harmonyChanges:[],voicing:{lh:[],rh:[53,57,60]},
        chord:{root:'F',quality:''},bassPart:{notes:[41],rhythm:'@block',ticks:384}};
    section.events = [chord];
    section.fills = [{offset:288,hand:'RH',unit:'semiquaver',slots:[['F3','A3'],['Bb3'],['B3'],'hold']}];
    const score = M.resolve(stage,lesson,[]);
    assert.equal(score.ticks,384);
    assert.equal(score.harmonies[0].end,288);
    assert.deepEqual(serial(M.hits(score).filter(hit => hit.mode === 'add').map(hit => [hit.tick,hit.end,hit.notes])),
        [[288,312,[53,57]],[312,336,[58]],[336,384,[59]]]);
    assert.equal(M.hits(score).find(hit => hit.bassPart).end,384);
    const chart = Chart.make(score,variation,lesson.key);
    Chart.prepareGuidance(chart);
    const guidance = Chart.guidance(chart,0);
    assert.match(guidance.replace(/<span class="chart-octave">([^<]+)<\/span>/g,'$1'),/chart-wrapped-strikes.*\(F₃ A₃\).*B♭₃.*data-from="336" data-to="384">B₃<\/span><span class="chart-subdivision-label">&(?:amp;)?<\/span>/s);
    assert.deepEqual(serial(M.passage(score,288,384).playbackHits.filter(hit => hit.mode === 'add').map(hit => [hit.tick,hit.notes])),
        [[0,[53,57]],[24,[58]],[48,[59]]]);
    section.fills[0].offset = 312;
    section.fills[0].slots = [[57],[58],[59],'hold']; // Older fills store MIDI pitches.
    variation.sections.push({...section,id:'next',fills:[],events:[{...chord,ticks:384}]});
    const moved = M.resolve(stage,lesson,[]);
    assert.equal(moved.events[0].end,288);
    assert.equal(moved.events[1].start,408);
    assert.deepEqual(serial(M.hits(moved).filter(hit => hit.mode === 'add').map(hit => hit.tick)),[312,336,360]);
});

test('written slash bass is independent of sounding bass and survives transposition', () => {
    const {lesson,stage,span} = fixture();
    delete span.harmonyChanges;
    span.chord = {root:'G',quality:''};
    span.bass = 'B';
    span.chartBass = 'B';
    span.bassPart = {notes:[43],rhythm:'@block'};
    const score = M.resolve(stage,lesson,[]);
    assert.equal(score.harmonies[0].name,'G/B');
    assert.deepEqual(serial(score.events[0].bassNotes),[43]);
    assert.equal(M.eventNotes(span,lesson,'D').name,'A/C♯');
    span.chartBass = '';
    assert.equal(M.eventNotes(span,lesson,'D').name,'A');
});

test('two explicit repeat slashes reattack both chord hands while a bass holds', () => {
    const {lesson,stage,span} = fixture();
    delete span.harmonyChanges;
    span.voicing = {lh:[48],rh:[55,64,74]};
    span.rh = span.lh = '@block';
    span.chordRepeats = [96,192];
    span.bassPart = {notes:[36],rhythm:'@block',ticks:384};
    span.ticks = 288;
    const closing = {...span,chord:{root:'C',quality:'maj7'},ticks:96};
    delete closing.chordRepeats;
    delete closing.bassPart;
    lesson.variations[0].sections[0].events.push(closing);
    for (const mode of ['authored','block']) {
        const score = M.resolve({...stage,mode},lesson,[]);
        const chart = Chart.make(score,lesson.variations[0],lesson.key);
        assert.match(Chart.markup(chart),/>Cadd9<.*>\/<.*>\/<.*>Cmaj7</s);
        const hits = M.hits(score);
        for (const pitch of [48,55]) {
            assert.deepEqual(serial(hits.filter(hit => hit.notes.includes(pitch)).map(hit => [hit.tick,hit.end])),
                [[0,96],[96,192],[192,288],[288,384]]);
        }
        assert.deepEqual(serial(hits.filter(hit => hit.notes.includes(36)).map(hit => hit.tick)),[0]);
    }
    span.chordRepeats = [96,96];
    assert.throws(() => M.resolve(stage,lesson,[]),/distinct onset/);
});

test('slash bass defaults at the chord onset and reports authored disagreement without changing playback', () => {
    const {lesson,stage,span} = fixture();
    delete span.harmonyChanges;
    span.chord = {root:'G',quality:''};
    span.bass = '';
    span.chartBass = 'B';
    span.bassOctave = 2;
    span.voicing = {lh:[],rh:[55,59,62]};
    span.lh = span.rh = '@block';
    const resolve = () => M.resolve(stage,lesson,[]);
    const left = score => serial(M.hits(score).filter(hit => hit.hand === 'lh').map(hit => [hit.tick,hit.notes]));
    assert.deepEqual(left(resolve()),[[0,[47]]]);
    assert.deepEqual(serial(M.slashBassWarnings(resolve())),[]);
    span.bassPart = {notes:[40],rhythm:'@block'};
    assert.deepEqual(left(resolve()),[[0,[40]]]);
    assert.deepEqual(serial(M.slashBassWarnings(resolve())),[{tick:0,name:'G/B',pitch:40}]);
    span.bassPart = {notes:[]};
    assert.deepEqual(left(resolve()),[]);
    assert.deepEqual(serial(M.slashBassWarnings(resolve())),[]);
    delete span.bassPart;

    const section = lesson.variations[0].sections[0];
    section.events = [
        {...span,chartBass:'',ticks:96,bassPart:{notes:[47],rhythm:'@block',ticks:192}},
        {...span,ticks:288}
    ];
    section.fills = [{offset:144,hand:'LH',unit:'quaver',slots:[['E2']]}];
    assert.deepEqual(left(resolve()),[[0,[47]],[144,[40]]]);
    assert.deepEqual(serial(M.slashBassWarnings(resolve())),[]);
    section.events[0].bassPart = {notes:[40],rhythm:'@block'};
    section.pedalActions = [{offset:0,action:'down'},{offset:120,action:'up'}];
    assert.deepEqual(left(resolve()),[[0,[40]],[144,[40]]]);
    assert.deepEqual(serial(M.slashBassWarnings(resolve())),[{tick:96,name:'G/B',pitch:40}]);
    section.pedalActions[1].offset = 96;
    assert.deepEqual(left(resolve()),[[0,[40]],[96,[47]],[144,[40]]]);
    assert.deepEqual(serial(M.slashBassWarnings(resolve())),[]);
});

test('four quaver slots restart with a chord on beat 3 in 4/4', () => {
    const {lesson,stage,span} = fixture();
    const {harmonyChanges,...base} = span;
    const opening = {...base,ticks:192};
    const second = {...base,chord:{root:'F',quality:''},bass:'C',chartBass:'C',
        ticks:192,phase:'restart',lh:'half-bass',rh:'half-chord'};
    lesson.variations[0].sections[0].events = [opening,second];
    const common = {metre:'4/4',unit:'quaver',slots:4,accents:[],sizes:[]};
    const rhythms = [
        {...common,id:'half-bass',name:'Half-bar bass',hand:'LH',notation:'B B . B'},
        {...common,id:'half-chord',name:'Half-bar chord',hand:'RH',notation:'. . * –'}
    ];
    const score = M.resolve({...stage,mode:'authored'},lesson,rhythms);
    const secondHalf = M.hits(score).filter(hit => hit.tick >= 192);
    assert.deepEqual(serial(secondHalf.map(({hand,tick,end}) => [hand,tick,end])),
        [['lh',192,240],['lh',240,288],['rh',288,384],['lh',336,384]]);
});

test('chart displays authored rhythm hints once per run and skips blank hints', () => {
    const {lesson,stage,span} = fixture();
    const variation = lesson.variations[0];
    const chord = {...span,ticks:384,harmonyChanges:[],figures:[],chartHints:[]};
    variation.sections[0].events = [
        {...chord,rh:'crotchets'}, {...chord,rh:'crotchets'}, {...chord,rh:'quavers'},
        {...chord,rh:'crotchets'}
    ];
    const pattern = (id,unit,notation) => ({id,name:id,hand:'RH',metre:'4/4',unit,
        bars:1,notation,accents:[],sizes:[]});
    const chart = Chart.make(M.resolve(stage,lesson,[
        {...pattern('crotchets','crotchet','* * . *'),hint:'Let the last chord ring'},
        pattern('quavers','quaver','* – * – . . * –')
    ]),variation,lesson.key);
    const html = Chart.markup(chart);
    assert.deepEqual(serial(chart.measures.map(bar => bar.annotations.map(hint => [hint.tick,hint.text]))),
        [[[0,'Let the last chord ring']],[],[],[[1152,'Let the last chord ring']]]);
    assert.doesNotMatch(html,/RH on|crotchets|quavers/);
});

test('bass rhythm hints appear even when the left-hand chord part is silent', () => {
    const {lesson,stage,span} = fixture();
    const variation = lesson.variations[0];
    const chord = {...span,ticks:192,harmonyChanges:[],figures:[],chartHints:[],voicing:{lh:[],rh:[53,57,60]}};
    variation.sections[0].events = [
        {...chord,bassPart:{notes:[],rhythm:'@block'}},
        {...chord,bassPart:{notes:[36,48],rhythm:'bass-strikes'}}
    ];
    const bass = {id:'bass-strikes',name:'Bass strikes',hint:'Keep the bass light',hand:'LH',metre:'4/4',unit:'quaver',
        bars:1,notation:'* * . * . . . .',accents:[],sizes:[]};
    const chart = Chart.make(M.resolve(stage,lesson,[bass]),variation,lesson.key);
    assert.deepEqual(serial(chart.measures[0].annotations.map(hint => [hint.tick,hint.text])),
        [[192,'Keep the bass light']]);
});

test('technique hints use library wording at the technique onset and keep edited chart wording', () => {
    const {lesson,stage,span} = fixture();
    const variation = lesson.variations[0];
    const technique = {id:'fill',name:'Fill',lesson:lesson.id,hand:'RH',ticks:48,category:'Fill',
        description:'',instructions:'',purpose:'',qualities:['add9'],inversions:[0],
        notes:[{offset:0,ticks:24,interval:7},{offset:24,ticks:24,interval:9}]};
    lesson.techniqueDefinitions = [technique];
    span.techniques = [{id:'use',technique:'fill',hand:'RH',offset:96,ticks:48}];
    const annotations = () => serial(Chart.make(M.resolve(stage,lesson,[]),variation,lesson.key)
        .measures[0].annotations.map(hint => [hint.tick,hint.text]));
    assert.deepEqual(annotations(),[]);
    technique.hint = 'Keep the fill light';
    assert.deepEqual(annotations(),[[96,'Keep the fill light']]);
    span.chartHints = [{id:'suspension',offset:48,text:'My own reminder'},{id:'rh-register',hidden:true}];
    assert.deepEqual(annotations(),[[96,'Keep the fill light'],[48,'My own reminder']]);
});

test('a section chart preserves arrangement bar indices and labels', () => {
    const {lesson,stage,span} = fixture();
    const variation = lesson.variations[0];
    const section = variation.sections[0];
    const chord = {...span,ticks:384,harmonyChanges:[]};
    section.events = [chord];
    variation.sections.push({...section,id:'bridge',name:'Bridge',events:[chord,chord]});
    const chart = Chart.make(M.resolve(stage,lesson,[]),variation,lesson.key);
    const scoped = Chart.markup(chart,true,1,3);
    assert.deepEqual([...scoped.matchAll(/data-chart-bar="(\d+)"/g)].map(match => match[1]),['1','2']);
    assert.match(scoped,/aria-label="Bar 2,/);
    assert.match(scoped,/aria-label="Bar 3,/);
});
