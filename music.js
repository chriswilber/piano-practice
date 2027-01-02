'use strict';

const Music = (() => {
    const version = 4;
    const metres = {
        '4/4': {bar:384, beat:96, subdivision:2, count:1},
        '3/4': {bar:288, beat:96, subdivision:2, count:1},
        '2/4': {bar:192, beat:96, subdivision:2, count:2},
        '6/8': {bar:288, beat:144, subdivision:3, count:1}
    };
    const units = {semibreve:384, minim:192, 'dotted crotchet':144, crotchet:96, quaver:48, semiquaver:24};
    const qualities = {
        '':[0,4,7], m:[0,3,7], dim:[0,3,6], aug:[0,4,8],
        '7':[0,4,7,10], add9:[0,4,7,14], maj7:[0,4,7,11], '9':[0,4,7,10,14], maj9:[0,4,7,11,14], m7:[0,3,7,10], sus2:[0,2,7], sus4:[0,5,7]
    };
    const chordPattern = new RegExp('^([A-Ga-g][#♯b♭]?)(' +
        Object.keys(qualities).filter(Boolean).sort((a,b) => b.length-a.length).join('|') + ')?$');
    const naturals = {C:0,D:2,E:4,F:5,G:7,A:9,B:11};
    const sharpNames = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
    const flatNames = ['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
    const hintLevels = ['beginner','intermediate','expert','pro'];
    const allowances = {prepare:20, transition:15, reset:10, reflect:30};
    const copy = item => JSON.parse(JSON.stringify(item));
    const mod = (number, divisor) => ((number % divisor) + divisor) % divisor;
    const owns = (object, key) => Object.hasOwn(object, key);
    const need = (condition, message) => { if (!condition) throw Error(message); };
    const number = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
    const integer = (value, min, max) => Number.isInteger(value) && number(value, min, max);
    const list = value => Array.isArray(value);
    const object = value => value && typeof value === 'object' && !list(value);
    const label = value => typeof value === 'string' && value.trim().length > 0;
    const get = (items, id) => items.find(item => item.id === id);

    function parseNote(text, withOctave = false) {
        const match = String(text).trim().match(/^([A-Ga-g])([#♯b♭]?)(-?\d+)?$/);
        need(match && (withOctave ? match[3] !== undefined : match[3] === undefined),
            'Enter a note ' + (withOctave ? 'with an octave, for example F#4.' : 'such as C, F# or Bb.'));
        const letter = match[1].toUpperCase();
        const accidental = match[2].replace('♯','#').replace('♭','b');
        const chromatic = naturals[letter] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
        return withOctave ? (Number(match[3]) + 1) * 12 + chromatic :
            {name:letter + accidental, chromatic, pc:mod(chromatic, 12)};
    }

    function parseChord(text) {
        const match = String(text).trim().match(chordPattern);
        need(match, 'Unsupported chord: ' + text + '. Try C, Am, Bdim, Caug, G7, Cadd9, Cmaj7, Am7 or Csus4.');
        return {root:parseNote(match[1]).name, quality:match[2] || ''};
    }

    function parseChordSymbol(text, bass = '') {
        const symbol = String(text).trim();
        need(!/\s/.test(symbol) && symbol.split('/').length <= 2,
            'Enter one chord symbol, such as G or G/B. Set its duration separately.');
        const [name, slashBass] = symbol.split('/');
        return {chord:parseChord(name), bass:slashBass !== undefined || String(bass).trim()
            ? parseNote(slashBass ?? bass).name : ''};
    }

    function durationTicks(amount, unit, lesson) {
        const size = unit === 'bars' ? metres[lesson.metre].bar :
            unit === 'beats' ? units[lesson.beatUnit] : unit === 'ticks' ? 1 : units[unit];
        const raw = amount * size;
        const ticks = Math.round(raw);
        need(integer(ticks,1,metres[lesson.metre].bar * 256) && Math.abs(raw-ticks) < 1e-6,
            'Enter a positive duration that fits whole ticks (96 ticks per crotchet).');
        return ticks;
    }

    function transpose(lesson, key) {
        return mod(parseNote(key).pc - parseNote(lesson.key).pc + 5, 12) - 5;
    }

    function pitchName(midi, key) {
        const flats = /b|♭/.test(key) || key === 'F';
        return (flats ? flatNames : sharpNames)[mod(midi,12)];
    }

    function harmonyName(chord, bass, shift, key) {
        const root = parseNote(chord.root);
        const bottom = parseNote(bass || chord.root);
        const display = note => shift ? pitchName(note.pc + shift,key) : note.name.replace('#','♯').replace('b','♭');
        const canonical = note => display(note).replace('♯','#').replace('♭','b');
        return {root:canonical(root),quality:chord.quality,bass:canonical(bottom),
            name:display(root) + chord.quality + (bottom.pc !== root.pc ? '/' + display(bottom) : '')};
    }

    function validateHarmony(chord, bass) {
        const canonical = note => typeof note === 'string' && /^[A-G][#b]?$/.test(note);
        need(object(chord) && canonical(chord.root) && owns(qualities,chord.quality) &&
            Object.keys(chord).every(key => ['root','quality'].includes(key)), 'Enter a supported chord root and quality.');
        need(bass === undefined || bass === '' || canonical(bass), 'Enter a valid slash bass or leave it blank.');
    }

    function chordRepeats(event, changes = harmonyChanges(event)) {
        const repeats = event.chordRepeats === undefined ? [] : event.chordRepeats;
        need(list(repeats) && repeats.every((tick,index) => integer(tick,1,event.ticks-1) &&
            (!index || tick > repeats[index-1]) && !changes.some(change => change.offset <= tick)),
            'Place each chord repeat at a distinct onset inside the chord, before any chart-only harmony change.');
        return repeats;
    }

    function harmonyChanges(event, path = 'harmonyChanges') {
        const changes = event.harmonyChanges === undefined ? [] : event.harmonyChanges;
        need(list(changes), path + ': enter a list of harmonic changes.');
        let previous = 0;
        for (const [index,change] of changes.entries()) {
            const location = path + '[' + index + ']';
            need(object(change) && Object.keys(change).every(key => ['offset','chord','bass'].includes(key)),
                location + ': a change accepts only offset, chord and bass.');
            need(integer(change.offset,1,event.ticks-1), location + ': offset must be a whole tick strictly inside the performance span.');
            need(change.offset > previous, location + ': offsets must be in strictly increasing order.');
            try { validateHarmony(change.chord,change.bass); }
            catch (error) { throw Error(location + ': ' + error.message); }
            previous = change.offset;
        }
        return changes;
    }

    function pedalActions(event, path = 'pedalActions') {
        if (event.pedalActions === undefined) return [];
        need(list(event.pedalActions), path + ': enter a list of pedal actions.');
        return event.pedalActions.map((entry,index) => {
            const location = path + '[' + index + ']';
            need(object(entry) && integer(entry.offset,0,event.ticks-1),
                location + ': the onset must fall within this span.');
            need(entry.action === 'down' || entry.action === 'up',
                location + ': choose pedal down or pedal up.');
            return entry;
        });
    }

    function spanTicks(event, duration = event.ticks) {
        const gap = event.gapAfter ?? 0;
        need(integer(gap,0,98304),'Enter a valid gap after the chord.');
        // A duration edit can use the gap before it pushes the following music later.
        return gap ? Math.max(event.ticks+gap,duration) : duration;
    }

    function sectionSpans(section, duration = event => event.ticks) {
        let next = 0;
        let previous = 0;
        return section.events.map(event => {
            const start = event.startTick ?? next;
            need(integer(start,0,98304) && start >= previous,
                'Chord starts must be in order within the section.');
            const ticks = duration(event);
            next = start+spanTicks(event,ticks);
            previous = start;
            return {event,start,end:start+ticks,next};
        });
    }

    function sectionTicks(section, duration = event => event.ticks) {
        const chords = sectionSpans(section,duration).reduce((end,span) => Math.max(end,span.next),0);
        const fills = section.customPhrases ?? section.fills ?? [];
        need(list(fills) && fills.every(fill => object(fill) && owns(units,fill.unit) && list(fill.slots) &&
            Number.isInteger(fill.offset)), 'Enter valid fill positions and subdivisions.');
        return fills.reduce((end,fill) => Math.max(end,fill.offset+units[fill.unit]*fill.slots.length),chords);
    }

    function fillHits(section, shift, metre) {
        const limit = metre.bar*256;
        const fills = section.customPhrases ?? section.fills ?? [];
        need(list(fills), 'Enter a list of fills.');
        return fills.flatMap(fill => {
            need(object(fill) && ['LH','RH'].includes(fill.hand) && owns(units,fill.unit) &&
                list(fill.slots) && integer(fill.slots.length,1,64) &&
                integer(fill.offset,0,limit-units[fill.unit]*fill.slots.length),
                'Choose a phrase onset, subdivision and 1–64 positions inside the arrangement.');
            need(fill.mode === undefined || ['add','replace'].includes(fill.mode),'Choose Add or Replace for the phrase.');
            const duration = units[fill.unit];
            const hits = [];
            let previous;
            for (const [index,notes] of fill.slots.entries()) {
                if (notes === 'hold') {
                    need(previous, 'A hold must follow a note or another hold.');
                    previous.end += duration;
                    continue;
                }
                need(list(notes) && notes.length <= 16, 'Enter up to 16 distinct piano notes in each fill position.');
                const pitches = notes.map(note => typeof note === 'string' ? parseNote(note,true) : note);
                need(new Set(pitches).size === pitches.length &&
                    pitches.every(pitch => integer(pitch,21,108) && integer(pitch+shift,21,108)),
                    'Enter up to 16 distinct piano notes in each fill position.');
                previous = undefined;
                if (!pitches.length) continue;
                const tick = fill.offset+index*duration;
                const noteLabels = !shift && notes.some(note => typeof note === 'string')
                    ? notes.map(note => typeof note === 'string' ? note[0].toUpperCase()+note.slice(1) : null) : undefined;
                previous = {tick,end:tick+duration,notes:pitches.map(pitch => pitch+shift),
                    ...(noteLabels ? {noteLabels} : {}),hand:fill.hand.toLowerCase(),accent:false,mode:'add'};
                hits.push(previous);
            }
            return hits;
        });
    }

    function sectionPedalActions(section, path = 'pedalActions') {
        const ticks = sectionTicks(section);
        const actions = pedalActions({ticks,pedalActions:section.pedalActions},path);
        const legacy = sectionSpans(section).flatMap(({event,start}) =>
            pedalActions(event).map(({action,offset}) => ({action,offset:start+offset})));
        return [...legacy,...actions].sort((a,b) => a.offset-b.offset);
    }

    const onsetFractions = new Map([['',0],['e',1/4],['&',1/2],['a',3/4],['la',1/3],['li',2/3]]);

    function onsetLabel(tick, metre, withBar = false) {
        const bar = Math.floor(tick/metre.bar)+1;
        const beat = Math.floor(tick%metre.bar/metre.beat)+1;
        const offset = tick%metre.beat;
        const subdivision = [...onsetFractions].find(([,fraction]) => fraction*metre.beat === offset)?.[0];
        return (withBar ? bar+':' : '') + beat + (subdivision ?? '+'+offset+'t');
    }

    function firstAtOrAfter(actions, tick) {
        let low = 0, high = actions.length;
        while (low < high) {
            const mid = (low + high) >>> 1;
            if (actions[mid].tick < tick) low = mid + 1;
            else high = mid;
        }
        return low;
    }

    function pedalDownBefore(score, tick) {
        const actions = score.pedal || [];
        const previous = actions[firstAtOrAfter(actions,tick)-1];
        return previous ? previous.action === 'down' : Boolean(score.initialPedalDown);
    }

    function blockVoicing(event, harmony) {
        return {...event,chord:harmony.chord,bass:harmony.bass,chartBass:harmony.chartBass,custom:null,inversion:0,voicing:undefined,lhInversion:undefined,
            noteSpellings:event.noteSpellings?.bass ? {bass:event.noteSpellings.bass} : undefined};
    }

    function resolveBassChanges(event,lesson,key) {
        const changes = event.bassChanges;
        if (changes === undefined) return [];
        need(list(changes) && changes.length <= 64,'Enter up to 64 bass changes per chord.');
        if (!changes.length) return [];
        need(event.bassPart && event.bassPart.notes === undefined && event.bassPart.rhythm === '@block' &&
            event.bassPart.ticks === undefined,'Choose the held bass preset with no custom hold length to add bass changes.');
        const octave = event.bassOctave ?? lesson.bassOctave;
        const shift = transpose(lesson,key);
        let previous = 0;
        return changes.map(change => {
            need(object(change) && integer(change.offset,previous+1,event.ticks-1),
                'Place each bass change after the chord starts and before it ends, with one change per position.');
            previous = change.offset;
            const pitch = (octave+1)*12+parseNote(change.note).chromatic+shift;
            need(integer(pitch,21,108),'A bass change falls outside the keyboard in '+key+'.');
            return {offset:change.offset,pitch,
                label:shift ? pitchName(pitch,key)+(Math.floor(pitch/12)-1) :
                    change.note+octave};
        });
    }

    function validateKeyboard(notes, key) {
        need((notes.inheritedSlashBass === undefined || integer(notes.inheritedSlashBass,21,108)) &&
            notes.rh.every(note => integer(note,21,108)) &&
            (notes.explicitLH ? notes.lh.every(note => integer(note,21,108)) :
                integer(notes.lhRoot,21,96) && integer(notes.lhBass,21,96)),
            notes.name + ': voicing or bass falls outside the keyboard in ' + key + '.');
    }

    function eventNotes(event, lesson, key) {
        const shift = transpose(lesson, key);
        const root = parseNote(event.chord.root);
        const rootAt = octave => (octave + 1) * 12 + root.chromatic + shift;
        const base = rootAt(event.octave);
        const {lhOctave = event.octave,rhOctave = event.octave,rhTechniqueOctave} = event;
        need(integer(lhOctave,0,8) && integer(rhOctave,0,8),'Use a whole number from 0 to 8 for each voicing root octave.');
        need(rhTechniqueOctave === undefined || integer(rhTechniqueOctave,0,8),
            'Use a whole number from 0 to 8 for the technique reference octave.');
        const lhBase = rootAt(lhOctave);
        const rhBase = rootAt(rhOctave);
        const inversionIntervals = inversion => qualities[event.chord.quality].map((_, i, sequence) => {
            const offset = i + inversion;
            return sequence[offset % sequence.length] + (offset >= sequence.length ? 12 : 0);
        });
        const intervals = event.custom || inversionIntervals(event.inversion);
        if (!event.custom) for (let i=1;i<intervals.length;i++) while(intervals[i]<=intervals[i-1]) intervals[i]+=12;
        const rh = event.voicing?.rh?.map(pitch => pitch+shift) ?? intervals.map(distance => rhBase + distance);
        const bassOctave = event.bassOctave ?? lesson.bassOctave;
        const lhRoot = rootAt(bassOctave);
        const inheritedSlash = event.chartBass && event.chartBass !== event.chord.root && !event.bass ?
            parseNote(event.chartBass) : null;
        const bass = event.bass ? parseNote(event.bass) : (event.bassPart && inheritedSlash) || root;
        const lhBass = (bassOctave + 1) * 12 + bass.chromatic + shift;
        const display = (note, midi) => shift ? pitchName(midi,key) : note.name.replace('#','♯').replace('b','♭');
        const {name} = harmonyName(event.chord,event.chartBass ?? event.bass,shift,key);
        const lh = event.voicing?.lh?.map(pitch => pitch+shift) ?? (event.lhInversion !== undefined ? inversionIntervals(event.lhInversion)
            .reduce((pitches,interval) => {
                let pitch = lhBase+interval;
                while (pitch <= pitches.at(-1)) pitch += 12;
                return [...pitches,pitch];
            },[]) : event.bassPart ? [] : [lhBass]);
        const bassNotes = event.bassPart ? event.bassPart.notes?.map(pitch => pitch+shift) ?? [lhBass] : [];
        need(bassNotes.every(pitch => integer(pitch,21,108)),name + ': bass part falls outside the keyboard in ' + key + '.');
        return {
            rh, lh, bassNotes, ...(event.noteSpellings ? {noteSpellings:shift ? undefined : event.noteSpellings} : {}),
            explicitLH:event.voicing?.lh !== undefined || event.lhInversion !== undefined,
            rhRoot:base, rhTechniqueRoot:rootAt(rhTechniqueOctave ?? event.octave),
            lhRoot, lhBass, third:qualities[event.chord.quality][1],
            bassName:display(bass,lhBass), rootPc:mod(base,12), name,
            ...(inheritedSlash && !event.bassPart && (!event.lh || event.lh === '@block') ? {
                inheritedSlashBass:(bassOctave+1)*12+inheritedSlash.chromatic+shift
            } : {})
        };
    }

    function leftPitch(event, position) {
        return {B:event.lhBass,R:event.lhRoot,F:event.lhRoot+7,T:event.lhRoot+event.third,O:event.lhBass+12}[position];
    }

    function validateTechnique(t) {
        need(object(t) && label(t.id) && label(t.name) && label(t.lesson) &&
            ['RH','LH'].includes(t.hand) && integer(t.ticks,1,98304) &&
            (t.hint === undefined || typeof t.hint === 'string') &&
            ['category','description','instructions','purpose'].every(k => typeof t[k] === 'string') &&
            list(t.qualities) && t.qualities.length && t.qualities.every(q => owns(qualities,q)) &&
            list(t.inversions) && t.inversions.length && t.inversions.every(i => integer(i,0,3)) &&
            list(t.notes) && t.notes.length && t.notes.length <= 64, 'Invalid technique definition.');
        for (const n of t.notes) {
            need(object(n) && integer(n.offset,0,t.ticks-1) && integer(n.ticks,1,t.ticks-n.offset) &&
                integer(n.interval,-96,96) && (n.finger === undefined || integer(n.finger,1,5)) &&
                (n.fingeringByRoot === undefined || object(n.fingeringByRoot) &&
                    Object.values(n.fingeringByRoot).every(f => integer(f,1,5))), t.name + ': invalid note or fingering.');
        }
    }

    function techniqueFigures(event, notes, definitions = []) {
        const applications = event.techniques || [];
        need(list(applications), 'Invalid technique applications.');
        const windows = [], figures = [];
        const changes = harmonyChanges(event);
        const ids = new Set();
        for (const a of applications) {
            const t = get(definitions,a.technique);
            need(t, 'Missing technique: ' + a.technique);
            validateTechnique(t);
            need(label(a.id) && !ids.has(a.id) && a.hand === t.hand && a.ticks === t.ticks &&
                integer(a.offset,0,event.ticks-a.ticks), t.name + ': invalid application window or hand.');
            ids.add(a.id);
            const active = changes.findLast(change => change.offset <= a.offset)?.chord || event.chord;
            need(parseNote(active.root).pc === parseNote(event.chord.root).pc,
                t.name + ': technique root must match the performance root.');
            need(!changes.some(change => change.offset > a.offset && change.offset < a.offset+a.ticks &&
                (parseNote(change.chord.root).pc !== parseNote(active.root).pc || change.chord.quality !== active.quality)),
                t.name + ': technique window crosses a change of harmonic root or quality.');
            need(t.qualities.includes(active.quality) && ((event.custom || event.voicing?.[t.hand.toLowerCase()]?.length) ? t.allowCustom === true :
                t.inversions.includes(event.inversion)), t.name + ': incompatible chord or voicing.');
            const overlaps = f => f.hand === a.hand && f.offset < a.offset+a.ticks && f.offset+f.ticks > a.offset;
            need(!windows.some(overlaps) && !(event.customPhrases ?? event.figures ?? []).some(f => f.mode === 'replace' && overlaps(f)),
                t.name + ': overlapping replacement windows.');
            windows.push({...a});
            const root = a.hand === 'RH' ? (notes.rhTechniqueRoot ?? notes.rhRoot) : notes.lhRoot;
            const spelling = notes.name.split('/')[0].replace(/[♯]/g,'#').replace(/[♭]/g,'b').match(/^[A-G][#b]?/)[0];
            for (const [i,n] of t.notes.entries()) {
                const pitch = root+n.interval;
                need(integer(pitch,21,108),t.name + ': note outside keyboard.');
                figures.push({id:'technique:'+a.id+':'+i,hand:a.hand,mode:'replace',offset:a.offset+n.offset,
                    ticks:n.ticks,notes:[n.interval],pitches:[pitch],fingers:[n.fingeringByRoot?.[spelling] ?? n.finger ?? null],
                    technique:t.id,techniqueName:t.hint || t.name,techniqueHint:t.hint?.trim(),application:a.id,applicationOffset:a.offset});
            }
        }
        return {figures,windows};
    }

    function figureNoteLabels(figure,pitches) {
        const names = figure.noteSpellings;
        if (names === undefined) return undefined;
        need(list(names) && names.length === pitches.length && names.every(name => typeof name === 'string'),
            'Provide one spelling for each timed note.');
        const labels = names.map((name,i) => parseNote(name,true) === pitches[i] ? name : undefined);
        return labels.some(Boolean) ? labels : undefined;
    }

    function resolveFigures(event, notes, arrangementRemaining = event.ticks) {
        const figures = event.customPhrases ?? event.figures ?? [];
        need(list(figures) && figures.length <= 64, 'Use up to 64 timed figures per chord.');
        const ids = figures.filter(figure => figure?.id !== undefined).map(figure => figure.id);
        need(ids.every(label) && new Set(ids).size === ids.length, 'Timed figure IDs must be unique.');
        return figures.map(figure => {
            need(object(figure) && ['RH','LH'].includes(figure.hand) && ['add','replace'].includes(figure.mode) &&
                integer(figure.offset,0,event.ticks-1) &&
                integer(figure.ticks,1,(figure.mode === 'add' ? arrangementRemaining : event.ticks)-figure.offset) &&
                list(figure.notes) && figure.notes.length > 0 && figure.notes.length <= 16 &&
                figure.notes.every(note => integer(note,-96,96)), 'Start timed notes inside their chord. Added notes may hold to the end of the arrangement. Replacement notes must end within the chord.');
            const root = figure.hand === 'RH' ? notes.rhRoot : notes.lhRoot;
            const pitches = figure.notes.map(interval => root + interval);
            need(pitches.every(pitch => integer(pitch,21,108)), notes.name + ': timed figure falls outside the keyboard.');
            const noteLabels = figureNoteLabels(figure,pitches);
            return {...figure,pitches,...(noteLabels ? {noteLabels} : {})};
        });
    }

    const degreeIntervals = {1:[0],2:[2],3:[3,4],4:[5],5:[6,7,8],6:[9],7:[10,11],9:[2]};
    const degreePattern = /^(?:d[12345679]|\(d[12345679](?:\+d[12345679])+\))$/;

    function degreePositions(voicing, rootPc, quality, degree, name) {
        const intervals = degreeIntervals[degree].filter(interval =>
            qualities[quality].includes(degree === 9 ? interval+12 : interval));
        const positions = voicing.flatMap((pitch,index) => intervals.includes(mod(pitch-rootPc,12)) ? [index] : []);
        need(positions.length, name + ': chord degree ' + degree + ' is missing from the voicing.');
        return positions;
    }

    function parsePattern(notation, hand) {
        const tokens = String(notation).trim().split(/\s+/);
        need(tokens.length && tokens[0], 'Enter at least one rhythm event.');
        return tokens.map(token => {
            if (token === '.') return {kind:'rest'};
            if (/^[-–—]$/.test(token)) return {kind:'hold'};
            const roll = /^N(?::(low|d[12345679]))?$/.exec(token);
            if (roll) return {kind:'play',roll:true,restartRoll:roll[1] === 'low',startDegree:Number(roll[1]?.slice(1)) || undefined};
            if (degreePattern.test(token))
                return {kind:'play', degrees:token.match(/d[12345679]/g).map(degree => Number(degree.slice(1)))};
            if (token === '*') return {kind:'play',all:true};
            if (hand === 'LH' && /^(?:[BRFTO]|\([BRFTO]+\))$/.test(token)) {
                return {kind:'play', positions:[...new Set(token.replace(/[()]/g,'').split(''))]};
            }
            need(/^(?:[LMH]|[1-9]\d*|\([LMH]+\)|\(\d+(?:\+\d+)+\))$/.test(token),
                'Invalid ' + (hand === 'LH' ? 'left-hand' : 'right-hand') + ' event: ' + token + '. Use * for all notes, numbered positions such as (1+4), – or .');
            const part = token.replace(/[()]/g,'');
            const positions = /\d/.test(part) ? part.split('+').map(Number) : [...part];
            return {kind:'play', positions:[...new Set(positions)]};
        });
    }

    function rhythmEvents(rhythm) {
        need(object(rhythm) && label(rhythm.id) && label(rhythm.name) && ['LH','RH'].includes(rhythm.hand), 'Give the rhythm a name and hand.');
        need(rhythm.hint === undefined || typeof rhythm.hint === 'string', rhythm.name + ': chart hint must be text.');
        if (rhythm.id === 'lh-silence') return [];
        need(rhythm.holdToChordEnd === undefined || typeof rhythm.holdToChordEnd === 'boolean', rhythm.name + ': invalid chord hold setting.');
        need(owns(metres,rhythm.metre) && owns(units,rhythm.unit),
            rhythm.name + ': specify a metre and subdivision.');
        const slotsPerBar = metres[rhythm.metre].bar / units[rhythm.unit];
        let slots = rhythm.slots;
        if (slots === undefined) {
            need(integer(rhythm.bars,1,32), rhythm.name + ': specify 1–32 bars.');
            slots = slotsPerBar * rhythm.bars;
            need(Number.isInteger(slots), rhythm.name + ': choose a subdivision that fits evenly in this metre and pattern length.');
        }
        need(integer(slots,1,32*slotsPerBar),
            rhythm.name + ': specify between 1 and ' + Math.floor(32*slotsPerBar) + ' slots.');
        const events = parsePattern(rhythm.notation,rhythm.hand);
        need(events.length === slots,
            rhythm.name + ': the pattern has ' + events.length + ' events and needs ' + slots +
            '. Use a dot for each rest.');
        need(list(rhythm.accents) && rhythm.accents.every(i => integer(i,1,events.length)), rhythm.name + ': accents must refer to existing events.');
        need(list(rhythm.sizes) && rhythm.sizes.every(size => integer(size,1,16)), rhythm.name + ': invalid voicing sizes.');
        for (const size of rhythm.sizes) {
            for (const event of events) if (event.kind === 'play' && !legacyBassSlot(rhythm.hand,event) && !event.roll && !event.degrees)
                voicingPositions(event,size,rhythm.name);
        }
        return events;
    }

    function legacyBassSlot(hand,slot) {
        return hand === 'LH' && /^[BRFTO]$/.test(slot.positions?.[0]);
    }

    function voicingPositions(event, size, name) {
        if (event.all) return Array.from({length:size},(_,index) => index);
        return event.positions.map(position => {
            if (position === 'M') need(size === 3, name + ': use numbered positions for voicings with other than three notes.');
            const index = position === 'L' ? 0 : position === 'H' ? size - 1 : position === 'M' ? 1 : position - 1;
            need(index >= 0 && index < size, name + ': a note position exceeds the voicing size.');
            return index;
        });
    }

    function compatible(rhythm, hand, metre, notes, quality) {
        if (!rhythm) return;
        need(rhythm.hand === hand && (rhythm.id === 'lh-silence' || rhythm.metre === metre),
            rhythm.name + ': incompatible ' + hand + ' rhythm or metre.');
        if (rhythm.id === 'lh-silence') return;
        const events = rhythmEvents(rhythm);
        const size = notes[hand.toLowerCase()].length;
        if (!size) return;
        const positional = events.some(slot => slot.kind === 'play' && !legacyBassSlot(hand,slot));
        need(!positional || !rhythm.sizes.length || rhythm.sizes.includes(size),
            rhythm.name + ': incompatible voicing size. This voicing has ' + size +
            (size === 1 ? ' note' : ' notes') + ' and the rhythm accepts ' + rhythm.sizes.join(' or ') + '.');
        for (const slot of events) {
            if (slot.kind !== 'play') continue;
            if (legacyBassSlot(hand,slot)) {
                need(!notes.explicitLH, rhythm.name + ': use a rhythm with numbered positions or * for explicit left-hand notes.');
                need(!quality.startsWith('sus') || !slot.positions.includes('T'), rhythm.name + ': a suspended chord has no third.');
            } else if (slot.degrees || slot.startDegree) {
                for (const degree of slot.degrees || [slot.startDegree])
                    degreePositions(notes[hand.toLowerCase()],notes.rootPc,quality,degree,rhythm.name);
            } else if (!slot.roll) voicingPositions(slot,size,rhythm.name);
        }
    }

    const songMusicFields = ['key','keys','metre','beatUnit','tempo','targetTempo','count','octave','bassOctave',
        'rh','lh','rhAllowed','lhAllowed','defaultVariation','variations'];

    function lessonWithSong(lesson,state) {
        if (!lesson?.songId) return lesson;
        const song = get(state.songs || [],lesson.songId);
        need(song,lesson.name + ': missing song reference.');
        const music = Object.fromEntries(songMusicFields.filter(field => owns(song,field)).map(field => [field,song[field]]));
        return {...lesson,...music};
    }

    function lessonWithoutSongMusic(lesson) {
        if (!lesson.songId) return lesson;
        const saved = {...lesson};
        for (const field of songMusicFields) delete saved[field];
        return saved;
    }

    function stageDefaults(lesson) {
        return {
            id:'', name:lesson.name, variation:'', section:'', firstChord:0, lastChord:0, key:lesson.key || '',
            rh:'', lh:'', mode:'authored', tempo:lesson.tempo || 60,
            count:lesson.count ?? 1, completion:lesson.type === 'unstructured' ? 'time' : 'reps',
            reps:4, retries:1, minutes:lesson.minutes ?? 5, partial:0, instructions:'', success:''
        };
    }

    function effectiveVariation(lesson, stage) {
        const arrangements = lesson.variations || [];
        return stage.variation ? get(arrangements,stage.variation) :
            get(arrangements,lesson.defaultVariation) || arrangements[0];
    }

    function defaultRhythm(lesson, variation, hand) {
        return variation?.[hand] || lesson[hand] || '';
    }

    function resolve(stage, lesson, rhythms) {
        need(object(stage) && label(stage.name), 'Give the stage a name.');
        need(['reps','time'].includes(stage.completion) && integer(stage.retries,0,10) &&
            number(stage.partial ?? 0,0,1), stage.name + ': invalid completion or retry settings.');
        need(stage.exactTime === undefined || typeof stage.exactTime === 'boolean', stage.name + ': invalid exact time setting.');
        if (stage.completion === 'time') {
            const exact = lesson.type === 'unstructured' || stage.exactTime;
            need(number(stage.minutes,exact ? 0 : .1,exact ? Number.MAX_SAFE_INTEGER/60 : 120),
                stage.name + (exact ? ': enter a non-negative practice duration.' : ': duration must be between 0.1 and 120 minutes.'));
        }
        else need(integer(stage.reps,1,100), stage.name + ': choose 1–100 repetitions.');
        if (lesson.type === 'unstructured') {
            need(stage.completion === 'time', 'Use a timed stage for an unstructured lesson.');
            return {events:[], harmonies:[], ticks:0, secondsPerTick:0, countTicks:0};
        }

        const metre = metres[lesson.metre];
        const beat = units[lesson.beatUnit];
        const problems = [];
        if (!lesson.keys.includes(stage.key)) problems.push((stage.key == null || stage.key === '' ? 'Required field key is missing' : 'Invalid key: '+stage.key)+'. Specify one of: '+lesson.keys.join(', ')+'.');
        if (!number(stage.tempo,30,240)) problems.push('Field tempo: '+(stage.tempo == null ? 'missing' : 'invalid value '+stage.tempo)+'. Specify 30–240 BPM.');
        if (!integer(stage.count,0,2)) problems.push('Field count: '+(stage.count == null ? 'missing' : 'invalid value '+stage.count)+'. Specify 0–2 bars.');
        need(!problems.length, stage.name + ': '+problems.join(' '));
        need(['authored','block'].includes(stage.mode), stage.name + ': invalid rhythm mode.');
        const variation = effectiveVariation(lesson,stage);
        need(variation, stage.name + ': select a voicing variation.');
        const section = stage.section ? get(variation.sections,stage.section) : null;
        need(!stage.section || section, stage.name + ': the selected song section does not exist.');
        for (const hand of ['rh','lh']) {
            const permitted = variation[hand + 'Allowed'].length ? variation[hand + 'Allowed'] : lesson[hand + 'Allowed'];
            need(!stage[hand] || permitted.includes(stage[hand]), stage.name + ': select a permitted ' + hand.toUpperCase() + ' rhythm.');
        }

        let sourceTicks = 0;
        const arrangementTicks = variation.sections.reduce((total,part) => total+sectionTicks(part),0);
        const pedal = [], independent = [], phraseReplacements = [], chartHints = [];
        const shift = transpose(lesson,stage.key);
        const sequence = variation.sections.flatMap(part => {
            const sectionStart = sourceTicks;
            const sectionEnd = sectionStart+sectionTicks(part);
            for (const {action,offset} of sectionPedalActions(part)) pedal.push({action,tick:sectionStart+offset});
            if (stage.mode === 'authored') {
                for (const hit of fillHits(part,shift,metre))
                    independent.push({...hit,tick:hit.tick+sectionStart,end:hit.end+sectionStart});
                for (const phrase of part.customPhrases ?? part.fills ?? []) {
                    if (phrase.mode !== 'replace') continue;
                    const tick = sectionStart+phrase.offset;
                    phraseReplacements.push({hand:phrase.hand.toLowerCase(),tick,end:tick+units[phrase.unit]*phrase.slots.length});
                }
            }
            for (const hint of part.chartHints || []) chartHints.push({...hint,tick:sectionStart+hint.offset});
            const entries = sectionSpans(part).map(({event,start,next}) => ({
                part,event,sourceStart:sectionStart+start,sourceEnd:sectionStart+next,
                sectionStart,arrangementRemaining:arrangementTicks-sectionStart-start
            }));
            if (entries.length) entries.at(-1).sectionEnd = sectionEnd;
            sourceTicks = sectionEnd;
            return entries;
        }).filter(entry => !section || entry.part === section);
        const first = stage.firstChord === 0 || stage.firstChord === undefined ? 1 : stage.firstChord;
        const last = stage.lastChord === 0 || stage.lastChord === undefined ? sequence.length : stage.lastChord;
        need(integer(first,1,sequence.length) && integer(last,first,sequence.length),
            stage.name + ': choose a performance-span range within the selected progression or section.');
        pedal.sort((a,b) => a.tick-b.tick);
        const firstEntry = sequence[first-1];
        const rangeStart = first === 1 ? firstEntry.sectionStart : firstEntry.sourceStart;
        const from = firstAtOrAfter(pedal,rangeStart);
        const initialPedalDown = pedal[from-1]?.action === 'down';
        const lastEntry = sequence[last-1];
        const rangeEnd = lastEntry.sectionEnd ?? Math.max(...sequence.slice(first-1,last).map(entry => entry.sourceEnd));
        const ticks = rangeEnd-rangeStart;
        const events = [], harmonies = [], blockEvents = [];
        for (const {part,event,sourceStart,arrangementRemaining} of sequence.slice(first-1,last)) {
            const localStart = sourceStart-rangeStart;
            const notes = eventNotes(event,lesson,stage.key);
            if (notes.inheritedSlashBass !== undefined || event.voicing || event.lhInversion !== undefined ||
                event.rhOctave !== undefined) validateKeyboard(notes,stage.key);
            const changes = harmonyChanges(event);
            const repeats = chordRepeats(event,changes);
            const timeline = [{offset:0,chord:event.chord,bass:event.bass,chartBass:event.chartBass},...changes];
            timeline.forEach((entry,index) => {
                const {offset,chord,bass} = entry;
                const end = localStart + (timeline[index+1]?.offset ?? event.ticks);
                const offsets = [offset,...repeats.filter(tick => tick > offset && localStart+tick < end)];
                offsets.forEach((tick,i) => harmonies.push({...harmonyName(chord,entry.chartBass ?? bass,shift,stage.key),
                    ...(i ? {repeat:true} : {}),spanIndex:events.length,sourceSpanStart:sourceStart,sourceStart:sourceStart+tick,
                    start:localStart+tick,end:i+1 < offsets.length ? localStart+offsets[i+1] : end,inversion:event.inversion}));
                if (stage.mode === 'block' && changes.length) {
                    const block = blockVoicing(event,entry);
                    const pitches = eventNotes(block,lesson,stage.key);
                    validateKeyboard(pitches,stage.key);
                    blockEvents.push({...block,...pitches,chordRepeats:offsets.slice(1).map(tick => tick-offset),
                        spanIndex:events.length,start:localStart+offset,end,patterns:{},figures:[],
                        sectionInstructions:part.instructions});
                }
            });
            const patterns = {};
            for (const lane of ['rh','lh','bass']) {
                if (lane === 'bass' && !event.bassPart) continue;
                const hand = lane === 'bass' ? 'lh' : lane;
                const inherited = stage[hand] || defaultRhythm(lesson,variation,hand);
                const assigned = lane === 'bass' ? event.bassPart.rhythm === '@inherit' ? inherited :
                    event.bassPart.rhythm ?? (event.bassPart.followHand ? (!notes.explicitLH && event.lh) || inherited : '') :
                    hand === 'lh' && event.bassPart?.followHand && !notes.explicitLH ? '' : event[hand] || (hand === 'lh' && event.bassPart ? '' : inherited);
                const rhythmId = stage.mode === 'block' ? '' : assigned;
                const rhythm = rhythmId && rhythmId !== '@block' ? get(rhythms,rhythmId) : null;
                try {
                    need(!rhythmId || rhythmId === '@block' || rhythm, 'Missing rhythm: ' + rhythmId);
                    compatible(rhythm,hand.toUpperCase(),lesson.metre,lane === 'bass' ?
                        {lh:notes.bassNotes,rootPc:notes.rootPc,explicitLH:event.bassPart.notes !== undefined} : notes,event.chord.quality);
                    need(lane !== 'bass' || !rhythm || !event.bassPart.ticks,
                        'Choose Held bass to set a custom bass hold length.');
                } catch (error) {
                    const bar = Math.floor(sourceStart/metre.bar)+1;
                    const beat = onsetLabel(sourceStart%metre.bar,metre);
                    const role = lane === 'bass' ? 'bass' : hand === 'rh' ? 'right hand' : 'left hand';
                    throw Object.assign(Error(`Bar ${bar}, beat ${beat} · ${notes.name} · ${role}: ${error.message}`),
                        {rhythmLocation:{sourceStart,lane}});
                }
                patterns[lane] = rhythm;
            }
            const applied = stage.mode === 'block' ? {figures:[],windows:[]} : techniqueFigures(event,notes,lesson.techniqueDefinitions);
            const figures = stage.mode === 'block' ? [] : [...resolveFigures(event,notes,arrangementRemaining),...applied.figures];
            events.push({...event,...notes,resolvedBassChanges:stage.mode === 'block' ? [] : resolveBassChanges(event,lesson,stage.key),techniqueWindows:applied.windows,spanIndex:events.length,section:part.name,sectionInstructions:part.instructions,
                start:localStart,end:localStart + event.ticks,sourceStart,sourceBassOctave:event.bassOctave ?? lesson.bassOctave,patterns,figures});
            if (stage.mode === 'block' && !changes.length) blockEvents.push(events.at(-1));
        }
        need(events.length && ticks <= metre.bar * 256, stage.name + ': enter between 1 and 256 bars of music.');
        const actions = pedal.slice(from,firstAtOrAfter(pedal,rangeStart+ticks))
            .map(({action,tick}) => ({action,tick:tick-rangeStart}));
        const fills = independent.filter(hit => hit.tick >= rangeStart && hit.tick < rangeEnd)
            .map(hit => ({...hit,tick:hit.tick-rangeStart,end:Math.min(hit.end,rangeEnd)-rangeStart}));
        harmonies.sort((a,b) => a.start-b.start);
        blockEvents.sort((a,b) => a.start-b.start);
        const hintEnd = rangeEnd === arrangementTicks ? Math.ceil(rangeEnd/metre.bar)*metre.bar : rangeEnd;
        const positionedHints = chartHints.filter(hint => hint.tick >= rangeStart && hint.tick < hintEnd)
            .map(hint => ({...hint,tick:hint.tick-rangeStart}));
        const replacementPhrases = phraseReplacements.filter(phrase => phrase.tick < rangeEnd && phrase.end > rangeStart)
            .map(phrase => ({...phrase,tick:phrase.tick-rangeStart,end:phrase.end-rangeStart}));
        return {events,harmonies,fills,replacementPhrases,positionedHints,sourceStart:rangeStart,pedal:actions,initialPedalDown,...(stage.mode === 'block' ? {blockEvents} : {}),ticks,secondsPerTick:60 / stage.tempo / beat,countTicks:stage.count * metre.bar,metre,metreName:lesson.metre};
    }

    function checkList(items, title) {
        need(list(items) && items.every(item => object(item) && label(item.id) && label(item.name)), 'Invalid ' + title + ' list.');
        need(new Set(items.map(item => item.id)).size === items.length, 'Duplicate IDs in ' + title + '.');
    }

    function validateChartLayout(chart) {
        if (chart === undefined) return;
        need(object(chart), 'Invalid chord chart layout.');
        for (const field of ['breaks','repeatStarts','repeatEnds']) {
            const values = chart[field] ?? [];
            need(list(values) && values.every(bar => integer(bar,1,256)), 'Chart bar numbers must be between 1 and 256.');
        }
        const endings = chart.endings ?? [];
        need(list(endings) && endings.every(ending => object(ending) && integer(ending.bar,1,256) &&
            integer(ending.number,1,9)) && new Set(endings.map(ending => ending.bar)).size === endings.length,
            'Enter one ending number (1–9) per chart bar.');
    }

    function validateChartHints(hints) {
        if (hints === undefined) return;
        need(list(hints) && hints.length <= 256 && hints.every(hint => object(hint) && label(hint.id) &&
            (hint.offset === undefined || integer(hint.offset,0,98303)) &&
            ['text','basis','key'].every(field => hint[field] === undefined || typeof hint[field] === 'string') &&
            (hint.level === undefined || hintLevels.includes(hint.level)) &&
            (hint.hidden === undefined || typeof hint.hidden === 'boolean')) &&
            new Set(hints.map(hint => hint.id)).size === hints.length, 'Invalid chord chart hints.');
    }

    function validateLesson(lesson, rhythms, checkStages = true, definitions = lesson.techniqueDefinitions || []) {
        need(label(lesson.id) && label(lesson.name) && ['structured','song','unstructured'].includes(lesson.type), 'Choose a lesson name and type.');
        need(!lesson.reference || (typeof lesson.reference === 'string' && /^https?:\/\/[^\s]+$/i.test(lesson.reference)), lesson.name + ': reference must be an HTTP or HTTPS link.');
        if (lesson.type === 'unstructured') {
            need(number(lesson.minutes,0,Number.MAX_SAFE_INTEGER/60), lesson.name + ': enter an estimated duration.');
        } else {
            const metre = metres[lesson.metre];
            need(owns(metres,lesson.metre) && owns(units,lesson.beatUnit) &&
                metre.bar % units[lesson.beatUnit] === 0, lesson.name + ': invalid metre or tempo beat unit.');
            need(integer(lesson.bassOctave,0,6) && integer(lesson.octave,0,8) &&
                number(lesson.tempo,30,240) && (!lesson.targetTempo || number(lesson.targetTempo,30,240)) &&
                integer(lesson.count,0,2), lesson.name + ': invalid octave, tempo or count-in.');
            const key = parseNote(lesson.key).name;
            need(list(lesson.keys) && new Set(lesson.keys).size === lesson.keys.length && lesson.keys.includes(key), lesson.name + ': include the default key among the permitted keys.');
            lesson.keys.forEach(item => need(parseNote(item).name === item, 'Use canonical key names such as F# or Bb.'));
            function validateChoices(owner, hand, allowed) {
                const choices = owner[hand + 'Allowed'];
                need(list(choices) && choices.every(id => {
                    const r = get(rhythms,id);
                    return r && r.hand === hand.toUpperCase() && (r.id === 'lh-silence' || r.metre === lesson.metre) &&
                        (!allowed || allowed.includes(id));
                }), lesson.name + ': check the permitted ' + hand.toUpperCase() + ' rhythms.');
                const effective = choices.length ? choices : allowed || choices;
                need(!owner[hand] || effective.includes(owner[hand]), lesson.name + ': default rhythm must be permitted.');
            }
            for (const hand of ['rh','lh']) validateChoices(lesson,hand);
            checkList(lesson.variations,'variations');
            need(lesson.variations.length, lesson.name + ': add a voicing variation.');
            for (const [variationIndex,variation] of lesson.variations.entries()) {
                for (const hand of ['rh','lh']) validateChoices(variation,hand,lesson[hand + 'Allowed']);
                need(!variation.tempo || number(variation.tempo,30,240), 'Invalid variation tempo.');
                validateChartLayout(variation.chart);
                checkList(variation.sections,'sections');
                need(variation.sections.length, variation.name + ': add a section.');
                for (const part of variation.sections) {
                    need(list(part.events) && part.events.length > 0, part.name + ': add at least one chord.');
                }
                const arrangementTicks = variation.sections.reduce((total,part) => total+sectionTicks(part),0);
                let arrangementRemaining = arrangementTicks;
                for (const [sectionIndex,part] of variation.sections.entries()) {
                    const partTicks = sectionTicks(part);
                    validateChartHints(part.chartHints);
                    const fullTicks = arrangementRemaining === partTicks ?
                        partTicks+(metre.bar-arrangementTicks % metre.bar) % metre.bar : partTicks;
                    need((part.chartHints || []).every(hint => integer(hint.offset,0,fullTicks-1) && label(hint.text)),
                        'Position each bar hint inside the chart and enter its wording.');
                    for (const [eventIndex,{event,start}] of sectionSpans(part).entries()) {
                        const spanRemaining = arrangementRemaining-start;
                        const spanPath = `variations[${variationIndex}].sections[${sectionIndex}].events[${eventIndex}]`;
                        try {
                            validateChartHints(event.chartHints);
                            const chord = event.chord;
                            validateHarmony(chord,event.bass);
                            validateHarmony(chord,event.chartBass);
                            need(event.bassOctave === undefined || event.bassOctave === null || integer(event.bassOctave,0,6),
                                part.name + ': bass octave must be between 0 and 6.');
                            need(event.lhInversion === undefined || integer(event.lhInversion,0,qualities[chord.quality].length-1),
                                'Choose an available left-hand inversion.');
                            const legalInversion = integer(event.inversion,0,qualities[chord.quality].length - 1);
                            const custom = event.custom !== null && event.custom !== undefined;
                            need(integer(event.octave,0,8) && integer(event.ticks,1,metre.bar * 256) &&
                                (custom ? list(event.custom) && event.custom.length > 0 && event.custom.length <= 16 &&
                                    event.custom.every((note,i) => integer(note,-96,96) && (!i || note > event.custom[i-1])) : legalInversion),
                                part.name + ': invalid inversion, voicing, register or duration.');
                            if (event.voicing !== undefined) {
                                need(object(event.voicing) && Object.entries(event.voicing).every(([hand,pitches]) =>
                                    ['lh','rh'].includes(hand) && list(pitches) && pitches.length <= 16 &&
                                    pitches.every((pitch,index) => integer(pitch,21,108) && (!index || pitch > pitches[index-1]))),
                                'Use up to 16 distinct ascending piano pitches per hand.');
                            }
                            if (event.noteSpellings !== undefined) {
                                const pitches = {lh:event.voicing?.lh,rh:event.voicing?.rh,bass:event.bassPart?.notes};
                                need(object(event.noteSpellings) && Object.entries(event.noteSpellings).every(([lane,names]) =>
                                    owns(pitches,lane) && list(names) && names.length === pitches[lane]?.length &&
                                    names.every((name,i) => typeof name === 'string' && parseNote(name,true) === pitches[lane][i])),
                                    'Explicit note spellings must match the saved pitches.');
                            }
                            if (event.bassPart !== undefined) {
                                const {notes,rhythm,ticks} = event.bassPart || {};
                                need(object(event.bassPart) && (notes === undefined || list(notes) && notes.length <= 16 &&
                                    notes.every((pitch,i) => integer(pitch,21,108) && (!i || pitch > notes[i-1]))) &&
                                    (rhythm === undefined || typeof rhythm === 'string') &&
                                    (ticks === undefined || integer(ticks,1,spanRemaining)) &&
                                    (event.bassPart.followHand === undefined || typeof event.bassPart.followHand === 'boolean'),
                                    'Enter valid bass-part pitches, rhythm and length within the arrangement.');
                                const pattern = rhythm && get(rhythms,rhythm);
                                need(!rhythm || ['@block','@inherit'].includes(rhythm) || pattern,'Missing bass rhythm: '+rhythm);
                                const {bassNotes,rootPc} = eventNotes(event,lesson,key);
                                compatible(pattern,'LH',lesson.metre,{lh:bassNotes,rootPc,explicitLH:notes !== undefined},chord.quality);
                            }
                            need(['restart','continue'].includes(event.phase), part.name + ': invalid rhythm phase.');
                            pedalActions(event,spanPath + '.pedalActions');
                            const changes = harmonyChanges(event,spanPath + '.harmonyChanges');
                            chordRepeats(event,changes);
                            for (const permittedKey of lesson.keys) {
                                const notes = eventNotes(event,lesson,permittedKey);
                                validateKeyboard(notes,permittedKey);
                                if (changes.length) {
                                    for (const [index,harmony] of [event,...changes].entries()) {
                                        const path = index ? spanPath + '.harmonyChanges[' + (index-1) + ']' : spanPath;
                                        try { validateKeyboard(eventNotes(blockVoicing(event,harmony),lesson,permittedKey),permittedKey); }
                                        catch (error) { throw Error(path + ': ' + error.message); }
                                    }
                                }
                                resolveFigures(event,notes,spanRemaining);
                                resolveBassChanges(event,lesson,permittedKey);
                                techniqueFigures(event,notes,definitions);
                            }
                            const notes = eventNotes(event,lesson,key);
                            for (const hand of ['rh','lh']) {
                                const allowed = variation[hand + 'Allowed'].length ? variation[hand + 'Allowed'] : lesson[hand + 'Allowed'];
                                if (event[hand] && event[hand] !== '@block')
                                    need(allowed.includes(event[hand]), part.name + ': chord rhythms must be permitted.');
                                const assigned = hand === 'lh' && event.bassPart?.followHand && !notes.explicitLH ? '' : event[hand] || (hand === 'lh' && event.bassPart ? '' : defaultRhythm(lesson,variation,hand));
                                compatible(get(rhythms,assigned),hand.toUpperCase(),lesson.metre,notes,event.chord.quality);
                            }
                        } catch (error) {
                            const [location,message] = error.message.startsWith(spanPath)
                                ? [error.message.slice(0,error.message.indexOf(':')),error.message] : [spanPath,spanPath + ': ' + error.message];
                            throw Object.assign(Error(message),{contentPath:location});
                        }
                    }
                    for (const key of lesson.keys) fillHits(part,transpose(lesson,key),metre);
                    arrangementRemaining -= partTicks;
                    const pedalPath = `variations[${variationIndex}].sections[${sectionIndex}].pedalActions`;
                    try { sectionPedalActions(part,pedalPath); }
                    catch (error) {
                        throw Object.assign(error,{contentPath:error.message.split(':')[0]});
                    }
                }
            }
        }
        if (checkStages) {
            checkList(lesson.stages,'default stages');
            need(lesson.stages.length, lesson.name + ': add a default practice stage.');
            const errors = [];
            for (const stage of lesson.stages) {
                try { resolve(stage,{...lesson,techniqueDefinitions:definitions},rhythms); }
                catch (error) { errors.push(error.message); }
            }
            need(!errors.length,errors.join('\n'));
        }
    }

    function estimate(stages, settings = allowances) {
        let playing = 0, counting = 0, resets = 0;
        for (const {lesson,stage,rhythms} of stages) {
            const score = resolve(stage,lesson,rhythms);
            const cycle = score.ticks * score.secondsPerTick;
            const specified = stage.completion === 'time' ? stage.minutes * 60 : stage.reps * cycle;
            const attempt = stage.completion === 'time' && cycle && !stage.exactTime ? Math.ceil(specified / cycle) * cycle : specified;
            const attempts = 1 + stage.retries;
            playing += attempt * (attempts + (stage.partial || 0));
            counting += score.countTicks * score.secondsPerTick * (attempts + Number(Boolean(stage.partial)));
            resets += (stage.retries + Number(Boolean(stage.partial))) * settings.reset;
        }
        const overhead = stages.length ? settings.prepare + settings.reflect +
            (stages.length - 1) * settings.transition + resets : 0;
        return {playing,counting,overhead,total:playing + counting + overhead};
    }

    function planStages(plan, state) {
        need(label(plan.id) && label(plan.name) && number(plan.target,0,720), 'Give the plan a name and a valid target duration.');
        checkList(plan.activities,'activities');
        need(plan.activities.length, 'Add at least one activity.');
        return plan.activities.flatMap(activity => {
            const lesson = lessonWithSong(get(state.lessons,activity.lesson),state);
            need(lesson, activity.name + ': missing lesson reference.');
            checkList(activity.stages,'practice stages');
            need(activity.stages.length, activity.name + ': add at least one stage.');
            return activity.stages.map(stage => ({lesson:{...lesson,techniqueDefinitions:state.techniques || lesson.techniqueDefinitions || []},stage,rhythms:state.rhythms}));
        });
    }

    function validationReport(state) {
        const errors = [];
        const record = (resource, path, code, message, extra={}) => errors.push({resourceName:resource?.name ?? null,resourceId:resource?.id ?? null,path,code,message,...extra});
        const check = (resource,path,code,fn) => { try { fn(); } catch(e) { record(resource,e.contentPath ? path + '.' + e.contentPath : path,code,e.message); } };
        if (!object(state) || state.version !== version) { record(null,'$','INVALID_VERSION','Unsupported lesson data version.'); return errors; }
        const definitions = state.techniques || [];
        const songs = state.songs ?? [];
        check(null,'$.songs','INVALID_LIST',()=>checkList(songs,'songs'));
        for (const kind of ['rhythms','lessons','plans','techniques']) check(null,'$.'+kind,'INVALID_LIST',()=>checkList(kind==='techniques'?definitions:state[kind],kind));
        if (![state.rhythms,state.lessons,state.plans,definitions,songs].every(list)) return errors;
        const stages = (resource,lesson,items,path) => {
            if (!list(items)) return;
            items.forEach((stage,i)=>{
                const p=path+'['+i+']';
                if (!object(stage)) {record(resource,p,'INVALID_STAGE','Invalid practice stage.');return;}
                const context={stageName:stage.name,stageId:stage.id};
                if (lesson.type !== 'unstructured') {
                    for (const [field,valid,permitted,suggestion] of [
                        ['key',list(lesson.keys)&&lesson.keys.includes(stage.key),lesson.keys,lesson.key],
                        ['tempo',number(stage.tempo,30,240),{minimum:30,maximum:240},lesson.tempo],
                        ['count',integer(stage.count,0,2),[0,1,2],lesson.count],
                        ['mode',['authored','block'].includes(stage.mode),['authored','block'],undefined]
                    ]) if (!valid) record(resource,p+'.'+field,stage[field]==null||stage[field]===''?'REQUIRED_FIELD':'INVALID_VALUE',stage.name+': '+(stage[field]==null||stage[field]===''?'Required field '+field+' is missing':'Invalid '+field+': '+stage[field])+'. Specify one of: '+(Array.isArray(permitted)?permitted.join(', '):JSON.stringify(permitted))+'.',{...context,permittedValues:permitted,...(suggestion!==undefined&&stage[field]==null?{suggestedCorrection:suggestion}: {})});
                }
                const before=errors.length;
                try { resolve(stage,{...lesson,techniqueDefinitions:definitions},state.rhythms); }
                catch(e) { if (!errors.some(x=>x.path.startsWith(p+'.')) || !/select a permitted|Required field|Invalid key|Field tempo|Field count|invalid rhythm mode/.test(e.message)) record(resource,p,'STAGE_VALIDATION',e.message,context); }
            });
        };
        definitions.forEach((t,i)=>check(t,'$.techniques['+i+']','TECHNIQUE_VALIDATION',()=>{validateTechnique(t);need(get(state.lessons,t.lesson),t.name+': missing example lesson.');}));
        check(null,'$.allowances','INVALID_ALLOWANCES',()=>need(['prepare','transition','reset','reflect'].every(n=>number(state.allowances?.[n],0,600)),'Invalid practice allowances.'));
        state.rhythms.forEach((r,i)=>check(r,'$.rhythms['+i+']','RHYTHM_VALIDATION',()=>rhythmEvents(r)));
        check(null,'$.rhythms','MISSING_SILENCE',()=>need(get(state.rhythms,'lh-silence')?.hand==='LH','The No accompaniment rhythm is required.'));
        songs.forEach((song,i)=>check(song,'$.songs['+i+']','SONG_VALIDATION',()=>{
            need(song.type === 'song' && !song.songId,'Enter the arrangement music for this song.');
            validateLesson(song,state.rhythms,false,definitions);
        }));
        state.lessons.forEach((saved,i)=>{
            const p='$.lessons['+i+']';
            let l;
            check(saved,p,'LESSON_VALIDATION',()=>{
                need(saved.songId === undefined || saved.type === 'song' && label(saved.songId),'Choose a song for this lesson.');
                l = lessonWithSong(saved,state);
                validateLesson(l,state.rhythms,false,definitions);
            });
            if (!l) return;
            check(l,p+'.stages','INVALID_LIST',()=>{checkList(l.stages,'default stages');need(l.stages.length,l.name+': add a default practice stage.');});
            stages(l,l,l.stages,p+'.stages');
        });
        state.plans.forEach((plan,i)=>{
            const p='$.plans['+i+']';
            check(plan,p,'PLAN_VALIDATION',()=>estimate(planStages(plan,state),state.allowances));
            if(list(plan.activities)) plan.activities.forEach((activity,j)=>{
                const path = p+'.activities['+j+'].stages';
                check(plan,path,'PLAN_VALIDATION',()=>{
                    const l=lessonWithSong(get(state.lessons,activity.lesson),state);
                    if(l) stages(plan,l,activity.stages,path);
                });
            });
        });
        return errors;
    }
    function validateState(state) {
        const errors=validationReport(state);
        if(errors.length) {const e=Error(errors.map(x=>(x.resourceName?'Resource “'+x.resourceName+'”: ':'')+x.message).join('\n'));e.report=errors;throw e;}
    }

    function hits(score, displaySlot) {
        const output = [];
        const phase = {rh:0,lh:0,bass:0};
        const last = {rh:null,lh:null,bass:null};
        const rollPosition = {rh:0,lh:0,bass:0};
        const repeatHits = [];

        const events = score.blockEvents || score.events;
        events.forEach((event, index) => {
            for (const lane of ['rh','lh','bass']) {
                const bass = lane === 'bass';
                const hand = bass ? 'lh' : lane;
                const rhythm = event.patterns[lane];
                const voicing = bass ? event.bassNotes :
                    lane === 'lh' && !event.explicitLH && event.inheritedSlashBass !== undefined ? [] : event[hand];
                const spellings = event.noteSpellings?.[lane];
                const labelsFor = notes => spellings ? {
                    noteLabels:notes.map(pitch => spellings[voicing.indexOf(pitch)]),
                    voicingLabels:true
                } : {};
                const repeats = voicing?.length && (lane === 'rh' || (lane === 'lh' && event.explicitLH)) ?
                    (event.chordRepeats || []).map(offset => event.start+offset) : [];
                const strikes = repeats.map((tick,i) =>
                    ({tick,end:repeats[i+1] ?? event.end,notes:voicing,hand,accent:false,...labelsFor(voicing)}));
                repeatHits.push(...strikes);
                const emit = (tick,end,notes,hand,accent = false) => {
                    const prior = strikes.findLast(strike => strike.tick <= tick);
                    if (prior?.tick === tick) {
                        prior.accent = accent;
                        return;
                    }
                    if (prior && prior.end > tick) prior.end = tick;
                    const next = repeats.find(onset => onset > tick);
                    output.push({tick,end:Math.min(end,next ?? end),notes,hand,accent,...labelsFor(notes)});
                };
                if (!rhythm) {
                    last[lane] = null;
                    if (!voicing?.length) continue;
                    const end = bass && !score.blockEvents && event.bassPart.ticks ?
                        Math.min(score.ticks,event.start+event.bassPart.ticks) : event.end;
                    const changes = bass ? event.resolvedBassChanges || [] : [];
                    if (changes.length) {
                        const entries = [{offset:0,pitch:voicing[0]},...changes];
                        entries.forEach(({offset,pitch,label},i) => {
                            const start = event.start+offset;
                            const next = entries[i+1];
                            output.push({tick:start,end:next ? event.start+next.offset : end,
                                notes:[pitch],hand,accent:false,bassPart:true,
                                ...(label ? {noteLabels:[label]} : {})});
                        });
                    } else {
                        emit(event.start,end,voicing,hand);
                        if (bass && !event.bassPart.followHand) output.at(-1).bassPart = true;
                    }
                    if (displaySlot) displaySlot({hand,index:event.spanIndex ?? index,tick:event.start,end:event.end,
                        token:hand === 'lh' ? (bass ? event.bassPart.notes !== undefined : event.explicitLH) ? '*' : 'B' : event.rh.length === 3 ? '(LMH)' :
                            event.rh.length === 1 ? '1' : '(' + event.rh.map((_,i) => i+1).join('+') + ')'});
                } else if (rhythm.id !== 'lh-silence') {
                    const slots = rhythmEvents(rhythm);
                    const tokens = displaySlot && rhythm.notation.trim().split(/\s+/);
                    const unit = units[rhythm.unit];
                    const length = slots.length * unit;
                    const continues = event.phase === 'continue' && last[lane] === rhythm.id;
                    const offset = continues ? phase[lane] : 0;
                    if (!continues) rollPosition[lane] = 0;
                    const following = events[index+1];
                    const toNext = following?.startTick === undefined ? spanTicks(event) : following.start-event.start;
                    phase[lane] = mod(offset + toNext,length);
                    last[lane] = rhythm.id;
                    if (!voicing?.length) continue;
                    const first = Math.ceil(offset / unit) * unit - offset;
                    for (let elapsed = first; elapsed < event.ticks; elapsed += unit) {
                        const position = mod((elapsed + offset) / unit,slots.length);
                        const item = slots[position];
                        if (displaySlot) displaySlot({hand,index,tick:event.start + elapsed,
                            end:Math.min(event.end,event.start + elapsed + unit),
                            token:item.kind === 'hold' ? '–' : tokens[position]});
                        if (item.kind !== 'play') continue;
                        let duration = unit;
                        while (duration < length && slots[(position + duration / unit) % slots.length].kind === 'hold') duration += unit;
                        const naturalEnd = event.start + elapsed + duration;
                        let through = index;
                        while (!rhythm.holdToChordEnd && naturalEnd > events[through].end && events[through].carry &&
                            events[through+1]?.phase === 'continue' && events[through+1].patterns[lane]?.id === rhythm.id) through++;
                        const end = rhythm.holdToChordEnd ? event.end : Math.min(naturalEnd,events[through].end);
                        const ordered = item.roll ? [...voicing].sort((a,b) => a-b) : voicing;
                        let notes;
                        if (item.roll) {
                            if (item.restartRoll) rollPosition[lane] = 0;
                            if (item.startDegree) {
                                rollPosition[lane] = degreePositions(ordered,event.rootPc,event.chord.quality,
                                    item.startDegree,rhythm.name)[0];
                            }
                            notes = [ordered[rollPosition[lane] % ordered.length]];
                            rollPosition[lane]++;
                        } else if (item.degrees) {
                            notes = [...new Set(item.degrees.flatMap(degree =>
                                degreePositions(voicing,event.rootPc,event.chord.quality,degree,rhythm.name)))].map(i => voicing[i]);
                        } else {
                            notes = legacyBassSlot(hand.toUpperCase(),item) ? item.positions.map(position => leftPitch(event,position)) :
                                voicingPositions(item,voicing.length,rhythm.name).map(i => voicing[i]);
                        }
                        emit(event.start + elapsed,end,notes,hand,rhythm.accents.includes(position+1));
                        if (bass && !event.bassPart.followHand) output.at(-1).bassPart = true;
                    }
                }
                last[lane] = rhythm?.id || null;
            }
        });
        const figures = score.events.flatMap(event => (event.figures || []).map(figure => ({
            tick:event.start + figure.offset,end:Math.min(score.ticks,event.start + figure.offset + figure.ticks),
            notes:figure.pitches,hand:figure.hand.toLowerCase(),accent:false,mode:figure.mode,fingers:figure.fingers,technique:figure.technique,
            ...(figure.noteLabels ? {noteLabels:figure.noteLabels} : {})
        }))).sort((a,b) => a.tick-b.tick);
        const replacements = [...figures.filter(figure => figure.mode === 'replace' && !figure.technique),...score.events.flatMap(event => (event.techniqueWindows || []).map(w => ({hand:w.hand.toLowerCase(),tick:event.start+w.offset,end:event.start+w.offset+w.ticks})))];
        const gridReplacements = score.replacementPhrases || [];
        const outsideReplacements = (hit,windows) => {
            const replacement = !hit.bassPart && windows.find(figure => figure.hand === hit.hand &&
                figure.tick < hit.end && figure.end > hit.tick);
            if (!replacement) return true;
            if (replacement.tick <= hit.tick) return false;
            hit.end = replacement.tick;
            return true;
        };
        const windows = gridReplacements.length ? [...replacements,...gridReplacements].sort((a,b) => a.tick-b.tick) : replacements;
        const patternHits = output.filter(hit => outsideReplacements(hit,windows));
        const combined = [...patternHits,...repeatHits.filter(hit => outsideReplacements(hit,gridReplacements)),
            ...figures,...(score.fills || [])];
        const inherited = events.filter(event => event.inheritedSlashBass !== undefined && event.patterns.lh?.id !== 'lh-silence');
        if (inherited.length) {
            const lifts = (score.pedal || []).filter(entry => entry.action === 'up');
            const defaults = [];
            for (const event of inherited) {
                const {start,end,inheritedSlashBass:pitch} = event;
                const soundsAtStart = hit => hit.tick <= start && (hit.tick === start || soundingEnd(score,hit,lifts) > start);
                const samePitchClass = note => mod(note,12) === mod(pitch,12);
                const occupied = combined.some(hit => hit.hand === 'lh' && soundsAtStart(hit) &&
                    (hit.bassPart || hit.notes.some(note => note <= pitch || samePitchClass(note))));
                const sameHeldBass = defaults.some(hit => soundsAtStart(hit) && samePitchClass(hit.notes[0]));
                if (!occupied && !sameHeldBass) defaults.push({tick:start,end,notes:[pitch],hand:'lh',accent:false,bassPart:true});
            }
            combined.push(...defaults);
        }
        const ordered = combined.sort((a,b) => a.tick - b.tick);
        const attacks = new Map();
        for (const hit of ordered) {
            for (const [index,pitch] of hit.notes.entries()) {
                const key = hit.tick + ':' + hit.hand + ':' + pitch;
                const first = attacks.get(key);
                if (!first || first.hit.end < hit.end ||
                    (first.hit.end === hit.end && hit.fingers?.[index] && !first.hit.fingers?.[first.index])) {
                    attacks.set(key,{hit,index});
                }
            }
        }
        return ordered.flatMap(hit => {
            const keep = hit.notes.map((pitch,index) => {
                const attack = attacks.get(hit.tick + ':' + hit.hand + ':' + pitch);
                return attack.hit === hit && attack.index === index;
            });
            if (keep.every(Boolean)) return [hit];
            const notes = hit.notes.filter((_,index) => keep[index]);
            return notes.length ? [{...hit,notes,fingers:hit.fingers?.filter((_,index) => keep[index]),
                ...(hit.noteLabels ? {noteLabels:hit.noteLabels.filter((_,index) => keep[index])} : {})}] : [];
        });
    }

    function soundingEnd(score,note,lifts) {
        if (!pedalDownBefore(score,note.end)) return note.end;
        return lifts[firstAtOrAfter(lifts,note.end)]?.tick ?? score.ticks;
    }

    // Keep authored key releases in hits(). Only playback uses the damper release.
    function soundingHits(score) {
        if (score.playbackHits) return score.playbackHits;
        const notes = hits(score);
        if (!score.pedal?.length && !score.initialPedalDown) return notes;
        const lifts = (score.pedal || []).filter(entry => entry.action === 'up');
        return notes.map(note => {
            const soundEnd = soundingEnd(score,note,lifts);
            return soundEnd > note.end ? {...note,soundEnd} : note;
        });
    }

    function slashBassWarnings(score) {
        const slashes = score.harmonies.filter(harmony => !harmony.repeat && harmony.bass !== harmony.root);
        if (!slashes.length) return [];
        const hits = soundingHits(score);
        return slashes.flatMap(({start,name,bass}) => {
            const sounding = hits.filter(hit => hit.tick <= start && (hit.soundEnd ?? hit.end) > start);
            if (!sounding.some(hit => hit.hand === 'lh')) return [];
            const lowest = Math.min(...sounding.flatMap(hit => hit.notes));
            return mod(lowest,12) === parseNote(bass).pc ? [] : [{tick:start,name,pitch:lowest}];
        });
    }

    function passage(score,start,end) {
        need(integer(start,0,score.ticks-1) && integer(end,start+1,score.ticks),'Select a valid musical passage.');
        return {...score,ticks:end-start,gridOffset:((score.gridOffset || 0)+start) % score.metre.bar,
            initialPedalDown:pedalDownBefore(score,start),
            pedal:(score.pedal || []).filter(entry => entry.tick >= start && entry.tick < end)
                .map(entry => ({...entry,tick:entry.tick-start})),
            harmonies:score.harmonies.filter(segment => segment.start < end && segment.end > start)
                .map(segment => ({...segment,start:Math.max(segment.start,start)-start,end:Math.min(segment.end,end)-start})),
            playbackHits:soundingHits(score).filter(hit => hit.tick < end && (hit.soundEnd ?? hit.end) > start).map(hit => {
                const tick = Math.max(hit.tick,start)-start;
                const keyEnd = Math.max(tick,Math.min(hit.end,end)-start);
                const soundEnd = Math.min(hit.soundEnd ?? hit.end,end)-start;
                return {...hit,tick,end:keyEnd,...(hit.soundEnd === undefined ? {} : {
                    soundEnd,elapsedTicks:(hit.elapsedTicks || 0)+Math.max(0,start-hit.tick)
                })};
            })};
    }

    return {version,metres,units,qualities,hintLevels,allowances,copy,need,number,integer,get,parseNote,parseChord,parseChordSymbol,durationTicks,leftPitch,transpose,
        pitchName,eventNotes,harmonyChanges,chordRepeats,figureNoteLabels,resolveFigures,resolveBassChanges,validateTechnique,techniqueFigures,parsePattern,rhythmEvents,compatible,songMusicFields,lessonWithSong,lessonWithoutSongMusic,stageDefaults,effectiveVariation,defaultRhythm,resolve,estimate,planStages,validateState,validationReport,hits,soundingHits,slashBassWarnings,passage,pedalActions,sectionPedalActions,sectionSpans,sectionTicks,spanTicks,fillHits,pedalDownBefore,onsetLabel,onsetFractions,validateChartLayout,validateChartHints};
})();
