'use strict';

const ChordChart = (() => {
    const M = Music;
    const preferenceKey = 'piano-studio:chart-display';
    const subscript = value => String(value).replace(/[\d-]/g, digit => digit === '-' ? '₋' : '₀₁₂₃₄₅₆₇₈₉'[digit]);
    const octave = pitch => Math.floor(pitch / 12) - 1;
    const pitchLabel = (pitch, key) => M.pitchName(pitch,key) + subscript(octave(pitch));
    const beatLabel = (tick, metre) => { const beat=Math.floor(tick%metre.bar/metre.beat)+1, part=tick%metre.beat/metre.beat; return String(beat)+(part===0?'':part===.25?' e':part===.5?' &':part===.75?' a':part===1/3?' la':part===2/3?' li':' +'); };
    const techniqueLink = (id,label) => '<button type="button" class="chart-technique" data-technique-ref="'+esc(id)+'">'+esc(label)+' <span aria-hidden="true">ⓘ</span></button>';
    const formatEstimate = seconds => {
        const rounded = Math.round(seconds / 5) * 5;
        const minutes = Math.floor(rounded / 60);
        const rest = rounded % 60;
        return '~' + [minutes && minutes + ' min', (rest || !minutes) && rest + ' sec'].filter(Boolean).join(' ');
    };

    function preferences() {
        try {
            const saved = JSON.parse(localStorage.getItem(preferenceKey));
            return {mode:['guided','playalong','chart'].includes(saved?.mode) ? saved.mode : 'guided',
                hints:saved?.hints !== false,pedal:saved?.pedal !== false};
        } catch { return {mode:'guided',hints:true}; }
    }

    function savePreferences(display) {
        try { localStorage.setItem(preferenceKey,JSON.stringify(display)); } catch {}
    }

    const displaySpelling = label => label?.replace(/b/g,'♭').replace(/#/g,'♯').replace(/-?\d+$/,subscript);

    function voicing(event,key,hand = 'rh') {
        const notes = event[hand];
        if (event.voicing?.[hand]) return notes.map((pitch,index) =>
            displaySpelling(event.noteSpellings?.[hand]?.[index]) ?? pitchLabel(pitch,key)).join(' ');
        const closeTriad = ['','m','dim','aug','sus2','sus4'].includes(event.chord.quality) &&
            notes.length === 3 && notes[2] - notes[0] < 12 &&
            M.qualities[event.chord.quality].every(interval => notes.some(pitch => pitch % 12 === (event.rootPc + interval) % 12));
        return notes.map(pitch => !closeTriad || pitch % 12 === event.rootPc ?
            pitchLabel(pitch,key) : M.pitchName(pitch,key)).join(' ');
    }

    function bassPositions(slots) {
        return [...new Set(slots.flatMap(slot => slot.token.match(/[BRFTO]/g) || []))];
    }

    function rhythmData(score) {
        const slots = [];
        const hits = M.hits(score,slot => slots.push(slot));
        const notesByStart = new Map(hits.filter(hit => !hit.mode).map(hit => [hit.hand + ':' + hit.tick,hit]));
        const bass = score.events.map(() => []);
        for (const slot of slots) {
            if (slot.hand !== 'lh' || !notesByStart.has('lh:' + slot.tick)) continue;
            bass[slot.index].push(slot);
        }
        return {slots,hits,notesByStart,bass};
    }

    function rhythmBasis(rhythm) {
        return rhythm ? [rhythm.id,rhythm.unit,rhythm.notation] : null;
    }

    function generate(score, key, rhythm) {
        let previous;
        let previousOctaves = false;
        return score.events.map((event,index) => {
            const candidates = [];
            const bass = rhythm.bass[index];
            const octaveSlot = bass.find(slot => slot.token.includes('O'));
            const octaves = octaveSlot && bassPositions(bass).some(position => M.leftPitch(event,position) === event.lhBass);
            const add = (id,text,offset,basis) => candidates.push({id,text,offset,basis:JSON.stringify(basis),index});
            const bassRegister = event.lhBass - event.lhRoot;
            const bassChange = previous && !event.explicitLH && !previous.explicitLH && (event.lhBass % 12 === previous.lhBass % 12 ||
                event.sourceBassOctave !== previous.sourceBassOctave) && Math.abs(event.lhBass - previous.lhBass) >= 12;
            if (octaves && !previousOctaves) {
                add('bass-octave-pair',pitchLabel(event.lhBass,key) + pitchLabel(event.lhBass+12,key),octaveSlot.tick-event.start,
                    [octaveSlot.tick-event.start,event.bass,event.chord.root,event.sourceBassOctave,bassRegister,rhythmBasis(event.patterns.bass || event.patterns.lh)]);
            } else if (bassChange) {
                add('bass-register',pitchLabel(event.lhBass,key) + (event.lhBass < previous.lhBass ? ' ↓' : ' ↑') +
                    (Math.abs(event.lhBass-previous.lhBass) === 12 ? '8' : ''),0,
                    [event.bass,event.chord.root,event.sourceBassOctave,previous.sourceBassOctave,event.lhBass-previous.lhBass]);
            }
            if (event.chord.quality.startsWith('sus') && previous?.chord.quality !== event.chord.quality) {
                add('suspension',event.chord.quality.replace('sus','Sus') + ' on ' + beatLabel(event.start,score.metre),
                    0,[event.chord,event.ticks,event.sourceStart]);
            }
            if (previous) {
                for (const hand of ['rh','lh']) {
                    const pattern = event.patterns[hand];
                    const before = previous.patterns[hand];
                    const bassPattern = hand === 'lh' ? event.patterns.bass : null;
                    const beforeBass = hand === 'lh' ? previous.patterns.bass : null;
                    if (pattern?.id === before?.id && bassPattern?.id === beforeBass?.id) continue;
                    const onsets = [...new Set(rhythm.hits
                        .filter(hit => hit.hand === hand && hit.tick >= event.start && hit.tick < event.end)
                        .map(hit => hit.tick))];
                    const counts = onsets.map(tick => M.onsetLabel(tick,score.metre,
                        Math.floor(event.start/score.metre.bar) !== Math.floor((event.end-1)/score.metre.bar)));
                    const label = hand.toUpperCase();
                    const text = counts.length ? label + ' on ' + counts.slice(0,4).join(', ') +
                        (counts.length > 4 ? ', …' : '') : label + ' · no new notes';
                    add(hand + '-rhythm',text,0,[rhythmBasis(before),rhythmBasis(pattern),rhythmBasis(beforeBass),rhythmBasis(bassPattern),onsets]);
                }
                const distance = event.rh[0] - previous.rh[0];
                if (Math.abs(distance) >= 12) add('rh-register','RH ' + (distance < 0 ? '↓' : '↑') +
                    (Math.abs(distance) === 12 ? '8' : ''),0,
                    [distance,event.rh.map(pitch => pitch-event.rhRoot),event.rhOctave ?? event.octave,previous.rhOctave ?? previous.octave]);
                else if (event.rootPc === previous.rootPc && event.chord.quality === previous.chord.quality &&
                    (event.custom || previous.custom || event.voicing?.rh || previous.voicing?.rh) && event.rh.join() !== previous.rh.join()) {
                    add('rh-voicing','RH voicing',0,[previous.custom,event.custom,event.inversion,event.rhOctave ?? event.octave]);
                }
            }
            const applications = new Set();
            event.figures.forEach((figure,figureIndex) => {
                if (figure.technique) {
                    if (!applications.has(figure.application)) {
                        applications.add(figure.application);
                        add('technique:'+figure.application,figure.techniqueName,figure.applicationOffset,[figure.technique,figure.applicationOffset,event.chord]); candidates[candidates.length-1].technique=figure.technique;
                    }
                    return;
                }
                const beat = beatLabel(event.start+figure.offset,score.metre);
                const intervals = figure.pitches.map(pitch => (pitch-event.rootPc+120)%12);
                const suspension = !intervals.some(interval => interval === 3 || interval === 4) &&
                    intervals.includes(7) && (intervals.includes(2) ? 'Sus2' : intervals.includes(5) ? 'Sus4' : '');
                const text = figure.hand === 'LH' && figure.pitches.length === 1 ?
                    (figure.noteLabels?.[0]?.replace(/-?\d+$/,'') ?? M.pitchName(figure.pitches[0],key)) + ' on ' + beat :
                    (figure.hand === 'RH' && suspension ? suspension : figure.hand) + ' fill on ' + beat;
                add('figure:' + (figure.id ?? figureIndex),text,figure.offset,
                    [event.chord,event.octave,event.sourceBassOctave,event.sourceStart,figure.hand,figure.mode,figure.offset,figure.ticks,figure.notes]);
            });
            const saved = event.chartHints || [];
            const byId = new Map(candidates.map(candidate => [candidate.id,candidate]));
            const hints = candidates.map(candidate => {
                const decision = saved.find(hint => hint.id === candidate.id);
                return {...candidate,automatic:candidate.text,decision,
                    text:decision?.text ?? candidate.text,hidden:decision?.hidden,
                    review:Boolean(decision?.text && (decision.basis !== candidate.basis || decision.key !== key))};
            });
            for (const decision of saved) {
                if (byId.has(decision.id)) continue;
                const custom = decision.id.startsWith('custom:');
                const basis = customBasis(event);
                hints.push({id:decision.id,index,offset:Math.min(decision.offset ?? 0,event.ticks-1),text:decision.text,
                    decision,basis,hidden:decision.hidden,orphan:!custom,
                    review:!custom || decision.basis !== basis || decision.key !== key});
            }
            previous = event;
            previousOctaves = octaves;
            return hints;
        });
    }

    function customBasis(event) {
        const migratedBass = event.bassPart?.followHand && !event.explicitLH;
        return JSON.stringify([event.chord,event.octave,event.inversion,event.custom,event.bass,event.sourceBassOctave,
            event.ticks,event.sourceStart,event.phase,event.carry,event.figures.map(figure =>
                [figure.id,figure.hand,figure.mode,figure.offset,figure.ticks,figure.notes]),
            rhythmBasis(migratedBass ? event.patterns.bass : event.patterns.lh),rhythmBasis(event.patterns.rh),
            ...(event.voicing ? [event.voicing] : []),
            ...(event.lhInversion !== undefined ? [event.lhInversion] : []),
            ...(event.lhOctave !== undefined || event.rhOctave !== undefined ? [{lh:event.lhOctave,rh:event.rhOctave}] : []),
            ...(event.bassPart && !migratedBass ? [event.bassPart,rhythmBasis(event.patterns.bass)] : [])]);
    }

    function make(score, variation, key) {
        const layout = variation?.chart || {};
        const {bar} = score.metre;
        const measures = [];
        const rhythm = rhythmData(score);
        const hints = generate(score,key,rhythm);
        const sourceStart = score.sourceStart ?? score.events[0].sourceStart;
        const aligned = sourceStart % bar === 0;
        const firstSourceBar = Math.floor(sourceStart / bar) + 1;
        const endings = new Map((layout.endings || []).map(ending => [ending.bar,ending.number]));
        let activeEvents = [], activeHarmonies = [], activeVoicings = [];
        let eventIndex = 0, harmonyIndex = 0, voicingIndex = 0;
        const voicings = score.blockEvents || score.events;
        let ending;
        if (aligned) for (let previous = 1; previous < firstSourceBar; previous++) {
            ending = endings.get(previous) ?? ending;
            if (layout.repeatEnds?.includes(previous)) ending = undefined;
        }
        for (let start = 0; start < score.ticks; start += bar) {
            const end = Math.min(start + bar,score.ticks);
            const sourceBar = aligned ? firstSourceBar + measures.length : 0;
            const segments = [];
            const annotations = (score.positionedHints || []).filter(hint =>
                hint.tick >= start && hint.tick < start+bar && !hint.hidden).map(hint => ({...hint,review:false}));
            const performance = [];
            while (voicings[voicingIndex]?.start < end) activeVoicings.push(voicings[voicingIndex++]);
            activeVoicings = activeVoicings.filter(event => event.end > start);
            for (const event of activeVoicings)
                performance.push({event,from:Math.max(start,event.start),to:Math.min(end,event.end)});
            while (score.harmonies[harmonyIndex]?.start < end) activeHarmonies.push(harmonyIndex++);
            activeHarmonies = activeHarmonies.filter(index => score.harmonies[index].end > start);
            for (const index of activeHarmonies) {
                const harmony = score.harmonies[index];
                segments.push({harmony,index,from:Math.max(start,harmony.start),to:Math.min(end,harmony.end)});
            }
            while (score.events[eventIndex]?.start < end) activeEvents.push(eventIndex++);
            activeEvents = activeEvents.filter(index => score.events[index].end > start);
            for (const index of activeEvents) {
                const event = score.events[index];
                for (const hint of hints[index]) {
                    const tick = event.start + hint.offset;
                    if (tick >= start && tick < end && !hint.hidden && !hint.orphan && hint.text)
                        annotations.push({...hint,tick});
                }
            }
            const number = endings.get(sourceBar);
            ending = number ?? ending;
            const repeatEnd = layout.repeatEnds?.includes(sourceBar) && end === start+bar;
            measures.push({start,end,segments,performance,annotations,sourceBar,number,ending,repeatEnd,
                repeatStart:layout.repeatStarts?.includes(sourceBar),lineBreak:layout.breaks?.includes(sourceBar)});
            if (repeatEnd) ending = undefined;
        }
        return {score,key,measures,hints,rhythm};
    }

    function markup(chart, interactive = false, firstBar = 0, endBar = chart.measures.length) {
        const lines = [];
        let line;
        let lineEnd = 0;
        for (let index = firstBar; index < endBar; index++) {
            const measure = chart.measures[index];
            if (!line || index === lineEnd || measure.lineBreak) {
                const upcoming = chart.measures.slice(index+1,Math.min(index+9,endBar)).findIndex(bar => bar.lineBreak);
                lineEnd = index + (upcoming < 0 ? 4 : upcoming+1);
                line = [];
                lines.push(line);
            }
            const columns = [];
            let cursor = measure.start;
            let soundingUntil = measure.start;
            for (const [i,segment] of measure.segments.entries()) {
                const previous = columns.at(-1);
                if (previous?.from === segment.from) {
                    previous.segments.push(segment);
                    soundingUntil = Math.max(soundingUntil,segment.to);
                    continue;
                }
                if (segment.from > cursor) columns.push({ticks:segment.from-cursor});
                const nextOnset = measure.segments.slice(i+1).find(next => next.from > segment.from)?.from ?? measure.end;
                soundingUntil = Math.max(soundingUntil,segment.to);
                cursor = Math.min(nextOnset,soundingUntil);
                columns.push({from:segment.from,ticks:cursor-segment.from,segments:[segment]});
            }
            const barEnd = measure.start+chart.score.metre.bar;
            if (cursor < barEnd) columns.push({ticks:barEnd-cursor});
            const symbolText = ({harmony,from}) => harmony.repeat && from === harmony.start ?
                '/' : harmony.name+(chart.recall ? ' · '+(harmony.inversion === 1 ? '1st' : '2nd')+' inversion' : '');
            const symbol = segment => `<span class="chart-symbol" data-chart-chord="${segment.index}">${esc(symbolText(segment))}</span>`;
            const chordColumns = columns.filter(column => column.segments).length;
            const chordGrid = columns.map(({segments,ticks}) => {
                if (!segments) return 'minmax(0,'+ticks+'fr)';
                const letters = Math.max(...segments.map(segment => symbolText(segment).length));
                const width = 'calc('+(letters+1)+'ch + 2 * var(--chart-symbol-inset))';
                return 'minmax(min(calc(100% / '+chordColumns+'), '+width+'), '+ticks+'fr)';
            }).join(' ');
            const lanes = [];
            const annotations = [...measure.annotations].sort((a,b) => a.tick-b.tick).map(hint => {
                const {bar,beat} = chart.score.metre;
                const position = hint.tick-measure.start;
                const anchor = Math.floor(position/bar*100);
                const longestLine = Math.max(...hint.text.split('\n').map(line => line.length));
                const span = Math.min(85,Math.max(45,longestLine*7));
                // Give final-beat wording room near the barline while retaining subdivision order.
                const finalBeat = hint.index === undefined && position >= bar-beat;
                const placeLeft = hint.index === undefined && (finalBeat || anchor+span > 100);
                const rightEdge = finalBeat ? Math.round(100-(100-anchor)/4) : anchor+1;
                const from = placeLeft ? Math.max(0,rightEdge-span) : Math.min(anchor,100-span);
                const to = placeLeft ? rightEdge : from+span;
                let row = lanes.findIndex(end => end <= from);
                if (row < 0) row = lanes.length;
                lanes[row] = to;
                return `<span class="chart-hint" data-hint-tick="${hint.tick}" style="grid-area:${row+1}/${from+1}/auto/${to+1};text-align:${!placeLeft && anchor === from ? 'left' : 'right'}" data-review="${hint.review}">${hint.technique && interactive ? techniqueLink(hint.technique,hint.text) : esc(hint.text)}${hint.review ? ' <span title="Review this wording">⚑</span>' : ''}</span>`;
            }).join('');
            let active;
            const overlaps = measure.segments.flatMap(segment => {
                let overlap = [];
                if (active && segment.from < active.to) {
                    const left = (segment.from-measure.start)/chart.score.metre.bar*100;
                    const width = (Math.min(segment.to,active.to)-segment.from)/chart.score.metre.bar*100;
                    const label = active.harmony.name+' overlaps '+segment.harmony.name;
                    overlap = [`<span class="chart-overlap" role="img" aria-label="${esc(label)}"
                        title="${esc(label)}" style="left:${left}%;width:${width}%"></span>`];
                }
                if (!active || segment.to >= active.to) active = segment;
                return overlap;
            }).join('');
            const startsEnding = measure.number || (line.length === 0 && measure.ending);
            const label = 'Bar ' + (index+1) + ', ' + measure.segments.map(({harmony}) => harmony.repeat ? 'repeat '+harmony.name : harmony.name).join(', ');
            line.push(`<div class="chart-measure" ${interactive ?
                `role="button" tabindex="0" data-chart-bar="${index}" aria-label="${esc(label)}"` : ''}>
                <div class="chart-ending ${measure.ending ? 'chart-ending-mark' : ''} ${startsEnding ? 'chart-ending-start' : ''}">${startsEnding ? measure.ending + '.' : ''}</div>
                <div class="chart-symbols" style="grid-template-columns:${chordGrid}">
                    ${columns.map(({segments}) => !segments ? '<span aria-hidden="true"></span>' :
                        segments.length === 1 ? symbol(segments[0]) : `<span class="chart-simultaneous">${segments.map(symbol).join('')}</span>`).join('')}
                    ${overlaps}
                    ${measure.repeatStart ? '<span class="chart-repeat chart-repeat-start" role="img" aria-label="Repeat start">:</span>' : ''}
                    ${measure.repeatEnd ? '<span class="chart-repeat chart-repeat-end" role="img" aria-label="Repeat end">:</span>' : ''}
                </div><div class="chart-hints">${annotations}</div>
            </div>`);
        }
        return lines.map(measures => `<div class="chart-line" style="--chart-columns:${Math.max(4,measures.length)}">${measures.join('')}</div>`).join('');
    }

    function prepareGuidance(chart, showChordHolds = false) {
        const {score} = chart;
        const independent = {lh:new Set(),rh:new Set()};
        const sounding = {lh:[],rh:[]};
        let span = 0;
        for (const hit of chart.rhythm.hits) {
            while (score.events[span+1]?.start <= hit.tick) span++;
            const nextBeat = (Math.floor(hit.tick/score.metre.beat)+1)*score.metre.beat;
            const crossesChord = (hit.mode === 'add' || hit.bassPart) && score.events[span+1]?.start < hit.end;
            const crossesBeat = (showChordHolds || hit.bassPart) && nextBeat < hit.end;
            if (crossesChord || crossesBeat) {
                for (const pitch of hit.notes) independent[hit.hand].add(hit.tick + ':' + hit.end + ':' + pitch);
            }
            const earlier = sounding[hit.hand].filter(previous => previous.end > hit.tick);
            for (const previous of earlier) {
                if (previous.tick < hit.tick) {
                    for (const pitch of previous.notes) if (!hit.notes.includes(pitch)) {
                        independent[hit.hand].add(previous.tick + ':' + previous.end + ':' + pitch);
                    }
                }
            }
            earlier.push(hit);
            sounding[hit.hand] = earlier;
        }
        for (const measure of chart.measures) {
            measure.groups = {lh:[],rh:[]};
            for (const hit of chart.rhythm.hits) if (hit.tick < measure.end && hit.end > measure.start) {
                measure.groups[hit.hand].push(hit);
            }
        }
        chart.independent = independent;
    }

    function guidance(chart, barIndex, showPedal = true) {
        const {score,key} = chart;
        const measure = chart.measures[barIndex];
        const pedal = showPedal ? (score.pedal || []).filter(entry => entry.tick >= measure.start && entry.tick < measure.end) : [];
        const pedalIndices = new Map(pedal.map((entry,index) => [entry,index]));
        const down = showPedal && M.pedalDownBefore(score,measure.start);
        const grid = new Set([measure.start,measure.end,...measure.performance.map(segment => segment.from)]);
        for (let tick = measure.start; tick < measure.end; tick += score.metre.beat) grid.add(tick);
        const positions = [...grid].sort((a,b) => a-b);
        const playingNotes = new Set();
        const firstEvent = measure.performance[0]?.event;
        const rows = positions.slice(0,-1).map((tick,index) => {
            const end = positions[index+1];
            const segment = measure.performance.find(segment => tick >= segment.from && tick < segment.to);
            const {event,from} = segment || {event:{rh:[],figures:[]}};
            if (event.sectionInstructions) playingNotes.add(event.sectionInstructions);
            if (event.instructions) playingNotes.add(event.instructions);
            function handCell(hand) {
                const groups=measure.groups[hand].filter(g=>g.tick<end&&g.end>tick).sort((a,b)=>a.tick-b.tick);
                const ambiguous=new Set(groups.flatMap(g=>g.notes).filter((p,i,all)=>all.some(q=>q!==p&&q%12===p%12)));
                const note=(p,explicit=false)=>explicit||hand==='lh'||ambiguous.has(p)||!event.rh.includes(p)?pitchLabel(p,key):M.pitchName(p,key);
                const attrs=g=>'data-from="'+Math.max(tick,g.tick)+'" data-to="'+Math.min(end,g.end)+'"';
                const hints=new Map();
                for(const g of groups) if(g.technique) hints.set(g.technique,event.figures.find(f=>f.technique===g.technique)?.techniqueName||g.technique);
                const hintLine='<div class="chart-technique-line">'+[...hints].map(([id,label])=>techniqueLink(id,label)).join(' ')+'</div>';
                // Keep a sustained pitch in its own lane when it shares an attack with another note.
                const strikes=[];
                for(const g of groups) {
                    g.notes.forEach((pitch,i) => {
                        const held = chart.independent[hand].has(g.tick + ':' + g.end + ':' + pitch);
                        let strike = strikes.find(x => x.tick === g.tick && x.end === g.end && x.held === held && x.bass === Boolean(g.bassPart));
                        if (!strike) {
                            strike = {tick:g.tick,end:g.end,held,bass:Boolean(g.bassPart),notes:[],fingers:[],labels:[],voicingLabels:[]};
                            strikes.push(strike);
                        }
                        strike.notes.push(pitch);
                        strike.fingers.push(g.fingers?.[i]);
                        const label = g.noteLabels?.[i];
                        strike.labels.push(displaySpelling(label));
                        strike.voicingLabels.push(g.voicingLabels ? label : undefined);
                    });
                }
                const held = g => g.held;
                const attacks = strikes.filter(g => g.tick >= tick);
                const relevant = strikes.filter(g => g.tick >= tick || held(g));
                const complex = relevant.some(held) ||
                    attacks.some((g,i)=>attacks.some((h,j)=>i!==j&&g.tick===h.tick&&g.end!==h.end)) ||
                    attacks.some(g=>g.tick!==tick);
                const compactPitch = p => hand === 'rh' && !ambiguous.has(p) &&
                    (event.rh.includes(p) || (event.rh.length && p >= Math.min(...event.rh) && p <= Math.max(...event.rh)));
                const displayNotes = group => group.notes.map((p,i) => {
                    const spelling = group.voicingLabels[i];
                    if (spelling && compactPitch(p)) return displaySpelling(spelling.replace(/-?\d+$/,''));
                    return group.labels[i] || (compactPitch(p) ? M.pitchName(p,key) : note(p));
                });
                const subdivision=t=>{const part=(t%score.metre.beat)/score.metre.beat;return part===0?beatLabel(t,score.metre):part===.25?'e':part===.5?'&':part===.75?'a':part===1/3?'la':part===2/3?'li':String(Math.round(part*1000)/1000);};
                let body;
                if(complex) {
                    const lanes=[];
                    const boundaries=[...new Set([tick,end,...relevant.flatMap(g=>[Math.max(tick,g.tick),Math.min(end,g.end)])])].sort((a,b)=>a-b);
                    const step=Math.min(...boundaries.slice(1).map((v,i)=>v-boundaries[i]));
                    let width=Math.min(12,Math.max(3, (end-tick)/step*1.5));
                    const percent=t=>100*(t-tick)/(end-tick);
                    for(const g of [...relevant].sort((a,b)=>a.tick-b.tick||b.end-a.end)) {
                        const start=Math.max(tick,g.tick), finish=Math.min(end,g.end);
                        let lane=lanes.find(l=>l.end<=start);
                        if(!lane){lane={end:0,items:[],labels:[]};lanes.push(lane);}
                        lane.end=finish;
                        const label=g.tick<tick?'':g.notes.length>1?'('+displayNotes(g).join('')+')':displayNotes(g)[0];
                        const sustained=held(g);
                        if (label) lane.labels.push({start,label});
                        lane.items.push('<span class="chart-group chart-text-strike" '+attrs(g)+' style="left:'+percent(start)+'%;width:'+(percent(finish)-percent(start))+'%" title="'+esc(g.notes.map((p,i)=>g.labels[i]||pitchLabel(p,key)).join(' '))+'">'+
                            esc(label) +
                            (sustained ? (g.end > end ? '<span class="chart-continuation" aria-label="continues">→</span>' :
                                '<span class="chart-continuation" aria-label="held to release"></span>') : '')+'</span>');
                    }
                    // Keep proportional onset positions and make room for simultaneous note labels.
                    for (const lane of lanes) for (const [i,{start,label}] of lane.labels.entries()) {
                        const next = lane.labels[i+1]?.start ?? end;
                        width = Math.max(width,(label.length*.75+.2)*(end-tick)/(next-start));
                    }
                    const labels=[...new Set([tick,...attacks.map(g=>g.tick)])].sort((a,b)=>a-b);
                    if (width > 10 && !relevant.some(held)) {
                        body = '<div class="chart-wrapped-strikes">'+attacks.map(group =>
                            '<span class="chart-wrapped-strike"><span class="chart-group" '+attrs(group)+'>'+
                            esc(group.notes.length > 1 ? '('+displayNotes(group).join('')+')' : displayNotes(group)[0])+
                            '</span><span class="chart-subdivision-label">'+esc(subdivision(group.tick))+'</span></span>'
                        ).join('')+'</div>'+hintLine;
                    } else {
                        body='<div class="chart-compact-figure" style="width:'+width+'em">'+lanes.map(l=>'<div class="chart-text-lane">'+l.items.join('')+'</div>').join('')+'<div class="chart-text-labels">'+labels.map(t=>'<span style="left:'+percent(t)+'%">'+esc(subdivision(t))+'</span>').join('')+'</div></div>'+hintLine;
                    }
                } else {
                    body=attacks.map(g=>'<span class="chart-group" '+attrs(g)+'>'+ esc(g.notes.length>1?'('+displayNotes(g).join('')+')':displayNotes(g)[0])+'</span>').join(' ')||'<span title="'+(groups.length?'Previous note continues':'No new strike')+'">–</span>';
                }
                if (!complex && hand === 'rh' && attacks.length) {
                    body += '<div class="chart-subdivision-label">'+esc(subdivision(attacks[0].tick))+'</div>';
                }
                return '<td>'+((hand==='rh'||event.explicitLH)&&tick===from&&tick!==measure.start?'<div class="chart-voicing">'+esc(voicing(event,key,hand))+'</div>':'')+(!complex&&hints.size?hintLine:'')+'<div class="chart-rhythm'+(complex?' chart-rhythm-complex':'')+'">'+body+'</div></td>';
            }
            const cues = pedal.filter(entry => entry.tick >= tick && entry.tick < end);
            const pedalRow = cues.length ? `<tr class="chart-pedal-cues" data-guidance-start="${tick}" data-guidance-end="${end}">
                <td colspan="3">${cues.map(entry => `<span data-pedal-cue="${pedalIndices.get(entry)}" data-from="${entry.tick}" data-to="${cues.find(cue => cue.tick > entry.tick)?.tick ?? end}">${esc(M.onsetLabel(entry.tick,score.metre))} · Pedal ${entry.action}</span>`).join('')}</td></tr>` : '';
            return `<tr data-guidance-start="${tick}" data-guidance-end="${end}"><th scope="row">${esc(beatLabel(tick,score.metre))}</th>${handCell('lh')}${handCell('rh')}</tr>${pedalRow}`;
        }).join('');
        const bassWarnings = (chart.bassWarnings || []).filter(({tick}) => tick >= measure.start && tick < measure.end)
            .map(({tick,name,pitch}) => `<p class="chart-playing-note">Beat ${esc(M.onsetLabel(tick,score.metre))} · Chart says
                ${esc(name)}. Lowest sounding note is ${esc(pitchLabel(pitch,key))}.</p>`).join('');
        return `<h4>Bar ${barIndex+1} guidance</h4>${bassWarnings}${down ? '<p class="chart-pedal-state">Pedal already down at the start of this bar</p>' : ''}<table><thead><tr><th scope="col">Beat</th>
            <th scope="col">Left hand${firstEvent?.explicitLH ? `<div class="chart-voicing">${esc(voicing(firstEvent,key,'lh'))}</div>` : ''}</th><th scope="col">Right hand${firstEvent ? `<div class="chart-voicing">${esc(voicing(firstEvent,key))}</div>` : ''}</th></tr></thead><tbody>${rows}</tbody></table>
            ${[...playingNotes].map(note => `<p class="chart-playing-note">${esc(note)}</p>`).join('')}`;
    }

    return {formatEstimate,preferences,savePreferences,voicing,make,markup,prepareGuidance,guidance,customBasis};
})();
