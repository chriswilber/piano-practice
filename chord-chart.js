'use strict';

const ChordChart = (() => {
    const M = Music;
    const hintLevels = M.hintLevels;
    const hintLevelOptions = hintLevels.map(level => [level,level[0].toUpperCase()+level.slice(1)]);
    const defaultHintLevel = 'beginner';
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
                hintLevel:[...hintLevels,'off'].includes(saved?.hintLevel) ? saved.hintLevel :
                    saved?.hints === false ? 'off' : defaultHintLevel,hintLevelExplicit:saved?.hintLevelExplicit === true,pedal:saved?.pedal !== false,guidance:saved?.guidance,fullChart:saved?.fullChart === true};
        } catch { return {mode:'guided',hintLevel:defaultHintLevel}; }
    }

    function savePreferences(display) {
        try { localStorage.setItem(preferenceKey,JSON.stringify(display)); } catch {}
    }

    const displaySpelling = label => label?.replace(/b/g,'♭').replace(/#/g,'♯').replace(/-?\d+$/,subscript);

    const octavePreferenceKey = 'piano-studio:guidance-octaves';
    function showOctaves() {
        try { return localStorage.getItem(octavePreferenceKey) !== 'off'; }
        catch { return true; }
    }

    let octaveNumbers = showOctaves();
    if (typeof document !== 'undefined') document.addEventListener('change', event => {
        if (!event.target.matches('[data-guidance-octaves]')) return;
        octaveNumbers = event.target.checked;
        try { localStorage.setItem(octavePreferenceKey, octaveNumbers ? 'on' : 'off'); } catch {}
        document.querySelectorAll('[data-guidance-octaves]').forEach(toggle => {
            toggle.checked = octaveNumbers;
        });
    });

    function rhythmBasis(rhythm) {
        return rhythm ? [rhythm.id,rhythm.unit,rhythm.notation] : null;
    }

    function proposeHints(event, previousPatterns, key, metre, add) {
        const chord = event.name.split('/')[0];
        const intervals = M.qualities[event.chord.quality].map(interval => interval % 12);
        const degrees = pitches => new Set(pitches.map(pitch => (pitch-event.rootPc+12)%12));
        const spells = pitches => [...pitches].sort((a,b) => a-b)
            .map(pitch => pitchLabel(pitch,key)).join('–');
        const complete = notes => intervals.length === notes.size && intervals.every(interval => notes.has(interval));
        for (const [hand,pitches] of [['RH',event.rh],['LH',event.lh]]) {
            if (!pitches?.length || !complete(degrees(pitches))) continue;
            const degree = (Math.min(...pitches)-event.rootPc+12)%12;
            const inversion = ['','1st','2nd','3rd','4th'][intervals.indexOf(degree)];
            if (inversion) add('suggestion:inversion:'+hand,
                `${hand} ${chord}, ${inversion} inversion (${spells(pitches)})`,
                [chord,hand,pitches],'beginner');
        }
        const left = [...(event.bassNotes || []),...(event.lh || []),
            ...(event.inheritedSlashBass === undefined ? [] : [event.inheritedSlashBass])];
        const right = event.rh || [];
        if (left.length && right.length && !complete(degrees(left)) && !complete(degrees(right)) &&
            complete(degrees([...left,...right]))) {
            add('suggestion:split',`Share ${chord} between the hands. LH ${spells(left)}, RH ${spells(right)}.`,
                [chord,left,right],'intermediate');
        }
        for (const hand of ['rh','lh']) {
            const pattern = event.patterns[hand];
            if (!pattern || pattern.id === previousPatterns[hand]?.id || pattern.hint?.trim() ||
                !pattern.notation || !pattern.hand) continue;
            const slots = M.parsePattern(pattern.notation,pattern.hand);
            const ticks = M.units[pattern.unit];
            const pitches = event[hand] || [];
            if (!ticks || ticks >= metre.beat || !pitches.length) continue;
            if (slots.some(slot => slot.roll) && pitches.length > 1 &&
                (metre.beat/ticks)%pitches.length) {
                add('suggestion:rhythm:'+hand,
                    `Keep the ${pitches.length}-note ${hand.toUpperCase()} pattern rolling across the beats.`,
                    [rhythmBasis(pattern),pitches.length,metre.beat],'intermediate');
            } else if (previousPatterns[hand] && ticks < M.units[previousPatterns[hand].unit] &&
                slots.filter(slot => slot.kind === 'play').length > 1) {
                add('suggestion:rhythm:'+hand,`Switch to ${pattern.unit} subdivision in the ${hand.toUpperCase()} at this chord.`,
                    [rhythmBasis(pattern),rhythmBasis(previousPatterns[hand])],'intermediate');
            }
        }
    }

    function resolveHints(score, key) {
        let previousPatterns = {};
        return score.events.map((event,index) => {
            const candidates = [];
            const add = (id,text,offset,basis,technique) =>
                candidates.push({id,text,offset,basis:JSON.stringify(basis),index,technique});
            const previousIds = Object.values(previousPatterns).map(pattern => pattern?.id);
            const seenRhythms = new Set(previousIds);
            for (const pattern of Object.values(event.patterns)) {
                const text = pattern?.hint?.trim();
                if (!text || seenRhythms.has(pattern.id)) continue;
                seenRhythms.add(pattern.id);
                add('rhythm:'+pattern.id,text,0,[rhythmBasis(pattern),text]);
            }
            proposeHints(event,previousPatterns,key,score.metre,(id,text,basis,level) =>
                candidates.push({id,text,offset:0,basis:JSON.stringify(basis),index,level,suggestion:true}));
            previousPatterns = event.patterns;
            const applications = new Set();
            for (const figure of event.figures) {
                if (!figure.techniqueHint || applications.has(figure.application)) continue;
                applications.add(figure.application);
                add('technique:'+figure.application,figure.techniqueHint,figure.applicationOffset,
                    [figure.technique,figure.applicationOffset,event.chord],figure.technique);
            }
            const saved = event.chartHints || [];
            const byId = new Map(candidates.map(candidate => [candidate.id,candidate]));
            const hints = candidates.map(candidate => {
                const decision = saved.find(hint => hint.id === candidate.id);
                return {...candidate,automatic:candidate.text,decision,
                    text:decision?.text ?? candidate.text,hidden:decision?.hidden,
                    level:decision?.level ?? candidate.level,pending:candidate.suggestion && !decision?.text && !decision?.hidden,
                    review:Boolean(decision?.text && (decision.basis !== candidate.basis || decision.key !== key))};
            });
            for (const decision of saved) {
                if (byId.has(decision.id) || !decision.text) continue;
                const basis = customBasis(event);
                hints.push({id:decision.id,index,offset:Math.min(decision.offset ?? 0,event.ticks-1),text:decision.text,
                    decision,basis,hidden:decision.hidden,level:decision.level,
                    review:decision.basis !== basis || decision.key !== key});
            }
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
            ...(event.bassChanges?.length ? [event.bassChanges] : []),
            ...(event.bassPart && !migratedBass ? [event.bassPart,rhythmBasis(event.patterns.bass)] : [])]);
    }

    function make(score, variation, key) {
        const layout = variation?.chart || {};
        const {bar} = score.metre;
        const measures = [];
        const rhythm = {hits:M.hits(score)};
        const hints = resolveHints(score,key);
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
                    if (tick >= start && tick < end && !hint.hidden && !hint.pending && hint.text)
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

    function annotationMarkup(chart, measure, interactive, level) {
        if (level === 'off') return '';
        const minimum = hintLevels.indexOf(level);
        const groups = new Map();
        for (const hint of [...measure.annotations].sort((a,b) => a.tick-b.tick)) {
            if (hint.level && hintLevels.indexOf(hint.level) < minimum) continue;
            if (!groups.has(hint.tick)) groups.set(hint.tick,[]);
            groups.get(hint.tick).push(hint);
        }
        const lanes = [];
        return [...groups.values()].map(hints => {
            const [hint] = hints;
            const {bar,beat} = chart.score.metre;
            const position = hint.tick-measure.start;
            const anchor = Math.floor(position/bar*100);
            const longestLine = Math.max(...hints.flatMap(entry => entry.text.split('\n').map(line => line.length)));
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
            return `<span class="chart-hint" data-hint-tick="${hint.tick}" style="grid-area:${row+1}/${from+1}/auto/${to+1};text-align:${!placeLeft && anchor === from ? 'left' : 'right'}" data-review="${hints.some(entry => entry.review)}">${hints.map(entry => entry.technique && interactive ? techniqueLink(entry.technique,entry.text) : esc(entry.text)).join('\n')}${hints.some(entry => entry.review) ? ' <span title="Review this wording">⚑</span>' : ''}</span>`;
        }).join('');
    }

    function markup(chart, interactive = false, firstBar = 0, endBar = chart.measures.length, level = preferences().hintLevel) {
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
            const annotations = annotationMarkup(chart,measure,interactive,level);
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
                `role="${interactive === 'group' ? 'group' : 'button'}" tabindex="0" data-chart-bar="${index}" aria-label="${esc(label)}"` : ''}>
                <div class="chart-ending ${measure.ending ? 'chart-ending-mark' : ''} ${startsEnding ? 'chart-ending-start' : ''}">
                    ${interactive ? `<span class="chart-bar-number" aria-hidden="true">${index+1}</span>` : ''}${startsEnding ? measure.ending + '.' : ''}
                </div>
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

    function guidance(chart, barIndex, showPedal = true, showHeader = true, inspectable = false) {
        const {score,key} = chart;
        const measure = chart.measures[barIndex];
        const pedalColumn = showPedal && Boolean(score.pedal?.length || score.initialPedalDown);
        const pedal = showPedal ? (score.pedal || []).filter(entry => entry.tick >= measure.start && entry.tick < measure.end) : [];
        const pedalIndices = new Map(pedal.map((entry,index) => [entry,index]));
        const down = showPedal && M.pedalDownBefore(score,measure.start);
        const timingLabel = (tick,label,attrs = '') => inspectable ?
            `<button type="button" class="chart-inspect" data-inspect-tick="${tick}" aria-label="Inspect beat ${esc(M.onsetLabel(tick,score.metre))}" aria-pressed="false" ${attrs}>${esc(label)}</button>` :
            attrs ? `<span ${attrs}>${esc(label)}</span>` : esc(label);
        const grid = new Set([measure.start,measure.end,...measure.performance.map(segment => segment.from)]);
        for (let tick = measure.start; tick < measure.end; tick += score.metre.beat) grid.add(tick);
        const positions = [...grid].sort((a,b) => a-b);
        const playingNotes = new Set();
        const ambiguous = Object.fromEntries(['lh','rh'].map(hand => {
            const pitches = [...new Set(measure.groups[hand].flatMap(group => group.notes))];
            return [hand,new Set(pitches.filter(pitch => pitches.some(other => other !== pitch && other % 12 === pitch % 12)))];
        }));
        const rows = positions.slice(0,-1).map((tick,index) => {
            const end = positions[index+1];
            const segment = measure.performance.find(segment => tick >= segment.from && tick < segment.to);
            const event = segment?.event || {figures:[]};
            if (event.sectionInstructions) playingNotes.add(event.sectionInstructions);
            if (event.instructions) playingNotes.add(event.instructions);
            function handCell(hand) {
                const groups=measure.groups[hand].filter(g=>g.tick<end&&g.end>tick).sort((a,b)=>a.tick-b.tick);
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
                            strike = {tick:g.tick,end:g.end,held,bass:Boolean(g.bassPart),notes:[],labels:[]};
                            strikes.push(strike);
                        }
                        strike.notes.push(pitch);
                        const label = g.noteLabels?.[i];
                        strike.labels.push(displaySpelling(label));
                    });
                }
                const held = g => g.held;
                const attacks = strikes.filter(g => g.tick >= tick);
                const relevant = strikes.filter(g => g.tick >= tick || held(g));
                const complex = relevant.some(held) ||
                    attacks.some((g,i)=>attacks.some((h,j)=>i!==j&&g.tick===h.tick&&g.end!==h.end)) ||
                    attacks.some(g=>g.tick!==tick);
                const displayNotes = group => group.notes.map((pitch,index) =>
                    group.labels[index] || pitchLabel(pitch,key)).join(' ');
                const strikeLabel = group => {
                    const notes = group.notes.map((pitch,index) => {
                        const full = group.labels[index] || pitchLabel(pitch,key);
                        if (ambiguous[hand].has(pitch)) return esc(full);
                        return esc(full.replace(/[₋₀-₉]+$/,'')) +
                            '<span class="chart-octave">'+subscript(octave(pitch))+'</span>';
                    });
                    return notes.length > 1 ? '('+notes.join(' ')+')' : notes[0];
                };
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
                        const label=g.tick<tick?'':strikeLabel(g);
                        const sustained=held(g);
                        if (label) lane.labels.push({start,label:displayNotes(g)});
                        lane.items.push('<span class="chart-group chart-text-strike" '+attrs(g)+' style="left:'+percent(start)+'%;width:'+(percent(finish)-percent(start))+'%" title="'+esc(g.notes.map((p,i)=>g.labels[i]||pitchLabel(p,key)).join(' '))+'">'+
                            (label ? '<span>'+label+'</span>' : '') +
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
                            strikeLabel(group)+
                            '</span><span class="chart-subdivision-label">'+timingLabel(group.tick,subdivision(group.tick))+'</span></span>'
                        ).join('')+'</div>'+hintLine;
                    } else {
                        body='<div class="chart-compact-figure" style="width:'+width+'em">'+lanes.map(l=>'<div class="chart-text-lane">'+l.items.join('')+'</div>').join('')+'<div class="chart-text-labels">'+labels.map(t=>timingLabel(t,subdivision(t),'style="left:'+percent(t)+'%"')).join('')+'</div></div>'+hintLine;
                    }
                } else {
                    body=attacks.map(g=>'<span class="chart-group" '+attrs(g)+'>'+ strikeLabel(g)+'</span>').join(' ')||'<span title="'+(groups.length?'Previous note continues':'No new strike')+'">–</span>';
                }
                if (!complex && hand === 'rh' && attacks.length) {
                    body += '<div class="chart-subdivision-label">'+timingLabel(attacks[0].tick,subdivision(attacks[0].tick))+'</div>';
                }
                return '<td>'+(!complex&&hints.size?hintLine:'')+'<div class="chart-rhythm'+(complex?' chart-rhythm-complex':'')+'">'+body+'</div></td>';
            }
            const cues = pedal.filter(entry => entry.tick >= tick && entry.tick < end);
            const pedalCell = pedalColumn ? `<td class="chart-pedal-column"><div class="chart-pedal-cues">${cues.map(entry => {
                const onset = M.onsetLabel(entry.tick,score.metre);
                return `<span role="img" data-pedal-cue="${pedalIndices.get(entry)}" data-from="${entry.tick}" data-to="${cues.find(cue => cue.tick > entry.tick)?.tick ?? end}"
                    aria-label="${esc(onset)} · Pedal ${entry.action}" title="${esc(onset)} · Pedal ${entry.action}">
                    <strong aria-hidden="true">${entry.action === 'up' ? '↑' : '↓'}</strong><small aria-hidden="true">${esc(onset)}</small></span>`;
            }).join('')}</div></td>` : '';
            return `<tr data-guidance-start="${tick}" data-guidance-end="${end}"><th scope="row">${timingLabel(tick,beatLabel(tick,score.metre))}</th>${handCell('lh')}${handCell('rh')}${pedalCell}</tr>`;
        }).join('');
        const bassWarnings = (chart.bassWarnings || []).filter(({tick}) => tick >= measure.start && tick < measure.end)
            .map(({tick,name,pitch}) => `<p class="chart-playing-note">Beat ${esc(M.onsetLabel(tick,score.metre))} · Chart says
                ${esc(name)}. Lowest sounding note is ${esc(pitchLabel(pitch,key))}.</p>`).join('');
        return `${showHeader ? `<h4>Bar ${barIndex+1} guidance</h4>${octaveToggle(true)}` : ''}
            ${bassWarnings}${showHeader && down ? '<p class="chart-pedal-state">Pedal already down at the start of this bar</p>' : ''}<table><thead><tr><th scope="col">Beat</th>
            <th scope="col">Left hand</th><th scope="col">Right hand</th>${pedalColumn ? '<th class="chart-pedal-column" scope="col">Pedal</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>
            ${[...playingNotes].map(note => `<p class="chart-playing-note">${esc(note)}</p>`).join('')}`;
    }

    function octaveToggle(inGuidance = false) {
        return `<label class="studio-check ${inGuidance ? 'chart-octave-toggle' : ''}"><input type="checkbox" data-guidance-octaves ${octaveNumbers ? 'checked' : ''}> Show octave numbers</label>`;
    }

    return {hintLevelOptions,annotationMarkup,octaveToggle,formatEstimate,preferences,savePreferences,make,markup,prepareGuidance,guidance,customBasis};
})();
