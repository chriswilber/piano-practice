'use strict';

const Studio = (() => {
    const M = Music;
    const typeNames = {structured:'Structured exercise', song:'Song', unstructured:'Unstructured exercise'};
    const descriptionFields = [['category','Category'],['preamble','Learning objective'],['instructions','Instructions'],
        ['considerations','Considerations'],['success','Success criteria'],['reference','Reference URL']];
    const hands = ['lh','rh'];
    let editor;
    const contexts = [];
    const context = () => contexts[contexts.length-1];
    function selectResource(kind, selected, compatible, apply, prepare, returnTo, inheritLabel = 'Use inherited rhythm') {
        // editAction has already read the originating form. Reading it again replaces
        // permitted-rhythm arrays captured by the selection callback.
        contexts.push({kind, selected, compatible, apply, prepare, returnTo, inheritLabel, parent:editor, scroll:window.scrollY});
        stopTransport(); listView(kind); window.scrollTo(0,0);
    }
    function returnResource(use) {
        const ctx = context();
        if (!ctx) return;
        if (use) { const item = M.get(current()[ctx.kind] || [],ctx.selected); M.need(item && ctx.compatible(item),'Choose a compatible resource.'); ctx.apply(item); }
        contexts.pop(); editor = ctx.parent; draw();
        if (ctx.returnTo) {
            const [scope] = ctx.returnTo.split(':');
            const select = $('studioFields').querySelector(scope.startsWith('bass-') ?
                '[data-event="'+scope.slice(5)+'"] [data-field="bassRhythm"]' :
                '[data-lesson-rhythm="'+ctx.returnTo+'"]');
            for (let ancestor = select?.parentElement; ancestor; ancestor = ancestor.parentElement) {
                if (ancestor.matches('details')) ancestor.open = true;
            }
            select?.focus({preventScroll:true});
        }
        window.scrollTo(0,ctx.scroll);
    }
    function leaveEditors() {
        if ((editing() || contexts.length) && !confirm('Discard all open unsaved drafts? Saved resources will remain.')) return false;
        if ($('studioSongPlayback')) stopTransport();
        contexts.length = 0; editor = undefined; return true;
    }
    function back() {
        if (editing()) {
            if (!confirm('Discard unsaved editor changes?')) return;
            return context()?.applyOnSave || editor.resourceKind === 'songs' && context()?.kind === 'songs' ?
                returnResource(false) : show(editor.kind === 'allowances' ? 'plans' : editor.resourceKind || editor.kind);
        }
        if ($('viewItemBack')) return $('viewItemBack').click();
        if (context()) return returnResource(false);
        go('Home');
    }
    let importRequest = 0;
    let player;

    const current = () => data.music;
    const rhythm = id => M.get(current().rhythms,id);
    const withTechniques = item => ({...M.lessonWithSong(item,current()),techniqueDefinitions:current().techniques || []});
    const lesson = id => { const item = M.get(current().lessons,id); return item && withTechniques(item); };
    const nameList = (items, selected) => items.map(item =>
        `<option value="${esc(item.id)}" ${item.id === selected ? 'selected' : ''}>${esc(item.name)}${item.archived ? ' (archived)' : ''}</option>`
    ).join('');
    const options = (pairs, selected) => pairs.map(([id,label]) =>
        `<option value="${esc(id)}" ${String(id) === String(selected) ? 'selected' : ''}>${esc(label)}</option>`
    ).join('');
    const sel = (field, title, pairs, value, redraw = false) =>
        `<label>${esc(title)}<select data-field="${field}" ${redraw ? 'data-redraw' : ''}>${options(pairs,value)}</select></label>`;
    const input = (field, title, value='', type='text', extra='') =>
        `<label>${esc(title)}<input type="${type}" data-field="${field}" value="${esc(value)}" ${extra}></label>`;
    const area = (field,title,value='') =>
        `<label>${esc(title)}<textarea data-field="${field}">${esc(value)}</textarea></label>`;
    const check = (field,title,value) =>
        `<label class="studio-check"><input type="checkbox" data-field="${field}" ${value ? 'checked' : ''}> ${esc(title)}</label>`;
    const button = (name, action, alt=false) =>
        `<button data-action="${esc(action)}" ${alt ? 'class="alt"' : ''}>${esc(name)}</button>`;
    const unitPairs = Object.keys(M.units).map(unit => [unit,unit]);
    const metrePairs = Object.keys(M.metres).map(metre => [metre,metre]);
    const empty = (pairs, text='Use inherited setting') => [['',text],...pairs];
    const pairs = items => items.map(item => [item.id,item.name + (item.archived ? ' (archived)' : '')]);
    const beatText = beats => String(Math.round(beats * 100) / 100);
    const timeText = seconds => {
        const rounded = Math.round(seconds);
        return Math.floor(rounded/60) + 'm ' + String(rounded%60).padStart(2,'0') + 's';
    };
    const notesText = (notes, rootPc, key, spellings) => notes.map((note,index) => {
        const name = esc(spellings?.[index] ?? M.pitchName(note,key) + (Math.floor(note/12)-1));
        return note % 12 === rootPc ? `<strong>${name}</strong>` : name;
    }).join(' ');
    const msg = error => { const target = $('studioMessage'); if (target) target.textContent = error?.message || error; };
    const readInts = value => String(value).split(/[ ,]+/).filter(Boolean).map(Number);

    function write(next, activityId) {
        next = ContentLibrary.currentResources({...next,version:M.version});
        M.validateState(next);
        const currentPlanId = M.get(next.plans,data.currentPlanId) ? data.currentPlanId : '';
        commitData({...data,music:next,currentPlanId},activityId);
    }

    function planSummary(plan) {
        const stages = M.planStages(plan,current());
        return stages.length + (stages.length === 1 ? ' stage · ' : ' stages · ') +
            ChordChart.formatEstimate(M.estimate(stages,current().allowances).total);
    }

    function practiceHome() {
        const plans = current().plans;
        const lessons = current().lessons.filter(item => !item.archived);
        const selected = M.get(plans,data.currentPlanId);
        const view = $('view');
        view.innerHTML = `<h2>Practice</h2>
            ${active ? `<article><h3>Session in progress</h3><p>${esc(active.title)} · Stage ${idx+1} of ${active.sections.length}</p>
                <div class="row"><button data-practice="resume">Resume practice</button><button class="alt" data-practice="end">End session</button></div></article>` : ''}
            <article><h3>Current practice plan</h3>
                ${selected ? `<h4>${esc(selected.name)}</h4><p class="practice-summary">${esc(planSummary(selected))}</p>
                    <button data-practice="start">Start practice</button>` :
                    '<p>' + (plans.length ? 'Choose a practice plan to get started.' :
                        'Create a practice plan in the Practice planner.') + '</p>'}
                ${plans.length ? `<details class="practice-actions"><summary>${selected ? 'Choose another practice plan' : 'Choose a practice plan'}</summary>
                    <label>Practice plan<select id="chooseCurrentPlan">${nameList(plans,selected?.id)}</select></label>
                    <button data-practice="select">Set as current plan</button></details>` :
                    '<button data-practice="planner">Open Practice planner</button>'}
            </article><article><h3>Practise an individual lesson</h3>
                ${lessons.length ? `<label>Lesson<select id="choosePracticeLesson">${nameList(lessons,'')}</select></label>
                    <div style="margin-top:12px"><button data-practice="lesson">Practise selected lesson</button></div>` : '<p>Create a lesson or open Import into library to import practice material.</p>'}
            </article><p id="practiceMessage" role="status"></p>`;
        for (const control of view.querySelectorAll('[data-practice]')) control.onclick = () => {
            try {
                const action = control.dataset.practice;
                if (action === 'resume') return resumeSession();
                if (action === 'end') return endSession();
                if (action === 'start') return startPlan(selected);
                if (action === 'planner') return go('Practice planner');
                if (action === 'lesson') return startLesson(lesson($('choosePracticeLesson').value));
                choosePlan($('chooseCurrentPlan').value);
                practiceHome();
            } catch (error) { $('practiceMessage').textContent = error.message; }
        };
    }

    function choosePlan(id) {
        if (data.currentPlanId !== id) selectLocalPlan(id);
    }

    function viewItem(kind,item) {
        const saved = item;
        if (kind === 'lessons') item = M.lessonWithSong(item,current());
        const content = kind === 'techniques' ? `<p>${esc(item.hand)} · ${esc(item.category)}</p><p>${esc(item.purpose)}</p><p>${esc(item.applicability || '')}</p><p>${esc(item.reference || '')}</p><div class="row"><button id="techPractice">Practise example</button><button id="techDemo">Demonstrate</button></div><div id="studioPreview"></div>` : kind === 'plans' ? `<p>${esc(planSummary(item))}</p>
            ${item.activities.map(activity => `<h4>${esc(activity.name)}</h4><ul>${activity.stages.map(stage =>
                `<li>${esc(stage.name)} · ${stage.completion === 'time' ? ChordChart.formatEstimate(stage.minutes*60) :
                    esc(stage.reps) + ' cycles'}</li>`).join('')}</ul>`).join('')}` :
            kind === 'rhythms' ? `<p>${esc(item.hand)} · ${esc(item.metre)} · ${esc(item.unit)}</p><pre>${esc(item.notation)}</pre>` :
            `<p>${esc(typeNames[item.type])}${item.category ? ' · ' + esc(item.category) : ''}</p>
            ${item.type === 'unstructured' ? `<ul>${item.stages.map(stage => `<li>${esc(stage.name)}</li>`).join('')}</ul>` :
                (kind === 'songs' ? item.variations.map(variation =>
                    ({...M.stageDefaults(item),name:variation.name,variation:variation.id})) : item.stages).map(stage => {
                    const music = M.effectiveVariation(item,stage);
                    const chart = ChordChart.make(M.resolve(stage,withTechniques(item),current().rhythms),music,stage.key);
                    return `<details><summary>${esc(stage.name)}</summary><div class="chart-lines">${ChordChart.markup(chart)}</div></details>`;
                }).join('')}`;
        $('view').innerHTML = `<article><h2>${esc(item.name)}</h2>
            ${[item.description,item.preamble,item.instructions,item.considerations,item.success].filter(Boolean)
                .map(value => `<pre>${formatVoicings(value)}</pre>`).join('')}
            ${content}<div class="row"><button id="viewItemBack" class="alt">Back to library</button>
            <button id="viewItemEdit">Edit</button></div></article>`;
        syncBack();
        $('viewItemBack').onclick = () => listView(kind);
        $('viewItemEdit').onclick = () => openEditor(kind,M.copy(saved));
        if (kind === 'techniques') {
            $('techPractice').onclick = () => startLesson(lesson(item.lesson));
            $('techDemo').onclick = () => { const example = lesson(item.lesson); previewStage(example,example.stages[0]); };
        }
    }

    function deleteItem(kind,item) {
        const lessons = kind === 'rhythms' ?
            [...current().lessons,...current().songs].filter(resource => rhythmIds(resource).has(item.id)) :
            kind === 'songs' ? current().lessons.filter(lesson => lesson.songId === item.id) : [];
        const plans = current().plans.filter(plan => plan.activities.some(activity =>
            kind === 'lessons' ? activity.lesson === item.id :
                kind === 'rhythms' && lesson(activity.lesson)?.type !== 'unstructured' && activity.stages.some(stage => stage.rh === item.id || stage.lh === item.id)));
        const dependents = [...lessons.map(lesson => 'lesson “' + lesson.name + '”'),
            ...plans.map(plan => 'practice plan “' + plan.name + '”')];
        M.need(!dependents.length,'Before deleting “' + item.name + '”, amend ' + dependents.join(', ') + '.');
        if (!confirm('Delete “' + item.name + '” from this device?')) return;
        write({...current(),[kind]:current()[kind].filter(entry => entry.id !== item.id)});
        listView(kind);
    }

    let closeOverflow = () => {};
    function syncBack() {
        const control = $('moduleBack');
        if (control) control.hidden = !(editing() || context() || $('viewItemBack'));
    }
    function mountOverflow(host) {
        closeOverflow();
        let trigger, menu, listeners;
        function close(focus = false) {
            if (!menu) return;
            menu.hidden = true;
            trigger.setAttribute('aria-expanded','false');
            listeners.abort();
            if (focus && trigger.isConnected) trigger.focus({preventScroll:true});
            menu = trigger = null;
        }
        closeOverflow = close;
        host.querySelectorAll('.overflow-menu button').forEach(button => button.setAttribute('role','menuitem'));
        host.addEventListener('click', event => {
            const target = event.target.closest('.overflow-trigger');
            if (!target) { if (event.target.closest('.overflow-menu')) close(true); return; }
            if (trigger === target) return close(true);
            close();
            trigger = target; menu = target.nextElementSibling;
            menu.hidden = false;
            trigger.setAttribute('aria-expanded','true');
            const rect = target.getBoundingClientRect();
            const width = menu.offsetWidth, height = menu.offsetHeight;
            menu.style.left = Math.max(8,Math.min(rect.right-width,window.innerWidth-width-8))+'px';
            menu.style.top = Math.max(8,Math.min(rect.bottom+4,window.innerHeight-height-8))+'px';
            listeners = new AbortController();
            const options = {signal:listeners.signal};
            document.addEventListener('pointerdown', e => { if (!menu.contains(e.target) && !trigger.contains(e.target)) close(); },options);
            window.addEventListener('resize', () => close(),options);
            window.addEventListener('scroll', e => { if (!menu.contains(e.target)) close(); },{...options,capture:true});
            document.addEventListener('keydown', e => {
                if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
                if (e.key === 'Tab') { close(true); return; }
                const buttons = [...menu.querySelectorAll('button')];
                const i = buttons.indexOf(document.activeElement);
                if (['ArrowDown','ArrowUp','Home','End'].includes(e.key)) {
                    e.preventDefault();
                    buttons[e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length-1 : (i+(e.key === 'ArrowDown' ? 1 : -1)+buttons.length)%buttons.length].focus({preventScroll:true});
                }
            },options);
            menu.querySelector('button')?.focus({preventScroll:true});
        });
    }
    function listView(kind) {
        editor = undefined;
        const titles = {lessons:'Lesson library',songs:'Song library',rhythms:'Rhythm library',plans:'Practice planner',techniques:'Technique library'};
        const ctx = context();
        const selecting = ctx?.kind === kind;
        const items = (current()[kind] || []).filter(item => (kind !== 'rhythms' || item.id !== 'lh-silence') && (!selecting || ctx.compatible(item)));
        const copyRhythms = selecting && kind === 'rhythms';
        const tool = kind === 'plans' ? 'plan' : kind === 'rhythms' ? 'rhythm' : kind === 'techniques' ? 'technique' : kind === 'songs' ? 'song' : 'lesson';
        $('view').innerHTML = `<section id="studioEditor" class="library-screen"><header class="library-heading"><h2>${titles[kind]}</h2>${button('+ New ' + tool,'new')}</header>
            ${selecting ? `<p>Choose for ${esc(ctx.parent.item.name || 'unsaved draft')}</p>${button('Return without selection','return',true)} ${button('Use selected ' + tool,'use')}${kind === 'rhythms' && ctx.inheritLabel ? button(ctx.inheritLabel,'inherit',true) : ''}` : ''}
            ${kind === 'plans' ? button('Learning allowances','allowances',true) : ''}
            <input class="library-search" data-field="filter" type="search" aria-label="Search ${tool}s" placeholder="Search ${tool}s…">
            <p id="studioMessage" role="status"></p>
            <div class="library-list">${items.map((item,index) => `<article data-list-item="${index}" ${item.archived ? 'hidden' : ''}>
                <div class="library-copy"><h3>${esc(item.name)}${item.archived ? ' · archived' : ''}</h3>
                <p>${esc(kind === 'lessons' ? [typeNames[item.type],item.category].filter(Boolean).join(' · ') :
                    kind === 'rhythms' ? [item.hand,item.metre,item.notation].join(' · ') : item.description)}</p>${kind === 'lessons' && item.preamble ? `<p>${esc(item.preamble)}</p>` : ''}</div><div class="library-actions">
                ${selecting ? `<label><input style="width:auto" type="radio" name="resource" data-resource="${index}" ${ctx.selected === item.id ? 'checked' : ''}> Select</label>` : kind === 'plans' ? button('Start practice','start:' + index) : kind === 'lessons' && !item.archived ? button('Practise','practise:' + index) : kind === 'songs' ? button('Play','play-song:' + index) + button('Edit arrangements','edit:' + index,true) : kind === 'rhythms' ? button('Edit','edit:' + index) : ''}
                ${copyRhythms ? button('Copy','duplicate:' + index,true) : ''}
                <button class="alt overflow-trigger" type="button" aria-label="More actions for ${esc(item.name)}" aria-expanded="false" aria-haspopup="menu">⋮</button><div class="overflow-menu" role="menu" hidden>${button('View','view:' + index,true)} ${selecting || !['rhythms','songs'].includes(kind) ? button('Edit','edit:' + index,true) : ''} ${copyRhythms ? '' : button('Duplicate','duplicate:' + index,true)}
                ${kind !== 'plans' ? button(item.archived ? 'Restore' : 'Archive', 'archive:' + index,true) : ''}
                ${button('Export JSON','export:' + index,true)} ${button('Delete','delete:' + index,true)}</div></div>
            </article>`).join('')}</div><p class="muted" id="libraryEmpty" hidden>No matching resources.</p>
            ${kind !== 'plans' ? check('archived','Show archived',false) + ' ' + button('Export library','export-all',true) : ''}
            </section>`;
        const host = $('studioEditor');
        syncBack();
        mountOverflow(host);
        host.oninput = event => {
            if (selecting && event.target.dataset.resource !== undefined) ctx.selected = items[Number(event.target.dataset.resource)].id;
            const query = host.querySelector('[data-field="filter"]')?.value.toLowerCase() || '';
            const archived = host.querySelector('[data-field="archived"]')?.checked;
            items.forEach((item,i) => {
                const text = [item.name,item.category,typeNames[item.type],item.preamble,item.description,item.hand,item.metre,item.notation].join(' ').toLowerCase();
                host.querySelector('[data-list-item="' + i + '"]').hidden = (item.archived && !archived) || !text.includes(query);
            });
            $('libraryEmpty').hidden = Boolean(host.querySelector('[data-list-item]:not([hidden])'));
        };
        host.oninput({target:{dataset:{}}});
        host.onclick = event => {
            const action = event.target.closest('button[data-action]')?.dataset.action;
            if (!action) return;
            try {
                const [command,index] = action.split(':');
                const item = items[Number(index)];
                if (command === 'return') return returnResource(false);
                if (command === 'inherit') { ctx.apply(null); return returnResource(false); }
                if (command === 'use') return returnResource(true);
                if (command === 'new') { const item = newItem(kind); if (selecting) ctx.prepare?.(item); return openEditor(kind,item); }
                if (command === 'view') return viewItem(kind,item);
                if (command === 'delete') return deleteItem(kind,item);
                if (command === 'edit') return openEditor(kind,M.copy(item));
                if (command === 'duplicate') return openEditor(kind,{...M.copy(item),id:uid(),name:item.name + ' (copy)',archived:false});
                if (command === 'start') return startPlan(item);
                if (command === 'practise') return startLesson(item);
                if (command === 'play-song') return playSong(item);
                if (command === 'export') return exportContent(kind,[item]);
                if (command === 'export-all') return exportContent(kind,items);
                if (command === 'allowances') return openEditor('allowances',M.copy(current().allowances));
                if (command === 'archive') {
                    const next = M.copy(current());
                    M.get(next[kind],item.id).archived = !item.archived;
                    write(next);
                    listView(kind);
                }
            } catch (error) { msg(error); }
        };
    }

    function newItem(kind) {
        if (kind === 'techniques') return {id:uid(),name:'',category:'',description:'',instructions:'',purpose:'',applicability:'',reference:'',hint:'',lesson:current().lessons[0]?.id || '',hand:'RH',ticks:96,qualities:[''],inversions:[0],allowCustom:false,notes:[{offset:0,ticks:96,interval:0}],archived:false};
        if (kind === 'rhythms') return {id:uid(),name:'',description:'',hand:'RH',metre:'4/4',unit:'crotchet',
            notation:'(LMH) – – –',bars:1,accents:[],sizes:[3],archived:false};
        if (kind === 'plans') return {id:uid(),name:'',description:'',instructions:'',week:'',target:20,activities:[]};
        const item = {id:uid(),name:'',type:'structured',category:'',preamble:'',instructions:'',considerations:'',
            success:'',reference:'',key:'C',keys:['C'],metre:'4/4',beatUnit:'crotchet',tempo:60,targetTempo:0,
            count:1,octave:4,bassOctave:3,rh:'',lh:'',rhAllowed:[],lhAllowed:[],minutes:5,archived:false,variations:[]};
        item.variations = [newVariation(item)];
        item.stages = [{...M.stageDefaults(item),id:uid(),name:'Practise'}];
        if (kind === 'songs') {
            item.type = 'song';
            item.variations[0].name = 'Arrangement 1';
            delete item.stages;
        }
        return item;
    }

    function newEvent(item) {
        return {chord:M.parseChord(item.key),inversion:0,custom:null,octave:item.octave,ticks:M.metres[item.metre].bar,
            rh:'@block',lh:'@block',bassPart:{notes:[]},phase:'continue',carry:false,instructions:''};
    }

    const newPart = item => ({id:uid(),name:'Section',instructions:'',events:[newEvent(item)]});
    const newVariation = item => ({id:uid(),name:'Voicing variation',description:'',objective:'',considerations:'',
        tempo:0,rhAllowed:[],lhAllowed:[],sections:[newPart(item)]});

    const techniqueMetre = {beat:M.units.crotchet,bar:98304};
    const techniqueReferencePitch = M.parseNote('C4',true);
    const techniqueQualities = {
        '':'Major',m:'Minor',dim:'Diminished',aug:'Augmented','7':'Dominant 7th',
        add9:'Add 9',maj7:'Major 7th','9':'Dominant 9th',maj9:'Major 9th',
        m7:'Minor 7th',sus2:'Suspended 2nd',sus4:'Suspended 4th'
    };
    const techniqueInversions = ['Root position','1st inversion','2nd inversion','3rd inversion'];
    const techniqueFingers = [['','None'],...[1,2,3,4,5].map(finger => [finger,String(finger)])];

    function crotchetFraction(ticks) {
        const beat = techniqueMetre.beat;
        let divisor = beat;
        for (let remainder = ticks % beat; remainder;) {
            [divisor,remainder] = [remainder,divisor % remainder];
        }
        return divisor === beat ? String(ticks / beat) : (ticks / divisor) + '/' + (beat / divisor);
    }

    function techniqueLength(ticks) {
        const exact = unitPairs.find(([unit]) => M.units[unit] === ticks);
        const multiple = unitPairs.find(([unit]) => ticks % M.units[unit] === 0);
        return exact ? exact[0] : multiple ? (ticks / M.units[multiple[0]]) + ' ' + multiple[0] + 's' :
            crotchetFraction(ticks) + ' crotchet';
    }

    function readTechniqueLength(value) {
        const match = /^(?:(\d+)(?:\/(\d+))?\s+)?([a-z ]+?)s?$/i.exec(value.trim());
        const ticks = match && Number(match[1] ?? 1) * M.units[match[3].toLowerCase()] / Number(match[2] ?? 1);
        M.need(M.integer(ticks,1,techniqueMetre.bar),'Enter a note length such as semiquaver, 2 quavers or 1/3 crotchet.');
        return ticks;
    }

    function techniqueOnset(ticks) {
        const count = M.onsetLabel(ticks,techniqueMetre);
        return count.replace(/\+\d+t$/,() => ' + ' + crotchetFraction(ticks % techniqueMetre.beat));
    }

    function techniqueNoteName(interval) {
        const pitch = techniqueReferencePitch+interval;
        return M.pitchName(pitch,'C') + (Math.floor(pitch/12)-1);
    }

    const fingerOverrides = note => Object.entries(note.fingeringByRoot || {}).map(([root,finger]) => root+' '+finger).join(', ');

    function editTechnique(item) {
        return input('name','Name',item.name) + input('category','Category',item.category) +
            [['description','Description'],['instructions','Playing instructions'],['purpose','Purpose'],
                ['applicability','When to use it'],['reference','Reference']].map(([key,label])=>area(key,label,item[key] || '')).join('') +
            area('hint','Chart hint (optional)',item.hint || '') +
            sel('lesson','Example lesson',pairs(current().lessons),item.lesson) +
            sel('hand','Hand',[['RH','Right hand'],['LH','Left hand']],item.hand) +
            input('techniqueLength','Total length',techniqueLength(item.ticks)) +
            `<details class="technique-compatibility"><summary>Chords and inversions</summary>
                <fieldset id="techniqueQualities"><legend>Chord types</legend>
                    ${Object.keys(M.qualities).map(quality => check(quality,techniqueQualities[quality],item.qualities.includes(quality))).join('')}
                </fieldset>
                <fieldset id="techniqueInversions"><legend>Inversions</legend>
                    ${techniqueInversions.map((label,index) => check(index,label,item.inversions.includes(index))).join('')}
                </fieldset>
                ${check('allowCustom','Allow custom voicings',item.allowCustom)}
            </details>
            <h3>Notes to play</h3>
            <p class="muted">Use C4 as the example chord root. Piano Practice Studio moves the notes to fit the chord you use.
                Count starts as 1 e &amp; a, 2 e &amp; a. Notes with the same start play together.
                Enter lengths such as semiquaver or 2 quavers.</p>
            <div class="technique-notes">${item.notes.map((note,index) => `<fieldset data-technique-note>
                <legend>Note ${index+1}</legend>
                <div class="studio-grid">
                    ${input('onset','Starts at',techniqueOnset(note.offset))}
                    ${input('pitch','Note',techniqueNoteName(note.interval),'text','autocapitalize="off" spellcheck="false"')}
                    ${input('length','Length',techniqueLength(note.ticks))}
                    ${sel('finger','Finger (optional)',techniqueFingers,note.finger ?? '')}
                </div>
                <details ${fingerOverrides(note) ? 'open' : ''}><summary>Fingering by chord root</summary>
                    ${input('fingerOverrides','Root and finger, e.g. C 5, F♯ 4',fingerOverrides(note))}
                </details>
                ${button('Remove note','technique-note-remove:'+index,true)}
            </fieldset>`).join('')}</div>
            ${button('Add note','technique-note-add',true)}`;
    }

    function readTechnique(host,item,omit = -1) {
        take(host,item,['name','category','description','instructions','purpose','applicability','reference','hint','lesson','hand']);
        item.allowCustom = fieldReader(host.querySelector('.technique-compatibility'),'allowCustom');
        const checked = id => [...host.querySelectorAll('#'+id+' input:checked')].map(input => input.dataset.field);
        const ticks = readTechniqueLength(fieldReader(host,'techniqueLength'));
        const notes = [];
        for (const [index,row] of [...host.querySelectorAll('[data-technique-note]')].entries()) {
            if (index === omit) continue;
            try {
                const count = fieldReader(row,'onset').trim();
                const fraction = /^(\d+)\s*\+\s*(\d+)\/(\d+)$/.exec(count);
                const offset = fraction ? (Number(fraction[1])-1)*techniqueMetre.beat +
                    Number(fraction[2])*techniqueMetre.beat/Number(fraction[3]) :
                    timedNoteOnset(count,{start:0,end:ticks,metre:techniqueMetre,location:'the technique'});
                const length = readTechniqueLength(fieldReader(row,'length'));
                M.need(M.integer(offset,0,ticks-1) && offset+length <= ticks,'The note must fit within the total length.');
                const interval = M.parseNote(fieldReader(row,'pitch'),true)-techniqueReferencePitch;
                M.need(M.integer(interval,-96,96),'Choose a note within eight octaves of C4.');
                const finger = fieldReader(row,'finger');
                const overrides = fieldReader(row.querySelector('details'),'fingerOverrides').trim();
                const note = {...item.notes[index],offset,ticks:length,interval};
                if (finger) note.finger = Number(finger);
                else delete note.finger;
                if (overrides !== fingerOverrides(item.notes[index] || {})) {
                    if (overrides) note.fingeringByRoot = Object.fromEntries(overrides.split(',').map(entry => {
                        const match = /^\s*([A-G][#♯b♭]?)\s+([1-5])\s*$/i.exec(entry);
                        M.need(match,'Enter a chord root and finger, for example C 5, F♯ 4.');
                        return [M.parseNote(match[1]).name,Number(match[2])];
                    }));
                    else delete note.fingeringByRoot;
                }
                notes.push(note);
            } catch (error) {
                throw Error('Note '+(index+1)+' · '+error.message);
            }
        }
        item.ticks = ticks;
        item.notes = notes;
        const qualities = checked('techniqueQualities');
        const inversions = checked('techniqueInversions').map(Number);
        item.qualities = [...item.qualities.filter(quality => qualities.includes(quality)),...qualities.filter(quality => !item.qualities.includes(quality))];
        item.inversions = [...item.inversions.filter(inversion => inversions.includes(inversion)),...inversions.filter(inversion => !item.inversions.includes(inversion))];
    }

    const rhythmActions = [['play','Play'],['hold','Hold'],['rest','Rest']];
    const maxRhythmSlots = 512;
    const rhythmTokens = notation => notation.trim().split(/\s+/).filter(Boolean);

    function rhythmSlotFields(tokens, count, start = 0) {
        return Array.from({length:count-start},(_,offset) => {
            const index = start+offset;
            const token = tokens[index] ?? '.';
            const action = token === '.' ? 'rest' : /^[-–—]$/.test(token) ? 'hold' : 'play';
            return `<fieldset data-rhythm-slot><legend>Slot ${index+1}</legend>
                ${sel('slotAction','Action',rhythmActions,action)}
                <div data-play-notes ${action === 'play' ? '' : 'hidden'}>
                    ${input('slotNotes','Notes (blank plays all)',action === 'play' && token !== '*' ? token : '')}
                </div></fieldset>`;
        }).join('');
    }

    function editRhythms(item) {
        const tokens = rhythmTokens(item.notation);
        const count = item.slots ?? tokens.length;
        const gridCount = M.integer(count,1,maxRhythmSlots) ? count : tokens.length;
        return `<div class="studio-grid">${input('name','Name',item.name)}
            ${sel('hand','Hand',[['RH','Right hand'],['LH','Left hand']],item.hand,true)}
            ${sel('metre','Metre',metrePairs,item.metre)}
            ${sel('unit','Subdivision',unitPairs,item.unit)}
            ${input('slots','Number of slots',count,'number',`min="1" max="${maxRhythmSlots}"`)}
            ${input('accents','Accented events (numbers, optional)',item.accents.join(' '))}
            ${input('sizes','Compatible voicing sizes (blank for any)',item.sizes.join(' '))}
            </div>${area('description','Playing instructions',item.description)}
            ${area('hint','Chart hint (optional)',item.hint || '')}
            <div class="studio-grid" id="rhythmSlots">${rhythmSlotFields(tokens,Math.min(gridCount,maxRhythmSlots))}</div>
            ${check('holdToChordEnd','Let notes ring until the chord changes',item.holdToChordEnd)}
            <p class="muted">Use * for all notes or numbered positions such as (1+2), counting from the lowest note.
            L and H select the lowest and highest notes. M selects the middle note of a triad.
            ${item.hand === 'LH' ? 'Bass presets also accept B for bass, R for root, F for fifth, T for third and O for octave. (BO) plays both together.' : ''}
            Use N to roll through the voiced notes. N:low starts again at the lowest note and N:d3 starts on the third.
            Use d1 for the root or (d1+d5+d9) for several chord degrees.</p>
            ${input('previewChord','Preview chord','C')}
            ${button('Preview rhythm','preview',true)} <div id="studioPreview"></div>`;
    }

    function fieldReader(host, key, fallback='') {
        const field = host.querySelector(':scope > [data-field="' + key + '"], :scope > label > [data-field="' + key + '"], :scope > .studio-grid > label > [data-field="' + key + '"]');
        return field ? controlValue(field) : fallback;
    }

    function controlValue(field) {
        if (field.type === 'checkbox') return field.checked;
        if (field.multiple) return [...field.selectedOptions].map(option => option.value);
        if (field.type === 'number') return field.value === '' ? 0 : Number(field.value);
        return field.value;
    }

    function take(host, item, fields) {
        for (const field of fields) item[field] = fieldReader(host,field,item[field]);
    }

    function multi(field, title, items, selected) {
        return `<label>${esc(title)}<select data-field="${field}" multiple size="${Math.min(5,Math.max(2,items.length))}">
            ${items.map(item => `<option value="${esc(item.id)}" ${selected.includes(item.id) ? 'selected' : ''}>${esc(item.name)}${item.archived ? ' (archived)' : ''}</option>`).join('')}
            </select></label>`;
    }

    function optionsFor(item, hand) {
        return current().rhythms.filter(r => r.hand === hand.toUpperCase() && (r.metre === item.metre || r.id === 'lh-silence') &&
            (!r.archived || item[hand + 'Allowed'].includes(r.id)));
    }

    function rhythmAssociation(hand,title,target,scope) {
        const value = target[hand];
        return `<label>${esc(title)}<span class="row"><span>${esc(rhythm(value)?.name || 'Inherited / built-in')}</span>${button(value ? 'Change rhythm →' : 'Choose rhythm →','choose-rhythm:'+scope+':'+hand,true)}</span></label>`;
    }

    function lessonRhythmBinding(scope,hand) {
        const item = editor.item;
        const stage = scope.startsWith('stage-') ? item.stages[Number(scope.slice(6))] : null;
        const variation = stage ? M.effectiveVariation(item,stage) : item.variations[editor.variation];
        const part = variation?.sections[editor.part];
        const event = scope.startsWith('event-') ? part.events[Number(scope.slice(6))] : null;
        const target = event || stage;
        const allowedField = hand+'Allowed';
        const restricted = variation?.[allowedField]?.length ? variation[allowedField] : null;
        // Older scores can inherit a saved rhythm. Show it as the same choice
        // as an explicit assignment, while leaving the stored score intact.
        const inherited = event && (hand === 'rh' || !event.bassPart)
            ? M.defaultRhythm(item,variation,hand) : '';
        const value = target[hand] || (event ? inherited || '@block' : '');
        const fits = pattern => {
            if (pattern.hand !== hand.toUpperCase() || (pattern.metre !== item.metre && pattern.id !== 'lh-silence')) return false;
            if (!event) return true;
            try {
                const chord = cleanEvent(M.copy(event),item);
                M.compatible(pattern,hand.toUpperCase(),item.metre,M.eventNotes(chord,item,item.key),chord.chord.quality);
                return true;
            }
            catch { return false; }
        };
        const choices = current().rhythms.filter(pattern => pattern.id === value ||
            (!pattern.archived && fits(pattern)));
        const apply = id => {
            registerAssignedRhythm(item,hand,id,restricted);
            if (event && hand === 'lh' && !event.bassPart && !event.voicing?.lh && event.lhInversion === undefined && event.rawLHVoicing !== undefined) {
                event.bassPart = {followHand:true,...(event.lh ? {rhythm:event.lh} : {})};
            }
            target[hand] = id;
        };
        return {value,fits,choices,apply,block:Boolean(event)};
    }

    function lessonRhythmOptions(binding) {
        return options([binding.block ? ['@block','Play all voicing notes once'] : ['','Use chord rhythms'],
            ...pairs(binding.choices)],binding.value) +
            '<option data-browse-rhythm>Browse or copy rhythms…</option><option data-create-rhythm>Create new rhythm…</option>';
    }

    function lessonRhythmSelect(hand,title,scope) {
        return `<label>${esc(title)}<select data-lesson-rhythm="${scope}:${hand}">
            ${lessonRhythmOptions(lessonRhythmBinding(scope,hand))}</select></label>`;
    }

    function refreshLessonRhythmOptions(host = $('studioFields')) {
        for (const select of host.querySelectorAll('[data-lesson-rhythm]')) {
            select.innerHTML = lessonRhythmOptions(lessonRhythmBinding(...select.dataset.lessonRhythm.split(':')));
        }
    }

    function refreshRhythmPermissionList(hand,source) {
        const {item} = editor;
        const field = hand+'Allowed';
        const select = $('builderPractice')?.querySelector('select[data-field="'+field+'"]');
        if (!select || select === source) return;
        select.innerHTML = optionsFor(item,hand).map(pattern => `<option value="${esc(pattern.id)}"
            ${item[field].includes(pattern.id) ? 'selected' : ''}>${esc(pattern.name)}${pattern.archived ? ' (archived)' : ''}</option>`).join('');
    }

    function prepareLessonRhythm(metre,hand) {
        return rhythm => {
            rhythm.hand = hand.toUpperCase();
            rhythm.metre = metre;
            rhythm.unit = metre === '6/8' ? 'quaver' : 'crotchet';
            rhythm.notation = Array(M.metres[metre].bar / M.units[rhythm.unit]).fill('*').join(' ');
            rhythm.sizes = [];
        };
    }

    function createLessonRhythm(prepare,returnTo,compatible,apply) {
        const item = newItem('rhythms');
        prepare(item);
        contexts.push({kind:'rhythms',parent:editor,scroll:window.scrollY,applyOnSave:true,returnTo,compatible,apply});
        openEditor('rhythms',item);
        window.scrollTo(0,0);
    }

    function changeLessonRhythm(control) {
        const [scope,hand] = control.dataset.lessonRhythm.split(':');
        const binding = lessonRhythmBinding(scope,hand);
        const prepare = prepareLessonRhythm(editor.item.metre,hand);
        const selected = control.selectedOptions[0];
        if (selected?.hasAttribute('data-browse-rhythm')) {
            return selectResource('rhythms',binding.value,pattern => !pattern.archived && binding.fits(pattern),
                pattern => binding.apply(pattern?.id || (binding.block ? '@block' : '')),prepare,control.dataset.lessonRhythm);
        }
        if (selected?.hasAttribute('data-create-rhythm'))
            return createLessonRhythm(prepare,control.dataset.lessonRhythm,binding.fits,binding.apply);
        binding.apply(control.value);
        refreshLessonRhythmOptions();
        refreshRhythmPermissionList(hand);
        updateEstimate();
    }

    function openBassRhythms(control) {
        const {item,variation,part} = editor;
        const arrangement = item.variations[variation];
        const index = Number(control.closest('[data-event]').dataset.event);
        const event = arrangement.sections[part].events[index];
        try {
            const chord = cleanEvent({...M.copy(event),rawBassRhythm:'@block'},item);
            M.need(bassMode(chord) !== 'rest','Choose a bass voicing before browsing or creating a bass rhythm.');
            const {bassNotes,rootPc} = M.eventNotes(chord,item,item.key);
            const compatible = rhythm => {
                try {
                    M.compatible(rhythm,'LH',item.metre,{lh:bassNotes,rootPc,explicitLH:chord.bassPart.notes !== undefined},
                        chord.chord.quality);
                    return true;
                } catch { return false; }
            };
            const prepare = prepareLessonRhythm(item.metre,'lh');
            const returnTo = 'bass-'+index+':lh';
            const apply = id => {
                if (id !== '@inherit') registerAssignedRhythm(item,'lh',id,arrangement.lhAllowed);
                event.rawBassRhythm = id;
            };
            if (control.value === '@browse') return selectResource('rhythms',bassRhythmValue(event),
                rhythm => !rhythm.archived && compatible(rhythm),rhythm => apply(rhythm?.id ?? '@inherit'),
                prepare,returnTo,bassInheritance(item,bassRhythmValue(event)));
            return createLessonRhythm(prepare,returnTo,compatible,apply);
        } catch (error) {
            updateChordPreviews();
            msg(error);
        }
    }

    function songChoice(item) {
        const songs = current().songs.filter(song => !song.archived || song.id === item.songId);
        if (!songs.length) return '';
        const entries = item.songId ? pairs(songs) : [['','Standalone lesson'],...pairs(songs)];
        return `<label>Song <select id="lessonSong">${options(entries,item.songId || '')}</select></label>`;
    }

    function assistanceControl(item) {
        return sel('assistanceDefault','Initial practice display',[
            ['', 'Use device preferences'],['playalong','Hide detailed guidance'],
            ['no-hints','Hide chart hints'],['chart','Chord chart only, with hints hidden']
        ],item.assistanceDefault || '');
    }

    function practiceRhythmChoices(item) {
        return `<details id="practiceRhythmChoices" ${editor.practiceRhythmsOpen ? 'open' : ''}>
            <summary>Practice rhythm choices</summary>
            <p class="muted">Choose the rhythms offered during practice. Rhythms assigned in the music are included automatically.</p>
            <div class="studio-grid">${hands.map(hand => `<div>
                ${multi(hand+'Allowed',hand === 'lh' ? 'Left-hand rhythms' : 'Right-hand rhythms',optionsFor(item,hand),item[hand+'Allowed'])}
                ${button(hand === 'lh' ? 'Add left-hand rhythm…' : 'Add right-hand rhythm…','permit-rhythm:'+hand,true)}
            </div>`).join('')}</div>
        </details>`;
    }

    function linkedLessonForm(item) {
        return `<div class="studio-grid">${input('name','Lesson name',item.name)}${songChoice(item)}</div>
            ${descriptionFields.map(([key,title]) => ['category','reference'].includes(key) ? input(key,title,item[key]) : area(key,title,item[key])).join('')}
            <button type="button" class="alt" data-action="open-lesson-song">Edit song arrangements…</button>
            ${assistanceControl(item)}
            <h3>Practice stages</h3><p id="studioEstimate">${esc(estimated(() =>
                M.estimate(item.stages.map(stage => ({stage,lesson:item,rhythms:current().rhythms})),current().allowances)))}</p>
            <div id="builderPractice">${stageList(item,item.stages)}${button('Add practice stage','add-stage')}
                <div id="studioPreview"></div></div>`;
    }

    const arrangementNameOrder = new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});

    function sortedArrangements(item) {
        return [...item.variations].sort((a,b) => arrangementNameOrder.compare(a.name,b.name));
    }

    function songStages(state,songId) {
        const linked = state.lessons.filter(lesson => lesson.songId === songId);
        const ids = new Set(linked.map(lesson => lesson.id));
        return [...linked.flatMap(lesson => lesson.stages),...state.plans.flatMap(plan =>
            plan.activities.filter(activity => ids.has(activity.lesson)).flatMap(activity => activity.stages))];
    }

    function hasArrangementRange(stage) {
        return Boolean(stage.section || stage.firstChord || stage.lastChord);
    }

    function arrangementOptions(item) {
        return options(sortedArrangements(item).map(choice => [item.variations.indexOf(choice),choice.name]),editor.variation);
    }

    function selectBuilderStage(item, stage) {
        editor.stageId = stage?.id;
        if (!stage || item.type === 'unstructured') return;
        const variation = M.effectiveVariation(item,stage);
        editor.variation = Math.max(0,item.variations.indexOf(variation));
        editor.part = Math.max(0,variation.sections.findIndex(part => part.id === stage.section));
        editor.chartBar = barForSection(variation,editor.part,item);
        editor.demoRange = editor.layoutDraft = undefined;
        editor.wholeArrangement = false;
        editor.previewKey = stage.key;
    }

    function lessonForm(item) {
        if (item.songId) return linkedLessonForm(item);
        const song = editor.resourceKind === 'songs';
        const variation = item.variations[editor.variation];
        const part = variation?.sections[editor.part];
        const estimate = estimated(() => {
            const lesson = cleanLesson(item);
            return M.estimate(lesson.stages.map(stage => ({stage,lesson,rhythms:current().rhythms})),current().allowances);
        });
        const tab = editor.area || 'music';
        return `<div class="studio-grid">
            ${input('name',song ? 'Song title' : 'Lesson name',item.name)}
            ${!song && !M.get(current().lessons,item.id) ? songChoice(item) : ''}
            ${song && item.type !== 'unstructured' ? `<div class="builder-arrangement">
                ${variation ? `<label>Arrangement <select id="builderArrangement">${arrangementOptions(item)}</select></label>` : ''}
                <div class="row" role="group" aria-label="Arrangement actions">
                    <button type="button" class="alt" data-action="add-variation" aria-label="Add arrangement">Add</button>
                    ${variation ? `<button type="button" class="alt" data-action="default-arrangement"
                            ${M.effectiveVariation(item,{}) === variation ? 'disabled' : ''}>${M.effectiveVariation(item,{}) === variation ?
                                'Default arrangement' : 'Set as default'}</button>
                        <button type="button" class="alt" data-action="copy-variation" aria-label="Duplicate arrangement">Duplicate</button>
                        <button type="button" class="alt" data-action="remove-variation" aria-label="Delete arrangement"
                            ${item.variations.length < 2 ? 'disabled' : ''}>Delete</button>` : ''}
                </div>
            </div>` : ''}
            ${!song && item.type !== 'unstructured' ? `<div class="builder-arrangement">
                <label>Stage <select id="builderStage">${options(pairs(item.stages),editor.stageId)}</select></label>
                ${button('Add stage with new music','add-stage-music',true)}
            </div>` : ''}
            </div>
            <div class="builder-tabs" role="tablist" aria-label="${song ? 'Arrangement editor' : 'Lesson builder'}">
                ${(song ? ['Music','Presentation'] : ['Music','Presentation','Practice']).map(name => {
                    const area = name.toLowerCase();
                    return `<button type="button" role="tab" id="builder-tab-${area}" data-action="builder-area:${area}"
                        aria-controls="builder-panel" aria-selected="${tab === area}" tabindex="${tab === area ? 0 : -1}">${name}</button>`;
                }).join('')}
            </div>
            <div id="builder-panel" role="tabpanel" aria-labelledby="builder-tab-${tab}" tabindex="0">
            <details id="lessonSettings" ${item.type === 'unstructured' ? 'open' : ''} ${tab !== 'music' ? 'hidden' : ''}><summary>${song ? 'Song settings' : 'Lesson settings'}</summary>
            ${song ? '' : `<div class="studio-grid">${sel('type','Lesson type',Object.entries(typeNames),item.type,true)}</div>`}
            ${(song ? [['description','Description'],['category','Category'],['reference','Reference']] : descriptionFields).map(([key,title]) => ['category','reference'].includes(key) ? input(key,title,item[key]) : area(key,title,item[key])).join('')}
            ${item.type === 'unstructured' ? input('minutes','Default time (minutes)',item.minutes,'number','min="0" step="any"') :
            `<h3>Musical settings</h3><div class="studio-grid">
            ${input('key','Default key',item.key)}${input('keys','Permitted keys (e.g. C G Bb)',item.keys.join(' '))}
            ${sel('metre','Metre',metrePairs,item.metre,true)}${sel('beatUnit','Tempo beat unit',unitPairs,item.beatUnit,true)}
            ${input('tempo','Default tempo (BPM)',item.tempo,'number','min="30" max="240"')}
            ${input('targetTempo','Target tempo (optional)',item.targetTempo || '','number','min="30" max="240"')}
            ${sel('count','Count-in bars',[[0,0],[1,1],[2,2]],item.count)}
            ${input('octave','Default right-hand octave',item.octave,'number','min="0" max="8"')}
            ${input('bassOctave','Left-hand root octave',item.bassOctave,'number','min="0" max="6"')}
            </div>
            ${song ? practiceRhythmChoices(item) : ''}
            </details>${!song && item.type === 'structured' && tab === 'music' && M.get(current().lessons,item.id) ?
                button('Move music to Song library','split-lesson-song',true) : ''}`}
            ${item.type === 'unstructured' ? '</details>' : ''}
            ${item.type !== 'unstructured' && variation && tab !== 'practice' ? variationForm(item,variation,part) : ''}
            ${song ? '' : `<div id="builderPractice" ${tab === 'practice' ? '' : 'hidden'}>
            ${item.type !== 'unstructured' ? practiceRhythmChoices(item) : ''}
            <h3>Default practice stages</h3><p id="studioEstimate">${esc(estimate)}</p>
            ${stageList(item,item.stages)}
            ${button('Add practice stage','add-stage')}
            <div id="studioPreview"></div></div>`}
            </div>`;
    }

    function variationForm(item, variation, part) {
        const presentation = editor.area === 'presentation';
        return `<article id="variationForm">
            ${presentation ? '' : arrangementSettings(variation,editor.resourceKind === 'songs')}
            <div id="builderSectionControls">${builderSectionControls(variation,part,presentation)}</div>
            <div id="editorChart">
                ${variation.sections.length > 1 ? `<label class="studio-check"><input type="checkbox" id="builderWholeArrangement"
                    ${editor.wholeArrangement ? 'checked' : ''}> ${editor.resourceKind === 'songs' ? 'Whole arrangement' : 'Whole stage'}</label>` : ''}
                <div id="editorChartBody"><div class="chart-lines chart-lines--interactive"></div></div>
                <p id="builderChartError" role="alert"></p>
            </div>
            <div ${presentation ? '' : 'hidden'}>
                ${editor.resourceKind === 'songs' ? '' : assistanceControl(item)}
                <details><summary>Advanced chart markings</summary>
                <div class="studio-grid" id="chartLayout">
                    ${input('breaks','Start a new line before bars',editor.layoutDraft?.breaks ?? variation.chart?.breaks?.join(' '))}
                    ${input('repeatStarts','Repeat signs at the start of bars',editor.layoutDraft?.repeatStarts ?? variation.chart?.repeatStarts?.join(' '))}
                    ${input('repeatEnds','Repeat signs after bars',editor.layoutDraft?.repeatEnds ?? variation.chart?.repeatEnds?.join(' '))}
                    ${input('endings','Ending starts (bar:ending)',editor.layoutDraft?.endings ??
                        variation.chart?.endings?.map(ending => ending.bar + ':' + ending.number).join(' '))}
                </div>
                </details>
            </div>
            ${!presentation && part ? `<details id="builderBarDetails" ${editor.barExpanded === false ? '' : 'open'}>
                <summary id="builderBarHeading">Bar ${(editor.chartBar || 0)+1}</summary>
                ${builderTransport()}
                <div id="builderBarPanes">
                    <section id="builderGuidePane" aria-label="How to play this bar">
                        <div id="builderGuidance"><div class="chart-guidance"></div></div>
                    </section>
                    ${partForm(item,part)}
                </div>
            </details>` : ''}
        </article>`;
    }

    function builderSectionControls(variation,part,presentation = false) {
        const sections = variation.sections.map((section,i) => [i,section.name]);
        if (!presentation) sections.push(['@new','Create new section']);
        return `<label>Section <select id="builderSection">${options(sections,editor.part)}</select></label>
            ${!presentation && sections.length > 2 ? `<div class="row" aria-label="Section order">
                ${editor.part > 0 ? button('Move section earlier','part-up',true) : ''}
                ${editor.part + 1 < variation.sections.length ? button('Move section later','part-down',true) : ''}
            </div>` : ''}
            ${!presentation && part ? sectionSettings(variation,part) : ''}`;
    }

    function arrangementSettings(variation,song) {
        return `<details><summary>${song ? 'Arrangement settings' : 'Stage music settings'}</summary>
            ${song ? input('name','Arrangement name',variation.name) : ''}
            ${area('description','Description',variation.description)}
            ${area('objective','Learning objective',variation.objective)}
            ${area('considerations','Technical considerations',variation.considerations)}
            ${input('tempo','Recommended BPM (optional)',variation.tempo || '','number','min="30" max="240"')}
        </details>`;
    }

    function sectionSettings(variation,part) {
        return `<details id="sectionSettings"><summary>Section settings</summary>
            <p id="sectionDurationSummary" class="muted"></p>
            ${input('name','Section name',part.name)}${area('instructions','Section instructions',part.instructions)}
            ${variation.sections.length > 1 ? button('Remove section','remove-part',true) : ''}
        </details>`;
    }

    function figureBase(event,item,hand) {
        const octave = hand === 'RH' ? event.octave : event.bassOctave ?? item.bassOctave;
        return (octave+1)*12 + M.parseNote(event.chord.root).chromatic;
    }

    function harmonyDraft(event,item) {
        return event.rawHarmonyChanges ||= (event.harmonyChanges || []).map(change => ({
            amount:change.offset/M.units[item.beatUnit],unit:'beats',
            symbol:change.chord.root+change.chord.quality+(change.bass ? '/'+change.bass : ''),original:change
        }));
    }

    function timedNoteOnset(text,{start,end,metre,withBar,allowOtherBar = false,location = 'this chord'}) {
        const match = /^(?:(\d+):\s*)?(\d+)\s*(e|&|a|la|li|\+\d+t)?$/i.exec(text);
        M.need(match && (!withBar || match[1]),withBar ?
            'Enter the chart bar, beat and subdivision, for example 2:1e.' :
            'Enter the beat and subdivision, for example 4e or 4&.');
        const bar = match[1] === undefined ? Math.floor(start/metre.bar)+1 : Number(match[1]);
        const beat = Number(match[2]);
        const subdivision = (match[3] || '').toLowerCase();
        const ticks = subdivision.startsWith('+') ? Number(subdivision.slice(1,-1)) :
            M.onsetFractions.get(subdivision)*metre.beat;
        M.need(bar >= 1 && beat >= 1 && beat <= metre.bar/metre.beat && ticks < metre.beat,
            'Choose a beat and subdivision within the chart bar.');
        const tick = (bar-1)*metre.bar + (beat-1)*metre.beat + ticks;
        M.need(allowOtherBar || (tick >= start && tick < end),'The onset must fall within '+location+'.');
        return tick-start;
    }

    function draftSectionTicks(section,item) {
        return M.sectionTicks(section,event => draftDuration(event,item).ticks);
    }

    function sectionStartTick(sections,index,item) {
        return sections.slice(0,index).reduce((sum,section) => sum+draftSectionTicks(section,item),0);
    }

    function fillEditor() {
        return `<div id="barFillEditor">
            <div class="studio-grid">
                <label>Starts at<input id="fillStart" placeholder="e.g. 4 or 2:4&amp;"></label>
                <label>Action<select id="fillMode"><option value="add">Add</option><option value="replace">Replace</option></select></label>
                <label>Hand<select id="fillHand"><option value="RH">Right hand</option><option value="LH">Left hand</option></select></label>
                <label>Subdivision<select id="fillUnit">${options(unitPairs,'semiquaver')}</select></label>
                <label>Number of positions<input id="fillCount" type="number" min="1" max="64" step="1" value="4"></label>
            </div>
            <p class="muted">Use spaces or parentheses for notes played together, e.g. F3 A3 or (F3A3). Leave a position blank for a rest, or enter – to hold the preceding notes.</p>
            <div id="fillSlots" class="studio-grid"></div>
            ${button('Add phrase','apply-bar-fill',true)}
            <p id="fillIssue" role="status" class="chart-review"></p>
        </div>`;
    }

    function fillPositions(values = [...$('fillSlots').querySelectorAll('input')].map(field => field.value)) {
        const count = Number($('fillCount').value);
        if (!M.integer(count,1,64)) return;
        $('fillSlots').innerHTML = Array.from({length:count},(_,index) =>
            `<label>Position ${index+1}<input value="${esc(values[index] || '')}" placeholder="e.g. F3 A3" autocapitalize="off" autocorrect="off" spellcheck="false"></label>`).join('');
    }

    function openBarFill(index) {
        const {item,variation,part,chartBar = 0} = editor;
        const sections = item.variations[variation].sections;
        const fill = sections[part].customPhrases?.[index];
        const metre = M.metres[item.metre];
        const timeline = editorTimeline();
        const sectionStart = timeline.sections[part].start;
        const chordEnd = timeline.events.findLast(event => event.section === part)?.end ?? sectionStart;
        const onset = chordEnd >= chartBar*metre.bar && chordEnd < (chartBar+1)*metre.bar ? chordEnd : chartBar*metre.bar;
        const tick = fill ? sectionStart+fill.offset : Math.max(sectionStart,onset);
        $('fillStart').value = M.onsetLabel(tick,metre,Math.floor(tick/metre.bar) !== chartBar);
        $('fillHand').value = fill?.hand || 'RH';
        $('fillMode').value = fill?.mode || 'add';
        $('fillUnit').value = fill?.unit || 'semiquaver';
        $('fillCount').value = fill?.slots.length || 4;
        $('fillSlots').dataset.editing = fill ? index : '';
        $('barFillEditor').querySelector('[data-action="apply-bar-fill"]').hidden = Boolean(fill);
        $('fillIssue').textContent = '';
        fillPositions(fill?.slots.map(notes => notes === 'hold' ? '–' : notes.map(pitch => typeof pitch === 'string' ? pitch :
            M.pitchName(pitch,item.key)+(Math.floor(pitch/12)-1)).join(' ')) || []);
    }

    function parseFillPosition(value) {
        const text = value.trim();
        if (/^[-–—]$/.test(text)) return 'hold';
        if (!text.startsWith('(')) return text.split(/\s+/).filter(Boolean);
        const group = /^\(([^()]+)\)$/.exec(text);
        const compact = group?.[1].replace(/\s+/g,'');
        const notes = compact?.match(/[A-Ga-g][#♯b♭]?-?\d+/g);
        M.need(notes?.length && notes.join('') === compact,'Enter bracketed notes with octaves, e.g. (F3A3).');
        return notes;
    }

    function applyBarFill() {
        const {item,variation,part,chartBar = 0} = editor;
        const sections = item.variations[variation].sections;
        const section = sections[part];
        const metre = M.metres[item.metre];
        const barStart = chartBar*metre.bar;
        const sectionStart = sectionStartTick(sections,part,item);
        const input = $('fillStart').value.trim();
        const tick = barStart+timedNoteOnset(input,{start:barStart,end:barStart+metre.bar,metre,withBar:false,allowOtherBar:true});
        const count = Number($('fillCount').value);
        const fields = [...$('fillSlots').querySelectorAll('input')];
        M.need(M.integer(count,1,64) && fields.length === count,'Choose 1–64 positions.');
        const fill = {offset:tick-sectionStart,hand:$('fillHand').value,unit:$('fillUnit').value,
            slots:fields.map(field => parseFillPosition(field.value)),
            ...($('fillMode').value === 'replace' ? {mode:'replace'} : {})};
        M.need(fill.slots.some(notes => Array.isArray(notes) && notes.length), 'Enter a note in at least one position.');
        M.need(!sections[part+1] || tick < sectionStart+draftSectionTicks(section,item),'Choose a start within this section.');
        for (const key of item.keys) {
            const shift = M.transpose(item,key);
            M.fillHits({customPhrases:[fill]},shift,metre);
        }
        const fills = [...(section.customPhrases || [])];
        const index = $('fillSlots').dataset.editing;
        if (index === '') fills.push(fill);
        else fills[Number(index)] = fill;
        const timeline = editorTimeline();
        const sectionEnd = sectionStart+Math.max(
            timeline.events.findLast(event => event.section === part)?.end-sectionStart || 0,
            M.sectionTicks({events:[],customPhrases:fills}));
        const next = timeline.sections[part+1];
        const total = timeline.sections.at(-1).end-(next?.start ?? timeline.sections[part].end)+sectionEnd;
        M.need(total <= metre.bar*256,'Keep the arrangement within 256 bars.');
        $('fillIssue').textContent = '';
        if (index !== '' && JSON.stringify(fill) === JSON.stringify(section.customPhrases[Number(index)])) return;
        section.customPhrases = fills;
        editor.chartBar = Math.floor(tick/metre.bar);
        if (editor.chartBar !== chartBar) $('fillStart').value = M.onsetLabel(tick%metre.bar,metre);
        updateEstimate();
        if (index === '') showExistingFill(fills.length-1);
    }

    function updateBarFill() {
        try { applyBarFill(); }
        catch (error) { $('fillIssue').textContent = error.message; }
    }

    function showExistingFill(index) {
        const row = $('barFills').querySelector('[data-existing-fill="'+index+'"]');
        const form = $('barFillEditor');
        for (const other of $('barFills').querySelectorAll('[data-existing-fill][open]')) {
            if (other !== row) other.open = false;
        }
        row.open = true;
        if (form.parentElement !== row) {
            row.insertBefore(form,row.lastElementChild);
            openBarFill(index);
        }
        $('barAddChord').open = false;
    }

    function resetFillForm() {
        const form = $('barFillEditor');
        const holder = $('barAddChord').querySelector('[data-bar-add-fill]');
        if (form.parentElement !== holder) holder.append(form);
        if (editor.barAddKind === 'phrase' && editor.phraseEntryMethod !== 'precise') openBarFill();
    }

    function timedNoteContext(index) {
        const {item,variation,part} = editor;
        const sections = item.variations[variation].sections;
        const events = sections[part].events;
        const event = events[index];
        const start = editorTimeline(true).events.filter(span => span.section === part)[index].start;
        const end = start+draftDuration(event,item).ticks;
        const metre = M.metres[item.metre];
        const arrangementRemaining = sectionStartTick(sections,sections.length,item)-start;
        return {event,start,end,metre,arrangementRemaining,withBar:Math.floor(start/metre.bar) !== Math.floor((end-1)/metre.bar)};
    }

    function barPedalRows() {
        const {item,variation,chartBar = 0} = editor;
        const {metre,sections} = editorTimeline();
        const barStart = chartBar*metre.bar;
        const barEnd = barStart+metre.bar;
        return sections.filter(({start,end}) => start < barEnd && end > barStart)
            .map(span => ({...span,part:item.variations[variation].sections[span.section],barStart,barEnd,metre}));
    }

    function selectedBarPedal() {
        return barPedalRows().flatMap(({part,section,start,barStart,barEnd,metre}) =>
            (part.pedalActions || []).map((entry,row) =>
                ({entry,row,section,tick:start+entry.offset,barStart,barEnd,metre})))
            .filter(({tick,barStart,barEnd}) => tick >= barStart && tick < barEnd)
            .sort((a,b) => a.tick-b.tick);
    }

    function paintSelectedPedal() {
        const guide = $('builderGuidance');
        if (!guide || !$('barPedalRows')) return;
        const entries = selectedBarPedal();
        const selected = entries.findIndex(({entry}) => entry === editor.selectedPedal);
        for (const cue of guide.querySelectorAll('[data-pedal-cue]'))
            cue.classList.toggle('is-selected',Number(cue.dataset.pedalCue) === selected);
        for (const control of $('barPedalRows').querySelectorAll('[data-pedal-select]')) {
            const {pedalSection,pedalRow} = control.closest('[data-pedal-row]').dataset;
            const row = entries.find(entry => entry.section === Number(pedalSection) && entry.row === Number(pedalRow));
            control.setAttribute('aria-pressed',String(Boolean(row && row.entry === editor.selectedPedal)));
            if (row) {
                const label = M.onsetLabel(row.tick,row.metre) + ' · Pedal ' + row.entry.action;
                if (control.textContent !== label) control.textContent = label;
            }
        }
    }

    function refreshBarPedal() {
        const host = $('barPedalRows');
        if (!host) return;
        const selected = editor.selectedPedal;
        host.innerHTML = selectedBarPedal().map(({entry,row,section,tick,metre}) =>
            `<details class="builder-music-item" data-pedal-row="${row}" data-pedal-section="${section}"
                ${entry === selected ? 'open' : ''}>
                <summary data-pedal-select>${esc(M.onsetLabel(tick,metre))} · Pedal ${entry.action}</summary>
                <div class="studio-grid pedal-fields">
                    <label>Onset <input data-pedal-field="onset" autocomplete="off"
                        value="${esc(entry.onset ?? M.onsetLabel(tick,metre))}"></label>
                    <label>Action <select data-pedal-field="action">
                        ${options([['down','Down'],['up','Up']],entry.action)}</select></label>
                </div>
                ${button('Remove pedal action','pedal-remove:'+section+':'+row,true)}
            </details>`).join('');
        paintSelectedPedal();
    }

    function selectBarPedal(row) {
        const part = editor.item.variations[editor.variation].sections[Number(row.dataset.pedalSection)];
        editor.selectedPedal = part.pedalActions[Number(row.dataset.pedalRow)];
        for (const other of $('barPedalRows').querySelectorAll('[data-pedal-row][open]'))
            if (other !== row) other.open = false;
        paintSelectedPedal();
    }

    function editPedalControl(control,commit = true) {
        const row = control.closest('[data-pedal-row]');
        selectBarPedal(row);
        const sections = barPedalRows();
        const source = sections.find(section => section.section === Number(row.dataset.pedalSection));
        const entry = source.part.pedalActions[Number(row.dataset.pedalRow)];
        if (control.dataset.pedalField === 'action') entry.action = control.value;
        else {
            try {
                const {barStart:start,barEnd:end,metre} = source;
                const tick = start + timedNoteOnset(control.value.trim(),{start,end,metre,withBar:false});
                const target = sections.find(section => section.start <= tick && tick < section.end);
                M.need(target,'Choose a position in this bar.');
                const offset = tick-target.start;
                if (!commit && target === source && entry.offset === offset && entry.onset === undefined) return;
                if (target !== source && !commit) return;
                entry.offset = offset;
                delete entry.onset;
                if (target !== source) {
                    source.part.pedalActions.splice(Number(row.dataset.pedalRow),1);
                    (target.part.pedalActions ||= []).push(entry);
                    refreshBarPedal();
                } else if (commit) {
                    const shown = [...$('barPedalRows').querySelectorAll('[data-pedal-row]')];
                    if (selectedBarPedal().some(({section,row},i) => {
                        const fields = shown[i]?.dataset;
                        return fields?.pedalSection !== String(section) || fields?.pedalRow !== String(row);
                    })) refreshBarPedal();
                }
            } catch {
                if (entry.onset === control.value) return;
                entry.onset = control.value;
            }
        }
        updateEstimate();
    }

    function migrateLessonPedal(item) {
        for (const variation of item.variations || []) {
            for (const part of variation.sections) {
                if (!part.events.some(event => event.pedalActions?.length)) continue;
                part.pedalActions = M.sectionPedalActions(part);
                for (const event of part.events) delete event.pedalActions;
            }
        }
    }

    function figurePitches(event,item,figure) {
        const base = figureBase(event,item,figure.hand);
        const pitches = figure.notes.map(interval => base+interval);
        const labels = M.figureNoteLabels(figure,pitches);
        return pitches.map((note,i) => labels?.[i] ??
            M.pitchName(note,item.key)+(Math.floor(note/12)-1)).join(' ');
    }

    function pendingTimedNotes(event) {
        editor.pendingTimedNotes ||= new WeakMap();
        let pending = editor.pendingTimedNotes.get(event);
        if (!pending) {
            pending = new Map();
            editor.pendingTimedNotes.set(event,pending);
        }
        return pending;
    }

    function requireCompleteTimedNotes() {
        if (!editor.pendingTimedNotes || editor.item.type === 'unstructured') return;
        const unfinished = editor.item.variations.some(variation => variation.sections.some(section =>
            section.events.some(event => editor.pendingTimedNotes.get(event)?.size)));
        M.need(!unfinished,'Complete or remove the unfinished timed notes before continuing.');
    }

    function timedNoteRow(index,key,values,error = '') {
        const identifier = key === 'new' ? 'New timed note' : 'Timed note '+(Number(key)+1);
        const select = (field,title,choices) => `<label>${title}<select data-note-field="${field}">
            ${options(choices,values[field])}</select></label>`;
        const field = (name,title,attributes = '') => `<label>${title}<input data-note-field="${name}"
            value="${esc(values[name])}" ${attributes}></label>`;
        return `<div class="timed-note-row" data-timed-note="${key}" role="group" aria-label="${identifier}">
            ${select('hand','Hand',[['LH','LH'],['RH','RH']])}
            ${field('onset','Onset','autocomplete="off"')}
            ${field('length','Length','inputmode="decimal"')}
            ${field('notes','Notes','autocomplete="off" autocapitalize="characters"')}
            ${select('mode','Action',[['add','Add'],['replace','Replace']])}
            <div class="row">
                <button type="button" class="alt" data-action="copy-music:notes:${index}:${key}" ${key === 'new' ? 'hidden' : ''}>Copy timed note</button>
                <button type="button" class="alt" data-action="fill-remove:${index}:${key}" aria-label="Remove ${identifier.toLowerCase()}">Remove</button>
            </div>
            <p data-timed-note-error class="chart-review" role="status" ${error ? '' : 'hidden'}>${esc(error)}</p>
        </div>`;
    }

    function refreshTimedNoteEditor(index) {
        const host = figureForm(index);
        if (!host) return;
        const {item} = editor;
        let timing, authored;
        try {
            timing = timedNoteContext(index);
            authored = cleanEvent(M.copy(timing.event),item);
        } catch (error) {
            host.querySelector('[data-timed-note-status]').textContent = error.message;
            host.querySelector('[data-action^="fill-add:"]').disabled = true;
            return;
        }
        host.querySelector('[data-timed-note-status]').textContent = '';
        const figures = authored.customPhrases || [];
        const pending = pendingTimedNotes(timing.event);
        host.querySelector('[data-timed-note-help]').textContent = 'Beat and subdivision, e.g. 4e or 4&.' +
            (timing.withBar ? ' Include the chart bar, e.g. 2:1e.' : '') +
            ' A position off the subdivision grid uses an exact tick offset, e.g. 1+5t. Length is in tempo beats.';
        host.querySelector('[data-timed-note-rows]').innerHTML = figures.map((figure,i) => {
            const draft = pending.get(i);
            return timedNoteRow(index,i,draft?.values ?? {
                hand:figure.hand, mode:figure.mode,
                onset:M.onsetLabel(timing.start+figure.offset,timing.metre,timing.withBar),
                length:figure.ticks/M.units[item.beatUnit], notes:figurePitches(authored,item,figure)
            },draft?.error);
        }).join('') + (pending.has('new') ? timedNoteRow(index,'new',pending.get('new').values,pending.get('new').error) : '');
        updateTimedNoteActions(host,authored,timing);
    }

    function updateTimedNoteActions(host,authored,timing) {
        const pending = pendingTimedNotes(timing.event);
        const hasFigures = Boolean(authored.customPhrases?.length);
        host.querySelector('[data-timed-note-empty]').hidden = hasFigures || pending.has('new');
        host.querySelector('[data-timed-note-help]').hidden = !hasFigures && !pending.has('new');
        host.querySelector('[data-action^="fill-add:"]').disabled = pending.has('new');
    }

    function fillControls(index) {
        return `<details data-fill-editor data-phrase-event="${index}" hidden><summary>Precise timing</summary>
            <p data-timed-note-status class="chart-review" role="status"></p>
            <p data-timed-note-help class="muted" hidden></p>
            <p data-timed-note-empty>No timed notes yet</p>
            <div data-timed-note-rows></div>
            ${button('Add note','fill-add:'+index,true)}
            ${pasteMusicButton('notes',index,'Paste timed note')}
        </details>`;
    }

    function figureForm(index) {
        return $('partForm')?.querySelector('[data-phrase-event="'+index+'"]');
    }

    function openPrecisePhrase(index) {
        const form = figureForm(index);
        for (const other of $('barPrecisePhrases').querySelectorAll('[data-phrase-event]')) {
            other.hidden = other !== form;
            other.open = other === form;
        }
        refreshTimedNoteEditor(index);
        return form;
    }

    function refreshTimedNotes() {
        $('partForm')?.querySelectorAll('[data-fill-editor][open]').forEach(host =>
            refreshTimedNoteEditor(Number(host.dataset.phraseEvent)));
    }

    function addTimedNote(index) {
        const {event} = timedNoteContext(index);
        cleanEvent(M.copy(event),editor.item);
        pendingTimedNotes(event).set('new',{values:{hand:'RH',onset:'',length:'',notes:'',mode:'add'}});
        refreshTimedNoteEditor(index);
        figureForm(index).querySelector('[data-timed-note="new"] [data-note-field="onset"]').focus();
        updateEstimate();
    }

    function changeTimedNote(control) {
        const row = control.closest('[data-timed-note]');
        const host = row.closest('[data-fill-editor]');
        const index = Number(host.dataset.phraseEvent);
        const key = row.dataset.timedNote === 'new' ? 'new' : Number(row.dataset.timedNote);
        const event = editor.item.variations[editor.variation].sections[editor.part].events[index];
        const pending = pendingTimedNotes(event);
        const values = Object.fromEntries([...row.querySelectorAll('[data-note-field]')].map(field =>
            [field.dataset.noteField,field.value.trim()]));
        const issue = row.querySelector('[data-timed-note-error]');
        try {
            const item = editor.item;
            const timing = timedNoteContext(index);
            const draft = cleanEvent(M.copy(event),item);
            const figures = draft.customPhrases ||= [];
            const offset = timedNoteOnset(values.onset,timing);
            M.need(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(values.length),'Enter a length in tempo beats.');
            const ticks = M.durationTicks(Number(values.length),'beats',item);
            const base = figureBase(draft,item,values.hand);
            const spellings = values.notes.split(/\s+/).filter(Boolean);
            const notes = spellings.map(note => M.parseNote(note,true)-base);
            M.need(notes.length,'Enter at least one note, for example A3 F4.');
            const figureIndex = key === 'new' ? figures.length : key;
            const previous = key === 'new' ? {id:uid()} : figures[key];
            const figure = {...previous,hand:values.hand,mode:values.mode,offset,ticks,notes};
            if (key === 'new' || control.dataset.noteField === 'notes') figure.noteSpellings = spellings;
            figures[figureIndex] = figure;
            M.resolveFigures(draft,M.eventNotes(draft,item,item.key),timing.arrangementRemaining);
            event.customPhrases = figures;
            pending.delete(key);
            row.dataset.timedNote = figureIndex;
            row.setAttribute('aria-label','Timed note '+(figureIndex+1));
            const copy = row.querySelector('[data-action^="copy-music:"]');
            copy.dataset.action = 'copy-music:notes:'+index+':'+figureIndex;
            copy.hidden = false;
            const remove = row.querySelector('[data-action^="fill-remove:"]');
            remove.dataset.action = 'fill-remove:'+index+':'+figureIndex;
            remove.setAttribute('aria-label','Remove timed note '+(figureIndex+1));
            row.querySelector('[data-note-field="onset"]').value = M.onsetLabel(timing.start+offset,timing.metre,timing.withBar);
            issue.textContent = '';
            issue.hidden = true;
            updateTimedNoteActions(host,draft,timing);
        } catch (error) {
            pending.set(key,{values,error:error.message});
            issue.textContent = error.message;
            issue.hidden = false;
        }
        updateEstimate();
    }

    function removeTimedNote(index,key) {
        const {item} = editor;
        const {event} = timedNoteContext(index);
        const pending = pendingTimedNotes(event);
        if (key === 'new') pending.delete(key);
        else {
            if (!confirm('Remove these timed notes?')) return;
            const draft = cleanEvent(M.copy(event),item);
            const removed = Number(key);
            draft.customPhrases.splice(removed,1);
            event.customPhrases = draft.customPhrases;
            const remaining = [...pending].filter(([i]) => i !== removed);
            pending.clear();
            for (const [i,value] of remaining) pending.set(i !== 'new' && i > removed ? i-1 : i,value);
        }
        refreshTimedNoteEditor(index);
        updateEstimate();
    }

    let musicalClipboard;
    const chordCopyFields = ['chord','chartBass','bass','bassOctave','bassPart','bassChanges','octave','lhOctave','rhOctave','inversion','lhInversion','noteSpellings',
        'custom','voicing','lh','rh','phase','carry'];

    function pasteMusicButton(kind,index,label) {
        return `<button type="button" class="alt" data-action="paste-music:${kind}:${index}"
            ${musicalClipboard?.kind === kind ? '' : 'disabled'}>${label}</button>`;
    }

    function copyMusic(kind,index,entry) {
        requireCompleteTimedNotes();
        const {item} = editor;
        const chord = cleanEvent(M.copy(timedNoteContext(index).event),item);
        let value;
        if (kind === 'chord') {
            value = Object.fromEntries(chordCopyFields.filter(field => Object.hasOwn(chord,field))
                .map(field => [field,chord[field]]));
        } else if (kind === 'notes') {
            const note = chord.customPhrases[entry];
            const base = figureBase(chord,item,note.hand);
            value = {...note,notes:note.notes.map(pitch => pitch+base)};
        } else value = chord.techniques[entry];
        musicalClipboard = {kind,value};
        for (const target of $('partForm').querySelectorAll('[data-action^="paste-music:"]'))
            target.disabled = !target.dataset.action.startsWith('paste-music:'+kind+':');
        msg({chord:'Chord copied.',technique:'Technique copied.',notes:'Timed note copied.'}[kind]);
    }

    function pasteMusic(kind,index) {
        requireCompleteTimedNotes();
        M.need(musicalClipboard?.kind === kind,'Copy a musical item of this type first.');
        const {item,variation,part} = editor;
        const draft = cleanLesson(item);
        const events = draft.variations[variation].sections[part].events;
        const chord = events[index];
        const value = M.copy(musicalClipboard.value);
        if (kind === 'chord') {
            const updated = {...chord};
            for (const field of chordCopyFields) delete updated[field];
            Object.assign(updated,value);
            for (const figure of updated.customPhrases || []) {
                const shift = figureBase(chord,item,figure.hand)-figureBase(updated,item,figure.hand);
                figure.notes = figure.notes.map(pitch => pitch+shift);
            }
            events[index] = updated;
        } else if (kind === 'technique') {
            (chord.techniques ||= []).push({...value,id:uid()});
        } else {
            const base = figureBase(chord,item,value.hand);
            (chord.customPhrases ||= []).push({...value,id:uid(),notes:value.notes.map(pitch => pitch-base)});
        }
        editorChartModel(draft);
        const live = item.variations[variation].sections[part].events;
        live[index] = events[index];
        draw();
        const row = $('partForm').querySelector('[data-event="'+index+'"]');
        row.open = true;
        if (kind === 'notes') openPrecisePhrase(index);
        else {
            setChordEditor(row,kind);
            row.querySelector(kind === 'chord' ? '[data-chord-accompaniment]' : '[data-chord-operations]').open = true;
        }
        msg({chord:'Chord pasted into this span.',technique:'Technique pasted.',notes:'Timed note pasted.'}[kind]);
    }

    function usesFixedChordRange(item,variation,part) {
        const lessons = editor.resourceKind === 'songs' ? current().lessons.filter(lesson => lesson.songId === item.id) : [item];
        const stages = [...lessons.flatMap(lesson => lesson.stages),...current().plans.flatMap(plan => plan.activities
            .filter(activity => lessons.some(lesson => activity.lesson === lesson.id)).flatMap(activity => activity.stages))];
        return stages.some(stage => M.effectiveVariation(item,stage)?.id === variation.id &&
            (!stage.section || stage.section === part.id) && (stage.firstChord || stage.lastChord));
    }

    function insertChord(panel) {
        closeChordChoices(panel.querySelector('[data-chord-picker="insertSymbol"]'));
        requireCompleteTimedNotes();
        const {item,variation,part,chartBar = 0} = editor;
        const metre = M.metres[item.metre];
        const barStart = chartBar*metre.bar;
        const onset = timedNoteOnset(panel.querySelector('[data-insert-onset]').value.trim(),
            {start:barStart,end:barStart+metre.bar,metre,withBar:false,location:'this bar'});
        const tick = barStart+onset;
        const arrangement = item.variations[variation];
        const section = arrangement.sections[part];
        const sectionStart = sectionStartTick(arrangement.sections,part,item);
        const spans = M.sectionSpans(section,event => draftDuration(event,item).ticks);
        M.need(!spans.some(span => sectionStart+span.start === tick),
            'A chord already starts there. Edit its chord symbol below.');
        const index = spans.findLastIndex(span => sectionStart+span.start < tick && tick < sectionStart+span.next);
        M.need(index >= 0,'Choose a position within the music in this section.');
        const span = spans[index];
        const offset = tick-sectionStart-span.start;
        const entry = cleanEvent(M.copy(section.events[index]),item);
        M.need(!usesFixedChordRange(item,arrangement,section),
            'A practice stage uses a fixed chord range. Review its range before inserting chords.');
        const {chord,bass} = M.parseChordSymbol(panel.querySelector('[data-field="insertSymbol"]').value);
        const before = {...entry,ticks:Math.min(entry.ticks,offset)};
        const beforeGap = offset-before.ticks;
        if (beforeGap) before.gapAfter = beforeGap;
        else delete before.gapAfter;
        const available = span.next-span.start-offset;
        const unit = panel.querySelector('[data-insert-unit]').value;
        const amount = panel.querySelector('[data-insert-amount]').valueAsNumber;
        const requested = M.durationTicks(amount,unit,item);
        const useDefault = unit === 'crotchet' && amount === 1;
        M.need(useDefault || requested <= available,'Choose a duration that fits before the end of this span.');
        const ticks = Math.min(requested,available);
        const after = {...entry,chord,bass:'',chartBass:bass,ticks,custom:null,inversion:0,phase:'continue'};
        if (available > ticks) after.gapAfter = available-ticks;
        else delete after.gapAfter;
        delete after.startTick;
        const following = section.events[index+1];
        if (following?.startTick !== undefined) after.startTick = tick-sectionStart;
        if (entry.chordRepeats) {
            before.chordRepeats = entry.chordRepeats.filter(tick => tick < offset);
            after.chordRepeats = entry.chordRepeats.filter(tick => tick > offset).map(tick => tick-offset);
        }
        if (entry.bassPart?.ticks) {
            after.bassPart = {notes:[]};
            if (after.noteSpellings) {
                after.noteSpellings = {...after.noteSpellings};
                delete after.noteSpellings.bass;
                if (!Object.keys(after.noteSpellings).length) delete after.noteSpellings;
            }
        }
        if (before.ticks !== entry.ticks) {
            delete before.durationAmount;
            delete before.durationUnit;
        }
        if (ticks === requested) {
            after.durationAmount = amount;
            after.durationUnit = unit;
        } else {
            delete after.durationAmount;
            delete after.durationUnit;
        }
        M.need(!entry.bassChanges?.some(change => change.offset === offset),
            'A bass change already starts here. Move it before splitting this chord.');
        M.need(!(entry.customPhrases || []).some(figure => figure.mode === 'replace' && figure.offset < offset &&
            figure.offset+figure.ticks > offset) && !(entry.techniques || []).some(technique =>
            technique.offset < offset && technique.offset+technique.ticks > offset),
            'Choose an onset outside the middle of a replacement fill or technique.');
        for (const field of ['customPhrases','bassChanges','techniques','pedalActions','chartHints']) {
            if (!entry[field]) continue;
            before[field] = entry[field].filter(row => (row.offset ?? 0) < offset);
            after[field] = entry[field].filter(row => (row.offset ?? 0) >= offset)
                .map(row => ({...row,offset:row.offset-offset}));
        }
        if (entry.harmonyChanges?.length) {
            before.harmonyChanges = entry.harmonyChanges.filter(change => change.offset < offset);
            after.harmonyChanges = entry.harmonyChanges.filter(change => change.offset > offset)
                .map(change => ({...change,offset:change.offset-offset}));
        }
        M.need(['customPhrases','bassChanges','techniques','pedalActions','chartHints','harmonyChanges'].every(field =>
            !after[field]?.some(row => (row.offset ?? 0) >= ticks)) &&
            !after.chordRepeats?.some(repeat => repeat >= ticks) &&
            !after.techniques?.some(row => row.offset+row.ticks > ticks) &&
            !after.customPhrases?.some(row => row.mode === 'replace' && row.offset+row.ticks > ticks),
            'Choose a longer duration to include the existing music in this span.');
        for (const figure of after.customPhrases || []) {
            const shift = figureBase(entry,item,figure.hand)-figureBase(after,item,figure.hand);
            figure.notes = figure.notes.map(pitch => pitch+shift);
        }
        // Let the author adjust a rhythm or voicing that needs attention on the new chord.
        section.events.splice(index,1,before,after);
        editor.demoRange = undefined;
        draw();
        const row = $('partForm').querySelector('[data-event="'+(index+1)+'"]');
        row.hidden = false;
        row.open = true;
        if (!editor.chartValid) row.querySelector('[data-event-label]').textContent =
            chord.root+chord.quality+(bass ? '/'+bass : '')+' · beat '+M.onsetLabel(onset,metre);
        row.querySelector('[data-chord-accompaniment]').open = true;
        row.querySelector('[data-field="chord"]').focus({preventScroll:true});
        row.scrollIntoView({block:'start'});
    }

    function moveChordStart(control) {
        const row = control.closest('[data-event]');
        const index = Number(row.dataset.event);
        const issue = row.querySelector('[data-onset-issue]');
        try {
            requireCompleteTimedNotes();
            const {item,variation,part} = editor;
            const arrangement = item.variations[variation];
            const section = arrangement.sections[part];
            const timeline = editorTimeline(true);
            const sectionStart = timeline.sections[part].start;
            const duration = event => draftDuration(event,item).ticks;
            const spans = M.sectionSpans(section,duration);
            const chord = spans[index];
            const metre = timeline.metre;
            const barStart = Math.floor((sectionStart+chord.start)/metre.bar)*metre.bar;
            const onset = timedNoteOnset(control.value.trim(),
                {start:barStart,end:barStart+metre.bar,metre,withBar:false,location:'this bar'});
            const start = barStart+onset-sectionStart;
            M.need(start >= 0,'Choose a position within this section.');
            if (start !== chord.start) {
                const reordered = spans.map(span => span === chord ? {...span,start} : span)
                    .sort((a,b) => a.start-b.start);
                const nextIndex = reordered.findIndex(span => span.event === chord.event);
                M.need(nextIndex === index || !usesFixedChordRange(item,arrangement,section),
                    'A practice stage uses a fixed chord range. Review its range before changing chord order.');
                const events = reordered.map((span,i) => {
                    const previous = reordered[i-1];
                    const expected = previous ? previous.start+M.spanTicks(previous.event,duration(previous.event)) : 0;
                    const explicit = span.event.startTick !== undefined || span.start !== expected || span.event === chord.event;
                    return {...span.event,...(explicit ? {startTick:span.start} : {})};
                });
                const missing = draftSectionTicks(section,item)-draftSectionTicks({...section,events},item);
                if (missing > 0) {
                    const last = events.at(-1);
                    applyDraftDuration(last,item);
                    const lastStart = reordered.at(-1).start;
                    last.gapAfter = draftSectionTicks(section,item)-lastStart-last.ticks;
                }
                for (const [i,event] of events.entries()) Object.assign(reordered[i].event,event);
                section.events = reordered.map(span => span.event);
                if (nextIndex !== index) {
                    const focused = document.activeElement === control;
                    draw();
                    if (focused) $('partForm').querySelector('[data-event="'+nextIndex+'"] [data-chord-onset]').focus({preventScroll:true});
                    return;
                }
                updateEstimate();
                refreshTimedNotes();
            }
            issue.textContent = '';
            control.removeAttribute('aria-invalid');
            control.value = M.onsetLabel(onset,metre);
        } catch (error) {
            control.setAttribute('aria-invalid','true');
            issue.textContent = error.message;
        }
    }

    function changeBar(operation) {
        requireCompleteTimedNotes();
        const {item} = editor;
        const variation = item.variations[editor.variation];
        const score = editorTimeline(true);
        const barTicks = score.metre.bar;
        const selection = operation === 'add' ?
            {first:editor.chartBar || 0,last:editor.chartBar || 0,section:editor.part} : selectedBuilderBars(score);
        M.need(!selection.issue,selection.issue);
        const {first:index,last:lastBar,section} = selection;
        const original = variation.sections[section];
        const part = {...original,events:[...original.events]};
        const start = index*barTicks;
        const end = (lastBar+1)*barTicks;
        const length = end-start;
        const {start:sectionStart,end:sectionEnd} = score.sections[section];
        const spans = score.events.filter(event => event.section === section);
        function range(from,to) {
            const startIndex = spans.findIndex(event => event.start >= from);
            const endIndex = spans.findLastIndex(event => event.start < to);
            M.need(startIndex >= 0 && endIndex >= startIndex && from >= sectionStart && to <= sectionEnd &&
                !spans.slice(0,startIndex).some(span => span.end > from) &&
                spans.slice(startIndex,endIndex+1).every(span => span.end <= to),
                'Select complete bars in one section, with no chord crossing either edge of the selection.');
            const events = part.events.slice(startIndex,endIndex+1).map((event,i) => {
                const onset = spans[startIndex+i].start-sectionStart;
                return i === 0 && onset !== from-sectionStart && event.startTick === undefined ?
                    {...event,startTick:onset} : event;
            });
            const gap = to-spans[endIndex].end;
            if ((events.at(-1).gapAfter || 0) !== gap) {
                const last = {...events.at(-1)};
                applyDraftDuration(last,item);
                if (gap) last.gapAfter = gap;
                else delete last.gapAfter;
                events[events.length-1] = last;
            }
            return {from:startIndex,to:endIndex+1,events};
        }
        const last = spans.at(-1);
        const appending = operation === 'add' && start < sectionEnd && end >= sectionEnd;
        const deletingTail = operation === 'delete' && index === lastBar && section === variation.sections.length-1 &&
            start < sectionEnd && end >= sectionEnd && last.end <= start &&
            part.events.at(-1).gapAfter > 0 &&
            sectionStart+M.sectionTicks({...part,events:[]}) <= start &&
            !part.pedalActions?.some(action => sectionStart+action.offset >= start);
        const selected = appending || deletingTail ? null : range(start,end);
        const barOffset = start-sectionStart;
        const moving = operation === 'earlier' || operation === 'later';
        const destination = operation === 'earlier' ? index-1 : index+1;
        const otherBar = operation === 'earlier' ? index-1 : lastBar+1;
        const transfer = operation === 'transfer';
        const targetValue = $('builderMoveSection')?.value;
        const createSection = transfer && targetValue === '@new';
        const targetIndex = createSection ? variation.sections.length : Number(targetValue);
        const targetOriginal = variation.sections[targetIndex];
        const target = createSection ? {id:uid(),name:'New section',instructions:'',events:[]} :
            transfer && targetOriginal ? {...targetOriginal,events:[...targetOriginal.events]} : null;
        const targetStart = createSection ? score.sections.at(-1).end : score.sections[targetIndex]?.start;
        const insertion = createSection ? targetStart : score.sections[targetIndex]?.end;
        if (transfer) {
            M.need(targetValue && target && targetIndex !== section,'Choose a destination section.');
            M.need(insertion % barTicks === 0,'The destination must end at a barline before bars can be appended.');
            M.need(!usesFixedChordRange(item,variation,target),
                'The destination uses a fixed practice range. Review that range before moving bars.');
        }
        if (moving) M.need(otherBar*barTicks >= sectionStart && (otherBar+1)*barTicks <= sectionEnd,
            'This selection is at the section boundary. Use Move selection to section.');
        const selectedOffset = offset => offset >= barOffset && offset < barOffset+length;
        const neighbourOffset = otherBar*barTicks-sectionStart;
        const boundaries = [barOffset,barOffset+length,...(moving ? [neighbourOffset,neighbourOffset+barTicks] : [])];
        if (!appending && !deletingTail) {
            const crossing = (from,to) => boundaries.some(boundary => from < boundary && to > boundary);
            M.need(!(part.customPhrases || []).some(fill => crossing(fill.offset,fill.offset+M.units[fill.unit]*fill.slots.length)),
                'A timed fill crosses an edge of the bars being edited. Include the whole fill.');
            M.need(!part.events.some((event,i) => {
                const onset = spans[i].start-sectionStart;
                return (event.customPhrases || []).some(figure => crossing(onset,onset+figure.offset+figure.ticks)) ||
                    (event.bassPart?.ticks && crossing(onset,onset+event.bassPart.ticks));
            }), 'A timed note or held bass crosses an edge of the bars being edited. Include the whole note.');
        }
        const transferStart = insertion-(targetIndex > section ? length : 0);
        M.need((appending && section === variation.sections.length-1) || !usesFixedChordRange(item,variation,part),
            'A practice stage uses a fixed chord range in this passage. Review its range before moving, adding or deleting bars.');
        const shiftChord = (event,delta) => event.startTick === undefined ? event : {...event,startTick:event.startTick+delta};
        if (appending) {
            const previous = {...part.events.at(-1)};
            const gap = sectionEnd-last.end;
            applyDraftDuration(previous,item);
            if (gap) previous.gapAfter = gap;
            part.events[part.events.length-1] = previous;
            const added = newEvent(item);
            part.events.push(added);
            (editor.openChords ||= new WeakSet()).add(added);
        } else if (deletingTail) {
            const {score:playback} = editorChartModel();
            M.need(!M.hits(playback).some(hit => hit.end > start),'A held note extends into this bar.');
            if (!confirm('Remove the empty end of bar '+(index+1)+'?')) return;
            const event = {...part.events.at(-1)};
            applyDraftDuration(event,item);
            const remaining = start-last.end;
            if (remaining) event.gapAfter = remaining;
            else delete event.gapAfter;
            part.events[part.events.length-1] = event;
        } else if (operation === 'delete' || transfer) {
            const {from,to} = selected;
            M.need(to-from < part.events.length,'Keep at least one bar in this section.');
            if (!transfer && !confirm(index === lastBar ? 'Delete bar '+(index+1)+' and its music?' :
                'Delete bars '+(index+1)+'–'+(lastBar+1)+' and their music?')) return;
            if (transfer) {
                const offset = insertion-targetStart-barOffset;
                const moved = selected.events.map(event => shiftChord(event,offset));
                if (target.events.length) {
                    const previous = {...target.events.at(-1)};
                    applyDraftDuration(previous,item);
                    const targetLast = score.events.findLast(event => event.section === targetIndex);
                    const gap = insertion-targetLast.end;
                    if (gap) previous.gapAfter = gap;
                    else delete previous.gapAfter;
                    target.events[target.events.length-1] = previous;
                }
                target.events.push(...moved);
                for (const field of ['pedalActions','customPhrases','chartHints']) {
                    const rows = part[field]?.filter(row => selectedOffset(row.offset));
                    if (rows?.length) target[field] = [...(target[field] || []),...rows.map(row => ({...row,offset:row.offset+offset,
                        ...(field === 'chartHints' ? {id:'bar:'+uid()} : {})}))];
                }
            }
            part.events.splice(from,part.events.length-from,...part.events.slice(to).map(event => shiftChord(event,-length)));
        } else if (moving) {
            const other = range(otherBar*barTicks,(otherBar+1)*barTicks);
            const [earlier,later] = otherBar < index ? [other,selected] : [selected,other];
            part.events.splice(earlier.from,later.to-earlier.from,
                ...later.events.map(event => shiftChord(event,operation === 'earlier' ? -barTicks : -length)),
                ...earlier.events.map(event => shiftChord(event,operation === 'earlier' ? length : barTicks)));
        } else {
            const added = operation === 'copy' ? M.copy(selected.events).map(event => shiftChord(event,length)) : [newEvent(item)];
            part.events.splice(selected.to,part.events.length-selected.to,
                ...added,...part.events.slice(selected.to).map(event => shiftChord(event,operation === 'copy' ? length : barTicks)));
            part.events.splice(selected.from,selected.to-selected.from,...selected.events);
        }
        for (const field of ['pedalActions','customPhrases','chartHints']) {
            if (!part[field]) continue;
            const shift = operation === 'delete' || transfer ? -length : operation === 'copy' ? length : barTicks;
            part[field] = part[field].flatMap(action => {
                const {offset} = action;
                if (moving) {
                    const moved = selectedOffset(offset) ? offset+(destination-index)*barTicks :
                        offset >= neighbourOffset && offset < neighbourOffset+barTicks ?
                            offset+(operation === 'earlier' ? length : -length) : offset;
                    return [{...action,offset:moved}];
                }
                if (selectedOffset(offset)) {
                    if (operation === 'delete' || transfer) return [];
                    if (operation === 'copy') return [action,{...action,offset:offset+length,
                        ...(field === 'chartHints' ? {id:'bar:'+uid()} : {})}];
                }
                return [offset >= barOffset+length ? {...action,offset:offset+shift} : action];
            });
            if (!part[field].length) delete part[field];
        }
        const expected = operation === 'delete' || transfer ? -length : moving ? 0 : operation === 'copy' ? length : barTicks;
        M.need(appending || deletingTail || draftSectionTicks(part,item) === sectionEnd-sectionStart+expected,
            'A rest or overlapping note crosses the bars being edited. Choose a different selection.');
        if (transfer) M.need(draftSectionTicks(target,item) === insertion-targetStart+length,
            'The selected music cannot be appended at that section boundary.');
        variation.sections[section] = part;
        if (transfer) variation.sections[targetIndex] = target;
        const layout = variation.chart;
        if (layout) {
            const remap = bar => {
                const pos = bar-1;
                const inside = pos >= index && pos <= lastBar;
                const count = lastBar-index+1;
                if (moving) return inside ? bar+destination-index :
                    pos === otherBar ? bar+(operation === 'earlier' ? count : -count) : bar;
                if (transfer) {
                    if (inside) return transferStart/barTicks+pos-index+1;
                    const removed = pos > lastBar ? pos-count : pos;
                    return removed+(removed >= transferStart/barTicks ? count : 0)+1;
                }
                if (operation === 'delete' && inside) return null;
                return pos > lastBar ? bar+(operation === 'delete' ? -count : operation === 'copy' ? count : 1) : bar;
            };
            for (const field of ['breaks','repeatStarts','repeatEnds']) if (layout[field]) layout[field] = layout[field].map(remap).filter(Boolean).sort((a,b) => a-b);
            if (layout.endings) layout.endings = layout.endings.map(ending => ({...ending,bar:remap(ending.bar)})).filter(ending=>ending.bar).sort((a,b) => a.bar-b.bar);
            editor.layoutDraft = undefined;
        }
        editor.part = transfer ? targetIndex : section;
        editor.chartBar = appending ? Math.floor(sectionEnd/barTicks) : transfer ? transferStart/barTicks :
            moving ? destination : operation === 'delete' ? Math.min(index,Math.ceil((sectionEnd-length)/barTicks)-1) : lastBar+1;
        const updatedLength = editorTimeline().sections.at(-1).end;
        const from = editor.chartBar*barTicks;
        editor.demoRange = operation !== 'add' && operation !== 'delete' ?
            {variation:editor.variation,length:updatedLength,from,to:from+length} : undefined;
        draw();
    }

    const chordRoots = [...'CDEFGAB'].flatMap(note => [note,note+'#',note+'b']);
    const chordSymbols = chordRoots.flatMap(root => ['',...Object.keys(M.qualities).filter(Boolean)].map(quality => root+quality));
    const chordSearchKey = value => value.toLowerCase().replaceAll('♯','#').replaceAll('♭','b').replace(/[\s-]/g,'');

    function chordPicker(field,title,value,id) {
        return `<div class="builder-chord-picker" data-chord-picker="${field}">
            ${input(field,title,value,'text',`role="combobox" aria-autocomplete="list" aria-expanded="false"
                aria-controls="${id}" autocomplete="off" autocapitalize="off" spellcheck="false"`)}
            <div class="builder-chord-popup" hidden>
                <div id="${id}" class="builder-chord-options" role="listbox" aria-label="${esc(title)} suggestions"></div>
                <p data-chord-empty role="status" hidden>No matching chord symbols.</p>
            </div></div>`;
    }

    function showChordChoices(control) {
        const picker = control.closest('[data-chord-picker]');
        const query = chordSearchKey(control.value);
        const slash = query.indexOf('/');
        const base = slash === -1 ? query : query.slice(0,slash);
        const matching = chordSymbols.filter(symbol => chordSearchKey(symbol).startsWith(base));
        const choices = slash === -1 ? matching : matching
            .filter(symbol => base && chordSearchKey(symbol) === base)
            .flatMap(symbol => chordRoots.filter(root => chordSearchKey(root).startsWith(query.slice(slash+1)))
                .map(root => symbol+'/'+root));
        const list = picker.querySelector('[role="listbox"]');
        list.innerHTML = choices.map((symbol,i) =>
            `<button id="${list.id}-${i}" type="button" class="alt" role="option" aria-selected="false"
                tabindex="-1" data-chord-choice="${esc(symbol)}">${esc(symbol)}</button>`).join('');
        list.scrollTop = 0;
        picker.querySelector('[data-chord-empty]').hidden = Boolean(choices.length);
        picker.querySelector('.builder-chord-popup').hidden = false;
        control.setAttribute('aria-expanded','true');
        control.removeAttribute('aria-activedescendant');
    }

    function closeChordChoices(picker) {
        if (!picker) return;
        picker.querySelector('.builder-chord-popup').hidden = true;
        const control = picker.querySelector('input');
        control.setAttribute('aria-expanded','false');
        control.removeAttribute('aria-activedescendant');
    }

    function chooseChord(option) {
        const picker = option.closest('[data-chord-picker]');
        const control = picker.querySelector('input');
        const top = control.getBoundingClientRect().top;
        control.value = option.dataset.chordChoice;
        closeChordChoices(picker);
        control.focus({preventScroll:true});
        if (control.dataset.field !== 'insertSymbol') {
            readLessonControl(control);
            refreshLessonRhythmOptions(control.closest('[data-event]'));
            updateEstimate();
            refreshTimedNotes();
        }
        if (control.isConnected && Math.abs(control.getBoundingClientRect().top-top) >= 1)
            keepBuilderPosition(control,top);
    }

    function chordPickerKey(event) {
        const control = event.target;
        const picker = control.closest('[data-chord-picker]');
        if (!picker || !control.matches('input') || event.isComposing) return false;
        const open = control.getAttribute('aria-expanded') === 'true';
        if (event.key === 'Escape' && open) {
            closeChordChoices(picker);
        } else if (['ArrowDown','ArrowUp'].includes(event.key)) {
            if (!open) showChordChoices(control);
            const choices = [...picker.querySelectorAll('[data-chord-choice]')];
            const active = choices.findIndex(choice => choice.id === control.getAttribute('aria-activedescendant'));
            const index = active === -1 ? (event.key === 'ArrowDown' ? 0 : choices.length-1) :
                Math.max(0,Math.min(choices.length-1,active+(event.key === 'ArrowDown' ? 1 : -1)));
            const option = choices[index];
            if (option) {
                choices[active]?.setAttribute('aria-selected','false');
                option.setAttribute('aria-selected','true');
                control.setAttribute('aria-activedescendant',option.id);
                option.scrollIntoView({block:'nearest'});
            }
        } else if (event.key === 'Enter' && open) {
            const option = document.getElementById(control.getAttribute('aria-activedescendant'));
            if (option) chooseChord(option);
            else {
                closeChordChoices(picker);
                if (control.dataset.field !== 'insertSymbol') {
                    readLessonControl(control);
                    updateEstimate();
                    refreshTimedNotes();
                }
            }
        } else return false;
        event.preventDefault();
        return true;
    }

    function handVoicingControls(event,item,hand,index) {
        const left = hand === 'lh';
        const explicit = event.voicing?.[hand];
        const modeField = left ? 'lhVoicing' : 'inversion';
        const pitchesField = left ? 'lhPitches' : 'pitches';
        const mode = (left ? event.rawLHVoicing : event.rawInversion) ??
            (explicit ? explicit.length ? 'custom' : 'rest' : left ? event.lhInversion ?? 'rest' : event.custom ? 'custom' : event.inversion);
        const presets = [[0,'Root position'],[1,'First inversion'],[2,'Second inversion'],[3,'Third inversion'],[4,'Fourth inversion']];
        const pitches = explicit ?? (!left && event.custom ?
            M.eventNotes({...event,voicing:undefined},item,item.key).rh : []);
        const text = event.noteSpellings?.[hand]?.join(' ') ??
            pitches.map(pitch => M.pitchName(pitch,item.key)+(Math.floor(pitch/12)-1)).join(' ');
        return `<div data-hand-voicing="${hand}">
            ${sel(modeField,(left ? 'Left' : 'Right')+'-hand voicing',
                [...presets,['custom','Explicit notes'],['rest','No notes']],mode)}
            <label data-explicit-pitches ${mode === 'custom' ? '' : 'hidden'}>Notes with octaves
                <input data-field="${pitchesField}" aria-label="${left ? 'Left-hand notes with octaves' : 'Custom notes with octaves'}"
                    value="${esc((left ? event.rawLHPitches : event.rawPitches) ?? text)}" placeholder="${left ? 'C3 G3' : 'E4 D5'}">
            </label>
            <div data-voicing-octave ${mode === 'custom' || mode === 'rest' ? 'hidden' : ''}>
                ${input(hand+'Octave',(left ? 'Left' : 'Right')+'-hand root octave',event[hand+'Octave'] ?? event.octave,
                    'number','min="0" max="8" step="1"')}
            </div>
            ${lessonRhythmSelect(hand,(left ? 'Left' : 'Right')+'-hand rhythm','event-'+index)}
        </div>`;
    }

    function bassMode(event) {
        if (event.rawBassMode !== undefined) return event.rawBassMode;
        if (event.bassPart?.notes) return event.bassPart.notes.length ? 'custom' : 'rest';
        const slash = event.chartBass && event.chartBass !== event.chord.root;
        return event.bassPart || slash || (!event.voicing?.lh && event.lhInversion === undefined) ? 'preset' : 'rest';
    }

    function bassRhythmValue(event) {
        const part = event.bassPart;
        return event.rawBassRhythm ?? part?.rhythm ?? (part?.followHand || !part ? event.lh || '@inherit' : '@block');
    }

    function bassInheritance(item,value) {
        const variation = item.variations[editor.variation];
        if (value === '@inherit' && M.defaultRhythm(item,variation,'lh')) return 'Use saved left-hand rhythm';
        return '';
    }

    function bassPartControls(event,item,index) {
        const part = event.bassPart;
        const mode = bassMode(event);
        const text = event.noteSpellings?.bass?.join(' ') ??
            part?.notes?.map(pitch => M.pitchName(pitch,item.key)+(Math.floor(pitch/12)-1)).join(' ');
        const patterns = optionsFor(item,'lh');
        const value = bassRhythmValue(event);
        const inherited = bassInheritance(item,value);
        return `<fieldset data-bass-part><legend>Left-hand bass</legend><div class="studio-grid">
            ${sel('bassMode','Bass voicing',[['preset','Bass preset'],['custom','Explicit notes'],['rest','No notes']],mode)}
            <label data-bass-notes ${mode === 'custom' ? '' : 'hidden'}>Bass notes with octaves
                <input data-field="bassNotes" value="${esc(event.rawBassNotes ?? text ?? '')}" placeholder="C2 C3">
            </label>
            <div data-bass-preset ${mode === 'preset' ? '' : 'hidden'}>
                ${input('bass','Bass note (blank uses '+(event.chartBass || 'chord root')+')',event.bass)}
                ${input('bassOctave','Bass octave (blank uses lesson default)',event.bassOctave ?? '','number','min="0" max="6" step="1"')}
            </div>
            ${sel('bassRhythm','Bass rhythm',[
                ...(inherited ? [['@inherit',inherited]] : []),['@block','Held bass'],
                ...pairs(patterns).map(([id,name]) => [id,name.trim().toLowerCase() === 'held bass' ? name+' (rhythm pattern)' : name]),
                ['@browse','Browse or copy rhythms…'],['@create','Create new rhythm…']
            ],value === '@inherit' && !inherited ? '@block' : value)}
            ${input('bassLength','Hold length (tempo beats, optional)',
                event.rawBassLength ?? (part?.ticks ? part.ticks/M.units[item.beatUnit] : ''),'number','min=".001" step="any" placeholder="Until end of chord span"')}
        </div>
        <div data-bass-changes>
            <h5>Bass changes</h5>
            <p class="muted">With Held bass, play a different note at the chosen beat using the bass octave above.</p>
            ${(event.bassChanges || []).map((change,i) => `<div class="row">
                <span>${esc(bassChangeLabel(event,item,index,change))} · ${esc(change.note)}</span>
                ${button('Edit','bass-change-edit:'+index+':'+i,true)}
                ${button('Remove bass change','bass-change-remove:'+index+':'+i,true)}
            </div>`).join('')}
            <div class="studio-grid">
                <label>Starts at<input data-bass-change-onset placeholder="e.g. 4 or 2:1"></label>
                <label>New bass note<input data-bass-change-note placeholder="e.g. G"></label>
            </div>
            ${button('Add bass change','bass-change-add:'+index,true)}
            <p data-bass-change-issue role="status" class="chart-review"></p>
        </div></fieldset>`;
    }

    function bassChangeLabel(event,item,index,change) {
        const timing = timedNoteContext(index);
        return M.onsetLabel(timing.start+change.offset,M.metres[item.metre],timing.withBar);
    }

    function writtenChord(event) {
        const bass = event.chartBass ?? event.bass;
        return event.chord.root + event.chord.quality +
            (bass && bass !== event.chord.root ? '/'+bass : '');
    }

    const barAddOptions = [
        ['chord','Chord','Enter the chord symbol, when it starts and how long it lasts.'],
        ['repeat','Chord repeat','Strike the current chord again at a chosen beat. The chart shows a slash.'],
        ['bass','Bass','Set up the left-hand bass for a chord. With Held bass, you can change the bass note partway through.'],
        ['phrase','Custom phrase','Write exact notes for either hand. Use a subdivision grid or set each note’s onset and length with Precise timing.'],
        ['technique','Technique','Apply a reusable playing gesture, such as holding one note while others move.'],
        ['pedal','Pedal action','Set when to press or lift the sustain pedal.']
    ];

    function partForm(item,part) {
        const durations = [['bars','Bars'],['beats','Tempo beats (' + item.beatUnit + ')'],...unitPairs,['ticks','Ticks']];
        const changeUnits = durations.slice(1);
        return `<div id="partForm">
            <h3>Build this bar</h3>
            <details id="barAddChord" ${editor.barAddKind && editor.barAddKind !== 'chord' ? 'open' : ''}><summary>Add to bar</summary>
                <div class="bar-add-label">
                    <label for="barAddKind">What to add</label>
                    <button type="button" class="alt bar-add-help" data-action="builder-help"
                        aria-label="Help with what to add" aria-controls="builderHelp" aria-haspopup="dialog">?</button>
                </div>
                <select id="barAddKind">${options(barAddOptions,editor.barAddKind || 'chord')}</select>
                <dialog id="builderHelp" class="chart-reference-dialog" aria-labelledby="builderHelpTitle">
                    <h2 id="builderHelpTitle">What to add</h2>
                    <ul>${barAddOptions.map(([,label,description]) =>
                        `<li><strong>${esc(label)}</strong>. ${esc(description)}</li>`).join('')}</ul>
                    <form method="dialog"><button type="submit">Close</button></form>
                </dialog>
                <div data-bar-add-chord><div class="studio-grid chord-timing-grid">
                    ${chordPicker('insertSymbol','New chord symbol','','insert-chord-options')}
                    <label>Starts at<input data-insert-onset placeholder="e.g. 4 or 4&"></label>
                    <label>Duration<input data-insert-amount type="number" min=".001" step="any" value="1"></label>
                    <label>Unit<select data-insert-unit>${options(durations,'crotchet')}</select></label>
                </div>
                ${button('Insert chord','event-insert',true)}
                <p data-insert-issue class="chart-review" role="status"></p>
                </div>
                <div data-bar-add-repeat hidden>
                    <label>Repeat onset<input id="barRepeatOnset" placeholder="e.g. 2 or 2&amp;"></label>
                    ${button('Add chord repeat','repeat-add',true)}
                    <p id="barRepeatIssue" class="chart-review" role="status"></p>
                </div>
                <div data-bar-add-phrase hidden>
                    <label>Entry method<select id="phraseEntryMethod">${options([['grid','Subdivision grid'],['precise','Precise timing']],editor.phraseEntryMethod || 'grid')}</select></label>
                </div>
                <div data-bar-add-fill hidden>${fillEditor()}</div>
                <div data-bar-add-pedal hidden>
                    <div class="studio-grid pedal-fields">
                        <label>Position in bar<input id="barPedalOnset" placeholder="e.g. 3 or 4&amp;"
                            autocomplete="off" aria-describedby="barPedalIssue"></label>
                        <label>Pedal action<select id="barPedalAction">
                            ${options([['down','Down'],['up','Up']],'down')}</select></label>
                    </div>
                    ${button('Add pedal action','pedal-add',true)}
                    <p id="barPedalIssue" class="chart-review" role="status"></p>
                </div>
                <div class="row" data-bar-add-other hidden>
                    <label data-add-target>Chord <select id="barAddTarget"></select></label>
                    ${button('Set up bass','bar-add-music:bass',true)}
                    ${button('Add technique','bar-add-music:technique',true)}
                    ${button('Add phrase','bar-add-music:notes',true)}
                </div>
            </details>
            <section><h4>Harmony</h4><div id="barMusicItems">
            ${part.events.map((event,i) => {
                const bar = M.metres[item.metre].bar;
                const unit = event.rawDurationUnit ?? event.durationUnit ?? (event.ticks % bar === 0 ? 'bars' : 'beats');
                const amount = event.rawDurationAmount ?? event.durationAmount ?? event.ticks / (unit === 'bars' ? bar : unit === 'beats' ? M.units[item.beatUnit] : M.units[unit] || 1);
                return `<details class="builder-music-item" data-event="${i}" ${editor.openChords?.has(event) ? 'open' : ''} hidden><summary data-event-label>Chord</summary>
                    <label>Editing <select data-chord-editor>${options(
                        [['chord','Chord'],['technique','Techniques'],['notes','Custom phrase']],'chord')}</select></label>
                    <div data-music-editor="chord"><div class="studio-grid chord-timing-grid">
                    ${chordPicker('chord','Chord symbol',event.rawChord ?? writtenChord(event),'chord-options-'+i)}
                    <label>Start position<input data-chord-onset aria-describedby="chord-onset-issue-${i}"></label>
                    ${input('amount','Chord duration',amount,'number','min=".001" step="any"')}
                    ${sel('unit','Duration unit',durations,unit)}
                    <p data-onset-issue id="chord-onset-issue-${i}" class="chart-review" role="status"></p>
                    </div><div data-repeat-entries></div><details data-chord-accompaniment><summary>Chord voicing and timing</summary>
                    <div class="studio-grid">
                    ${hands.map(hand => handVoicingControls(event,item,hand,i)).join('')}
                    </div>
                    ${sel('phase','Rhythm phase',[['restart','Restart at span start'],['continue','Continue active pattern']],event.phase)}
                    ${check('carry','Let a sustained note cross into the next span',event.carry)}
                    </details><p data-chord-preview class="muted" aria-live="polite">
                        <span data-chord-stale hidden>Last valid · </span><span data-chord-summary></span>
                    </p><p data-chord-error class="chart-review" role="status" hidden></p>
                    <details><summary>Playing instructions</summary>${area('instructions','Playing instructions',event.instructions)}</details>
                    ${(event.rawHarmonyChanges ?? event.harmonyChanges)?.length ? `
                    <details><summary>Legacy chart-only chord changes</summary>
                    <p>These older entries change the chord chart and block-chord playback. Use Add chord when you want a chord change in the authored accompaniment.</p>
                    ${harmonyDraft(M.copy(event),item).map((change,j) => `<div data-harmony-change="${j}" class="studio-grid">
                        ${input('harmonyAmount','Beats after chord starts',change.amount,'number','min="0" step="any"')}
                        ${sel('harmonyUnit','Offset unit',changeUnits,change.unit)}
                        ${chordPicker('harmonySymbol','Chord with optional slash bass',change.symbol,'harmony-options-'+i+'-'+j)}
                        ${button('Remove harmonic change','harmony-remove:'+i+':'+j,true)}
                    </div>`).join('')}
                    </details>` : ''}
                    <details><summary>Chord operations</summary>
                    ${button('Copy chord','copy-music:chord:'+i,true)}
                    ${pasteMusicButton('chord',i,'Paste chord here')}
                    ${button('Play this chord','audition-chord:' + i,true)}
                    ${button('Move up','event-up:' + i,true)} ${button('Move down','event-down:' + i,true)}
                    ${button('Duplicate chord','event-copy:' + i,true)} ${button('Remove chord','event-remove:' + i,true)}
                    </details></div>
                    <section data-music-editor="technique" hidden>
                    <details data-chord-operations><summary>Techniques</summary>
                    <div data-technique-octave>
                        ${input('techniqueOctave','Right-hand technique reference octave',event.rhTechniqueOctave ?? event.octave,
                            'number','min="0" max="8"')}
                    </div>
                    ${(event.techniques || []).map((a,j)=>`<p>${esc(M.get(current().techniques || [],a.technique)?.name || a.technique)} · tick ${a.offset}
                        ${button('Copy technique','copy-music:technique:'+i+':'+j,true)}
                        ${button('Remove technique','remove-technique:'+i+':'+j,true)}</p>`).join('')}
                    ${input('techniqueOffset','Technique start (ticks from chord start)',event.techniqueOffset ?? 0,'number','min="0"')}
                    ${button('Apply technique','apply-technique:'+i,true)}
                    ${pasteMusicButton('technique',i,'Paste technique')}
                    </details></section>
                    <details class="builder-music-item" data-bass-event="${i}"
                        ${editor.openBass?.has(event) ? 'open' : ''}><summary>Bass accompaniment (LH)</summary>
                        ${bassPartControls(event,item,i)}
                    </details>
                    </details>`;
            }).join('')}
            </div>
            </section>
            <section id="barPhrases">
                <h4>Custom phrases</h4>
                <div id="barFills"></div>
                <div id="barCustomNotes"><div></div></div>
                <div id="barPrecisePhrases">${part.events.map((event,index) => fillControls(index)).join('')}</div>
            </section>
            <section id="barTechniques"><h4>Techniques</h4><div></div></section>
            <section aria-labelledby="barExpressionHeading">
                <h4 id="barExpressionHeading">Expression</h4>
                <details data-pedal-editor ${editor.pedalOpen ? 'open' : ''}><summary>Pedal</summary>
                    <p>Enter a beat or subdivision, such as 1, 4&amp; or 1+5t. The pedal stays down or up until the next action.</p>
                    <div id="barPedalRows"></div>
                </details>
            </section>
            </div>`;
    }

    function canPlayBlockChords(item, stage, rhythms) {
        try {
            const score = M.resolve({...stage,mode:'block'},item,rhythms);
            return M.soundingHits(score).length > 0;
        } catch {
            // Keep the control available while an incomplete stage is being edited.
            return true;
        }
    }

    function rhythmModeControl(stage) {
        return sel('mode','Rhythm mode',[['authored','Authored arrangement'],
            ['block','Block chords at each harmonic change']],stage.mode);
    }

    function stageList(item, stages, activityIndex) {
        return stages.map((stage,i) => {
            const suffix = activityIndex === undefined ? String(i) : activityIndex + ':' + i;
            const variation = M.effectiveVariation(item,stage);
            return `<fieldset data-stage="${i}"><legend>Stage ${i+1}</legend><div class="studio-grid">
                ${input('name','Stage name',stage.name)}
                ${item.type === 'unstructured' ? '' : `
                ${item.songId ? sel('variation','Song arrangement',pairs(item.variations),variation?.id || '',true) :
                    activityIndex !== undefined && item.variations.length > 1 ?
                        sel('variation','Stage music',item.variations.map(music =>
                            [music.id,item.stages.find(stage => M.effectiveVariation(item,stage) === music)?.name || music.name]),
                            variation?.id || '',true) : ''}
                ${sel('section','Section',empty(pairs(variation?.sections || []),'Whole stage'),stage.section,true)}
                ${input('firstChord','First performance span (optional)',stage.firstChord || '','number','min="1" step="1"')}
                ${input('lastChord','Last performance span (optional)',stage.lastChord || '','number','min="1" step="1"')}
                ${sel('key','Practice key',item.keys.map(key => [key,key]),stage.key)}
                ${activityIndex === undefined ? lessonRhythmSelect('lh','Left-hand rhythm','stage-'+i) : rhythmAssociation('lh','Left-hand rhythm',stage,'stage-'+suffix.replace(':','_'))}
                ${activityIndex === undefined ? lessonRhythmSelect('rh','Right-hand rhythm','stage-'+i) : rhythmAssociation('rh','Right-hand rhythm',stage,'stage-'+suffix.replace(':','_'))}
                ${canPlayBlockChords(item,stage,current().rhythms) ? rhythmModeControl(stage) : ''}
                ${input('tempo','Tempo (BPM)',stage.tempo,'number','min="30" max="240"')}
                ${sel('count','Count-in bars',[[0,0],[1,1],[2,2]],stage.count)}
                ${sel('completion','Target',[['reps','Repetitions'],['time','Time']],stage.completion,true)}`}
                ${stage.completion === 'time' ? input('minutes','Practice time (minutes)',stage.minutes,'number',item.type === 'unstructured' || stage.exactTime ? 'min="0" step="any"' : 'min=".1" max="120" step=".1"') :
                    input('reps','Cycles per attempt',stage.reps,'number','min="1" max="100"')}
                ${item.type !== 'unstructured' && stage.completion === 'time' ?
                    check('exactTime','End at the exact practice time',stage.exactTime) : ''}
                ${input('retries','Additional attempts',stage.retries,'number','min="0" max="10"')}
                ${input('partial','Partial retry (0 to 1)',stage.partial || 0,'number','min="0" max="1" step=".1"')}
                </div>${area('instructions','Stage instructions',stage.instructions)}
                ${area('success','Success criteria',stage.success)}
                ${item.type === 'unstructured' ? '' : button('Preview stage','stage-preview:' + suffix,true)}
                ${button('Move up','stage-up:' + suffix,true)} ${button('Move down','stage-down:' + suffix,true)}
                ${button('Duplicate stage','stage-copy:' + suffix,true)} ${button('Remove stage','stage-remove:' + suffix,true)}
                </fieldset>`;
        }).join('');
    }

    function planForm(plan) {
        const choices = current().lessons.filter(item => !item.archived);
        const estimate = estimated(() => M.estimate(M.planStages(plan,current()),current().allowances),plan.target);
        return `<div class="studio-grid">${input('name','Plan name',plan.name)}
            ${input('week','Week or date (optional)',plan.week,'date')}
            ${input('target','Target session time (minutes)',plan.target,'number','min="0" max="720"')}</div>
            ${area('description','Overall objectives',plan.description)}
            ${area('instructions','General instructions',plan.instructions)}
            <p id="studioEstimate">${esc(estimate)}</p>
            ${button('Add lesson','add-lesson')} ${button('Add technique example','add-technique',true)}
            ${plan.activities.map((item,i) => `<article data-activity="${i}">
                <h3>${esc(item.name)}</h3>${button('Change lesson','change-lesson:' + i,true)}
                ${item.stages.length ? stageList(lesson(item.lesson),item.stages,i) : ''}
                ${button('Add stage','add-stage:' + i)} ${button('Move activity up','activity-up:' + i,true)}
                ${button('Move activity down','activity-down:' + i,true)}
                ${button('Duplicate activity','activity-copy:' + i,true)} ${button('Remove activity','activity-remove:' + i,true)}
                </article>`).join('')}
            <div id="studioPreview"></div>`;
    }

    function estimated(calculation, target) {
        try {
            const {playing,counting,overhead,total} = calculation();
            const allocated = Math.ceil(total/60);
            const warning = target > 0 && total > target * 60 ? ' Over target by ' + ChordChart.formatEstimate(total - target*60) + '. Reduce stages, repetitions or retries.' : '';
            return 'Estimate ' + ChordChart.formatEstimate(total) + ' · Allocate ' + allocated + ' min · Playing ' + ChordChart.formatEstimate(playing) +
                ' · Count-ins ' + ChordChart.formatEstimate(counting) + ' · Learning time ' + ChordChart.formatEstimate(overhead) + '.' + warning;
        } catch (error) {
            return 'Estimate unavailable. ' + error.message;
        }
    }

    function openEditor(kind,item) {
        const resourceKind = kind;
        const existing = kind === 'allowances' ? current().allowances : M.get(current()[kind],item.id);
        if (kind === 'songs') {
            kind = 'lessons';
            item.stages ??= [];
        } else if (kind === 'lessons' && item.songId) {
            item = M.copy(M.lessonWithSong(item,current()));
        }
        if (kind === 'lessons' && item.key === undefined) {
            const defaults = newItem('lessons');
            item = {...defaults,...item,variations:item.variations?.length ? item.variations : defaults.variations};
        }
        const variation = kind === 'lessons' ? item.variations?.indexOf(M.effectiveVariation(item,{})) : 0;
        editor = {kind,resourceKind,item,variation:Math.max(0,variation || 0),part:0,
            recoveryId:uid(),base:JSON.stringify(existing ?? null)};
        if (kind === 'lessons') migrateLessonPedal(item);
        if (resourceKind === 'lessons' && item.type !== 'unstructured' && !item.songId) {
            const used = new Set(item.stages.map(stage => M.effectiveVariation(item,stage)?.id));
            for (const music of item.variations) {
                if (!used.has(music.id)) item.stages.push({...M.stageDefaults(item),id:uid(),name:music.name,variation:music.id});
            }
            selectBuilderStage(item,item.stages[0]);
        }
        draw();
        Persistence.observe();
    }

    function draw() {
        stopTransport();
        const {kind,item} = editor;
        const body = kind === 'techniques' ? editTechnique(item) : kind === 'rhythms' ? editRhythms(item) : kind === 'lessons' ? lessonForm(item) :
            kind === 'plans' ? planForm(item) : `<div class="studio-grid">
                ${[['prepare','Initial preparation'],['transition','Between stages'],['reset','Before retry'],['reflect','Reflection']]
                    .map(([key,title]) => input(key,title + ' (seconds)',item[key],'number','min="0" max="600"')).join('')}</div>`;
        const title = editor.resourceKind === 'songs' ? 'Arrangement editor' : {rhythms:'Rhythm editor',lessons:'Lesson builder',plans:'Practice plan',allowances:'Learning allowances',techniques:'Technique editor'}[kind];
        $('view').innerHTML = `<section id="studioEditor"><h2>${title}</h2><div id="studioFields">${body}</div>
            <p id="studioMessage" role="status"></p>
            <div class="row">${button('Save','save')}${button('Save & exit','save-exit',true)}${button('Cancel','cancel',true)}</div></section>`;
        syncBack();
        const host = $('studioEditor');
        host.addEventListener('click', event => {
            const summary = event.target.closest('#partForm details[open] > summary');
            if (!summary || event.defaultPrevented || event.target.closest('button, a, input, select, textarea')) return;
            event.preventDefault();
            const top = summary.getBoundingClientRect().top;
            summary.parentElement.open = false;
            keepBuilderPosition(summary,top);
        });
        host.addEventListener('toggle', event => {
            if (!event.target.isConnected) return;
            const row = event.target;
            if (row.id === 'builderBarDetails') editor.barExpanded = row.open;
            if (row.id === 'builderPreview') editor.previewOpen = row.open;
            if (row.matches('[data-event]')) {
                const part = item.variations[editor.variation].sections[editor.part];
                const chord = part.events[Number(row.dataset.event)];
                const open = editor.openChords ||= new WeakSet();
                if (row.open) open.add(chord);
                else open.delete(chord);
            }
            if (row.matches('[data-pedal-editor]')) editor.pedalOpen = row.open;
            if (row.matches('[data-bass-event]')) {
                const chord = item.variations[editor.variation].sections[editor.part].events[Number(row.dataset.bassEvent)];
                const open = editor.openBass ||= new WeakSet();
                if (row.open) open.add(chord);
                else open.delete(chord);
            }
            if (row.id === 'barAddChord' && row.open && editor.barAddKind === 'phrase' && editor.phraseEntryMethod !== 'precise' &&
                $('barFillEditor').parentElement !== row.querySelector('[data-bar-add-fill]')) {
                for (const other of $('barFills').querySelectorAll('[data-existing-fill][open]')) other.open = false;
                resetFillForm();
            }
            if (row.matches('[data-existing-fill]')) {
                if (row.open) showExistingFill(Number(row.dataset.existingFill));
                else if ($('barFillEditor').parentElement === row) resetFillForm();
            }
            if (event.target.id === 'practiceRhythmChoices' && event.target.isConnected) {
                editor.practiceRhythmsOpen = event.target.open;
            }
            if (event.target.matches('[data-fill-editor][open]')) {
                refreshTimedNoteEditor(Number(event.target.dataset.phraseEvent));
            }
        },true);
        initialiseBarEditor();
        updateChordPreviews();
        updateChartEditor();
        refreshTimedNotes();
        host.onchange = event => {
            if (kind === 'techniques') {
                try { readEditor(); msg(''); }
                catch (error) { msg(error); }
                return;
            }
            if (kind === 'rhythms' && event.target.dataset.field === 'slots') {
                readEditor();
                if (M.integer(item.slots,1,maxRhythmSlots)) {
                    const grid = $('rhythmSlots');
                    while (grid.children.length > item.slots) grid.lastElementChild.remove();
                    if (grid.children.length < item.slots)
                        grid.insertAdjacentHTML('beforeend',rhythmSlotFields([],item.slots,grid.children.length));
                }
                return updateEstimate();
            }
            if (event.target.dataset.field === 'slotAction')
                event.target.closest('[data-rhythm-slot]').querySelector('[data-play-notes]').hidden = event.target.value !== 'play';
            if (event.target.id === 'builderWholeArrangement') {
                const chartTop = $('editorChart').getBoundingClientRect().top;
                editor.wholeArrangement = event.target.checked;
                renderBuilderChart(editor.chartValid ? editor.liveChart : editor.fallbackChart);
                if (editor.chartValid) {
                    editor.resetBuilderDemo?.();
                    auditionDraft(editor.liveChart);
                }
                keepBuilderChartPosition(chartTop);
                return;
            }
            if (event.target.id === 'builderPreviewTempo') {
                editor.previewTempo = event.target.value;
                return updateChartEditor(true);
            }
            if (event.target.id === 'builderHintLevel') {
                ChordChart.savePreferences({...ChordChart.preferences(),hintLevel:event.target.value,hintLevelExplicit:true});
                return renderBuilderChart(editor.chartValid ? editor.liveChart : editor.fallbackChart);
            }
            if (event.target.matches('[data-hint-field="key"]')) return editHintField(event.target);
            if (event.target.closest('#editorMusicalPreview, #studioPreview')) return;
            if (event.target.closest('#barFillEditor')) {
                if (event.target.id === 'fillCount') fillPositions();
                if ($('fillSlots').dataset.editing !== '') updateBarFill();
                return;
            }
            if (event.target.id === 'phraseEntryMethod') {
                editor.phraseEntryMethod = event.target.value;
                return showBarAddFields('phrase');
            }
            if (event.target.id === 'barAddKind') {
                editor.barAddKind = event.target.value;
                return showBarAddFields(editor.barAddKind);
            }
            if (event.target.matches('[data-chord-editor]')) return setChordEditor(event.target.closest('[data-event]'),event.target.value);
            if (event.target.matches('[data-chord-onset]')) return moveChordStart(event.target);
            if (event.target.matches('[data-hint-field]')) return editHintField(event.target);
            if (event.target.id === 'lessonSong') {
                const songId = event.target.value;
                if (!songId || songId === item.songId) return;
                try {
                    M.need(!current().plans.some(plan => plan.activities.some(activity => activity.lesson === item.id)),
                        'This lesson is used in a practice plan. Create a new lesson to use another song.');
                    const saved = M.lessonWithoutSongMusic({...item,type:'song',songId});
                    editor.item = M.copy(M.lessonWithSong(saved,current()));
                    const defaults = M.stageDefaults(editor.item);
                    editor.item.stages = item.stages.map(stage => ({...stage,variation:'',section:'',firstChord:0,lastChord:0,
                        key:defaults.key,tempo:defaults.tempo,count:defaults.count,rh:'',lh:'',mode:'authored'}));
                    editor.variation = editor.part = editor.chartBar = 0;
                    editor.demoRange = undefined;
                    draw();
                } catch (error) {
                    event.target.value = item.songId || '';
                    msg(error);
                }
                return;
            }
            if (event.target.id === 'builderStage') {
                try { editAction('builder-stage:'+event.target.value); }
                catch (error) { event.target.value = editor.stageId; msg(error); }
                return;
            }
            if (['builderSection','builderArrangement'].includes(event.target.id)) {
                const section = event.target.id === 'builderSection';
                const value = event.target.value;
                const action = section && value === '@new' ? 'add-part' : (section ? 'part:' : 'variation:')+value;
                try { editAction(action); }
                catch (error) {
                    event.target.value = section ? editor.part : editor.variation;
                    msg(error);
                }
                return;
            }
            if (event.target.matches('[data-note-field]')) return changeTimedNote(event.target);
            if (event.target.matches('#fillSlots input') && $('fillSlots').dataset.editing !== '') return updateBarFill();
            if (event.target.matches('[data-pedal-field]')) return editPedalControl(event.target);

            if (event.target.matches('[data-lesson-rhythm]')) return changeLessonRhythm(event.target);
            if (event.target.matches('[data-field="bassRhythm"]') && ['@browse','@create'].includes(event.target.value))
                return openBassRhythms(event.target);
            if (!event.target.dataset.field || event.target.dataset.field === 'insertSymbol') return;
            const previousMetre = item.metre;
            const previousType = item.type;
            if (kind === 'lessons') readLessonControl(event.target);
            else readEditor();
            if (kind === 'lessons' && item.metre !== previousMetre) {
                item.beatUnit = item.metre === '6/8' ? 'dotted crotchet' : 'crotchet';
                item.count = M.metres[item.metre].count;
                for (const stage of item.stages) stage.count = item.count;
            }
            if (kind === 'lessons' && previousType !== item.type) {
                for (const stage of item.stages) {
                    if (item.type === 'unstructured') {
                        stage.completion = 'time';
                    } else {
                        const defaults = M.stageDefaults(item);
                        const {name,id,instructions,success} = stage;
                        Object.assign(stage,defaults,{name,id,instructions,success});
                    }
                }
            }
            if (kind === 'lessons' && ['lhAllowed','rhAllowed'].includes(event.target.dataset.field)) {
                refreshLessonRhythmOptions();
                refreshRhythmPermissionList(event.target.dataset.field.slice(0,2),event.target);
            }
            if (event.target.hasAttribute('data-redraw') ||
                (kind === 'lessons' && ['key','keys'].includes(event.target.dataset.field))) draw();
            else {
                updateEstimate();
                if (['chord','inversion','lhVoicing','pitches','lhPitches'].includes(event.target.dataset.field))
                    refreshLessonRhythmOptions(event.target.closest('[data-event]'));
                if (['chord','unit','amount','octave','bassOctave'].includes(event.target.dataset.field)) refreshTimedNotes();
                if (['unit','amount'].includes(event.target.dataset.field)) refreshBarPedal();
            }
        };
        host.oninput = event => {
            if (kind === 'techniques') {
                // Keep the last valid musical values while a field is being typed.
                try { readEditor(); } catch {}
                return;
            }
            if (event.target.closest('#editorMusicalPreview, #studioPreview')) return;
            if (event.target.matches('[data-pedal-field=onset]')) return editPedalControl(event.target,false);
            if (event.target.matches('[data-chord-picker] input')) {
                showChordChoices(event.target);
                if (event.target.dataset.field === 'insertSymbol') return;
                // Incomplete text can still filter suggestions. Validate it when the field is left.
                try { M.parseChordSymbol(event.target.value); } catch { return; }
            }
            if (!event.target.matches('input[data-field]:not([type=checkbox]),textarea[data-field]')) return;
            if (kind === 'lessons') readLessonControl(event.target);
            else readEditor();
            if (['pitches','lhPitches'].includes(event.target.dataset.field))
                refreshLessonRhythmOptions(event.target.closest('[data-event]'));
            updateEstimate();
        };
        host.onclick = event => {
            if (event.target.closest('#editorMusicalPreview, #studioPreview')) return;
            const pedal = event.target.closest('[data-pedal-select]');
            if (pedal) return selectBarPedal(pedal.closest('[data-pedal-row]'));
            const choice = event.target.closest('[data-chord-choice]');
            if (choice) return chooseChord(choice);
            const action = event.target.closest('button[data-action]')?.dataset.action;
            const bar = event.target.closest('#editorChartBody [data-chart-bar]');
            if (bar) return selectEditorBar(bar);
            if (!action) return;
            try { editAction(action); } catch (error) { msg(error); }
        };
        const pauseForBarEdit = event => {
            if (event.target.closest('#partForm, #sectionSettings')) editor.pauseBuilderDemo?.();
        };
        host.addEventListener('focusin',pauseForBarEdit);
        host.onpointerdown = event => {
            pauseForBarEdit(event);
            const barHelp = $('builderBarHelp');
            if (barHelp?.open && !barHelp.contains(event.target)) barHelp.open = false;
            const picker = event.target.closest('[data-chord-picker]');
            for (const control of host.querySelectorAll('[data-chord-picker] [aria-expanded="true"]')) {
                const open = control.closest('[data-chord-picker]');
                if (open !== picker && !event.target.closest('[data-action="event-insert"]')) closeChordChoices(open);
            }
            if (event.pointerType === 'mouse' && event.target.closest('[data-chord-choice]')) event.preventDefault();
        };
        let chordTap;
        const movedFromChord = touch =>
            Math.hypot(touch.clientX-chordTap.x,touch.clientY-chordTap.y) > 10;
        host.addEventListener('touchstart',event => {
            const option = event.target.closest('[data-chord-choice]');
            const touch = event.touches[0];
            chordTap = option && event.touches.length === 1 ?
                {option,id:touch.identifier,x:touch.clientX,y:touch.clientY} : undefined;
        },{passive:true});
        host.addEventListener('touchmove',event => {
            if (chordTap && [...event.changedTouches].some(touch =>
                touch.identifier === chordTap.id && movedFromChord(touch))) chordTap = undefined;
        },{passive:true});
        host.addEventListener('touchcancel',() => { chordTap = undefined; },{passive:true});
        host.addEventListener('touchend',event => {
            if (!chordTap) return;
            const {option,id} = chordTap;
            const touch = [...event.changedTouches].find(touch => touch.identifier === id);
            const select = touch && !movedFromChord(touch) && option.isConnected &&
                !option.closest('.builder-chord-popup').hidden;
            chordTap = undefined;
            if (!select) return;
            // A tap can dismiss the software keyboard before Safari delivers a click.
            event.preventDefault();
            chooseChord(option);
        },{passive:false});
        host.onfocusout = event => {
            const picker = event.target.closest('[data-chord-picker]');
            if (picker && event.relatedTarget && !picker.contains(event.relatedTarget) &&
                !event.relatedTarget.matches('[data-action="event-insert"]')) closeChordChoices(picker);
        };
        host.onkeydown = event => {
            const barHelp = $('builderBarHelp');
            if (event.key === 'Escape' && barHelp?.open) {
                barHelp.open = false;
                if (barHelp.contains(event.target)) barHelp.querySelector('summary').focus();
                return;
            }
            if (event.target.matches('.builder-tabs [role="tab"]') &&
                ['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {
                event.preventDefault();
                const tabs = [...event.target.parentElement.children];
                const index = tabs.indexOf(event.target);
                const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length-1 :
                    (index + (event.key === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length;
                tabs[next].click();
                return;
            }
            if (chordPickerKey(event)) return;
            if (event.key === 'Enter' && event.target.matches('[data-chord-onset], [data-hint-field="position"]')) {
                event.preventDefault();
                if (event.target.matches('[data-chord-onset]')) moveChordStart(event.target);
                else editHintField(event.target);
                return;
            }
            if (!['Enter',' '].includes(event.key) || !event.target.matches('#editorChartBody [data-chart-bar]')) return;
            event.preventDefault();
            selectEditorBar(event.target);
        };
    }

    function initialiseBarEditor() {
        if (!$('barAddChord')) return;
        showBarAddFields(editor.barAddKind || 'chord');
        const events = editor.item.variations[editor.variation].sections[editor.part].events;
        for (const row of $('barMusicItems').querySelectorAll('[data-event]'))
            setChordEditor(row,editor.chordEditors?.get(events[Number(row.dataset.event)]) || 'chord');
    }

    function updateEstimate() {
        stopDemo();
        const preview = $('studioPreview');
        if (preview?.firstElementChild) preview.textContent = 'Draft changed. Open a new preview to hear these edits.';
        updateChordPreviews();
        if ($('editorChart')) updateChartEditor(true);
        const display = $('studioEstimate');
        if (!display) return;
        const {kind,item} = editor;
        display.textContent = kind === 'plans'
            ? estimated(() => M.estimate(M.planStages(item,current()),current().allowances),item.target)
            : estimated(() => {
                const valid = cleanLesson(item);
                return M.estimate(valid.stages.map(stage => ({stage,lesson:valid,rhythms:current().rhythms})),current().allowances);
            });
    }

    function readStages(host, stages, item, editingDefault) {
        for (const node of host.querySelectorAll(':scope > [data-stage]')) {
            const stage = stages[Number(node.dataset.stage)];
            const oldVariation = M.effectiveVariation(item,stage)?.id;
            const chosenVariation = fieldReader(node,'variation',oldVariation);
            const variationChanged = chosenVariation !== oldVariation;
            const oldSection = stage.section;
            take(node,stage,['name','section','firstChord','lastChord','key','rh','lh','mode','tempo','completion','reps','retries',
                'minutes','partial','instructions','success']);
            if (node.querySelector('[data-field="exactTime"]')) stage.exactTime = fieldReader(node,'exactTime');
            stage.count = Number(fieldReader(node,'count',stage.count));
            if (variationChanged) {
                stage.variation = chosenVariation;
                const selected = M.effectiveVariation(item,stage);
                stage.section = '';
                for (const hand of hands) if (stage[hand] && selected?.[hand + 'Allowed'].length && !selected[hand + 'Allowed'].includes(stage[hand])) stage[hand] = '';
            }
            if (oldSection !== stage.section || variationChanged) {
                stage.firstChord = 0;
                stage.lastChord = 0;
            }
            if (editingDefault && item.type === 'unstructured') stage.completion = 'time';
        }
    }

    function readEditor() {
        const {kind,item} = editor;
        const host = $('studioFields');
        if (kind === 'allowances') return take(host,item,Object.keys(M.allowances));
        if (kind === 'techniques') return readTechnique(host,item);
        if (kind === 'rhythms') {
            take(host,item,['name','description','hint','hand','metre','unit','slots','holdToChordEnd']);
            const tokens = [...$('rhythmSlots').children].map(row => {
                const action = fieldReader(row,'slotAction');
                if (action === 'hold') return '–';
                if (action === 'rest') return '.';
                return row.querySelector('[data-field="slotNotes"]').value.trim() || '*';
            });
            if (M.integer(item.slots,1,maxRhythmSlots)) {
                tokens.length = Math.min(item.slots,tokens.length);
                while (tokens.length < item.slots) tokens.push('.');
            }
            item.notation = tokens.join(' ');
            delete item.bars;
            item.accents = readInts(fieldReader(host,'accents'));
            item.sizes = readInts(fieldReader(host,'sizes'));
            return;
        }
        if (kind === 'plans') {
            take(host,item,['name','description','instructions','week','target']);
            for (const node of host.querySelectorAll(':scope > [data-activity]')) {
                const activity = item.activities[Number(node.dataset.activity)];
                readStages(node,activity.stages,lesson(activity.lesson),false);
            }
            return;
        }
        // Lesson controls are written individually on input/change. Reading every
        // field on save would rewrite optional fields and reparse untouched music.
    }

    function readLessonControl(control) {
        const {item} = editor;
        const field = control.dataset.field;
        const variation = item.variations[editor.variation];
        const part = variation?.sections[editor.part];
        const value = controlValue(control);
        const layout = control.closest('#chartLayout');
        if (layout) {
            const text = value.trim();
            const values = text.split(/[ ,]+/).filter(Boolean);
            const chart = {...variation.chart,[field]:field === 'endings' ? values.map(entry => {
                const [bar,number] = /^\d+:\d+$/.test(entry) ? entry.split(':').map(Number) : [];
                return {bar,number};
            }) : values.map(Number)};
            variation.chart = chart;
            editor.layoutDraft = {...editor.layoutDraft,[field]:text};
            return;
        }
        if (field === 'assistanceDefault') {
            if (control.value) item.assistanceDefault = control.value;
            else delete item.assistanceDefault;
            return;
        }
        const stageNode = control.closest('[data-stage]');
        if (stageNode) {
            const stage = item.stages[Number(stageNode.dataset.stage)];
            stage[field] = field === 'count' ? Number(value) : value;
            if (field === 'name' && $('builderStage')) $('builderStage').innerHTML = options(pairs(item.stages),editor.stageId);
            if (field === 'key' && stage.id === editor.stageId) editor.previewKey = stage.key;
            if (field === 'variation') {
                const selected = M.effectiveVariation(item,stage);
                stage.section = '';
                for (const hand of hands) if (stage[hand] && selected?.[hand+'Allowed']?.length &&
                    !selected[hand+'Allowed'].includes(stage[hand])) stage[hand] = '';
            }
            if (field === 'variation' || field === 'section') stage.firstChord = stage.lastChord = 0;
            return;
        }
        const node = control.closest('[data-event], [data-bass-event]');
        if (node) {
            const event = part.events[Number(node.dataset.event ?? node.dataset.bassEvent)];
            if (control.closest('[data-harmony-change]')) {
                event.rawHarmonyChanges = [...node.querySelectorAll('[data-harmony-change]')].map(row => ({
                    original:event.rawHarmonyChanges?.[Number(row.dataset.harmonyChange)]?.original ?? event.harmonyChanges?.[Number(row.dataset.harmonyChange)],
                    amount:row.querySelector('[data-field="harmonyAmount"]').value,
                    unit:fieldReader(row,'harmonyUnit'),symbol:row.querySelector('[data-field="harmonySymbol"]').value
                }));
            } else {
                if (field === 'bass' && event.chartBass === undefined)
                    event.chartBass = event.bass || '';
                const raw = {chord:'rawChord',inversion:'rawInversion',pitches:'rawPitches',
                    lhVoicing:'rawLHVoicing',lhPitches:'rawLHPitches',bassMode:'rawBassMode',bassNotes:'rawBassNotes',
                    bassRhythm:'rawBassRhythm',bassLength:'rawBassLength',unit:'rawDurationUnit',amount:'rawDurationAmount'};
                if (field === 'lhOctave' || field === 'rhOctave' || field === 'techniqueOctave') {
                    const octaveField = field === 'techniqueOctave' ? 'rhTechniqueOctave' : field;
                    if (control.value === '') delete event[octaveField];
                    else event[octaveField] = value;
                } else {
                    event[raw[field] || field] = field === 'bassOctave' && control.value === '' ? null : value;
                }
                if (field === 'bassLength') {
                    if (!control.value) event.rawBassLength = '';
                    if (node.querySelector('[data-field="bassRhythm"]').value === '@block') event.rawBassRhythm = '@block';
                }
                if (field === 'bassMode' && value === 'custom' && event.rawBassRhythm === undefined) {
                    event.rawBassRhythm = '@block';
                    node.querySelector('[data-field="bassRhythm"]').value = '@block';
                }
            }
            return;
        }
        const parent = control.closest('#sectionSettings, #partForm') ? part : control.closest('#variationForm') ? variation : item;
        parent[field] = field === 'keys' ? value.split(/[ ,]+/).filter(Boolean) : field === 'count' ? Number(value) : value;
        if (parent === variation && field === 'name' && $('builderArrangement')) $('builderArrangement').innerHTML = arrangementOptions(item);
        if (parent === part && field === 'name') {
            const select = $('builderSection');
            select.options[editor.part].textContent = value;
        }
        if (field === 'key' || field === 'keys') {
            try {
                if (field === 'key') parent.key = M.parseNote(value).name;
                else parent.keys = [...new Set(parent.keys.map(key => M.parseNote(key).name))];
            } catch { /* Keep incomplete keys visible for correction. */ }
        }
    }

    function editorChartModel(draft = editor.item) {
        const item = cleanLesson(draft);
        const variation = item.variations[editor.variation];
        M.validateChartLayout(variation.chart);
        const key = item.keys.includes(editor.previewKey) ? editor.previewKey : item.key;
        const stage = {...M.stageDefaults(item),name:item.name || 'Lesson draft',variation:variation.id,key,rh:'',lh:''};
        const tempos = [['default','Default · ' + stage.tempo + ' BPM']];
        const hasTarget = M.number(item.targetTempo,30,240);
        if (hasTarget) tempos.unshift(['target','Target · ' + item.targetTempo + ' BPM']);
        const previewTempo = hasTarget && editor.previewTempo !== 'default' ? 'target' : 'default';
        if (previewTempo === 'target') stage.tempo = item.targetTempo;
        const score = M.resolve(stage,withTechniques(item),current().rhythms);
        return {...ChordChart.make(score,variation,key),tempos,previewTempo};
    }

    function barForSection(variation,index,item,within = 0) {
        const before = M.sectionSpans(variation.sections[index],event => draftDuration(event,item).ticks)[within]?.start ?? 0;
        return Math.floor((sectionStartTick(variation.sections,index,item)+before)/M.metres[item.metre].bar);
    }

    function editorTimeline(strict = false) {
        const {item,variation} = editor;
        const metre = M.metres[item.metre];
        let end = 0;
        const sections = [];
        const events = item.variations[variation].sections.flatMap((part,section) => {
            const sectionStart = end;
            const duration = event => {
                try { return draftDuration(event,item).ticks; }
                catch (error) {
                    if (strict) throw error;
                    return event.ticks;
                }
            };
            let spans, ticks;
            try {
                spans = M.sectionSpans(part,duration);
                ticks = M.sectionTicks(part,duration);
            } catch (error) {
                if (strict) throw error;
                spans = M.sectionSpans(part);
                ticks = M.sectionTicks(part);
            }
            const entries = spans.map(({event,start,end}) =>
                ({section,start:sectionStart+start,end:sectionStart+end,name:event.rawChord ?? writtenChord(event)}));
            end = sectionStart+ticks;
            sections.push({section,start:sectionStart,end});
            return entries;
        });
        return {metre,events,sections,barCount:Math.ceil(end/metre.bar)};
    }

    function selectedBuilderBars(score) {
        const timeline = $('builderTimeline');
        const from = timeline?.querySelector('[data-demo-start]').valueAsNumber;
        const to = timeline?.querySelector('[data-demo-end]').valueAsNumber;
        const bar = score.metre.bar;
        if (!Number.isInteger(from) || !Number.isInteger(to) || from >= to || from % bar || to % bar)
            return {issue:'Select whole bars to duplicate, delete or move them.'};
        const section = score.sections.find(span => from >= span.start && to <= span.end);
        if (!section) return {issue:'Select whole bars within one section to edit them.'};
        return {first:from/bar,last:to/bar-1,section:section.section};
    }

    function updateBuilderBarActions(score) {
        const status = $('builderBarSelection');
        if (!status) return;
        const {issue,section} = selectedBuilderBars(score);
        for (const action of ['copy','delete','earlier','later','transfer']) {
            const control = $('editorChartBody').querySelector('[data-action="builder-bar:'+action+'"]');
            control.disabled = Boolean(issue);
        }
        const message = issue || 'Select whole bars to duplicate, delete or move them.';
        if (status.textContent !== message) status.textContent = message;
        const destinations = $('builderMoveSection');
        if (!issue && destinations.dataset.source !== String(section)) {
            destinations.dataset.source = section;
            destinations.innerHTML = options([['','Choose a section'],...editor.item.variations[editor.variation].sections
                .flatMap((part,index) => index === section ? [] : [[index,part.name]]),['@new','New section']],'');
        }
    }

    function markEditorBars(host) {
        for (const bar of host.querySelectorAll('[data-chart-bar]')) {
            const index = Number(bar.dataset.chartBar);
            if (index === editor.chartBar) bar.setAttribute('aria-current','true');
            else bar.removeAttribute('aria-current');
        }
    }

    function barOperations() {
        const variation = editor.item.variations[editor.variation];
        const destinations = variation.sections.flatMap((part,index) => index === editor.part ? [] : [[index,part.name]]);
        return `<div class="builder-bar-actions">
            <div class="row">
                ${button('Add bar','builder-bar:add',true)} ${button('Duplicate selected','builder-bar:copy',true)}
                ${button('Delete selection','builder-bar:delete',true)} ${button('Move selection earlier','builder-bar:earlier',true)}
                ${button('Move selection later','builder-bar:later',true)}
            </div>
            <details id="builderBarHelp" class="builder-bar-help">
                <summary aria-label="Help with bar selection">?</summary>
                <div class="builder-bar-tooltip">
                    <p id="builderBarSelection" role="status">Select whole bars to duplicate, delete or move them.</p>
                    <p>The top row selects whole bars. Use the outer sliders below it to fine-tune Start and End. Drag the music note in the middle to scrub through the selected passage.</p>
                </div>
            </details>
        </div>
        <details>
            <summary>Move selection to section</summary>
            <div class="row">
                <label>Destination section <select id="builderMoveSection">${options([
                    ['', 'Choose a section'],...destinations,['@new','New section']
                ],'')}</select></label>
                ${button('Move to end of section','builder-bar:transfer',true)}
            </div>
        </details>${builderKeyboard()}`;
    }

    function builderKeyboard(id = 'builderKeyboard') {
        const white = [], black = [];
        for (let pitch = 21; pitch <= 108; pitch++) {
            const pitchClass = pitch % 12;
            const name = M.pitchName(pitch,'C') + (Math.floor(pitch/12)-1);
            const attributes = `data-preview-pitch="${pitch}" title="${esc(name)}"`;
            if ([1,3,6,8,10].includes(pitchClass)) {
                black.push(`<span class="preview-black-key" ${attributes} style="--key-position:${white.length}"></span>`);
            } else {
                white.push(`<span class="preview-white-key" ${attributes}>${pitchClass === 0 ? `<small>${name}</small>` : ''}</span>`);
            }
        }
        return `<div id="${id}" class="preview-keyboard">
            <div class="preview-keys" role="img" aria-label="88-key piano, A0 to C8. Blue keys show notes sounding in the arrangement.">
                ${white.join('')}${black.join('')}
            </div>
            <div class="preview-pedal" data-preview-pedal role="img" aria-label="Pedal up"></div>
        </div>`;
    }

    function keyboardPainter(keyboard) {
        const keys = new Map(Array.from(keyboard?.querySelectorAll('[data-preview-pitch]') || [],
            key => [Number(key.dataset.previewPitch),key]));
        const pedal = keyboard?.querySelector('[data-preview-pedal]');
        let lit = new Map();
        let previousScore, notes;
        return (score,tick,showPedal = true,includeSustain = true) => {
            if (!pedal) return;
            const playing = new Map();
            if (tick >= 0) {

                const strikeTicks = .085 / score.secondsPerTick;
                if (score !== previousScore) {
                    notes = M.soundingHits(score);
                    previousScore = score;
                }
                for (const hit of notes) {
                    if (hit.tick > tick) break;
                    if ((includeSustain ? hit.soundEnd ?? hit.end : hit.end) <= tick) continue;
                    const state = tick >= hit.end ? 'sustained' :
                        tick - hit.tick < strikeTicks ? 'struck' : 'pressed';
                    for (const pitch of hit.notes) {
                        const current = playing.get(pitch);
                        if (!current || state === 'struck' || (state === 'pressed' && current === 'sustained'))
                            playing.set(pitch,state);
                    }
                }
            }
            for (const pitch of lit.keys()) if (!playing.has(pitch)) {
                keys.get(pitch)?.removeAttribute('data-playing');
            }
            for (const [pitch,state] of playing) if (lit.get(pitch) !== state) {
                keys.get(pitch)?.setAttribute('data-playing',state);
            }
            lit = playing;
            const down = tick >= 0 && M.pedalDownBefore(score,Math.floor(tick)+1);
            pedal.hidden = !showPedal;
            const label = down ? 'Pedal down' : 'Pedal up';
            if (pedal.getAttribute('aria-label') !== label) pedal.setAttribute('aria-label',label);
            pedal.toggleAttribute('data-pedal-down',down);
        };
    }

    function selectEditorBar(bar) {
        const chartTop = $('editorChart').getBoundingClientRect().top;
        $('partForm')?.querySelectorAll('[data-chord-picker]').forEach(closeChordChoices);
        const index = Number(bar.dataset.chartBar);
        const {metre,sections,barCount} = editorTimeline();
        if (index >= barCount) return;
        const changed = editor.chartBar !== index;
        editor.chartBar = index;
        editor.demoRange = undefined;
        const start = index*metre.bar;
        const spans = sections.filter(section => section.start < start+metre.bar && section.end > start);
        const sameSection = spans.some(span => span.section === editor.part);
        if (spans.length && !sameSection) {
            editor.part = spans[0].section;
            draw();
        } else {
            updateChartEditor(editor.area !== 'presentation');
            const fills = $('barFills');
            if (changed && fills) {
                $('barPrecisePhrases').querySelectorAll('[data-phrase-event]').forEach(form => { form.hidden = true; form.open = false; });
                for (const row of fills.querySelectorAll('[data-existing-fill][open]')) row.open = false;
                resetFillForm();
            }
        }
        $('editorChartBody').querySelector('[data-chart-bar="' + index + '"]')?.focus({preventScroll:true});

        keepBuilderChartPosition(chartTop);
    }

    function keepBuilderChartPosition(chartTop) {
        keepBuilderPosition($('editorChart'),chartTop);
    }

    function keepBuilderPosition(anchor,top) {
        const fields = $('studioFields');
        fields.style.minHeight = '';
        const updatedTop = anchor.getBoundingClientRect().top;
        const currentScroll = window.scrollY;
        const scrollTop = Math.max(0,Math.round(currentScroll+updatedTop-top));
        const bodyEnd = currentScroll+document.body.getBoundingClientRect().bottom;
        const shortfall = scrollTop+document.scrollingElement.clientHeight-bodyEnd;
        // Leave just enough room to keep the chart in place when the next bar is shorter.
        if (scrollTop > 0 && shortfall > 0)
            fields.style.minHeight = Math.ceil(fields.getBoundingClientRect().height+shortfall)+'px';
        if (window.scrollY !== scrollTop) window.scrollTo(0,scrollTop);
    }

    function builderChartBars({sections,barCount,metre} = editorTimeline()) {
        const section = sections[editor.part];
        if (!section || editor.wholeArrangement) return {first:0,end:barCount};
        return {first:Math.floor(section.start/metre.bar),end:Math.min(barCount,Math.ceil(section.end/metre.bar))};
    }

    function renderBuilderChart(chart, timeline) {
        const host = $('editorChartBody');
        const {first,end} = builderChartBars(timeline);
        const lines = host.querySelector('.chart-lines');
        const {hintLevel} = ChordChart.preferences();
        lines.classList.toggle('hide-hints',hintLevel === 'off');
        const markup = chart ? ChordChart.markup(chart,true,first,end,hintLevel) :
            Array.from({length:Math.max(0,end-first)},(_,offset) => {
                const index = first+offset;
                return `<button type="button" class="alt" data-chart-bar="${index}">Bar ${index+1}</button>`;
            }).join(' ');
        if (editor.chartMarkup?.lines !== lines || editor.chartMarkup.markup !== markup) {
            lines.innerHTML = markup;
            editor.chartMarkup = {lines,markup};
        }
        markEditorBars(host);
        const range = $('builderTimeline');
        if (chart && range) paintPassage(host,chart.measures,
            Number(range.querySelector('[data-demo-start]').value),
            Number(range.querySelector('[data-demo-end]').value),chart.score.metre.bar);
    }

    const chartHintLevels = [...ChordChart.hintLevelOptions,['off','Off']];

    function updateChartEditor(keepControls = false) {
        const host = $('editorChartBody');
        if (!host) return;
        editor.resetBuilderDemo?.();
        const errorNode = $('builderChartError');
        let chart;
        try {
            chart = editorChartModel();
        } catch (error) {
            editor.chartValid = false;
            const score = editorTimeline();
            const previous = editor.liveChart?.variationIndex === editor.variation &&
                editor.liveChart.measures.length === score.barCount ? editor.liveChart : null;
            editor.chartBar = Math.min(editor.chartBar || 0,Math.max(0,score.barCount-1));
            const message = error.message + (previous ? ' Showing the last valid chart.' : '');
            const action = error.rhythmLocation ?
                'edit-rhythm-error:'+error.rhythmLocation.sourceStart+':'+error.rhythmLocation.lane : '';
            if (errorNode.firstChild?.textContent !== message ||
                (errorNode.querySelector('[data-action]')?.dataset.action || '') !== action) {
                errorNode.textContent = message;
                if (action) errorNode.insertAdjacentHTML('beforeend',' ' + button('Edit this rhythm',action,true));
            }
            editor.fallbackChart = previous;
            renderBuilderChart(previous,score);
            if (editor.area !== 'presentation' && !host.querySelector('[data-action="builder-bar:delete"]'))
                host.insertAdjacentHTML('beforeend',barOperations());
            if (!$('builderTimeline')) host.querySelector('.chart-lines').insertAdjacentHTML('afterend',passageTimeline('builderTimeline'));
            const timeline = $('builderTimeline');
            const length = score.sections.at(-1)?.end ?? 0;
            const draftRange = editor.demoRange;
            const keepRange = draftRange?.variation === editor.variation && draftRange.length === length;
            const from = keepRange ? draftRange.from : editor.chartBar*score.metre.bar;
            const to = keepRange ? draftRange.to : Math.min(length,from+score.metre.bar);
            timeline.querySelector('[data-demo-start]').max = timeline.querySelector('[data-demo-end]').max = length;
            timeline.querySelector('[data-demo-start]').value = from;
            timeline.querySelector('[data-demo-end]').value = to;
            for (const control of timeline.querySelectorAll('input')) control.disabled = true;
            if (previous) paintPassage(host,previous.measures,from,to,score.metre.bar);
            if (!$('editorMusicalPreview')) host.insertAdjacentHTML('beforeend',builderTransport(previous));
            for (const control of $('editorMusicalPreview').querySelectorAll('button,input,select')) control.disabled = true;
            updateBuilderBarActions(score);
            if ($('builderGuidance')) $('builderGuidance').hidden = !previous;
            markEditorBars(host);
            showSelectedChords({score});
            return;
        }
        errorNode.textContent = '';
        editor.chartValid = true;
        chart.variationIndex = editor.variation;
        editor.liveChart = chart;
        editor.chartBar = Math.min(editor.chartBar || 0,chart.measures.length-1);
        const measure = chart.measures[editor.chartBar];
        const spans = [...new Set(measure.segments.map(segment => segment.harmony.spanIndex))];
        const chordHints = spans.flatMap(index => chart.hints[index].filter(hint => {
            const tick = chart.score.events[index].start + hint.offset;
            return tick >= measure.start && tick < measure.end;
        }));
        let hints = [...chordHints,...(chart.score.positionedHints || []).filter(hint =>
            hint.tick >= measure.start && hint.tick < measure.start+chart.score.metre.bar)];
        if (keepControls && editor.chartHints?.length === hints.length) {
            const ordered = editor.chartHints.map(previous => hints.find(hint => hint.id === previous.id && hint.index === previous.index));
            if (ordered.every(Boolean)) hints = ordered;
        }
        const mark = hint => hint.review ? '<p class="chart-review">The music, library hint or preview key changed since this wording was last checked.</p>' : '';
        const presentation = editor.area === 'presentation';
        const layoutControl = presentation ? '#chartHintPosition' : '[data-action="builder-bar:add"]';
        if (!keepControls || !$('builderTimeline') || !host.querySelector(layoutControl)) host.innerHTML = `
            <label for="builderHintLevel">Chart hints</label>
            <select id="builderHintLevel">${options(chartHintLevels,ChordChart.preferences().hintLevel)}</select>
            <div class="chart-lines chart-lines--interactive"></div>
            ${passageTimeline('builderTimeline')}
            ${presentation ? `
                <div class="row">${button(measure.lineBreak ? 'Remove line break' : 'Start new line at this bar','builder-line-break',true)}</div>
                <h4>Bar ${editor.chartBar+1} hints</h4>
                ${chordHints.length ? '<p class="muted">A hint placed beyond its chord stays on that beat if you move or delete the chord.</p>' : ''}
                ${hints.map((hint,i) => `<div class="chart-hint-editor" data-hint-index="${i}">
                    <strong>${esc(chart.score.events[hint.index]?.name ?? 'Bar hint')}</strong>
                    ${hint.suggestion ? `<small> · ${hint.pending ? 'Suggested hint' : hint.decision?.text ? 'Approved suggestion' : 'Dismissed suggestion'}</small>` :
                        hint.automatic ? `<small> · Library hint: ${esc(hint.automatic)}</small>` : ''}
                    ${mark(hint)}
                    ${hint.pending || (hint.suggestion && hint.hidden && !hint.decision?.text) ? '' :
                        `<label>Position in bar<input data-hint-field="position" aria-describedby="hint-position-issue-${i}"
                        value="${esc(M.onsetLabel(Math.max(0,(hint.tick ?? chart.score.events[hint.index].start+hint.offset)-measure.start),chart.score.metre))}"></label>`}
                    <p id="hint-position-issue-${i}" data-hint-issue class="chart-review" role="status"></p>
                    <label>Wording<textarea data-hint-field="text" rows="2">${esc(hint.text)}</textarea></label>
                    <label>Hint level<select data-hint-field="level">${options(
                        hint.suggestion ? ChordChart.hintLevelOptions : [['','All levels'],...ChordChart.hintLevelOptions],hint.level ?? '')}</select></label>
                    ${hint.pending ? button('Approve hint','approve-chart-hint:'+i) + button('Dismiss suggestion','dismiss-chart-hint:'+i,true) :
                        hint.suggestion && hint.hidden && !hint.decision?.text ? button('Restore suggestion','restore-chart-hint:'+i,true) : `
                            <label><input type="checkbox" data-hint-field="show" ${hint.hidden ? '' : 'checked'}> Show on chart</label>
                            ${hint.review ? button('Keep wording','keep-chart-hint:'+i,true) : ''}
                            ${button(hint.suggestion ? 'Reset to suggestion' : hint.automatic ? 'Restore library wording' : 'Remove hint','restore-chart-hint:'+i,true)}`}
                    </div>`).join('')}
                <div class="studio-grid">
                    <label>Position in bar<input id="chartHintPosition" placeholder="e.g. 4, 4e or 4&amp;" value="1" aria-describedby="chartHintIssue"></label>
                    <label>Custom hint<textarea id="chartHintText" rows="2"></textarea></label>
                    <label>Hint level<select id="chartHintLevel">${options([['','All levels'],...ChordChart.hintLevelOptions],'')}</select></label>
                </div><p id="chartHintIssue" class="chart-review" role="status"></p>${button('Add hint','add-chart-hint',true)}` : barOperations()}
            ${presentation ? builderTransport(chart) : ''}`;
        const key = $('editorMusicalPreview').querySelector('[data-hint-field="key"]');
        key.value = chart.key;
        key.disabled = false;
        const tempo = $('builderPreviewTempo');
        tempo.disabled = false;
        if (tempo.options.length !== chart.tempos.length ||
            chart.tempos.some(([id,label],index) => tempo.options[index].value !== id || tempo.options[index].text !== label)) {
            tempo.innerHTML = options(chart.tempos,chart.previewTempo);
        }
        tempo.value = chart.previewTempo;
        renderBuilderChart(chart);
        const guide = $('builderGuidance');
        if (guide) {
            guide.hidden = false;
            ChordChart.prepareGuidance(chart,true);
            chart.bassWarnings = M.slashBassWarnings(chart.score);
            guide.lastElementChild.innerHTML = ChordChart.guidance(chart,editor.chartBar,true,true,true);
            paintSelectedPedal();
        }
        editor.chartHints = hints;
        showSelectedChords(chart);
        auditionDraft(chart);
    }

    function followBuilderBar(chart,index) {
        const panel = $('partForm');
        if (!panel || editor.chartBar === index) return;
        const chartTop = $('editorChart').getBoundingClientRect().top;
        const {start,end} = chart.measures[index];
        const sections = editorTimeline().sections.filter(section => section.start < end && section.end > start);
        editor.chartBar = index;
        if (sections.length && !sections.some(section => section.section === editor.part)) {
            const {item} = editor;
            const variation = item.variations[editor.variation];
            editor.part = sections[0].section;
            const part = variation.sections[editor.part];
            $('builderSectionControls').innerHTML = builderSectionControls(variation,part);
            panel.outerHTML = partForm(item,part);
            initialiseBarEditor();
            updateChordPreviews();
            refreshTimedNotes();
            if (!editor.wholeArrangement) renderBuilderChart(chart);
        }
        const fills = $('barFills');
        $('barPrecisePhrases').querySelectorAll('[data-phrase-event]').forEach(form => { form.hidden = true; form.open = false; });
        for (const row of fills.querySelectorAll('[data-existing-fill][open]')) row.open = false;
        showSelectedChords(chart);
        resetFillForm();
        markEditorBars($('editorChartBody'));
        return chartTop;
    }

    function showSelectedChords(chart) {
        if (!$('partForm')) return;
        const start = (editor.chartBar || 0)*chart.score.metre.bar;
        const measure = {start,end:start+chart.score.metre.bar};
        const heading = $('builderBarHeading');
        if (heading) heading.textContent = 'Bar ' + ((editor.chartBar || 0)+1);
        const pedal = $('barPedalRows');
        if (pedal && pedal.dataset.bar !== String(editor.chartBar || 0)) {
            pedal.dataset.bar = String(editor.chartBar || 0);
            const onset = $('barPedalOnset');
            onset.value = '';
            onset.removeAttribute('aria-invalid');
            $('barPedalIssue').textContent = '';
            refreshBarPedal();
        }
        const sections = editor.item.variations[editor.variation].sections;
        const choices = [], techniques = [], notesEntries = [];
        const visible = new Set();
        const chords = $('barMusicItems');
        for (const child of chords.querySelectorAll('[data-other-section]')) child.remove();
        const beatAt = tick => M.onsetLabel(tick-measure.start,chart.score.metre);
        const withinBar = tick => tick >= measure.start && tick < measure.end;
        let span = 0;
        sections.forEach((section,sectionIndex) => section.events.forEach((draft,index) => {
            const event = chart.score.events[span++];
            if (!event || event.end <= measure.start || event.start >= measure.end) return;
            const tick = Math.max(event.start,measure.start);
            const label = 'Beat '+beatAt(tick)+' · '+event.name;
            const local = sectionIndex === editor.part;
            const target = local ? String(index) : sectionIndex+'/'+index;
            choices.push([target,label]);
            if (local) {
                visible.add(String(index));
                const row = chords.querySelector(`[data-event="${index}"]`);
                row.querySelector('[data-event-label]').textContent = label;
                const repeats = (draft.chordRepeats || []).filter(offset => withinBar(event.start+offset));
                const repeatMarkup = repeats.map(offset => {
                    const onset = beatAt(event.start+offset);
                    return `<div class="row"><span>${esc(onset)} · Chord repeat /</span>
                        ${button('Remove repeat at '+onset,'repeat-remove:'+index+':'+offset,true)}</div>`;
                }).join('');
                const repeatEntries = row.querySelector('[data-repeat-entries]');
                if (repeatEntries.dataset.entries !== repeatMarkup) {
                    repeatEntries.innerHTML = repeatMarkup;
                    repeatEntries.dataset.entries = repeatMarkup;
                }
                const onset = row.querySelector('[data-chord-onset]');
                if (document.activeElement !== onset && !onset.hasAttribute('aria-invalid'))
                    onset.value = M.onsetLabel(event.start % chart.score.metre.bar,chart.score.metre);
            } else {
                const entry = document.createElement('div');
                entry.dataset.otherSection = '';
                entry.innerHTML = button(label+' · '+section.name,'inspect-music:chord:'+target,true);
                chords.insertBefore(entry,sectionIndex < editor.part ? chords.querySelector('[data-event]') : null);
            }
            const collect = (kind,entries,figures,description) => {
                figures?.forEach((figure,figureIndex) => {
                    const onset = event.start+figure.offset;
                    if (withinBar(onset)) entries.push({onset,markup:
                        button('Beat '+beatAt(onset)+' · '+description(figure),'inspect-music:'+kind+':'+target+':'+figureIndex,true)});
                });
            };
            collect('technique',techniques,draft.techniques,
                figure => M.get(current().techniques || [],figure.technique)?.name || figure.technique);
            collect('notes',notesEntries,draft.customPhrases,figure => figure.hand === 'LH' ? 'Left-hand notes' : 'Right-hand notes');
            if (editor.pendingTimedNotes?.get(draft)?.size)
                notesEntries.push({onset:tick,markup:button('Unfinished notes · '+event.name,'inspect-music:notes:'+target,true)});
        }));
        for (const row of chords.querySelectorAll('[data-event]')) row.hidden = !visible.has(row.dataset.event);
        const fills = sections[editor.part].customPhrases || [];
        const fillList = $('barFills');
        let hasFills = false;
        const sectionStart = editorTimeline().sections[editor.part].start;
        fills.forEach((fill,index) => {
            const tick = sectionStart+fill.offset;
            let row = fillList.querySelector('[data-existing-fill="'+index+'"]');
            if (!row) {
                row = document.createElement('details');
                row.className = 'builder-music-item';
                row.dataset.existingFill = index;
                row.innerHTML = '<summary></summary>'+button('Remove phrase','remove-bar-fill:'+index,true);
                fillList.append(row);
            }
            row.hidden = tick < measure.start || tick >= measure.end;
            hasFills ||= !row.hidden;
            row.querySelector('summary').textContent = row.hidden ? '' :
                'Beat '+beatAt(tick)+' · Grid · '+(fill.hand === 'RH' ? 'Right hand' : 'Left hand');
        });
        fillList.hidden = !hasFills;
        for (const [id,entries] of [['barTechniques',techniques],['barCustomNotes',notesEntries]]) {
            const group = $(id);
            group.hidden = !entries.length;
            const markup = entries.sort((a,b) => a.onset-b.onset).map(entry => entry.markup).join('');
            if (group.lastElementChild.dataset.entries !== markup) {
                group.lastElementChild.innerHTML = markup;
                group.lastElementChild.dataset.entries = markup;
            }
        }
        const target = $('barAddTarget');
        if (JSON.stringify(choices) !== target.dataset.choices) {
            target.innerHTML = options(choices,target.value);
            target.dataset.choices = JSON.stringify(choices);
        }
        target.closest('[data-add-target]').hidden = editor.barAddKind === 'pedal' || choices.length < 2;
        for (const button of $('barAddChord').querySelectorAll('[data-action^="bar-add-music:"]'))
            button.disabled = !choices.length;
    }

    function setChordEditor(row,kind) {
        const index = Number(row.dataset.event);
        const chord = editor.item.variations[editor.variation].sections[editor.part].events[index];
        if (kind === 'notes') {
            row.querySelector('[data-chord-editor]').value = editor.chordEditors?.get(chord) || 'chord';
            return openPrecisePhrase(index);
        }
        (editor.chordEditors ||= new WeakMap()).set(chord,kind);
        for (const fields of row.querySelectorAll('[data-music-editor]'))
            fields.hidden = fields.dataset.musicEditor !== kind;
        row.querySelector('[data-chord-editor]').value = kind;
    }

    function showBarAddFields(kind) {
        const panel = $('barAddChord');
        panel.querySelector('[data-bar-add-phrase]').hidden = kind !== 'phrase';
        if (kind === 'phrase') kind = editor.phraseEntryMethod === 'precise' ? 'notes' : 'fill';
        panel.querySelector('[data-bar-add-chord]').hidden = kind !== 'chord';
        panel.querySelector('[data-bar-add-other]').hidden = ['chord','fill','repeat','pedal'].includes(kind);
        panel.querySelector('[data-bar-add-repeat]').hidden = kind !== 'repeat';
        panel.querySelector('[data-add-target]').hidden = $('barAddTarget').options.length < 2;
        panel.querySelector('[data-bar-add-pedal]').hidden = kind !== 'pedal';
        panel.querySelector('[data-bar-add-fill]').hidden = kind !== 'fill';
        for (const row of $('barFills').querySelectorAll('[data-existing-fill][open]')) row.open = false;
        resetFillForm();
        for (const button of panel.querySelectorAll('[data-action^="bar-add-music:"]'))
            button.hidden = button.dataset.action !== 'bar-add-music:'+kind;
    }

    function editHintField(control) {
        if (control.dataset.hintField === 'key') {
            editor.previewKey = control.value;
            return updateChartEditor();
        }
        const row = control.closest('[data-hint-index]');
        const hint = row && editor.chartHints[Number(row.dataset.hintIndex)];
        if (hint?.pending || (hint?.suggestion && hint.hidden && !hint.decision?.text)) return;
        try { changeChartHint(control.dataset.hintField,row,control); }
        catch (error) { msg(error); }
    }

    function barHintPosition(control) {
        const {score,measures} = editor.liveChart;
        const {start} = measures[editor.chartBar];
        return start+timedNoteOnset(control.value.trim(),
            {start,end:start+score.metre.bar,metre:score.metre,withBar:false,location:'this bar'});
    }

    function barHintOwner(tick) {
        const {sections} = editorTimeline(true);
        const span = sections.find(({start,end}) => tick >= start && tick < end) ?? sections.at(-1);
        return {part:editor.item.variations[editor.variation].sections[span.section],start:span.start};
    }

    function editBarHint(command, row, control, hint) {
        const position = control || $('chartHintPosition');
        const issue = row?.querySelector('[data-hint-issue]') || $('chartHintIssue');
        try {
            if (command === 'add-chart-hint' || command === 'position') {
                const tick = barHintPosition(position);
                const text = row ? row.querySelector('[data-hint-field="text"]').value.trim() : $('chartHintText').value.trim();
                M.need(text,'Enter hint wording.');
                const {part,start} = barHintOwner(tick);
                if (hint?.index !== undefined) {
                    const {score} = editor.liveChart;
                    const event = score.events[hint.index];
                    if (tick === event.start+hint.offset) {
                        issue.textContent = '';
                        position.removeAttribute('aria-invalid');
                        return;
                    }
                    const chord = editor.item.variations[editor.variation].sections.flatMap(section => section.events)[hint.index];
                    const decisions = chord.chartHints ||= [];
                    const previous = decisions.find(decision => decision.id === hint.id);
                    if (!hint.automatic && tick >= event.start && tick < event.end) {
                        previous.offset = tick-event.start;
                        const label = M.onsetLabel(tick % score.metre.bar,score.metre);
                        position.value = label;
                        issue.textContent = '';
                        position.removeAttribute('aria-invalid');
                        return updateChartEditor(true);
                    }
                    if (previous) decisions.splice(decisions.indexOf(previous),1);
                    if (hint.automatic) decisions.push({id:hint.id,hidden:true});
                    if (!decisions.length) delete chord.chartHints;
                }
                if (hint?.index !== undefined || !hint) {
                    const level = row ? row.querySelector('[data-hint-field="level"]').value : $('chartHintLevel').value;
                    (part.chartHints ||= []).push({id:'bar:'+uid(),offset:tick-start,text,
                        hidden:Boolean(hint?.hidden),...(level ? {level} : {})});
                    const focused = document.activeElement === position;
                    updateChartEditor();
                    if (focused && row) {
                        const index = editor.chartHints.findIndex(entry => entry.id === part.chartHints.at(-1).id);
                        $('editorChartBody').querySelector('[data-hint-index="'+index+'"] [data-hint-field="position"]')?.focus();
                    }
                    return;
                }
                const owner = barHintOwner(hint.tick).part;
                const decision = owner.chartHints.find(entry => entry.id === hint.id);
                decision.offset = tick-start;
                if (owner !== part) {
                    owner.chartHints.splice(owner.chartHints.indexOf(decision),1);
                    (part.chartHints ||= []).push(decision);
                }
                position.value = M.onsetLabel(tick % editor.liveChart.score.metre.bar,editor.liveChart.score.metre);
            } else {
                const {part} = barHintOwner(hint.tick);
                const decision = part.chartHints.find(entry => entry.id === hint.id);
                if (command === 'restore-chart-hint') {
                    part.chartHints.splice(part.chartHints.indexOf(decision),1);
                    if (!part.chartHints.length) delete part.chartHints;
                    return updateChartEditor();
                }
                if (command === 'show') decision.hidden = !control.checked;
                if (command === 'level') {
                    if (control.value) decision.level = control.value;
                    else delete decision.level;
                }
                if (command === 'text') {
                    const wording = control.value.trim();
                    M.need(wording,'Enter hint wording.');
                    decision.text = wording;
                }
            }
            issue.textContent = '';
            control?.removeAttribute('aria-invalid');
            updateChartEditor(true);
        } catch (error) {
            issue.textContent = error.message;
            position?.setAttribute('aria-invalid','true');
        }
    }

    function changeChartHint(command, row, control) {
        M.need(editor.chartValid,'Correct the chart error before editing hints.');
        const chart = editor.liveChart;
        const hint = row && editor.chartHints[Number(row.dataset.hintIndex)];
        if (command === 'add-chart-hint' || command === 'position' || hint?.index === undefined)
            return editBarHint(command,row,control,hint);
        const {index} = hint;
        const event = editor.item.variations[editor.variation].sections.flatMap(part => part.events)[index];
        const hints = event.chartHints ||= [];
        const previous = hints.find(entry => entry.id === hint?.id);
        const decision = previous || {id:hint?.id ?? 'custom:' + uid()};
        if (command === 'approve-chart-hint') {
            M.need(hint.pending,'Choose a suggestion to approve.');
            const text = row.querySelector('[data-hint-field="text"]').value.trim();
            M.need(text,'Enter hint wording.');
            const level = row.querySelector('[data-hint-field="level"]').value;
            Object.assign(decision,{text,basis:hint.basis,key:chart.key,hidden:false});
            if (level) decision.level = level;
            else delete decision.level;
            if (!previous) hints.push(decision);
        } else if (command === 'dismiss-chart-hint') {
            M.need(hint.pending,'Choose a suggestion to dismiss.');
            decision.hidden = true;
            if (!previous) hints.push(decision);
        } else if (command === 'keep-chart-hint') {
            M.need(previous?.text && hint.review,'Choose wording that needs review.');
            previous.basis = hint.basis;
            previous.key = chart.key;
        } else if (command === 'restore-chart-hint') {
            if (hint.automatic && !hint.suggestion && previous?.hidden) {
                delete previous.text;
                delete previous.basis;
                delete previous.key;
            } else if (previous) hints.splice(hints.indexOf(previous),1);
        } else {
            if (command === 'show') decision.hidden = !control.checked;
            if (command === 'level') {
                if (control.value) decision.level = control.value;
                else delete decision.level;
            }
            if (command === 'text') {
                const text = control.value.trim();
                M.need(text,'Enter hint wording.');
                decision.text = text;
                decision.basis = hint.basis;
                decision.key = chart.key;
            }
            if (!previous) hints.push(decision);
        }
        if (!hints.length) delete event.chartHints;
        updateChartEditor(['text','show','level'].includes(command));
        if (command === 'text' && !editor.chartHints[Number(row.dataset.hintIndex)]?.review) {
            row.querySelector('.chart-review')?.remove();
            row.querySelector('[data-action^="keep-chart-hint:"]')?.remove();
        }
    }

    function draftDuration(event,item) {
        if (event.rawDurationAmount === undefined && event.rawDurationUnit === undefined) return {ticks:event.ticks};
        const bar = M.metres[item.metre].bar;
        const durationUnit = event.rawDurationUnit ?? event.durationUnit ?? (event.ticks % bar === 0 ? 'bars' : 'beats');
        const unit = durationUnit === 'bars' ? bar : durationUnit === 'beats' ? M.units[item.beatUnit] : M.units[durationUnit] || 1;
        const durationAmount = event.rawDurationAmount ?? event.durationAmount ?? event.ticks/unit;
        return {durationUnit,durationAmount,ticks:M.durationTicks(durationAmount,durationUnit,item)};
    }

    function applyDraftDuration(event,item) {
        if (event.rawDurationAmount === undefined && event.rawDurationUnit === undefined) return;
        const duration = draftDuration(event,item);
        const gap = M.spanTicks(event,duration.ticks)-duration.ticks;
        Object.assign(event,duration);
        if (gap) event.gapAfter = gap;
        else delete event.gapAfter;
        delete event.rawDurationAmount;
        delete event.rawDurationUnit;
    }

    function cleanEvent(event,item) {
        if (event.rawChord !== undefined) {
            const {chord,bass} = M.parseChordSymbol(event.rawChord);
            event.chord = chord;
            if (bass !== (event.chartBass ?? event.bass ?? '')) event.chartBass = bass;
        }
        const spelledPitches = (text,lane) => {
            const entries = text.trim().split(/\s+/).filter(Boolean)
                .map(label => ({label,pitch:M.parseNote(label,true)})).sort((a,b) => a.pitch-b.pitch);
            (event.noteSpellings ||= {})[lane] = entries.map(({label}) => label);
            return entries.map(({pitch}) => pitch);
        };
        if (!event.bassPart && !event.voicing?.lh && event.lhInversion === undefined && event.rawLHVoicing !== undefined) {
            event.bassPart = {followHand:true,...(event.lh ? {rhythm:event.lh} : {})};
            event.lh = '';
        }
        if (['rawBassMode','rawBassNotes','rawBassRhythm','rawBassLength'].some(field => event[field] !== undefined)) {
            const previous = event.bassPart;
            const mode = bassMode(event);
            const notes = mode === 'rest' ? [] : mode === 'custom' ?
                event.rawBassNotes === undefined ? previous?.notes || [] : spelledPitches(event.rawBassNotes,'bass') : undefined;
            M.need(mode !== 'custom' || notes.length,'Enter bass pitches with octaves.');
            if (mode !== 'custom' && event.noteSpellings) delete event.noteSpellings.bass;
            const selected = bassRhythmValue(event);
            const rhythm = mode === 'custom' && event.rawBassRhythm === undefined && event.rawBassMode === 'custom' ?
                '@block' : selected;
            const ticks = rhythm !== '@block' || mode === 'rest' ? undefined :
                event.rawBassLength === undefined ? previous?.ticks :
                event.rawBassLength === '' ? undefined : M.durationTicks(event.rawBassLength,'beats',item);
            if (!previous && !event.voicing?.lh && event.lhInversion === undefined) event.lh = '';
            event.bassPart = mode === 'rest' ? {notes:[]} :
                {...(notes !== undefined ? {notes} : {}),rhythm,
                    ...(ticks ? {ticks} : {})};
        }
        for (const [hand,rawMode,rawPitches] of [
            ['lh',event.rawLHVoicing,event.rawLHPitches],['rh',event.rawInversion,event.rawPitches]
        ]) {
            if (rawMode === undefined && rawPitches === undefined) continue;
            const explicit = event.voicing?.[hand];
            const mode = rawMode ?? (explicit || rawPitches !== undefined ? 'custom' : event.inversion);
            if (hand === 'lh') delete event.lhInversion;
            if (mode !== 'custom' && event.noteSpellings) delete event.noteSpellings[hand];
            if (mode === 'custom' || mode === 'rest') {
                const pitches = mode === 'rest' ? [] : rawPitches === undefined ? explicit ??
                    (hand === 'rh' && event.custom ? M.eventNotes(event,item,item.key).rh : []) :
                    spelledPitches(rawPitches,hand);
                const handName = hand === 'lh' ? 'Left-hand' : 'Right-hand';
                M.need(mode === 'rest' || pitches.length,
                    handName + ' voicing is set to Explicit notes. Enter notes with octaves or choose No notes.');
                M.need(pitches.length <= 16 && pitches.every(pitch => M.integer(pitch,21,108)) &&
                    new Set(pitches).size === pitches.length,'Use up to 16 distinct piano pitches.');
                (event.voicing ||= {})[hand] = pitches;
                if (hand === 'rh') {
                    event.inversion = 0;
                    event.custom = null;
                }
            } else {
                if (event.voicing) delete event.voicing[hand];
                if (hand === 'lh') {
                    event.lhInversion = Number(mode);
                    M.need(M.integer(event.lhInversion,0,M.qualities[event.chord.quality].length-1),'Choose an available left-hand inversion.');
                }
                if (hand === 'rh') {
                    event.inversion = Number(mode);
                    event.custom = null;
                    M.need(event.inversion < M.qualities[event.chord.quality].length,'Choose an available inversion.');
                }
            }
        }
        if (event.noteSpellings && !Object.keys(event.noteSpellings).length) delete event.noteSpellings;
        if (event.voicing && !Object.keys(event.voicing).length) delete event.voicing;
        applyDraftDuration(event,item);
        if (event.rawHarmonyChanges) {
            event.harmonyChanges = event.rawHarmonyChanges.map(({amount,unit,symbol,original},index) => {
                try { return {...original,offset:M.durationTicks(Number(amount),unit,item),...M.parseChordSymbol(symbol)}; }
                catch (error) { throw Error('Harmonic change ' + (index+1) + ': ' + error.message); }
            });
        }
        M.chordRepeats(event);
        M.need(!event.pedalActions?.some(entry => entry.onset !== undefined),
            'Enter a valid pedal onset within the span.');
        M.pedalActions(event);
        for (const field of ['rawChord','rawInversion','rawPitches','rawLHVoicing','rawLHPitches','rawBassMode','rawBassNotes','rawBassRhythm','rawBassLength','rawHarmonyChanges','techniqueOffset']) delete event[field];
        return event;
    }

    function cleanLesson(draft) {
        const item = M.copy(draft);
        delete item.techniqueDefinitions;
        ContentLibrary.removeSectionRhythms(item);
        if (item.type === 'unstructured') return item;

        const metre = M.metres[item.metre];
        for (const variation of item.variations) {
            let sectionStart = 0;
            for (const part of variation.sections) {
                let next = 0;
                for (const event of part.events) {
                    const start = event.startTick ?? next;
                    const chord = writtenChord(event);
                    try {
                        cleanEvent(event,item);
                        next = start + M.spanTicks(event);
                    } catch (error) {
                        const tick = sectionStart + start;
                        const bar = Math.floor(tick / metre.bar) + 1;
                        const arrangement = item.variations.length > 1 ? variation.name + ' · ' : '';
                        throw new Error(arrangement + 'Bar ' + bar + ', beat ' + M.onsetLabel(tick,metre) +
                            ' · ' + chord + '. ' + error.message, {cause:error});
                    }
                }
                M.need(!part.pedalActions?.some(entry => entry.onset !== undefined),'Enter a valid pedal onset within the bar.');
                sectionStart += M.sectionTicks(part);
            }
        }
        return item;
    }

    function registerAssignedRhythm(lesson,hand,id,arrangementChoices) {
        if (!id || id === '@block') return;
        const lessonChoices = lesson[hand+'Allowed'];
        if (!lessonChoices.includes(id)) lessonChoices.push(id);
        if (arrangementChoices?.length && !arrangementChoices.includes(id)) arrangementChoices.push(id);
    }

    function registerLessonRhythms(item) {
        // A draft can contain assignments made before the builder registered them automatically.
        if (item.type === 'unstructured') return;
        for (const hand of hands) {
            registerAssignedRhythm(item,hand,item[hand]);
            for (const arrangement of item.variations) {
                const choices = arrangement[hand+'Allowed'];
                registerAssignedRhythm(item,hand,arrangement[hand],choices);
                for (const section of arrangement.sections) {
                    for (const chord of section.events) registerAssignedRhythm(item,hand,chord[hand],choices);
                }
            }
        }
    }

    function updateChordPreviews() {
        const host = $('partForm');
        if (!host) return;
        const item = editor.item;
        const events = item.variations[editor.variation].sections[editor.part].events;
        const metre = M.metres[item.metre];
        const spans = editorTimeline().events.filter(span => span.section === editor.part);
        const lastValid = editor.chordSummaries ||= new WeakMap();
        for (const row of host.querySelectorAll('[data-event]')) {
            const draft = events[Number(row.dataset.event)];
            for (const hand of row.querySelectorAll('[data-hand-voicing]')) {
                const mode = hand.querySelector('[data-field]').value;
                hand.querySelector('[data-explicit-pitches]').hidden = mode !== 'custom';
                hand.querySelector('[data-voicing-octave]').hidden = mode === 'custom' || mode === 'rest';
            }
            const bass = row.querySelector('[data-bass-part]');
            const bassModeControl = bass.querySelector('[data-field="bassMode"]');
            const preview = row.querySelector('[data-chord-preview]');
            const summary = row.querySelector('[data-chord-summary]');
            const stale = row.querySelector('[data-chord-stale]');
            const issue = row.querySelector('[data-chord-error]');
            try {
                const event = cleanEvent(M.copy(draft),item);
                bassModeControl.value = bassMode(event);
                const bassLabel = bass.querySelector('[data-field="bass"]').closest('label');
                bassLabel.firstChild.textContent = 'Bass note (blank uses '+(event.chartBass || 'chord root')+')';
                const notes = M.eventNotes(event,item,M.parseNote(item.key).name);
                M.resolveFigures(event,notes,event.customPhrases?.some(figure => figure.offset+figure.ticks > event.ticks)
                    ? timedNoteContext(Number(row.dataset.event)).arrangementRemaining : event.ticks);
                M.techniqueFigures(event,notes,current().techniques || []);
                const start = spans[Number(row.dataset.event)].start;
                const where = ' · Bar ' + (Math.floor(start / metre.bar)+1) +
                    ', beat ' + beatText(1 + (start % metre.bar)/metre.beat);
                const left = event.bassPart ?
                    'LH '+(notesText(notes.lh,notes.rootPc,item.key,notes.noteSpellings?.lh) || 'rest')+
                    ' · Bass '+(notesText(notes.bassNotes,notes.rootPc,item.key,notes.noteSpellings?.bass) || 'rest') :
                    notes.explicitLH ? 'LH '+(notesText(notes.lh,notes.rootPc,item.key,notes.noteSpellings?.lh) || 'rest') :
                    'Bass '+esc(notes.bassName);
                summary.innerHTML = `<b>${esc(notes.name)}</b> · ${left} ·
                    RH ${notesText(notes.rh,notes.rootPc,item.key,notes.noteSpellings?.rh) || 'rest'} ·
                    ${esc(beatText(event.ticks/M.units[item.beatUnit]))} tempo beats${where}${event.customPhrases?.length ?
                    ' · ' + event.customPhrases.length + ' timed figure(s)' : ''}`;
                lastValid.set(draft,summary.innerHTML);
                preview.hidden = false;
                stale.hidden = true;
                issue.hidden = true;
                issue.textContent = '';
            } catch (error) {
                const previous = lastValid.get(draft);
                summary.innerHTML = previous || '';
                preview.hidden = !previous;
                stale.hidden = false;
                issue.textContent = error.message;
                issue.hidden = false;
            }
            bass.querySelector('[data-bass-preset]').hidden = bassModeControl.value !== 'preset';
            bass.querySelector('[data-bass-notes]').hidden = bassModeControl.value !== 'custom';
            const bassRhythm = bass.querySelector('[data-field="bassRhythm"]');
            const value = bassRhythmValue(draft);
            const inherited = bassInheritance(item,value);
            const inheritedOption = bassRhythm.querySelector('option[value="@inherit"]');
            if (inherited && !inheritedOption) bassRhythm.add(new Option(inherited,'@inherit'),0);
            else if (inherited && inheritedOption.textContent !== inherited) inheritedOption.textContent = inherited;
            else if (!inherited) inheritedOption?.remove();
            bassRhythm.value = value === '@inherit' && !inherited ? '@block' : value;
            bass.querySelector('[data-field="bassLength"]').closest('label').hidden =
                bassModeControl.value === 'rest' || bassRhythm.value !== '@block';
        }
        const summary = $('sectionDurationSummary');
        try { for (const event of events) cleanEvent(M.copy(event),item); }
        catch {
            summary.textContent = 'Complete the chord rows to see the section duration.';
            return;
        }
        const describe = ticks => beatText(ticks/metre.bar) + ' bars · ' +
            beatText(ticks/M.units[item.beatUnit]) + ' tempo beats';
        const sections = item.variations[editor.variation].sections;
        try { summary.textContent = 'Section length: ' + describe(draftSectionTicks(sections[editor.part],item)); }
        catch (error) { summary.textContent = error.message; return; }
        if (sections.length > 1) {
            try {
                const total = sectionStartTick(sections,sections.length,item);
                summary.textContent += ' · Full variation: ' + describe(total);
            } catch { /* Another section has unfinished chord rows. */ }
        }
    }

    function nearestStop(value,available) {
        const index = available.findIndex(tick => tick >= value);
        if (index < 0) return available.at(-1);
        if (index === 0) return available[0];
        const next = available[index], previous = available[index-1];
        return value-previous <= next-value ? previous : next;
    }

    async function prepareScrubAudio() {
        try {
            ac ||= new (window.AudioContext || window.webkitAudioContext)();
            if (ac.state !== 'running') await ac.resume();
            return ac;
        } catch {
            return null;
        }
    }
    function releaseScrubAudio(gesture,tick) {
        gesture.voices = (gesture.voices || []).filter(voice => {
            if (tick !== undefined && voice.from <= tick && tick < voice.to) return true;
            voice.release?.();
            return false;
        });
    }
    async function soundScrubAudio(gesture,tick,score,pedal,isCurrent) {
        try {
            const context = await gesture.audio;
            if (!context || !isCurrent() || gesture.tick !== tick) return;
            gesture.instrument ||= PianoInstrument.prepare(context,() => {});
            const instrument = await gesture.instrument;
            if (!isCurrent() || gesture.tick !== tick) return;
            gesture.notes ||= M.soundingHits(score);
            const previous = gesture.audioTick;
            gesture.audioTick = tick;
            const from = previous ?? gesture.start;
            const forward = tick >= from;
            releaseScrubAudio(gesture,tick);
            const attacks = gesture.notes.filter(hit => {
                if (hit.tick === tick) return true;
                if (forward) return hit.tick > from && hit.tick < tick || previous === undefined && hit.tick === from;
                return false;
            });
            const at = context.currentTime+.01;
            for (const hit of attacks) {
                const end = pedal ? hit.soundEnd ?? hit.end : hit.end;
                // A fast swipe may pass a complete note between pointer events.
                const duration = Math.max(.04,(end-Math.max(tick,hit.tick))*score.secondsPerTick);
                for (const pitch of hit.notes) {
                    const release = instrument.note(pitch,at,at+duration,.06);
                    if (end > tick) gesture.voices.push({from:hit.tick,to:end,release});
                }
            }
        } catch {
            // Inspection remains available if the instrument cannot start.
        }
    }

    function passageChartTick(chart,timing,stops,node,x,from,to) {
        const {left,width} = node.getBoundingClientRect();
        const {bar,beat} = chart.score.metre;
        const {start,end} = chart.measures[Number(node.dataset.chartBar)];
        const position = start+Math.min(end-start-.001,Math.max(0,(x-left)/width*bar));
        const slots = timing.slots(start+Math.floor((position-start)/beat)*beat);
        const tick = slots.findLast(tick => tick <= position);
        return tick >= to ? passageScrubStops(stops,from,to).at(-1) : Math.max(from,tick);
    }

    function bindChartScrub(host,{canStart,tickAt,move,finish,tap,click}) {
        let drag, suppressClick = false;

        function chartLane(bar) {
            const row = bar.closest('.chart-line');
            const {top,bottom} = bar.getBoundingClientRect();
            const middle = (top+bottom)/2;
            return [...row.querySelectorAll('[data-chart-bar]')].flatMap(node => {
                const rect = node.getBoundingClientRect();
                return rect.width && middle >= rect.top && middle < rect.bottom ?
                    [{index:Number(node.dataset.chartBar),left:rect.left,right:rect.right}] : [];
            });
        }

        function update(x,gesture) {
            // Scrubbing follows horizontal movement across the visual row where it started.
            const target = gesture.lane.find(({left,right}) => x >= left && x < right);
            const bar = target && host.querySelector(`[data-chart-bar="${target.index}"]`);
            if (!bar) return;
            const tick = tickAt(bar,x);
            if (gesture.tick === tick) return;
            gesture.tick = tick;
            move(tick,gesture,() => drag === gesture && host.isConnected);
        }

        function end() {
            if (!drag) return;
            const gesture = drag;
            drag = undefined;
            if (!gesture.scrubbing) return;
            releaseScrubAudio(gesture);
            finish?.();
        }

        host.onpointerdown = event => {
            suppressClick = false;
            const bar = event.target.closest('[data-chart-bar]');
            if (!bar || !event.isPrimary || event.button !== 0 || !canStart(bar) ||
                event.target.closest('[data-technique-ref]')) return;
            const {pointerId: pointer,clientX:x,clientY:y} = event;
            drag = {pointer,x,y,lane:chartLane(bar),start:tickAt(bar,x),audio:prepareScrubAudio()};
        };
        host.onpointermove = event => {
            if (drag?.pointer !== event.pointerId) return;
            if (!drag.scrubbing) {
                const dx = Math.abs(event.clientX-drag.x), dy = Math.abs(event.clientY-drag.y);
                if (dx < 4 || dx < dy) return;
                drag.scrubbing = suppressClick = true;
                host.setPointerCapture(event.pointerId);
            }
            update(event.clientX,drag);
        };
        host.onpointerup = event => {
            if (drag?.pointer !== event.pointerId) return;
            if (!drag.scrubbing) tap?.(drag.start);
            end();
        };
        host.onpointercancel = event => { if (drag?.pointer === event.pointerId) end(); };
        host.onlostpointercapture = event => {
            // Implicit touch capture can move from the bar to the host at drag start.
            if (drag?.pointer === event.pointerId && !host.hasPointerCapture(event.pointerId)) end();
        };
        host.onclick = event => {
            if (suppressClick && event.detail > 0) {
                event.preventDefault();
                event.stopPropagation();
                suppressClick = false;
            } else click?.(event);
        };
    }

    function bindPassagePlayhead(control, {stops, beat, move, finish}) {
        let gesture;
        const begin = () => ({start:control.valueAsNumber,audio:prepareScrubAudio()});
        const end = () => {
            if (!gesture) return;
            releaseScrubAudio(gesture);
            gesture = undefined;
            finish?.();
        };
        control.onpointerdown = event => {
            if (event.isPrimary && event.button === 0) gesture = begin();
        };
        control.oninput = () => {
            const tick = gesture ? nearestStop(control.valueAsNumber,stops()) : control.valueAsNumber;
            if (tick === undefined) return;
            control.value = tick;
            if (gesture?.tick === tick) return;
            const current = gesture;
            if (current) current.tick = tick;
            move(tick,current,() => gesture === current && control.isConnected);
        };
        control.onpointerup = () => {
            const current = gesture;
            setTimeout(() => { if (gesture === current) end(); },0);
        };
        control.onchange = control.onpointercancel = control.onlostpointercapture = end;
        control.onkeydown = event => {
            const {key} = event;
            if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(key)) return;
            event.preventDefault();
            const available = stops();
            const current = control.valueAsNumber;
            let next;
            if (key === 'Home') next = available[0];
            else if (key === 'End') next = available.at(-1);
            else if (key === 'PageUp' || key === 'PageDown')
                next = nearestStop(current+(key === 'PageUp' ? beat() : -beat()),available);
            else if (key === 'ArrowRight' || key === 'ArrowUp') next = available.find(tick => tick > current);
            else next = available.findLast(tick => tick < current);
            if (next === undefined || next === current) return;
            control.value = next;
            move(next);
            finish?.();
        };
    }

    function paintBarGuidance(node,tick,inspecting) {
        let currentRow;
        for (const row of node.querySelectorAll('[data-guidance-start]')) {
            const active = Number(row.dataset.guidanceStart) <= tick && tick < Number(row.dataset.guidanceEnd);
            row.classList.toggle('is-active',active);
            if (active) currentRow = row;
        }
        for (const group of node.querySelectorAll('[data-from][data-to]'))
            group.classList.toggle('is-active',Number(group.dataset.from) <= tick && tick < Number(group.dataset.to));
        for (const button of node.querySelectorAll('[data-inspect-tick]')) {
            const selected = String(inspecting && Number(button.dataset.inspectTick) === tick);
            if (button.getAttribute('aria-pressed') !== selected) button.setAttribute('aria-pressed',selected);
        }
        return currentRow;
    }

    function bindBarGuidance(node,inspect,openTechnique) {
        node.onclick = event => {
            const ref = event.target.closest('[data-technique-ref]');
            const timing = event.target.closest('[data-inspect-tick]');
            if (ref && openTechnique) openTechnique(ref.dataset.techniqueRef);
            else if (timing) inspect(Number(timing.dataset.inspectTick));
        };
    }

    function passageTimeline(id, playback = false) {
        return `<div id="${id}" role="group" aria-label="${playback ? 'Playback passage' : 'Preview passage'}">
            <div class="demo-range-labels"><strong data-demo-range-summary></strong></div>
            <div class="demo-range">
                <input type="range" data-demo-start aria-label="${playback ? 'Start bar' : 'Preview start'}" min="0" step="1" value="0">
                <input type="range" data-demo-end aria-label="${playback ? 'End bar' : 'Preview end'}" min="0" step="1">
            </div>
            <div class="passage-fine-range" role="group" aria-label="Fine adjustment and scrubbing">
                ${['start','scrub','end'].map(edge => edge === 'scrub' ? `<div class="passage-scrub">
                    <label for="${id}-scrub">Scrub</label>
                    <input type="range" id="${id}-scrub" data-demo-seek aria-label="Playback position" min="0" step="1" value="0">
                </div>` : `<div class="builder-fine-endpoint">
                    <div class="builder-fine-label">
                        <label for="${id}-fine-${edge}">${edge === 'start' ? 'Start' : 'End'}</label>
                        <span data-demo-fine-position>—</span>
                    </div>
                    <input type="range" id="${id}-fine-${edge}" data-demo-fine="${edge}" min="0" step="1" value="0">
                </div>`).join('')}
            </div>
        </div>`;
    }

    function bindPassageBoundaryKeys(control,stops,barSize) {
        control.onkeydown = event => {
            const key = event.key;
            if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(key)) return;
            event.preventDefault();
            const available = stops();
            const current = control.valueAsNumber;
            let next;
            if (key === 'Home') next = available[0];
            else if (key === 'End') next = available.at(-1);
            else if (key === 'PageUp' || key === 'PageDown')
                next = nearestStop(current+(key === 'PageUp' ? 1 : -1)*barSize(),available);
            else if (key === 'ArrowRight' || key === 'ArrowUp') next = available.find(tick => tick > current);
            else next = available.findLast(tick => tick < current);
            if (next === undefined || next === current) return;
            control.value = next;
            control.oninput();
            control.onchange();
        };
    }

    function passageFineEndpoints(timeline) {
        return [...timeline.querySelectorAll('[data-demo-fine]')].map(control => {
            const parent = control.closest('.builder-fine-endpoint');
            return {control,start:control.dataset.demoFine === 'start',label:parent.querySelector('label'),
                position:parent.querySelector('[data-demo-fine-position]')};
        });
    }

    function passageTimingStops(chart) {
        const {score,rhythm} = chart;
        const stops = new Set([
            ...rhythm.hits.map(hit => hit.tick),
            ...score.harmonies.map(harmony => harmony.start),
            ...(score.pedal || []).map(cue => cue.tick)
        ]);
        for (let tick = 0; tick < score.ticks; tick += score.metre.beat) stops.add(tick);
        return [...stops].filter(tick => tick >= 0 && tick < score.ticks).sort((a,b) => a-b);
    }

    function passageChartTiming(chart,stops) {
        const {metre} = chart.score;
        const {bar,beat} = metre;
        const subdivisions = new Map();
        for (const tick of stops) {
            const start = Math.floor(tick/beat)*beat;
            if (start === tick) continue;
            if (!subdivisions.has(start)) subdivisions.set(start,[]);
            subdivisions.get(start).push(tick);
        }
        const slots = start => [start,...(subdivisions.get(start) || []),start+beat];
        const counts = document.createElement('div');
        counts.className = 'practice-chart-counts';
        counts.setAttribute('aria-hidden','true');
        let activeBar, activeChord;

        function clear() {
            activeBar?.removeAttribute('data-beat');
            activeBar?.removeAttribute('data-inspected-onset');
            activeChord?.classList.remove('is-active');
            counts.remove();
            activeBar = activeChord = undefined;
        }

        function paint(node,index,tick,from,to,inspecting,showBeat = true) {
            if (!node) return clear();
            const {start,end,segments} = chart.measures[index];
            if (activeBar !== node) {
                clear();
                activeBar = node;
                const labels = [];
                for (let tick = start; tick < end; tick += beat) {
                    const timing = slots(tick);
                    for (let i = 0; i < timing.length-1 && timing[i] < end; i++) {
                        const onset = M.onsetLabel(timing[i],metre);
                        const label = i === 0 ? onset : onset.replace(/^\d+/,'');
                        labels.push(`<span style="left:${100*(timing[i]-start)/bar}%;width:${100*(Math.min(end,timing[i+1])-timing[i])/bar}%">${esc(label)}</span>`);
                    }
                }
                counts.innerHTML = labels.join('');
                node.append(counts);
            }
            const segment = segments.findLast(segment => tick >= segment.from && tick < segment.to);
            const chord = segment && node.querySelector(`[data-chart-chord="${segment.index}"]`);
            if (activeChord !== chord) {
                activeChord?.classList.remove('is-active');
                chord?.classList.add('is-active');
                activeChord = chord;
            }
            const beatStart = Math.floor(tick/beat)*beat;
            const next = inspecting ? slots(beatStart).find(slot => slot > tick) : beatStart+beat;
            const highlightStart = Math.max(inspecting ? tick : beatStart,from);
            const highlightEnd = Math.min(next ?? end,end,to);
            node.toggleAttribute('data-beat',showBeat);
            if (inspecting) node.dataset.inspectedOnset = M.onsetLabel(Math.floor(tick),metre);
            else node.removeAttribute('data-inspected-onset');
            node.style.setProperty('--beat-start',100*(highlightStart-start)/bar+'%');
            node.style.setProperty('--beat-width',100*(highlightEnd-highlightStart)/bar+'%');
        }

        return {slots,paint,clear};
    }

    function passageScrubStops(stops,from,to) {
        return [from,...stops.filter(tick => tick > from && tick < to)];
    }

    function setPassageScrubBounds(control,from,to) {
        const tick = control.valueAsNumber;
        control.min = from;
        control.max = to-1;
        control.value = passageTick(tick,from,to);
    }

    function paintFineEndpoint(endpoint,chart,from,to,stops,keepStops) {
        const {control,start,label,position} = endpoint;
        const {metre} = chart.score;
        const current = start ? from : to;
        const barIndex = Math.floor((start ? from : to-1)/metre.bar);
        const bar = chart.measures[barIndex];
        if (!keepStops) {
            const min = start ? bar.start : Math.max(bar.start,from+1);
            const max = start ? Math.min(bar.end,to)-1 : bar.end;
            const boundary = start ? bar.start : bar.end;
            const available = stops.filter(tick => tick >= min && tick <= max);
            endpoint.stops = [...new Set([...available,boundary,current])].sort((a,b) => a-b);
            control.max = endpoint.stops.length-1;
            control.value = endpoint.stops.indexOf(current);
            control.disabled = endpoint.stops.length < 2;
        }
        label.textContent = (start ? 'Start' : 'End')+' · Bar '+(barIndex+1);
        const beat = current === bar.end ? 'End of bar' : 'Beat '+M.onsetLabel(current-bar.start,metre);
        position.textContent = beat;
        control.setAttribute('aria-valuetext',beat);
    }

    function passageTick(tick,from,to) {
        return Math.max(from,Math.min(to-1,tick));
    }

    function passageRangeLabel(first,last) {
        return first === last ? 'Bar '+(first+1) : 'Bars '+(first+1)+'–'+(last+1);
    }

    function paintPassage(chartNode,measures,from,to,barTicks) {
        for (const bar of chartNode.querySelectorAll('[data-chart-bar]')) {
            const measure = measures[Number(bar.dataset.chartBar)];
            if (!measure) continue;
            const start = Math.max(from,measure.start);
            const end = Math.min(to,measure.end);
            bar.toggleAttribute('data-in-passage',start < end);
            if (start >= end) continue;
            bar.style.setProperty('--passage-from',100*(start-measure.start)/barTicks+'%');
            bar.style.setProperty('--passage-to',100*(end-measure.start)/barTicks+'%');
        }
    }

    function builderTransport(chart) {
        return `<details id="builderPreview" ${editor.previewOpen === false ? '' : 'open'}>
            <summary>Preview</summary>
            <div id="editorMusicalPreview" role="group" aria-label="Demo transport">
            <div class="studio-grid">
                <label>Preview key <select data-hint-field="key">${options(editor.item.keys.map(key => [key,key]),chart?.key)}</select></label>
                <label>Preview tempo <select id="builderPreviewTempo"></select></label>
            </div>
            <div class="row">
                ${button('Demo','audition-bar')} ${button('Pause','pause',true)}
                ${button('Restart','restart',true)} ${button('Stop','stop',true)}
                <label><input type="checkbox" data-demo-loop> Loop</label>
            </div>
            <span data-audition-status role="status"></span>
            <div class="studio-grid">${PianoInstrument.volumeControls()}</div>
            </div>
        </details>`;
    }

    function auditionDraft(chart, chord, autoplay = false) {
        if (autoplay) {
            editor.resetBuilderDemo?.();
            $('builderPreview').open = true;
        }
        const panel = $('editorMusicalPreview');
        const guide = $('builderGuidance');
        const timeline = $('builderTimeline');
        const chartNode = $('editorChartBody');
        const measure = chart.measures[editor.chartBar];
        const length = chart.score.ticks;
        const {first,end} = builderChartBars();
        const visibleStart = chart.measures[first]?.start ?? measure.start;
        const visibleEnd = chart.measures[end-1]?.end ?? measure.end;
        if (!chord && editor.previewSelectedSection) {
            const section = editorTimeline().sections[editor.part];
            if (section?.end > section.start) editor.demoRange = {
                variation:editor.variation,length,from:section.start,to:Math.min(length,section.end)
            };
            editor.previewSelectedSection = false;
        }
        const previous = editor.demoRange;
        const sameRange = !chord && previous?.length === length &&
            previous.variation === editor.variation;
        let from = Math.max(visibleStart,sameRange ? previous.from : chord?.start ?? measure.start);
        let to = Math.min(visibleEnd,sameRange ? previous.to : chord?.end ?? measure.end);
        if (from >= to) {
            from = measure.start;
            to = measure.end;
        }
        const action = name => panel.querySelector('[data-action="'+name+'"]');
        const demo = action('audition-bar'), pause = action('pause'), stop = action('stop'), restart = action('restart');
        const seek = timeline.querySelector('[data-demo-seek]');
        const rangeStart = timeline.querySelector('[data-demo-start]');
        const rangeEnd = timeline.querySelector('[data-demo-end]');
        const range = rangeStart.parentElement;
        const fineEndpoints = passageFineEndpoints(timeline);
        const rangeSummary = timeline.querySelector('[data-demo-range-summary]');
        const loop = panel.querySelector('[data-demo-loop]');
        const status = panel.querySelector('[data-audition-status]');
        const paintKeyboard = keyboardPainter($('builderKeyboard'));
        for (const control of panel.querySelectorAll('input')) control.disabled = false;
        let audition;
        const count = chart.score.countTicks;
        let position = -count;
        let shownBar = editor.chartBar;
        let scrub;
        loop.checked = Boolean(editor.demoLoop);
        demo.disabled = restart.disabled = seek.disabled = loop.disabled = false;
        const metre = chart.score.metre;
        const offsets = [...M.onsetFractions.values()].map(fraction => fraction*metre.beat).sort((a,b) => a-b);
        const stops = passageTimingStops(chart);
        const chartTiming = passageChartTiming(chart,stops);
        const barStops = [visibleStart,...chart.measures.slice(first,end).map(measure => measure.end)];
        const location = (tick, subdivision = true) => {
            const withinBar = Math.floor(tick)%metre.bar;
            const withinBeat = withinBar%metre.beat;
            const anchor = subdivision ? offsets.findLast(offset => offset <= withinBeat) : 0;
            const label = M.onsetLabel(withinBar-withinBeat+anchor,metre);
            const lead = subdivision && anchor !== withinBeat ? 'After beat ' : 'Beat ';
            return 'Bar '+(Math.floor(tick/metre.bar)+1)+' · '+lead+label;
        };
        const description = () => {
            const first = Math.floor(from/metre.bar);
            const last = Math.floor((to-1)/metre.bar);
            return passageRangeLabel(first,last);
        };
        rangeStart.disabled = rangeEnd.disabled = false;
        rangeStart.min = rangeEnd.min = visibleStart;
        rangeStart.max = rangeEnd.max = visibleEnd;
        syncRange();
        PianoInstrument.connectVolumes(panel);

        function syncRange(activeFine) {
            setPassageScrubBounds(seek,from,to);
            paintPassage(chartNode,chart.measures,from,to,chart.score.metre.bar);
            rangeStart.value = from;
            rangeEnd.value = to;
            const visibleLength = visibleEnd-visibleStart;
            range.style.setProperty('--range-start',(100*(from-visibleStart)/visibleLength)+'%');
            range.style.setProperty('--range-end',(100*(to-visibleStart)/visibleLength)+'%');
            rangeSummary.textContent = description();
            for (const [control,kind,value,bar] of [[rangeStart,'start',from,Math.floor(from/metre.bar)+1],
                [rangeEnd,'end',to,Math.ceil(to/metre.bar)]]) {
                const label = value % metre.bar && !(kind === 'end' && value === length) ? location(value) : 'Bar '+bar;
                control.setAttribute('aria-valuetext',label);
            }
            for (const endpoint of fineEndpoints) paintFineEndpoint(endpoint,chart,from,to,stops,endpoint === activeFine);
            if ($('builderBarSelection')) updateBuilderBarActions(editorTimeline());
        }

        function paintGuide(tick,index,inspecting = false) {
            if (!guide?.isConnected) return;
            if (shownBar !== index) {
                shownBar = index;
                guide.lastElementChild.innerHTML = ChordChart.guidance(chart,index,true,true,true);
                if (index === editor.chartBar) paintSelectedPedal();
            }
            paintBarGuidance(guide,tick,inspecting);
        }

        function stopAudition() {
            const player = audition;
            audition = undefined;
            if (player && transport === player) stopDemo();
            return player;
        }

        function stopScrub() {
            scrub = undefined;
        }

        function reset(label = description(),followStart = false) {
            stopAudition();
            stopScrub();
            chartTiming.clear();
            paintKeyboard(chart.score,-1);
            let chartTop;
            if (followStart) {
                chartTop = followBuilderBar(chart,Math.floor(from/chart.score.metre.bar));
                if (!chord && editor.demoRange) editor.demoRange.tick = from;
            }
            paintGuide(-1,editor.chartBar);
            if (chartTop !== undefined) keepBuilderChartPosition(chartTop);
            position = -count;
            seek.value = from;
            seek.setAttribute('aria-valuetext',location(from));
            status.textContent = label;
            demo.disabled = false;
            pause.disabled = stop.disabled = true;
            pause.textContent = 'Pause';
        }
        editor.resetBuilderDemo = reset;
        editor.pauseBuilderDemo = () => {
            if (audition?.busy) pauseDemo(Number(seek.value)-from);
        };
        reset();
        if (sameRange && Number.isInteger(previous.tick) && previous.tick >= from && previous.tick < to) {
            seek.value = previous.tick;
            position = previous.tick-from;
            paint(previous.tick);
        }

        function paint(offset,live = false) {
            const tick = Math.floor(offset);
            paintKeyboard(chart.score,tick);
            if (!chord && editor.demoRange) editor.demoRange.tick = tick;
            const index = Math.floor(tick/chart.score.metre.bar);
            const chartTop = followBuilderBar(chart,index);
            paintGuide(tick,index,!live);
            if (chartTop !== undefined) keepBuilderChartPosition(chartTop);
            const bar = chartNode.querySelector(`[data-chart-bar="${index}"]`);
            chartTiming.paint(bar,index,tick,from,to,!live);
            if (live) seek.value = Math.floor(offset);
            const playhead = live ? location(tick) : 'Bar '+(index+1)+' · Beat '+M.onsetLabel(tick,metre);
            if (seek.getAttribute('aria-valuetext') !== playhead) seek.setAttribute('aria-valuetext',playhead);
            const playing = live ? location(tick,false) : playhead;
            if (status.textContent !== playing) status.textContent = playing;
        }

        function revealGuidance() {
            const barDetails = $('builderBarDetails');
            if (barDetails) barDetails.open = true;
        }

        async function play(openGuidance = true) {
            if (audition?.busy) return;
            try { requireCompleteTimedNotes(); }
            catch (error) { status.textContent = error.message; return; }
            if (openGuidance) revealGuidance();
            const slice = M.passage(chart.score,from,to);
            slice.countTicks = count;
            const player = createTransport({
                score:slice,stage:{completion:'reps',reps:1},sound:'both',click:true,loop:loop.checked,
                initial:position,resumeHolds:true,update(here,done) {
                    if (audition !== player) return;
                    if (done) {
                        if (transport === player) transport = undefined;
                        return reset(description(),true);
                    }
                    if (here < 0) {
                        paintKeyboard(chart.score,-1);
                        return;
                    }
                    paint(from+here%slice.ticks,true);
                },
                report:text=>{ status.textContent = text; }
            });
            transport = audition = player;
            demo.disabled = true;
            pause.disabled = stop.disabled = false;
            pause.textContent = 'Pause';
            try { await player.start(); }
            catch (error) { if (audition === player) reset(error.message); }
        }

        function pauseDemo(at) {
            if (!audition?.busy) return play();
            const player = stopAudition();
            position = at ?? (player.position < 0 ? player.position : player.position % (to-from));
            const offset = from+Math.max(0,position);
            seek.value = Math.floor(offset);
            paint(offset);
            status.textContent = 'Paused · '+location(offset);
            pause.textContent = 'Resume';
            demo.disabled = false;
        }

        demo.onclick = () => play();
        pause.onclick = () => pauseDemo();
        stop.onclick = () => reset(undefined,true);
        restart.onclick = () => { reset(undefined,true); play(); };
        function sliderStops(control) {
            if (control === seek) return passageScrubStops(stops,from,to);
            return barStops.filter(tick => control === rangeEnd ? tick > from : tick < to);
        }

        function updateScrub(control, fineEndpoint) {
            const raw = fineEndpoint ? fineEndpoint.stops[fineEndpoint.control.valueAsNumber] : control.valueAsNumber;
            const snap = !fineEndpoint && control !== seek;
            const value = snap ? nearestStop(raw,sliderStops(control)) : raw;
            if (value === undefined) {
                syncRange();
                return;
            }
            if (!scrub) {
                scrub = {resume:Boolean(audition?.busy)};
                const player = stopAudition();
                if (player?.position >= 0) position = player.position % (to-from);
            }
            const atStart = position <= 0 && !scrub.resume;
            const absolute = from+Math.max(0,position);
            if (control === rangeStart) from = Math.min(value,to-1);
            if (control === rangeEnd) to = Math.max(value,from+1);
            if (control !== seek) {
                if (!chord) editor.demoRange = {variation:editor.variation,length,from,to};
                syncRange(fineEndpoint);
            }
            const next = control === seek ? value : control === rangeStart && atStart ? from : absolute;
            seek.value = passageTick(next,from,to);
            const playheadTick = Number(seek.value);
            position = playheadTick >= from && playheadTick < to ? playheadTick-from : -count;
            const offset = Number(seek.value);
            paint(offset);
        }

        function finishScrub(control) {
            if (!scrub) return;
            const {resume} = scrub;
            stopScrub();
            paint(Number(seek.value));
            demo.disabled = false;
            stop.disabled = pause.disabled = false;
            pause.textContent = 'Resume';
            if (control !== seek && !resume && position === 0) position = -count;
            if (resume && Number(seek.value) >= from && Number(seek.value) < to) play(false);
        }

        for (const endpoint of fineEndpoints) {
            const {control,start} = endpoint;
            const handle = start ? rangeStart : rangeEnd;
            control.oninput = () => updateScrub(handle,endpoint);
            control.onchange = control.onpointercancel = () => finishScrub(handle);
        }

        bindPassagePlayhead(seek,{
            stops:() => sliderStops(seek),beat:() => metre.beat,
            move(tick,gesture,isCurrent) {
                updateScrub(seek);
                if (gesture) {
                    gesture.tick = Number(seek.value);
                    void soundScrubAudio(gesture,gesture.tick,chart.score,true,isCurrent);
                }
                else finishScrub(seek);
            },
            finish:() => finishScrub(seek)
        });
        bindChartScrub(chartNode,{
            canStart(node) {
                const bar = chart.measures[Number(node.dataset.chartBar)];
                return editor.chartValid && panel.isConnected && bar.start < to && bar.end > from;
            },
            tickAt:(node,x) => passageChartTick(chart,chartTiming,stops,node,x,from,to),
            move(tick,gesture,isCurrent) {
                seek.value = tick;
                updateScrub(seek);
                void soundScrubAudio(gesture,tick,chart.score,true,isCurrent);
            },
            finish:() => finishScrub(seek)
        });
        if (guide) bindBarGuidance(guide,tick => {
            if (tick < from || tick >= to) return;
            seek.value = tick;
            updateScrub(seek);
            finishScrub(seek);
        });
        for (const control of [rangeStart,rangeEnd]) {
            control.oninput = () => updateScrub(control);
            control.onchange = () => {
                if (!scrub) updateScrub(control);
                finishScrub(control);
            };
            control.onpointercancel = () => {
                if (scrub) control.onchange();
            };
            bindPassageBoundaryKeys(control,() => sliderStops(control),() => metre.bar);
        }
        loop.onchange = () => {
            editor.demoLoop = loop.checked;
            if (!audition?.busy) return;
            pauseDemo();
            play();
        };
        if (autoplay) play();
    }

    function focusSection(variation,index,item,sections = variation.sections,rename = false) {
        // Commit the focused field while it still belongs to the previous section.
        document.activeElement?.blur();
        const bar = barForSection({...variation,sections},index,item);
        variation.sections = sections;
        editor.part = index;
        editor.chartBar = bar;
        editor.demoRange = undefined;
        editor.previewSelectedSection = true;
        draw();
        if (rename) {
            const settings = $('sectionSettings');
            settings.open = true;
            const name = settings.querySelector('[data-field="name"]');
            name.focus();
            name.select();
        }
    }

    function shift(items,index,offset) {
        const next = index + offset;
        if (next >= 0 && next < items.length) [items[index],items[next]] = [items[next],items[index]];
    }

    function editAction(action) {
        const [command,first,second,third] = action.split(':');
        const {kind,item,resourceKind = kind} = editor;
        const i = Number(first);
        const returnView = kind === 'allowances' ? 'plans' : resourceKind;
        if (command === 'cancel') {
            if (confirm('Discard unsaved changes?')) return context()?.applyOnSave || resourceKind === 'songs' && context()?.kind === 'songs' ? returnResource(false) : show(returnView);
            return;
        }
        if (command === 'technique-note-remove') {
            readTechnique($('studioFields'),item,i);
            draw();
            const rows = $('studioFields').querySelectorAll('[data-technique-note]');
            (rows[Math.min(i,rows.length-1)]?.querySelector('input') ??
                $('studioFields').querySelector('[data-action="technique-note-add"]')).focus();
            return;
        }
        readEditor();
        if (command === 'technique-note-add') {
            M.need(item.notes.length < 64,'A technique can contain up to 64 notes.');
            const last = item.notes.at(-1);
            const next = last ? last.offset+last.ticks : 0;
            const offset = next < item.ticks ? next : last.offset;
            item.notes.push({offset,ticks:Math.min(M.units.semiquaver,item.ticks-offset),interval:0});
            draw();
            $('studioFields').querySelector('[data-technique-note]:last-child [data-field="pitch"]').focus();
            return;
        }
        if (kind === 'rhythms' && ['save','save-exit','preview'].includes(command)) {
            for (const [index,row] of [...$('rhythmSlots').children].entries()) {
                if (index >= item.slots) break;
                if (fieldReader(row,'slotAction') !== 'play') continue;
                const token = row.querySelector('[data-field="slotNotes"]').value.trim();
                M.need(!/\s|^[-–—.]$/.test(token),
                    'Slot '+(index+1)+': enter one note selector, or leave it blank to play all notes.');
            }
        }
        if (command === 'split-lesson-song') {
            const existing = M.get(current().lessons,item.id);
            M.need(existing && !existing.songId && item.type === 'structured','Open a saved standalone lesson to move its music.');
            M.need(editor.base === JSON.stringify(existing),'This lesson changed since the editor opened.');
            requireCompleteTimedNotes();
            const cleaned = cleanLesson(item);
            registerLessonRhythms(cleaned);
            const {song,lesson} = ContentLibrary.splitSong(cleaned,uid());
            const next = {...current(),songs:[...current().songs,song],
                lessons:current().lessons.map(entry => entry.id === item.id ? lesson : entry)};
            write(next,editor.recoveryId);
            openEditor('lessons',lesson);
            msg('Music moved to Song library.');
            return;
        }
        if (command === 'open-lesson-song') {
            const song = M.get(current().songs,item.songId);
            M.need(song,'Choose a saved song first.');
            selectResource('songs',song.id,entry=>entry.id === song.id,()=>{});
            return openEditor('songs',M.copy(song));
        }
        if (command === 'builder-stage') {
            selectBuilderStage(item,M.get(item.stages,first));
            draw();
            $('builderStage')?.focus({preventScroll:true});
            return;
        }
        if (command === 'add-stage-music') {
            const music = newVariation(item);
            const stage = {...M.stageDefaults(item),id:uid(),name:'Stage '+(item.stages.length+1),variation:music.id};
            item.variations.push(music);
            item.stages.push(stage);
            selectBuilderStage(item,stage);
            editor.area = 'music';
            return draw();
        }
        if (command === 'builder-help') return $('builderHelp').showModal();
        if (command === 'builder-area') {
            if ((editor.area || 'music') !== first) {
                editor.area = first;
                draw();
            }
            $('builder-tab-'+first)?.focus({preventScroll:true});
            return;
        }
        if (command === 'builder-bar') return changeBar(first);
        if (command === 'edit-rhythm-error') {
            const {events,metre} = editorTimeline();
            const event = events.find(event => event.start === i);
            M.need(event,'The chord has moved. Select its current bar.');
            editor.chartBar = Math.floor(i/metre.bar);
            editor.part = event.section;
            editor.area = 'music';
            editor.barAddKind = 'chord';
            editor.demoRange = undefined;
            draw();
            const index = events.filter(span => span.section === event.section && span.start < i).length;
            const row = $('partForm').querySelector('[data-event="'+index+'"]');
            row.open = true;
            setChordEditor(row,'chord');
            row.querySelector('[data-chord-accompaniment]').open = true;
            if (second === 'bass') {
                const bass = row.querySelector('[data-bass-event]');
                bass.open = true;
                bass.querySelector('[data-field="bassRhythm"]').focus();
            } else row.querySelector('[data-lesson-rhythm="event-'+index+':'+second+'"]').focus();
            return;
        }
        if (command === 'repeat-add') {
            const issue = $('barRepeatIssue');
            try {
                const {metre,events} = editorTimeline(true);
                const start = editor.chartBar*metre.bar;
                const tick = start+timedNoteOnset($('barRepeatOnset').value.trim(),
                    {start,end:start+metre.bar,metre,withBar:false});
                const span = events.find(event => event.start < tick && event.end > tick);
                M.need(span,'Choose an onset after the chord starts and before it ends.');
                const index = events.filter(event => event.section === span.section && event.start < span.start).length;
                const chord = item.variations[editor.variation].sections[span.section].events[index];
                const cleaned = cleanEvent(M.copy(chord),item);
                const offset = tick-span.start;
                M.need(!cleaned.chordRepeats?.includes(offset),'A chord repeat already starts there.');
                cleaned.chordRepeats = [...(cleaned.chordRepeats || []),offset].sort((a,b) => a-b);
                M.chordRepeats(cleaned);
                chord.chordRepeats = cleaned.chordRepeats;
                $('barRepeatOnset').value = '';
                issue.textContent = '';
                if (span.section !== editor.part) {
                    editor.part = span.section;
                    draw();
                } else updateEstimate();
                $('partForm').querySelector(`[data-event="${index}"]`).open = true;
            } catch (error) {
                issue.textContent = error.message;
            }
            return;
        }
        if (command === 'repeat-remove') {
            const chord = item.variations[editor.variation].sections[editor.part].events[i];
            chord.chordRepeats = chord.chordRepeats.filter(offset => offset !== Number(second));
            if (!chord.chordRepeats.length) delete chord.chordRepeats;
            return updateEstimate();
        }
        if (['bass-change-add','bass-change-edit','bass-change-remove'].includes(command)) {
            const panel = $('partForm').querySelector(`[data-bass-event="${i}"]`);
            const issue = panel.querySelector('[data-bass-change-issue]');
            try {
                const timing = timedNoteContext(i);
                const draft = cleanEvent(M.copy(timing.event),item);
                const changes = [...(draft.bassChanges || [])];
                const onset = panel.querySelector('[data-bass-change-onset]');
                const noteField = panel.querySelector('[data-bass-change-note]');
                if (command === 'bass-change-edit') {
                    const change = changes[Number(second)];
                    onset.value = M.onsetLabel(timing.start+change.offset,timing.metre,timing.withBar);
                    onset.dataset.changeIndex = second;
                    noteField.value = change.note;
                    panel.querySelector('[data-action^="bass-change-add:"]').textContent = 'Save bass change';
                    return onset.focus();
                }
                if (command === 'bass-change-remove') changes.splice(Number(second),1);
                else {
                    const offset = timedNoteOnset(onset.value.trim(),timing);
                    const note = M.parseNote(noteField.value.trim()).name;
                    M.need(bassMode(timing.event) === 'preset' && panel.querySelector('[data-field="bassRhythm"]').value === '@block' &&
                        !panel.querySelector('[data-field="bassLength"]').value,
                        'Choose Bass preset and Held bass, with no custom hold length.');
                    draft.bassPart = {rhythm:'@block'};
                    if (onset.dataset.changeIndex === undefined) changes.push({offset,note});
                    else changes[Number(onset.dataset.changeIndex)] = {offset,note};
                    changes.sort((a,b) => a.offset-b.offset);
                }
                draft.bassChanges = changes;
                for (const key of item.keys) M.resolveBassChanges(draft,item,key);
                if (command === 'bass-change-add') {
                    timing.event.rawBassMode = 'preset';
                    timing.event.rawBassRhythm = '@block';
                    timing.event.rawBassLength = '';
                }
                if (changes.length) timing.event.bassChanges = changes;
                else delete timing.event.bassChanges;
                return draw();
            } catch (error) {
                issue.textContent = error.message;
                return;
            }
        }
        if (command === 'apply-bar-fill') return updateBarFill();
        if (command === 'remove-bar-fill') {
            const fills = item.variations[editor.variation].sections[editor.part].customPhrases;
            fills.splice(i,1);
            return draw();
        }
        if (command === 'bar-add-music' || command === 'inspect-music') {
            let target = second ?? $('barAddTarget').value;
            if (target.includes('/')) {
                const [section,index] = target.split('/');
                editor.part = Number(section);
                target = index;
                draw();
            }
            if (first === 'notes') {
                const form = openPrecisePhrase(Number(target));
                if (command === 'bar-add-music') return addTimedNote(Number(target));
                const note = form.querySelector(`[data-timed-note="${third ?? 'new'}"] [data-note-field="onset"]`);
                return (note || form.querySelector('summary')).focus();
            }
            const bass = first === 'bass';
            const row = $('partForm').querySelector(`[data-event="${target}"]`);
            M.need(row && !row.hidden,'Select a chord in this bar.');
            row.open = true;
            setChordEditor(row,bass ? 'chord' : first);
            if (bass) {
                row.querySelector('[data-bass-event]').open = true;
                return row.querySelector('[data-field="bassMode"]').focus();
            }
            if (first === 'chord') return row.querySelector('[data-field="chord"]').focus();
            row.querySelector('[data-chord-operations]').open = true;
            const application = row.querySelector(`[data-action="copy-music:technique:${target}:${third}"]`);
            (application || row.querySelector('[data-field="techniqueOffset"]')).focus();
            return;
        }
        if (command === 'copy-music') return copyMusic(first,Number(second),Number(third));
        if (command === 'paste-music') return pasteMusic(first,Number(second));
        if (command === 'fill-add') return addTimedNote(i);
        if (command === 'fill-remove') return removeTimedNote(i,second);
        if (command === 'permit-rhythm') {
            const hand = first;
            return selectResource('rhythms','',r => r.hand === hand.toUpperCase() && r.metre === item.metre && !r.archived,r => {
                if (!r) return;
                if (!item[hand+'Allowed'].includes(r.id)) item[hand+'Allowed'].push(r.id);
            },r => { r.hand = hand.toUpperCase(); r.metre = item.metre; r.notation = Array(M.metres[item.metre].bar / M.units[r.unit]).fill(hand === 'rh' ? '(LMH)' : 'B').join(' '); });
        }
        if (command === 'choose-rhythm') {
            const hand = second;
            const stageScope = first.startsWith('stage-');
            const indices = stageScope ? first.slice(6).split('_').map(Number) : [];
            const activity = kind === 'plans' ? item.activities[indices[0]] : null;
            const owner = activity ? lesson(activity.lesson) : item;
            const stage = stageScope ? (activity ? activity.stages[indices[1]] : item.stages[indices[0]]) : null;
            const variation = stage ? M.effectiveVariation(owner,stage) : owner.variations[editor.variation];
            const part = variation?.sections[editor.part];
            const target = stage || (first === 'default' ? owner : first === 'variation' ? variation : first === 'section' ? part : part.events[Number(first.slice(6))]);
            const allowed = owner[hand+'Allowed'];
            const restricted = first !== 'default' && variation?.[hand+'Allowed'].length ? variation[hand+'Allowed'] : null;
            const fits = r => {
                if (r.hand !== hand.toUpperCase() || (r.metre !== owner.metre && r.id !== 'lh-silence') ||
                    (r.archived && r.id !== target[hand]) || ((activity || restricted) && !(restricted || allowed).includes(r.id))) return false;
                if (!first.startsWith('event-') || hand !== 'rh' || !r.sizes.length) return true;
                try { return r.sizes.includes(M.eventNotes(cleanEvent(M.copy(target),owner),owner,owner.key).rh.length); }
                catch { return false; }
            };
            return selectResource('rhythms',target[hand],fits,r => {
                if (!r) { target[hand] = ''; return; }
                if (!activity) {
                    const liveAllowed = owner[hand+'Allowed'];
                    if (!liveAllowed.includes(r.id)) liveAllowed.push(r.id);
                }
                target[hand] = r.id;
            },r => { r.hand = hand.toUpperCase(); r.metre = owner.metre; r.notation = Array(M.metres[owner.metre].bar / M.units[r.unit]).fill(hand === 'rh' ? '(LMH)' : 'B').join(' '); });
        }
        if (command === 'audition-chord') {
            requireCompleteTimedNotes();
            const chart = editorChartModel();
            const variation = item.variations[editor.variation];
            const index = variation.sections.slice(0,editor.part).reduce((sum,part) => sum+part.events.length,0)+i;
            return auditionDraft(chart,chart.score.events[index],true);
        }
        if (command === 'apply-technique' || command === 'remove-technique') {
            const event = item.variations[editor.variation].sections[editor.part].events[i];
            event.techniques ||= [];
            if (command === 'remove-technique') { event.techniques.splice(Number(second),1); return draw(); }
            const cleaned = cleanEvent(M.copy(event),item);
            const compatible = t => {
                if (t.archived) return false;
                try {
                    const test = {...cleaned,techniques:[...event.techniques,{id:'candidate',technique:t.id,hand:t.hand,offset:event.techniqueOffset || 0,ticks:t.ticks}]};
                    for (const key of item.keys) M.techniqueFigures(test,M.eventNotes(test,item,key),current().techniques || []);
                    return true;
                } catch { return false; }
            };
            return selectResource('techniques','',compatible,t=>event.techniques.push({id:uid(),technique:t.id,hand:t.hand,offset:event.techniqueOffset || 0,ticks:t.ticks}));
        }
        if (command === 'save' || command === 'save-exit') {
            if (kind === 'techniques') {
                M.need(item.qualities.length,'Choose at least one chord type.');
                M.need(item.inversions.length,'Choose at least one inversion.');
                M.need(item.notes.length,'Add at least one note.');
                M.validateTechnique(item);
            }
            if (kind === 'lessons') {
                requireCompleteTimedNotes();
                const fillIssue = $('barFills')?.querySelector('[data-existing-fill][open] #fillIssue');
                M.need(!fillIssue?.textContent, 'Correct the fill before saving. '+(fillIssue?.textContent || ''));
            }
            if (kind === 'lessons') M.need(![...$('studioFields').querySelectorAll('input[data-field]')].some(control=>control.validity.badInput),
                'Correct the invalid lesson field before saving.');
            if (kind === 'rhythms') M.rhythmEvents(item);
            const existing = kind === 'allowances' ? current().allowances : M.get(current()[resourceKind],item.id);
            M.need(editor.base === JSON.stringify(existing ?? null),
                'The saved resource changed since this draft was opened. Copy your edits before discarding the draft.');
            const next = M.copy(current());
            next.techniques ??= [];
            if (kind === 'allowances') next.allowances = M.copy(item);
            else {
                let saved = kind === 'lessons' ? cleanLesson(item) : M.copy(item);
                if (kind === 'lessons' && !item.songId) registerLessonRhythms(saved);
                if (resourceKind === 'songs') {
                    delete saved.stages;
                    const previousDefault = existing && M.effectiveVariation(existing,{});
                    if (previousDefault && previousDefault.id !== M.effectiveVariation(saved,{}).id) {
                        // A fixed passage keeps its original music when the song's opening choice changes.
                        for (const stage of songStages(next,item.id)) {
                            if (!stage.variation && hasArrangementRange(stage)) stage.variation = previousDefault.id;
                        }
                    }
                }
                if (editor.recoveredSongId) {
                    const song = M.get(next.songs,editor.recoveredSongId);
                    M.need(editor.recoveredSongBase === JSON.stringify(song),
                        'The saved song changed since this draft was opened.');
                    const restored = ContentLibrary.splitSong(saved,song.id);
                    next.songs = next.songs.map(entry => entry.id === song.id ? restored.song : entry);
                    saved = restored.lesson;
                }
                saved = M.lessonWithoutSongMusic(saved);
                next[resourceKind] ??= [];
                const index = next[resourceKind].findIndex(existing => existing.id === item.id);
                if (index < 0) next[resourceKind].push(saved);
                else { if (kind === 'rhythms' && !confirm('Save changes to this shared rhythm? All lessons and plans using it will use the updated pattern.')) return; next[resourceKind][index] = saved; }
            }
            const ctx = kind === 'rhythms' && context();
            if (ctx?.returnTo) {
                const hand = ctx.returnTo.split(':')[1];
                M.need(item.hand === hand.toUpperCase(),
                    'This rhythm was opened from a ' + (hand === 'lh' ? 'left-hand' : 'right-hand') + ' setting. Choose ' +
                    (hand === 'lh' ? 'Left hand' : 'Right hand') + ', or open the rhythm editor from the other hand.');
                const metre = ctx.parent.item.metre;
                M.need(item.metre === metre,'This lesson uses ' + metre + '. Set the rhythm metre to ' + metre + '.');
                M.need(ctx.compatible(item),'Choose voicing sizes compatible with the selected chord.');
            }
            write(next,editor.recoveryId);
            if (command === 'save') {
                // Keep the current view and treat further edits as a new draft.
                const committed = kind === 'allowances' ? current().allowances : M.get(current()[resourceKind],item.id);
                if (resourceKind === 'lessons' && committed.songId && !item.songId) {
                    editor.item = M.copy(M.lessonWithSong(committed,current()));
                    delete editor.recoveredSongId;
                    delete editor.recoveredSongBase;
                }
                editor.base = JSON.stringify(committed);
                editor.recoveryId = uid();
                Persistence.reconcile();
                if (editor.item !== item) draw();
                msg('Saved on this device.');
                return;
            }
            if (ctx?.applyOnSave) {
                ctx.apply(item.id);
                return returnResource(false);
            }
            if (resourceKind === 'songs' && ctx?.kind === 'songs') {
                ctx.parent.item = M.copy(M.lessonWithSong(M.lessonWithoutSongMusic(ctx.parent.item),current()));
                return returnResource(false);
            }
            if (ctx?.kind === kind && ctx.compatible(item)) ctx.selected = item.id;
            return show(returnView);
        }
        if (['add-chart-hint','restore-chart-hint','keep-chart-hint','approve-chart-hint','dismiss-chart-hint'].includes(command)) {
            const row = command !== 'add-chart-hint' ?
                $('editorChartBody').querySelectorAll('[data-hint-index]')[i] : null;
            return changeChartHint(command,row);
        }
        if (command === 'preview') return previewRhythm(item,fieldReader($('studioFields'),'previewChord'));
        if (command === 'add-technique') {
            return selectResource('techniques','',t=>!t.archived && Boolean(lesson(t.lesson)),t=>{
                const example = lesson(t.lesson);
                item.activities.push({id:uid(),name:t.name,lesson:example.id,stages:example.stages.map(stage=>({...M.copy(stage),id:uid()}))});
            });
        }
        if (command === 'add-lesson' || command === 'change-lesson') {
            const previous = command === 'change-lesson' ? item.activities[i] : null;
            return selectResource('lessons',previous?.lesson,r => !r.archived,r => {
                if (previous?.lesson === r.id) return;
                if (previous && !confirm('Replace this activity’s lesson and its lesson-specific stages?')) throw Error('Selection not applied.');
                const addition = {id:previous?.id || uid(),name:r.name,lesson:r.id,stages:r.stages.map(stage => ({...M.copy(stage),id:uid()}))};
                if (previous) item.activities[i] = addition; else item.activities.push(addition);
            });
        }
        if (command.startsWith('activity-')) {
            const operation = command.slice(9);
            if (operation === 'up' || operation === 'down') shift(item.activities,i,operation === 'up' ? -1 : 1);
            if (operation === 'copy') item.activities.splice(i+1,0,{...M.copy(item.activities[i]),id:uid()});
            if (operation === 'remove') item.activities.splice(i,1);
        }
        if (command === 'add-stage' || command.startsWith('stage-')) {
            const owner = kind === 'plans' ? item.activities[i] : item;
            const target = kind === 'plans' ? lesson(owner.lesson) : item;
            const j = kind === 'plans' ? Number(second) : i;
            if (command === 'add-stage') owner.stages.push({...M.stageDefaults(target),id:uid(),name:target.name || 'Practise'});
            if (command === 'stage-up' || command === 'stage-down') shift(owner.stages,j,command === 'stage-up' ? -1 : 1);
            if (command === 'stage-copy') owner.stages.splice(j+1,0,{...M.copy(owner.stages[j]),id:uid()});
            if (command === 'stage-remove') {
                if (kind === 'lessons') M.need(owner.stages.length > 1,'Keep at least one stage.');
                const removed = owner.stages[j];
                if (kind === 'lessons' && resourceKind === 'lessons' && item.type !== 'unstructured' && !item.songId) {
                    const music = M.effectiveVariation(item,removed);
                    const used = stage => M.effectiveVariation(item,stage) === music;
                    const shared = owner.stages.some(stage => stage !== removed && used(stage));
                    if (!shared) {
                        const inPlan = current().plans.some(plan => plan.activities.some(activity =>
                            activity.lesson === item.id && activity.stages.some(used)));
                        M.need(!inPlan,'A practice plan uses this stage’s music. Update the plan before removing the stage.');
                        if (!confirm('Remove this stage and its music?')) return;
                        for (const stage of owner.stages) if (stage !== removed) stage.variation ||= M.effectiveVariation(item,stage).id;
                        item.variations = item.variations.filter(variation => variation !== music);
                        if (item.defaultVariation === music.id) item.defaultVariation = item.variations[0].id;
                    }
                }
                owner.stages.splice(j,1);
                if (removed.id === editor.stageId || kind === 'lessons' && !item.songId && item.type !== 'unstructured') {
                    selectBuilderStage(item,M.get(owner.stages,editor.stageId) || owner.stages[Math.min(j,owner.stages.length-1)]);
                }
            }
            if (command === 'stage-preview' && kind === 'lessons') requireCompleteTimedNotes();
            if (command === 'stage-preview') return previewStage(kind === 'plans' ? target : cleanLesson(target),owner.stages[j]);
        }
        if (kind === 'lessons') {
            const variation = item.variations[editor.variation];
            const part = variation?.sections[editor.part];
            if (command === 'variation') {
                editor.variation = i;
                editor.part = 0;
                editor.chartBar = 0;
                editor.demoRange = undefined;
                editor.layoutDraft = undefined;
            }
            if (command === 'part') return focusSection(variation,i,item);
            if (command === 'builder-line-break') {
                const chart = variation.chart ||= {};
                const bars = new Set(chart.breaks || []);
                const bar = editor.chartBar+1;
                if (bars.has(bar)) bars.delete(bar); else bars.add(bar);
                chart.breaks = [...bars].sort((a,b) => a-b);
                if (editor.layoutDraft) delete editor.layoutDraft.breaks;
            }
            if (command === 'add-variation' || command === 'copy-variation') {
                const addition = command === 'add-variation' ? newVariation(item) :
                    {...M.copy(variation),id:uid(),name:variation.name + ' (copy)'};
                if (command === 'add-variation' && resourceKind === 'songs') addition.name = 'Arrangement '+(item.variations.length+1);
                item.variations.push(addition);
                editor.variation = item.variations.length - 1;
                editor.part = 0;
                editor.chartBar = 0;
                editor.demoRange = undefined;
                editor.layoutDraft = undefined;
            }
            if (command === 'default-arrangement' && resourceKind === 'songs') {
                item.defaultVariation = variation.id;
                return draw();
            }
            if (command === 'remove-variation') {
                M.need(item.variations.length > 1,'Keep at least one arrangement.');
                if (resourceKind === 'songs') {
                    const saved = M.get(current().songs,item.id);
                    const previousDefault = saved && M.effectiveVariation(saved,{});
                    const used = stage => stage.variation === variation.id ||
                        (!stage.variation && hasArrangementRange(stage) && previousDefault?.id === variation.id);
                    M.need(!songStages(current(),item.id).some(used),
                        'A lesson or practice plan uses this arrangement or a fixed passage in it. Choose another arrangement there before deleting it.');
                }
                if (!confirm('Delete arrangement “'+variation.name+'”?')) return;
                const defaultArrangement = M.effectiveVariation(item,{});
                item.variations.splice(editor.variation,1);
                if (defaultArrangement === variation) item.defaultVariation = sortedArrangements(item)[0].id;
                editor.variation = item.variations.indexOf(M.effectiveVariation(item,{}));
                editor.part = 0;
                editor.chartBar = 0;
                editor.demoRange = undefined;
                editor.layoutDraft = undefined;
                for (const stage of item.stages) if (stage.variation === variation.id) {
                    stage.variation = item.variations[0].id;
                    stage.section = '';
                }
            }
            if (command === 'add-part') {
                const addition = newPart(item);
                addition.name = 'New section';
                const sections = [...variation.sections,addition];
                return focusSection(variation,sections.length-1,item,sections,true);
            }
            if (command === 'part-up' || command === 'part-down') {
                const destination = editor.part+(command === 'part-up' ? -1 : 1);
                const sections = [...variation.sections];
                if (destination < 0 || destination >= sections.length) return;
                shift(sections,editor.part,destination-editor.part);
                focusSection(variation,destination,item,sections);
                $('builderSection')?.focus({preventScroll:true});
                return;
            }
            if (command === 'remove-part') {
                if (!confirm('Remove this section and its music?')) return;
                variation.sections.splice(editor.part,1);
                editor.part = 0;
                editor.chartBar = 0;
                editor.demoRange = undefined;
                for (const stage of item.stages) if (stage.variation === variation.id && stage.section === part.id) stage.section = '';
            }
            if (command === 'event-insert') {
                const panel = $('barAddChord');
                const issue = panel.querySelector('[data-insert-issue]');
                issue.textContent = '';
                try { return insertChord(panel); }
                catch (error) { issue.textContent = error.message; return; }
            }
            if (command === 'event-up' || command === 'event-down') {
                const destination = i+(command === 'event-up' ? -1 : 1);
                if (!part.events[destination]) return;
                const spans = M.sectionSpans(part,event => draftDuration(event,item).ticks);
                if (part.events.some(event => event.startTick !== undefined)) {
                    part.events[i].startTick = spans[destination].start;
                    part.events[destination].startTick = spans[i].start;
                    if (part.events[Math.max(i,destination)+1])
                        part.events[Math.max(i,destination)+1].startTick = spans[Math.max(i,destination)+1].start;
                }
                shift(part.events,i,destination-i);
                editor.chartBar = barForSection(variation,editor.part,item,Math.max(0,Math.min(destination,part.events.length-1)));
            }
            if (command === 'event-copy') {
                const duplicate = M.copy(part.events[i]);
                delete duplicate.startTick;
                for (const event of part.events.slice(i+1)) {
                    if (event.startTick !== undefined)
                        event.startTick += M.spanTicks(duplicate,draftDuration(duplicate,item).ticks);
                }
                part.events.splice(i+1,0,duplicate);
                editor.chartBar = barForSection(variation,editor.part,item,i+1);
            }
            if (command === 'event-remove') {
                M.need(part.events.length > 1,'Keep at least one chord in this section.');
                const event = part.events[i];
                const attached = [event.techniques?.length && 'techniques',event.customPhrases?.length && 'custom notes'].filter(Boolean);
                if (!confirm(attached.length ?
                    'Remove this chord and its attached '+attached.join(' and ')+'?' : 'Remove this chord?')) return;
                part.events.splice(i,1);
            }
            if (command === 'pedal-add' || command === 'pedal-remove') {
                const onset = $('barPedalOnset');
                if (command === 'pedal-add') {
                    const issue = $('barPedalIssue');
                    issue.textContent = '';
                    try {
                        const sections = barPedalRows();
                        M.need(sections.length,'Choose a bar with music.');
                        const {barStart:start,barEnd:end,metre} = sections[0];
                        const tick = start+timedNoteOnset(onset.value.trim(),{start,end,metre,withBar:false,location:'this bar'});
                        const section = sections.find(({start,end}) => start <= tick && tick < end);
                        M.need(section,'Choose a position within the music in this bar.');
                        const entry = {offset:tick-section.start,action:$('barPedalAction').value};
                        (section.part.pedalActions ||= []).push(entry);
                        editor.selectedPedal = entry;
                        onset.value = '';
                        onset.removeAttribute('aria-invalid');
                    } catch (error) {
                        issue.textContent = error.message;
                        onset.setAttribute('aria-invalid','true');
                        onset.focus({preventScroll:true});
                        return;
                    }
                } else {
                    const actions = variation.sections[i].pedalActions;
                    const [removed] = actions.splice(Number(second),1);
                    if (removed === editor.selectedPedal) editor.selectedPedal = undefined;
                    if (!actions.length) delete variation.sections[i].pedalActions;
                }
                $('partForm').querySelector('[data-pedal-editor]').open = true;
                refreshBarPedal();
                (command === 'pedal-add' ? onset : $('barAddChord').querySelector('summary')).focus({preventScroll:true});
                updateEstimate();
                return;
            }
            if (command === 'harmony-remove') harmonyDraft(part.events[i],item).splice(Number(second),1);
        }
        draw();
    }

    let transport;

    function stopPractice() {
        transport?.pause();
        transport = undefined;
    }

    function stopDemo() {
        if (transport) {
            transport.pause();
            stopAudio();
        }
        transport = undefined;

    }

    function stopTransport() {
        closeOverflow();
        stopDemo();
    }

    function suspendPractice() {
        transport?.pause();
        if (player?.seen) {
            player.practiceWall = (player.practiceWall || 0) + (Date.now()-player.seen)/1000;
            player.seen = 0;
        }
    }

    const recoveryDraftQueue = [];
    function recoveryDrafts() {
        const drafts = [...recoveryDraftQueue,...contexts.map(ctx => ctx.parent),editor].filter(Boolean);
        return Object.fromEntries(drafts.map(draft => {
            const {kind,item,base,recoveryId,variation,part,area,chartBar,layoutDraft} = draft;
            const pending = [];
            for (const [v,arrangement] of (item.variations || []).entries()) {
                for (const [p,section] of (arrangement.sections || []).entries()) {
                    for (const [e,event] of (section.events || []).entries()) {
                        const notes = draft.pendingTimedNotes?.get(event);
                        if (notes?.size) pending.push([v,p,e,[...notes]]);
                    }
                }
            }
            const activeEditor = draft === editor && editing();
            const controls = activeEditor
                ? [...$('studioFields').querySelectorAll('textarea,input:not([type=checkbox])')]
                    .map((control,index) => [index,control.value]) : draft.recoveryControls || [];
            const controlLayout = activeEditor ?
                ({lessons:'stage-builder',rhythms:'rhythm-slots',techniques:'technique-notes'}[kind] ?? draft.controlLayout) : draft.controlLayout;
            return [recoveryId,{kind,resourceKind:draft.resourceKind,item,base,recoveryId,variation,part,area,chartBar,layoutDraft,stageId:draft.stageId,previewKey:draft.previewKey,pending,controls,controlLayout,
                recoveredSongId:draft.recoveredSongId,recoveredSongBase:draft.recoveredSongBase}];
        }));
    }

    function restoreDrafts(drafts) {
        // Context selectors contain live callbacks. Reopen each recovered
        // draft independently and let the user reselect the saved resource.
        recoveryDraftQueue.push(...drafts);
        openRecoveredDraft();
    }

    function openRecoveredDraft() {
        const draft = recoveryDraftQueue.pop();
        if (!draft) return;
        const {pending,controls,...fields} = draft;
        tab = {songs:'Song library',lessons:'Lesson library',rhythms:'Rhythm library',techniques:'Technique library',plans:'Practice planner',allowances:'Practice planner'}[draft.resourceKind || draft.kind];
        editor = {...fields,recoveryControls:controls,pendingTimedNotes:new WeakMap()};
        if (draft.kind === 'lessons') {
            editor.item = ContentLibrary.currentLesson(editor.item);
            const saved = M.get(current().lessons,editor.item.id);
            if (editor.resourceKind !== 'songs' && !editor.item.songId && saved?.songId && !editor.recoveredSongId) {
                const old = JSON.parse(editor.base || 'null');
                const song = M.get(current().songs,saved.songId);
                if (old?.type === 'song' && !old.songId && song) {
                    const baseline = ContentLibrary.splitSong(old,saved.songId);
                    if (ContentLibrary.same(saved,baseline.lesson) && ContentLibrary.same(song,baseline.song)) {
                        editor.base = JSON.stringify(saved);
                        editor.recoveredSongId = song.id;
                        editor.recoveredSongBase = JSON.stringify(song);
                    }
                }
            }
            if (['fill','notes'].includes(editor.barAddKind)) {
                editor.phraseEntryMethod = editor.barAddKind === 'notes' ? 'precise' : 'grid';
                editor.barAddKind = 'phrase';
            }
            migrateLessonPedal(editor.item);
            if (!editor.stageId && editor.resourceKind !== 'songs' && editor.item.type !== 'unstructured' && !editor.item.songId) {
                const music = editor.item.variations[editor.variation];
                editor.stageId = editor.item.stages.find(stage => M.effectiveVariation(editor.item,stage) === music)?.id;
            }
        }
        for (const [v,p,e,notes] of pending) {
            editor.pendingTimedNotes.set(editor.item.variations[v].sections[p].events[e],new Map(notes));
        }
        draw();
        // Positional input snapshots apply only to the layout that created them.
        const layout = {lessons:'stage-builder',rhythms:'rhythm-slots',techniques:'technique-notes'}[draft.kind];
        if (layout && draft.controlLayout !== layout) return;
        const inputs = $('studioFields').querySelectorAll('textarea,input:not([type=checkbox])');
        for (const [index,value] of controls) if (inputs[index]) inputs[index].value = value;
    }

    function hasRecoveryDraft() { return Boolean(editor || contexts.length || recoveryDraftQueue.length); }

    function recoveryPlayer() {
        if (!player || player.session !== active || player.index !== idx) return;
        const {click,subdivide,loop,activity,handMode,first,last,repetitions,timedClick,clickMetre,clickTempo,overrides,display} = player;
        return {click,subdivide,loop,activity,handMode,first,last,repetitions,timedClick,clickMetre,clickTempo,overrides,display};
    }

    let recoveredPlayer;
    function restorePlayer(snapshot) { recoveredPlayer = snapshot; }

    function editing() { return Boolean(editor && $('studioFields')); }

    function show(kind) {
        stopTransport();
        listView(kind);
        if (recoveryDraftQueue.length) openRecoveredDraft();
    }

    function previewStage(item,stage,rhythms = current().rhythms,rhythmHand) {
        item = withTechniques(item);
        stopDemo();
        const score = M.resolve(stage,item,rhythms);
        M.need(score.ticks,'This stage has no musical material to demonstrate.');
        const host = $('studioPreview');
        host.innerHTML = `<h3>Preview · ${esc(stage.name)}</h3><div></div>`;
        const section = {studio:{lesson:item,stage,rhythms}};
        const previewState = {section,result:{settings:M.copy(stage),completed:0,activeSeconds:0,elapsedSeconds:0},activity:'demo',click:!rhythmHand,subdivide:false,loop:false,rhythmHand};
        host.lastElementChild.innerHTML = playerMarkup(section,previewState);
        connectPlayer(previewState);
    }

    function previewRhythm(draft,symbol) {
        stopDemo();
        $('studioPreview').replaceChildren();
        msg('');
        const item = {...draft,name:draft.name.trim() || 'Untitled rhythm'};
        const chord = M.parseChord(symbol);
        const intervals = M.qualities[chord.quality];
        const slots = M.rhythmEvents(item);
        const usesBassPreset = item.hand === 'LH' && slots.some(slot => /^[BRFTO]$/.test(slot.positions?.[0]));
        const sampleSize = item.sizes[0] || Math.max(intervals.length,
            ...slots.flatMap(slot => (slot.positions || []).filter(position => typeof position === 'number')));
        const sampleIntervals = Array.from({length:sampleSize},(_,i) =>
            intervals[i%intervals.length] + 12*Math.floor(i/intervals.length));
        const root = M.parseNote(chord.root).chromatic;
        const octave = Math.min(4,Math.floor((108-root-sampleIntervals.at(-1))/12)-1);
        const base = 12*(Math.min(3,octave)+1)+root;
        const voicing = item.hand === 'LH' && !usesBassPreset ? {lh:sampleIntervals.map(interval => base+interval)} : undefined;
        const length = slots.length * M.units[item.unit];
        const lesson = {name:item.name,type:'structured',key:'C',keys:['C'],metre:item.metre,beatUnit:item.metre === '6/8' ? 'dotted crotchet' : 'crotchet',
            bassOctave:3,rh:'',lh:'',rhAllowed:[],lhAllowed:[],variations:[{id:'sample',rhAllowed:[],lhAllowed:[],
                sections:[{name:'Example chord',events:[{chord,octave,inversion:0,ticks:length,phase:'restart',
                    custom:item.hand === 'RH' ? sampleIntervals : null,voicing,
                    [item.hand.toLowerCase()]:item.id}]}]}]};
        const stage = {id:'sample',name:item.name,variation:'sample',key:'C',mode:'authored',tempo:60,count:0,
            completion:'reps',reps:1,retries:0};
        previewStage(lesson,stage,[item],item.hand.toLowerCase());
        $('studioPreview').querySelector('[data-action="demo"]').click();
    }

    function createTransport({score,stage,sound,click,subdivide,loop,initial,restartAtBar,resumeHolds,clickMetre,clickTempo,update,played,report}) {
        const music = score.ticks ? M.soundingHits(score) : [];
        const tickSeconds = score.secondsPerTick || 1;
        const count = score.countTicks;
        const cycle = score.ticks;
        const target = !cycle ? stage.minutes * 60 : stage.completion === 'reps' ? stage.reps * cycle :
            stage.exactTime ? stage.minutes*60/tickSeconds : Math.ceil(stage.minutes*60/(cycle*tickSeconds))*cycle;
        const finish = loop && cycle ? Infinity : target;
        const gridOffset = score.gridOffset || 0;
        const repeatClickGrid = Boolean(cycle) && (!gridOffset || loop);
        const clickGrid = score.metre || M.metres[clickMetre];
        const stepsPerBeat = clickGrid && subdivide ? clickGrid.subdivision : 1;
        const stepsPerBar = clickGrid ? clickGrid.bar/clickGrid.beat*stepsPerBeat : 1;
        const clickUnit = (score.metre?.beat ?? (60/(clickTempo || 60)))/stepsPerBeat;
        const firstGridStep = Math.ceil(gridOffset/clickUnit);
        const firstGridClick = firstGridStep*clickUnit-gridOffset;
        const cycleSteps = Math.max(0,Math.ceil((cycle-firstGridClick)/clickUnit));
        const musicFrom = restartAtBar ? initial : 0;
        const countFrom = musicFrom-count;
        let position = restartAtBar ? countFrom : initial ?? countFrom;
        let origin = 0;
        let timer;
        let frame;
        let generation = 0;
        let started = false;
        let preparing = false;
        let holdAt;
        let noteIndex = 0;
        let playCycle = 0;
        let clickIndex = 0;
        let instrument;

        function lengthAt(time) {
            return Math.min(finish,Math.max(countFrom,(time-origin)/tickSeconds));
        }

        function playHit(note, cycleStart, tick) {
            const at = origin + (cycleStart+tick)*tickSeconds;
            const end = origin + Math.min(finish,cycleStart+(note.soundEnd ?? note.end))*tickSeconds;
            if (at < ac.currentTime-.01 || end <= at) return;
            const level = (note.hand === 'lh' ? .08 : .062) * (note.accent ? 1.25 : 1);
            const pedal = note.soundEnd === undefined ? undefined : {
                elapsed:tick >= note.end ? ((note.elapsedTicks || 0)+tick-note.tick)*tickSeconds : 0
            };
            for (const pitch of note.notes) instrument.note(pitch,at,end,level,pedal);
        }

        function schedule() {
            const until = lengthAt(ac.currentTime + .12);
            if (clickGrid) {
                const clickAt = index => {
                    if (!repeatClickGrid) return index*clickUnit-gridOffset;
                    if (index < 0) return index*clickUnit+firstGridClick;
                    return cycleSteps ? Math.floor(index/cycleSteps)*cycle + index%cycleSteps*clickUnit+firstGridClick : Infinity;
                };
                for (let nextClick = clickAt(clickIndex); nextClick < until && nextClick < finish;
                    nextClick = clickAt(++clickIndex)) {
                    const step = !repeatClickGrid ? clickIndex :
                        firstGridStep+(clickIndex >= 0 ? clickIndex%cycleSteps : clickIndex);
                    const accent = step % stepsPerBar === 0;
                    const main = step % stepsPerBeat === 0;
                    if (nextClick < musicFrom || click) {
                        const at = origin + nextClick*tickSeconds;
                        if (at >= ac.currentTime-.01) PianoInstrument.click(ac,accent ? 1550 : main ? 1000 : 650,at,main ? .14 : .054);
                    }
                }
            }
            if (holdAt !== undefined && until > holdAt) {
                const moment = holdAt;
                holdAt = undefined;
                const cycleStart = Math.floor(moment/cycle)*cycle;
                const local = moment-cycleStart;
                for (const note of music) {
                    if (note.tick >= local) break;
                    if ((note.soundEnd ?? note.end) <= local || (sound !== 'both' && sound !== note.hand)) continue;
                    playHit(note,cycleStart,local);
                }
            }
            while (music.length && sound !== 'metronome') {
                const note = music[noteIndex];
                const tick = playCycle * cycle + note.tick;
                if (tick >= until || tick >= finish) break;
                if (tick >= Math.max(position,musicFrom) && (sound === 'both' || sound === note.hand)) {
                    playHit(note,playCycle*cycle,note.tick);
                }
                noteIndex++;
                if (noteIndex === music.length) { noteIndex = 0; playCycle++; }
            }
        }

        function paint() {
            const here = lengthAt(ac.currentTime);
            if (played && here > position) account(here);
            if (here >= finish) {
                pause(true);
                update(finish,true,musicFrom);
            } else {
                update(here,false,musicFrom);
                frame = requestAnimationFrame(paint);
            }
        }

        async function start() {
            if (started || preparing || position >= finish) return;
            const attempt = ++generation;
            preparing = true;
            try {
                ac = ac || new (window.AudioContext || window.webkitAudioContext)();
                await ac.resume();
                if (attempt !== generation) return;
                if (music.length && sound !== 'metronome') {
                    instrument = await PianoInstrument.prepare(ac, text => {
                        if (attempt === generation) report(text);
                    });
                }
                if (attempt !== generation) return;
                origin = ac.currentTime + .08 - position * tickSeconds;
                playCycle = cycle ? Math.floor(Math.max(0,position)/cycle) : 0;
                noteIndex = 0;
                const clickCycle = repeatClickGrid ? playCycle : 0;
                clickIndex = repeatClickGrid ? clickCycle*cycleSteps+
                    Math.ceil((position-clickCycle*cycle-firstGridClick)/clickUnit) : Math.ceil((position+gridOffset)/clickUnit);
                started = true;
                holdAt = sound !== 'metronome' && (resumeHolds || (restartAtBar && position <= musicFrom))
                    ? Math.max(position,musicFrom) : undefined;
                schedule();
                timer = setInterval(schedule,25);
                frame = requestAnimationFrame(paint);
            } finally {
                if (attempt === generation) preparing = false;
            }
        }

        function account(here) {
            played?.(Math.max(0,here-Math.max(musicFrom,position))*tickSeconds,
                musicFrom ? Math.max(here,musicFrom) : here,position);
            position = here;
        }

        function pause(letPianoRelease = false) {
            generation++;
            preparing = false;
            if (!started) return;
            const here = lengthAt(ac.currentTime);
            if (here > position) account(here);
            started = false;
            clearInterval(timer);
            cancelAnimationFrame(frame);
            stopAudio(letPianoRelease);
            if (!letPianoRelease) update(here,false,musicFrom);
        }

        return {start,pause,get position(){return position;},get running(){return started;},get busy(){return started || preparing;},get target(){return finish;}};
    }

    function rhythmIds(item) {
        if (item.type === 'unstructured') return new Set();
        const ids = new Set((item.stages || []).flatMap(stage => [stage.rh,stage.lh]));
        for (const hand of hands) if (item[hand]) ids.add(item[hand]);
        for (const hand of hands) {
            for (const id of item[hand + 'Allowed'] || []) ids.add(id);
            for (const variation of item.variations || []) {
                for (const id of variation[hand + 'Allowed'] || []) ids.add(id);
                for (const part of variation.sections) {
                    for (const event of part.events) {
                        if (event[hand]) ids.add(event[hand]);
                        if (hand === 'lh' && event.bassPart?.rhythm) ids.add(event.bassPart.rhythm);
                    }
                }
            }
        }
        return ids;
    }

    function references(item) {
        const ids = rhythmIds(item);
        return current().rhythms.filter(rhythm => ids.has(rhythm.id));
    }

    function exportContent(kind, items) {
        const lessons = kind === 'plans' ?
            current().lessons.filter(item => items.some(plan => plan.activities.some(activity => activity.lesson === item.id))) :
            kind === 'lessons' ? [...items] : [];
        const songs = kind === 'songs' ? [...items] : [];
        const techniques = kind === 'techniques' ? [...items] : [];
        const add = (list,item) => { if (item && !M.get(list,item.id)) list.push(item); };
        let previous;
        do {
            previous = songs.length + lessons.length + techniques.length;
            for (const technique of techniques) add(lessons,M.get(current().lessons,technique.lesson));
            for (const lesson of lessons) if (lesson.songId) add(songs,M.get(current().songs,lesson.songId));
            for (const resource of [...songs,...lessons]) for (const variation of resource.variations || [])
                for (const part of variation.sections) for (const event of part.events)
                    for (const application of event.techniques || [])
                        add(techniques,M.get(current().techniques || [],application.technique));
        } while (previous !== songs.length + lessons.length + techniques.length);
        const rhythms = kind === 'rhythms' ? [...items] : current().rhythms.filter(pattern =>
            [...songs,...lessons].some(resource => rhythmIds(resource).has(pattern.id)) ||
            (kind === 'plans' && items.some(plan=>plan.activities.some(a=>a.stages.some(stage=>stage.rh===pattern.id || stage.lh===pattern.id)))));
        const bundle = {format:'piano-studio-content',version:M.version,rhythms,songs,lessons,techniques,plans:kind === 'plans' ? items : []};
        download('piano-' + kind + '.json',JSON.stringify(bundle,null,2),'application/json');
    }

    function importMarkup() {
        return `<section><h3>Import from file</h3>
            <label for="studioImport">Select content file (JSON)</label>
            <input id="studioImport" type="file" accept=".json,application/json"
                onchange="Studio.previewImport(this.files[0]); this.value=''">
            <div id="studioImportPreview" role="status"></div></section>
            <section><h3>Starter material</h3>
            <button type="button" class="alt" onclick="Studio.previewImport(null,true)">Import optional starter material</button>
            <div id="studioStarterPreview" role="status"></div></section>`;
    }

    async function previewImport(file, starter = false) {
        if (!file && !starter) return;
        const host = $(starter ? 'studioStarterPreview' : 'studioImportPreview');
        const otherPreview = $(starter ? 'studioImportPreview' : 'studioStarterPreview');
        const request = ++importRequest;
        otherPreview.textContent = '';
        host.textContent = starter ? 'Loading optional starter material…' : 'Reading content file…';
        try {
            const bundle = starter ? await (async () => {
                const response = await fetch('./content/studio-v1.json');
                if (!response.ok) throw Error('Could not load starter material (HTTP ' + response.status + '). Please try again.');
                return response.json();
            })() : JSON.parse(await file.text());
            if (!host.isConnected || request !== importRequest) return;
            const groups = ContentLibrary.inspect(bundle,current());
            const all = Object.values(groups).flat();
            const additions = all.filter(entry => entry.status === 'add').length;
            const differences = all.filter(entry => entry.status === 'different').length;
            const titles = {rhythms:'Rhythms',songs:'Songs',lessons:'Lessons',plans:'Practice plans',techniques:'Techniques'};
            const importStatus = {add:'New',same:'Already in your library',different:'Different version on this device'};
            host.innerHTML = `<h4>Import preview</h4>${Object.entries(groups).map(([kind,entries]) =>
                entries.length ? `<h5>${titles[kind]}</h5><ul>${entries.map(({item,status}) =>
                    `<li>${esc(item.name)} · ${importStatus[status]}</li>`).join('')}</ul>` : ''
            ).join('')}${differences ? `<p>Some items have a different version saved on this device. Keep those
                versions unless you want to replace them with the ones from this file.</p>
                <label class="studio-check"><input type="checkbox" id="replaceStudioContent">
                Replace the differing items with the versions from this file</label>` : ''}
            <p id="studioImportError" role="status"></p>
            <button id="commitStudioContent">Import content</button> <button id="copyValidationReport" class="alt" hidden>Copy validation report</button>`;
            const replacement = $('replaceStudioContent');
            const status = $('studioImportError');
            const commit = $('commitStudioContent');
            const copyReport = $('copyValidationReport');
            let report;
            copyReport.onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify(report,null,2)); copyReport.textContent = 'Report copied'; } catch { const area = document.createElement('textarea'); area.value=JSON.stringify(report,null,2); host.append(area); area.select(); } };
            const importError = problem => {
                report = {format:'piano-studio-validation-report',pathBasis:'merged candidate library',errors:problem.report || [{path:'$',code:'IMPORT_VALIDATION',message:problem.message}]};
                copyReport.hidden = false; copyReport.textContent = 'Copy validation report';
                status.setAttribute('role','alert');
                status.style.cssText = 'color:#a12626;border:1px solid currentColor;border-radius:8px;padding:12px;white-space:pre-wrap';
                status.textContent = 'Import failed – validation errors\n\n'+problem.message+'\n\nNo content has been imported. Your existing library is unchanged.';
                commit.disabled = true;
            };
            const verify = () => {
                try {
                    copyReport.hidden = true;
                    status.setAttribute('role','status');
                    status.style.cssText = '';
                    const replace = Boolean(replacement?.checked);
                    ContentLibrary.merge(current(),ContentLibrary.inspect(bundle,current()),replace);
                    commit.disabled = !additions && !replace;
                    status.textContent = !all.length ? 'This file contains no items.' : replace ? 'Ready to replace the differing items' +
                        (additions ? ' and add the new ones.' : '.') : additions ?
                        'Ready to add ' + additions + (additions === 1 ? ' new item.' : ' new items.') :
                        differences ? 'Your library stays as it is unless you choose to replace the differing items.' :
                        all.length ? 'Everything in this file is already in your library.' : 'The file has no items to import.';
                } catch (problem) {
                    importError(problem);
                }
            };
            if (replacement) replacement.onchange = verify;
            verify();
            commit.onclick = () => {
                try {
                    const replace = Boolean(replacement?.checked);
                    if (replace && !confirm('Replace the differing items? Saved practice history will keep its original details.')) return;
                    write(ContentLibrary.merge(current(),ContentLibrary.inspect(bundle,current()),replace));
                    host.textContent = replace ? 'Content imported and the differing items replaced.' : 'New content added to your library.';
                } catch (error) {
                    importError(error);
                }
            };
        } catch (error) {
            if (host.isConnected && request === importRequest) { host.innerHTML = '<p role="alert" style="color:#a12626;border:1px solid currentColor;padding:12px;border-radius:8px">Import failed: '+esc(error.message)+'<br>No content has been imported.</p>'; }
        }
    }

    function startLesson(item) {
        item = withTechniques(item);
        const plan = {id:'individual-' + item.id,name:item.name,target:0,
            activities:[{id:'individual',name:item.name,lesson:item.id,stages:item.stages}]};
        startPlan(plan,false);
    }

    function playSong(song) {
        const item = withTechniques(song);
        const stage = {...M.stageDefaults(item),reps:1};
        const section = {studio:{lesson:item,stage,rhythms:references(item)}};
        M.need(M.resolve(stage,item,section.studio.rhythms).ticks,'This arrangement has no music to play.');
        const state = {section,result:{settings:M.copy(stage)},songPlayback:true,click:false};
        stopTransport();
        $('view').innerHTML = '<div id="studioSongPlayback">'+playerMarkup(section,state)+
            '<button type="button" id="viewItemBack" class="alt">Back to Song library</button></div>';
        $('viewItemBack').onclick = () => { stopTransport(); listView('songs'); };
        syncBack();
        connectPlayer(state);
        window.scrollTo(0,0);
    }

    function startPlan(plan,remember = true) {
        const selection = M.planStages(plan,current());
        const estimate = M.estimate(selection,current().allowances);
        const sections = selection.map(({lesson,stage},i) => {
            if (lesson.randomRecall) {
                lesson = M.copy(lesson);
                for (const variation of lesson.variations) for (const section of variation.sections)
                    for (let i=section.events.length-1;i>0;i--) {
                        const j=Math.floor(Math.random()*(i+1));
                        [section.events[i],section.events[j]]=[section.events[j],section.events[i]];
                    }
            }
            const rhythms = references(lesson);
            const stageEstimate = M.estimate([{lesson,stage,rhythms}],{prepare:0,transition:0,reflect:0,reset:0}).total;
            return {id:'stage-' + i,title:stage.name,duration:stageEstimate/60,
                exercise:[lesson.preamble,lesson.instructions,stage.instructions].filter(Boolean).join('\n'),
                variations:[lesson.considerations,stage.success || lesson.success].filter(Boolean).join('\n'),
                studio:{lesson,stage,rhythms,estimated:stageEstimate}};
        });
        const next = {id:plan.id,title:plan.name,week:plan.week,description:plan.description,sections,
            studioPlan:{name:plan.name,estimated:estimate.total,target:plan.target,instructions:plan.instructions,
                prescription:plan}};
        resolveSessionForStart(plan.name, () => {
            if (remember) choosePlan(plan.id);
            stopTransport();
            player = undefined;
            begin(next);
        });
    }

    function ensurePlayer(section) {
        if (!player || player.session !== active || player.index !== idx) {
            stopTransport();
            active.stageResults ||= [];
            const result = active.stageResults[idx] ||= {settings:M.copy(section.studio.stage),completed:0,retries:0,
                confirmed:false,activeSeconds:0,elapsedSeconds:0};
            player = {session:active,index:idx,result,section,click:true,subdivide:false,loop:false,
                activity:'play',handMode:'both',phase:'stopped',first:0,repetitions:0,timedClick:false,clickMetre:'4/4',clickTempo:section.studio.stage.tempo || 60,seen:Date.now(),...recoveredPlayer};
            recoveredPlayer = undefined;
        }
        player.seen ||= Date.now();
        return player;
    }

    function pause(leave = false) {
        if (!player) { stopTransport(); return; }
        if (leave) {
            suspendPractice();
            // Activity time is accounted by the transport, not wall-clock configuration time.
            player.practiceWall = 0;
            stopTransport();
        } else {
            transport?.pause();
            if (player?.phase === 'running') player.phase = 'paused';
            player?.refreshControls?.();
        }
    }

    function lessonDisplay(item) {
        const preferences = ChordChart.preferences();
        const hintLevel = preferences.hintLevelExplicit ? preferences.hintLevel : 'off';
        if (item.assistanceDefault === 'chart') return {...preferences,mode:'chart',hintLevel,guidance:false};
        if (item.assistanceDefault === 'playalong') return {...preferences,mode:'playalong',guidance:false};
        if (item.assistanceDefault === 'no-hints') return {...preferences,hintLevel};
        return preferences;
    }

    function playerMarkup(section, previewState) {
        const state = previewState || ensurePlayer(section);
        const {lesson:item,stage:prescribed} = section.studio;
        const stage = state.result.settings;
        if (stage.mode === 'block' && item.type !== 'unstructured' && !canPlayBlockChords(item,stage,section.studio.rhythms)) stage.mode = 'authored';
        const inherited = state.section.studio.stage;
        const display = state.display ||= lessonDisplay(item);
        const variation = M.effectiveVariation(item,stage);
        const targetTempo = M.number(item.targetTempo,30,240) ? item.targetTempo : null;
        const tempoInput = input('tempo','Tempo (BPM)',stage.tempo,'number',
            'min="30" max="240"' + (targetTempo ? ' aria-describedby="studioTargetTempo"' : ''));
        const transportControls = `<div class="row">${item.type === 'unstructured' ? '' : button('Demo','demo')}${button('Play','start')}${previewState ? '' : button('Play & record','record')}
            ${button('Pause','pause',true)}${button('Stop','stop',true)}</div>`;
        return `<article id="studioPlayer"><h3>${esc(item.name)}${state.songPlayback ? '' : ' · '+esc(prescribed.name)}</h3>
            ${state.songPlayback ? sel('variation','Arrangement',pairs(sortedArrangements(item)),variation?.id) : ''}
            ${!state.songPlayback && variation?.sections.length > 1 && !prescribed.section &&
                !prescribed.firstChord && !prescribed.lastChord ?
                sel('section','Section',empty(pairs(variation.sections),'Whole stage'),stage.section) : ''}
            ${!previewState && active?.studioPlan?.instructions ? `<p>${esc(active.studioPlan.instructions)}</p>` : ''}
            ${item.reference ? `<p><a href="${esc(item.reference)}" target="_blank" rel="noopener noreferrer">Open ${state.songPlayback ? 'song' : 'lesson'} reference</a></p>` : ''}
            ${item.type !== 'unstructured' ? `<details id="studioPlaybackSettings"><summary>Playback settings</summary>
                <div class="row playback-toggles">
                    ${check('click','Metronome',state.click)}
                    ${check('subdivide','Subdivisions',state.subdivide)}
                    ${item.variations.some(v => v.sections.some(part => part.pedalActions?.length || part.events.some(event => event.pedalActions?.length)))
                        ? check('pedalGuidance','Sustain pedal',display.pedal !== false) : ''}
                    ${sel('hintLevel','Chart hints',chartHintLevels,display.hintLevel)}
                    ${ChordChart.octaveToggle()}
                    ${check('showGuidance','How to play this bar',display.guidance ?? (display.mode === 'guided'))}
                    ${check('showKeyboard','Show keyboard',display.mode !== 'chart')}
                    ${check('fullChart','Show full chord chart',Boolean(display.fullChart))}
                </div>
                <div class="studio-grid">${PianoInstrument.volumeControls()}</div>
                <div class="studio-grid">
                ${input('repetitions','Repetitions (0 = stage default)',state.repetitions,'number','min="0" step="1"')}${check('loop','Repeat passage continuously',state.loop)}
                ${sel('handMode','Hands to practise',[['lh','LH only'],['rh','RH only'],['lh-user','LH user, RH machine'],['rh-user','RH user, LH machine'],['both','LH & RH']],state.handMode)}
                ${sel('count','Count-in',[[0,'Off'],[1,'One bar'],[2,'Two bars']],stage.count)}
                ${targetTempo ? `<div>${tempoInput}<small class="muted" id="studioTargetTempo">Lesson target · ${esc(targetTempo)} BPM</small></div>` : tempoInput}
                ${sel('key','Key',item.keys.map(key => [key,key]),stage.key)}
                </div></details>` : `<details><summary>Metronome settings</summary><div class="studio-grid">
                ${check('timedClick','Play metronome during practice',state.timedClick)}
                ${sel('clickMetre','Metre',metrePairs,state.clickMetre)}
                ${input('clickTempo','Tempo (BPM)',state.clickTempo,'number','min="30" max="240"')}
                ${PianoInstrument.volumeControls(false)}
                ${check('subdivide','Click subdivisions',state.subdivide)}
                </div></details>`}
            ${item.type !== 'unstructured' ? `
                ${variation?.objective || variation?.considerations ? `<details><summary>${state.songPlayback ? 'Arrangement notes' : 'Stage music notes'}</summary>
                    ${[variation.objective,variation.considerations].filter(Boolean).map(note => `<p>${formatVoicings(note)}</p>`).join('')}
                </details>` : ''}
                <div id="studioChart" class="chart-lines chart-lines--interactive chart-lines--fixed-rows" aria-label="Practice chord chart"></div>
                ${passageTimeline('practiceTimeline',true)}` : ''}
            ${transportControls}
            ${item.type === 'unstructured' ? '<p id="studioPosition" role="status" hidden></p>' : ''}
            ${item.type !== 'unstructured' ? `<div id="studioKeyboardPanel">${builderKeyboard('studioKeyboard')}</div>` : ''}
            ${item.type !== 'unstructured' ? '<section id="studioGuideDetails" aria-label="How to play this bar"><div id="studioGuidance" class="chart-guidance"></div></section>' : ''}
            ${previewState ? '' : `<div class="studio-grid">${input('completed','Cycles I completed',state.result.completed,'number','min="0" step="1"')}
                ${check('confirmed','I completed this stage successfully',state.result.confirmed)}</div>`}
            <p id="studioPlayerMessage" role="status"></p>

            </article>`;
    }

    function connectPlayer(previewState) {
        const host = $('studioPlayer');
        if (!host) return;
        PianoInstrument.connectVolumes(host);
        const state = previewState || player;
        const {lesson:item,rhythms,stage:prescribed} = state.section.studio;
        const stage = state.result.settings;
        const error = $('studioPlayerMessage');
        const scoreFor = () => M.resolve(stage,item,rhythms);
        const prefs = state.display ||= lessonDisplay(item);
        const chartNode = $('studioChart');
        const timeline = $('practiceTimeline');
        const rangeStart = timeline?.querySelector('[data-demo-start]');
        const rangeEnd = timeline?.querySelector('[data-demo-end]');
        const playhead = timeline?.querySelector('[data-demo-seek]');
        const fineEndpoints = timeline ? passageFineEndpoints(timeline) : [];
        const rangeSummary = timeline?.querySelector('[data-demo-range-summary]');
        const guidanceNode = $('studioGuidance'), status = $('studioPosition');
        const guidanceDetails = $('studioGuideDetails');
        const keyboardPanel = $('studioKeyboardPanel');
        const paintKeyboard = keyboardPainter($('studioKeyboard'));
        let chart, measures, chartLines, guidanceBar, activeGuidanceRow, activeBar;
        let score, slice, offset = 0, position = 0;
        let inspectedTick, selectionLine;
        state.activity ||= previewState ? 'demo' : 'play';
        state.handMode ||= 'both';
        state.phase = 'stopped';
        state.first ??= 0;
        state.repetitions ??= 0;
        const field = name => host.querySelector('[data-field="'+name+'"]');
        const action = name => host.querySelector('[data-action="'+name+'"]');
        const showGuidance = () => prefs.guidance ?? (prefs.mode === 'guided');

        let from, to, barStops;
        const fullPassage = () => from === 0 && to === score.ticks;

        function paintRange(activeFine) {
            const {first,last} = state;
            const start = chart.measures[first], end = chart.measures[last];
            from = state.fineFrom >= start.start && state.fineFrom < start.end ? state.fineFrom : start.start;
            to = state.fineTo > end.start && state.fineTo <= end.end ? state.fineTo : end.end;
            if (from >= to) {
                // A restored range may belong to a passage with different bar lengths.
                state.fineFrom = state.fineTo = undefined;
                from = start.start;
                to = end.end;
            }
            setPassageScrubBounds(playhead,from,to);
            paintPassage(chartNode,chart.measures,from,to,score.metre.bar);
            rangeSummary.textContent = passageRangeLabel(first,last);
            for (const [handle,value,bar] of [[rangeStart,from,first],[rangeEnd,to,last]]) {
                handle.max = score.ticks;
                handle.value = value;
                const partial = handle === rangeStart ? value !== start.start : value !== end.end;
                const beat = partial ? ' · Beat '+M.onsetLabel(value,score.metre) : '';
                handle.setAttribute('aria-valuetext','Bar '+(bar+1)+beat);
            }
            const rail = rangeStart.parentElement;
            rail.style.setProperty('--range-start',100*from/score.ticks+'%');
            rail.style.setProperty('--range-end',100*to/score.ticks+'%');
            for (const endpoint of fineEndpoints)
                paintFineEndpoint(endpoint,chart,from,to,playheadStops,endpoint === activeFine);
        }

        function showChartContext(measure) {
            const currentLine = selectionLine ?? chartLines.indexOf(measure.parentElement);
            const firstLine = Math.max(0,Math.min(currentLine-1,chartLines.length-4));
            chartLines.forEach((line,index) => {
                line.hidden = !prefs.fullChart && (index < firstLine || index >= firstLine+4);
            });
        }

        let playheadStops, chartTiming;

        function paint(score, position, done, musicFrom = 0, inspecting = false) {
            const target = stage.completion === 'reps' ? stage.reps + ' cycles' : timeText(stage.minutes*60);
            if (!score.ticks) {
                status.hidden = false;
                status.textContent = done ? 'Practice time complete. Assess your stage below.' :
                    'Practice time: ' + timeText(Math.max(0,position)) + ' / ' + target;
                return;
            }
            const {bar} = score.metre;
            const countIn = position < musicFrom;
            const tick = Math.min(score.ticks-.001,Math.max(musicFrom,position-(done ? .001 : 0)));
            const barIndex = Math.floor(tick/bar);
            const measure = measures[barIndex];
            if (activeBar !== measure) {
                activeBar?.removeAttribute('aria-current');
                measure.setAttribute('aria-current','true');
                activeBar = measure;
                showChartContext(measure);
            }
            chartTiming.paint(measure,barIndex,tick,from,to,inspecting,!countIn);
            const local = tick-offset;
            const sounding = !done && !countIn && state.phase !== 'stopped' && slice;
            paintKeyboard(inspecting ? score : sounding || score,inspecting ? tick : sounding ? local : -1,prefs.pedal !== false,!inspecting || prefs.pedal !== false);
            playhead.value = Math.floor(tick);
            const label = 'Bar '+(barIndex+1)+' · Beat '+M.onsetLabel(Math.floor(tick),score.metre);
            if (playhead.getAttribute('aria-valuetext') !== label) playhead.setAttribute('aria-valuetext',label);
            if (!showGuidance()) return;
            if (guidanceBar !== barIndex) {
                guidanceBar = barIndex;
                guidanceNode.scrollTop = 0;
                if (!chart.measures[0].groups) ChordChart.prepareGuidance(chart);
                guidanceNode.innerHTML = ChordChart.guidance(chart,barIndex,prefs.pedal !== false,false,true);
            }
            const currentRow = paintBarGuidance(guidanceNode,countIn ? -1 : tick,inspecting);
            if (currentRow !== activeGuidanceRow) {
                activeGuidanceRow = currentRow;
                if (currentRow) {
                    const viewport = guidanceNode.getBoundingClientRect();
                    const row = currentRow.getBoundingClientRect();
                    if (row.top < viewport.top) guidanceNode.scrollTop += row.top-viewport.top;
                    else if (row.bottom > viewport.bottom) guidanceNode.scrollTop += Math.min(row.top-viewport.top,row.bottom-viewport.bottom);
                }
            }

        }

        function applyDisplay() {
            if (!chartNode) return;
            chartNode.classList.toggle('hide-hints',prefs.hintLevel === 'off');
            guidanceDetails.hidden = !showGuidance();
            keyboardPanel.hidden = prefs.mode === 'chart';
        }


        function controls() {
            const running = state.phase === 'running', paused = state.phase === 'paused';
            const pending = !previewState && capture && !['recording','paused'].includes(capture.recorder?.state);
            action('start').disabled = running || paused || Boolean(!previewState && capture);
            if (action('demo')) action('demo').disabled = action('start').disabled;
            action('pause').textContent = paused ? 'Continue' : 'Pause';
            action('pause').disabled = Boolean(pending) || (!running && !paused);
            action('stop').disabled = Boolean(pending) || (!running && !paused);
            if (action('record')) action('record').disabled = running || paused || Boolean(capture);
            host.querySelectorAll('[data-field]').forEach(el => {
                const name = el.dataset.field;
                el.disabled = name === 'handMode' ? running || paused :
                    ['completed','confirmed'].includes(name) ? state.activity === 'demo' || running || paused || (chart && !fullPassage()) :
                    ['showKeyboard','showGuidance','hintLevel','pedalGuidance','fullChart'].includes(name) ? false : running || (paused && !['tempo','clickTempo','repetitions','loop'].includes(name));
            });
            timeline?.querySelectorAll('input').forEach(handle => {
                const fine = fineEndpoints.find(endpoint => endpoint.control === handle);
                handle.disabled = running || Boolean(!previewState && capture) || Boolean(fine?.stops.length < 2);
            });
            if (!previewState && capture) host.querySelectorAll('[data-field]').forEach(el => {
                if (!['showKeyboard','showGuidance','hintLevel','pedalGuidance','fullChart'].includes(el.dataset.field)) el.disabled = true;
            });
        }
        state.refreshControls = controls;
        function display(reset = true) {
            if (reset) {
                position = 0;
                slice = inspectedTick = undefined;
            }
            score = scoreFor();
            if (chartNode) {
                chart = ChordChart.make(score,M.effectiveVariation(item,stage),stage.key);
                barStops = [0,...chart.measures.map(measure => measure.end)];
                playheadStops = passageTimingStops(chart);
                chartTiming = passageChartTiming(chart,playheadStops);
                chart.recall = Boolean(item.randomRecall);
                chartNode.innerHTML = ChordChart.markup(chart,'group',0,chart.measures.length,prefs.hintLevel);
                selectionLine = undefined;
                guidanceNode.style.setProperty('--guide-beats',score.metre.bar/score.metre.beat);
                chartLines = [...chartNode.children];
                measures = [...chartNode.querySelectorAll('[data-chart-bar]')];
                activeBar = guidanceBar = undefined;
                state.first = Math.min(state.first,measures.length-1);
                state.last = Math.max(state.first,Math.min(state.last ?? measures.length-1,measures.length-1));
                paintRange();
                offset = from;
                if (!reset && state.phase === 'paused') {
                    slice = M.passage(score,offset,to);
                }
                applyDisplay();
                paint(score,offset+(slice?.ticks ? Math.max(0,position)%slice.ticks : 0),false,offset);
            }
            controls();
        }
        function stop(keepSelectionView = false,activeFine) {
            if (!keepSelectionView) selectionLine = undefined;
            stopPractice();
            state.phase = 'stopped';
            position = 0;
            state.result.position = null;
            slice = inspectedTick = undefined;
            if (chart) {
                paintRange(activeFine);
                offset = from;
                paint(score,offset,false,offset);
                showChartContext(activeBar);
                controls();
            } else display();
        }
        const canSelect = () => state.phase !== 'running' && (previewState || !capture);
        function selectRange(first,last,activeFine) {
            const top = chartNode.getBoundingClientRect().top;
            const keepSelectionView = !prefs.fullChart &&
                !measures[first].parentElement.hidden && !measures[last].parentElement.hidden;
            if (keepSelectionView) selectionLine ??= chartLines.indexOf(activeBar.parentElement);
            state.first = first;
            state.last = last;
            stop(keepSelectionView,activeFine);
            const shift = chartNode.getBoundingClientRect().top - top;
            if (Math.abs(shift) > 1) window.scrollBy(0,shift);
        }
        function inspectTick(tick, scrubbing = false) {
            if (!canSelect() || tick < from || tick >= to) return;
            if (!scrubbing) selectionLine = undefined;
            inspectedTick = tick;
            paint(score,tick,false,0,true);
            showChartContext(activeBar);
        }
        const availablePlayheadStops = () => passageScrubStops(playheadStops,from,to);
        function openTechnique(id) {
            const technique=M.get(item.techniqueDefinitions || current().techniques || [],id);
            if (!technique) return;
            if (capture) {error.textContent='Finish recording first.';return;}
            if(state.phase==='running'){transport?.pause();state.phase='paused';controls();}
            const dialog=document.createElement('dialog');
            dialog.className='chart-reference-dialog';
            const fingering = technique.notes.filter(note => note.finger || fingerOverrides(note));
            dialog.innerHTML = `<h2>${esc(technique.name)}</h2>
                ${[technique.description,technique.purpose,technique.instructions,technique.applicability,technique.reference]
                    .filter(Boolean).map(value=>'<p>'+esc(value)+'</p>').join('')}
                ${fingering.length ? '<h3>Suggested fingering</h3><ul>'+fingering.map(note =>
                    '<li>'+esc(techniqueOnset(note.offset)+' · '+techniqueNoteName(note.interval)+' (over C)'+
                        (note.finger ? ' · Finger '+note.finger : '')+
                        (fingerOverrides(note) ? ' · By chord root: '+fingerOverrides(note) : ''))+'</li>').join('')+'</ul>' : ''}
                <button type="button">Return to passage</button>`;
            dialog.querySelector('button').onclick=()=>dialog.close();
            dialog.onclose=()=>dialog.remove();
            document.body.append(dialog);dialog.showModal();
        }
        if (chartNode) {
            bindPassagePlayhead(playhead,{
                stops:availablePlayheadStops,beat:() => score.metre.beat,
                move(tick,gesture,isCurrent) {
                    if (!canSelect()) return;
                    const next = nearestStop(tick,availablePlayheadStops());
                    inspectTick(next);
                    if (gesture) {
                        gesture.tick = next;
                        void soundScrubAudio(gesture,next,score,prefs.pedal !== false,isCurrent);
                    }
                }
            });
            for (const handle of [rangeStart,rangeEnd]) {
                const start = handle === rangeStart;
                const stops = () => barStops.filter(tick => start ? tick < to : tick > from);
                handle.oninput = () => {
                    if (!canSelect()) return;
                    const tick = nearestStop(handle.valueAsNumber,stops());
                    if (start) {
                        state.fineFrom = undefined;
                        selectRange(Math.floor(tick/score.metre.bar),state.last);
                    } else {
                        state.fineTo = undefined;
                        selectRange(state.first,Math.floor((tick-1)/score.metre.bar));
                    }
                };
                handle.onchange = () => paintRange();
                bindPassageBoundaryKeys(handle,stops,() => score.metre.bar);
            }
            for (const endpoint of fineEndpoints) {
                const field = endpoint.start ? 'fineFrom' : 'fineTo';
                endpoint.control.oninput = () => {
                    if (!canSelect()) return;
                    state[field] = endpoint.stops[endpoint.control.valueAsNumber];
                    selectRange(state.first,state.last,endpoint);
                };
                endpoint.control.onchange = endpoint.control.onpointercancel = () => paintRange();
            }
            bindChartScrub(chartNode,{
                canStart(node) {
                    const bar = chart.measures[Number(node.dataset.chartBar)];
                    return canSelect() && bar.start < to && bar.end > from;
                },
                tickAt:(node,x) => passageChartTick(chart,chartTiming,playheadStops,node,x,from,to),
                tap:inspectTick,
                move(tick,gesture,isCurrent) {
                    selectionLine ??= chartLines.indexOf(activeBar.parentElement);
                    inspectTick(tick,true);
                    void soundScrubAudio(gesture,tick,score,prefs.pedal !== false,isCurrent);
                },
                click(event) {
                    const ref = event.target.closest('[data-technique-ref]');
                    if (ref) openTechnique(ref.dataset.techniqueRef);
                }
            });
            chartNode.onkeydown = event => {
                if (!canSelect() || event.target.closest('[data-technique-ref]')) return;
                const bar = event.target.closest('[data-chart-bar]');
                if (!bar) return;
                const index = Number(bar.dataset.chartBar);
                if (['Enter',' '].includes(event.key)) {
                    event.preventDefault();
                    const measure = chart.measures[index];
                    if (measure.end > from && measure.start < to) inspectTick(Math.max(measure.start,from));
                    measures[index].focus({preventScroll:true});
                }
            };
        }
        if (guidanceNode) bindBarGuidance(guidanceNode,inspectTick,openTechnique);
        if (!previewState && state.result.position > 0) {
            position = state.result.position;
            state.phase = 'paused';
            score = scoreFor();
        }
        display(state.phase !== 'paused');
        host.onchange = event => {
            const el = event.target, name = el.dataset.field;
            if (!name || el.disabled) return;
            const value = el.type === 'checkbox' ? el.checked : ['number','range'].includes(el.type) ? Number(el.value) : el.value;
            const previous = M.copy(stage);
            try {
                if (name === 'completed') { state.result.completed = Math.max(0,Math.floor(value)||0); return; }
                if (name === 'confirmed') { state.result.confirmed = value; return; }
                if (name === 'fullChart') {
                    prefs.fullChart = value;
                    ChordChart.savePreferences({...ChordChart.preferences(),fullChart:value});
                    if (activeBar) showChartContext(activeBar);
                    return;
                }
                if (name === 'hintLevel') {
                    prefs.hintLevel = value;
                    prefs.hintLevelExplicit = true;
                    ChordChart.savePreferences({...ChordChart.preferences(),hintLevel:value,hintLevelExplicit:true});
                    measures.forEach((measure,index) => {
                        measure.querySelector('.chart-hints').innerHTML =
                            ChordChart.annotationMarkup(chart,chart.measures[index],'group',value);
                    });
                    applyDisplay();
                    return;
                }
                if (['showKeyboard','showGuidance','pedalGuidance'].includes(name)) {
                    if (name === 'showKeyboard') {
                        prefs.guidance = showGuidance();
                        prefs.mode = value ? 'playalong' : 'chart';
                    } else {
                        prefs[{showGuidance:'guidance',pedalGuidance:'pedal'}[name]] = value;
                    }
                    if (!item.assistanceDefault) ChordChart.savePreferences(prefs);
                    applyDisplay();
                    guidanceBar = undefined;
                    if (inspectedTick !== undefined) inspectTick(inspectedTick);
                    else if (chart) paint(score,offset+(slice?.ticks ? Math.max(0,position)%slice.ticks : 0),false,offset);
                    return;
                }
                if (['tempo','clickTempo'].includes(name)) M.need(M.number(value,30,240),'Choose a tempo between 30 and 240 BPM.');
                if (name === 'repetitions') M.need(Number.isInteger(value) && value >= 0,'Enter a non-negative repetition count.');
                if (['handMode','repetitions','loop','click','subdivide','timedClick','clickMetre','clickTempo'].includes(name)) state[name] = value;
                else {
                    if (name === 'variation') {
                        (state.overrides ||= {}).variation = value;
                        stage.variation = value === '@inherit' ? prescribed.variation || '' : value;
                        const chosen = M.effectiveVariation(item,stage);
                        if (!M.get(chosen.sections,stage.section)) stage.section = '';
                        stage.firstChord = stage.lastChord = 0;
                        for (const hand of hands) if (stage[hand] && chosen[hand+'Allowed'].length && !chosen[hand+'Allowed'].includes(stage[hand])) { stage[hand] = ''; (state.overrides ||= {})[hand] = ''; }
                        state.first = 0; state.last = state.fineFrom = state.fineTo = undefined;
                    } else stage[name] = name === 'count' ? Number(value) : value;
                    if (name === 'section') {
                        state.first = 0;
                        state.last = state.fineFrom = state.fineTo = undefined;
                    }
                    scoreFor();
                }
                if (name === 'variation') {
                    if (state.phase === 'paused') stopPractice();
                    const open = $('studioPlaybackSettings')?.open;
                    host.outerHTML = playerMarkup(state.section,previewState);
                    connectPlayer(previewState);
                    if ($('studioPlaybackSettings')) $('studioPlaybackSettings').open = open;
                } else if (state.phase === 'paused') { stopPractice(); display(false); }
                else display();
            } catch (problem) { Object.assign(stage,previous); el.value = previous[name] ?? state[name]; error.textContent = problem.message; }
        };
        host.onclick = async event => {
            const name = event.target.closest('button[data-action]')?.dataset.action;
            if (!name || action(name)?.disabled) return;
            try {
                if (name === 'stop') { if (!previewState && capture) stopSectionRecording(); return stop(); }
                if (name === 'pause' && state.phase !== 'paused') {
                    transport?.pause();
                    if (!previewState && capture?.recorder?.state === 'recording') capture.recorder.pause();
                    state.phase = 'paused'; controls(); return;
                }
                const command = name === 'pause' ? 'resume' : name;
                if (command === 'record') {
                    if (!await recordSection()) { controls(); return; }
                }
                if (command === 'resume' && !previewState && capture?.recorder?.state === 'paused') capture.recorder.resume();
                if (!['demo','start','resume','record'].includes(command)) return;
                inspectedTick = selectionLine = undefined;
                if (activeBar) showChartContext(activeBar);
                if (command !== 'resume') state.activity = command === 'demo' ? 'demo' : 'play';
                if (command === 'resume' && transport) { state.phase = 'running'; controls(); await transport.start(); return; }
                const resume = command === 'resume';
                score = scoreFor();
                slice = chart ? M.passage(score,from,to) : score;
                slice.countTicks = score.countTicks;
                const fullBars = chart ? chart.measures.slice(state.first,state.last+1)
                    .filter(bar => bar.start >= from && bar.end <= to && bar.end-bar.start === score.metre.bar)
                    .map(bar => bar.end-from) : [];
                const full = !chart || fullPassage();
                const demo = state.activity === 'demo';
                const accompaniment = {'lh-user':'rh','rh-user':'lh'}[state.handMode];
                const sound = demo ? state.rhythmHand || 'both' :
                    accompaniment || (state.songPlayback ? state.handMode : 'metronome');
                const prescription = score.ticks && (state.repetitions || !full || demo) ? {...stage,completion:'reps',reps:state.repetitions || 1} : stage;
                const initial = resume ? position : undefined;
                if (!demo) {
                    state.result.prescribed = M.copy(prescribed);
                    state.result.achievedTempo = stage.tempo;
                    const used = state.result.settingsUsed ||= [];
                    if (!used.some(x=>JSON.stringify(x)===JSON.stringify(stage))) used.push(M.copy(stage));
                }
                state.phase = 'running'; controls();
                transport = createTransport({score:slice,stage:prescription,sound,
                    click:score.ticks ? state.click : state.timedClick,subdivide:state.subdivide,
                    clickMetre:state.clickMetre,clickTempo:state.clickTempo,loop:state.loop,
                    initial,resumeHolds:true,
                    report:text=>{error.textContent=text;},
                    played(seconds,p,previous) {
                        position = p;
                        if (previewState) return;
                        state.result.elapsedSeconds += seconds;
                        if (demo) state.result.demoSeconds = (state.result.demoSeconds || 0)+seconds;
                        else state.result.activeSeconds += seconds;
                        position = p; state.result.position = p;
                        const passes = fullBars.reduce((sum,end) => sum + Math.max(0,
                            Math.floor((p-end)/slice.ticks)-Math.max(-1,Math.floor((previous-end)/slice.ticks))),0);
                        if (passes) {
                            active.activityBars = (active.activityBars || 0)+passes;
                            Persistence.observe();
                        }
                    },
                    update(p,done,musicFrom) {
                        position = p;
                        if (chart) {
                            const local = done ? Math.max(0,((p-.001)%slice.ticks)) : p < 0 ? p : p%slice.ticks;
                            paint(score,offset+local,done,offset);
                        } else paint(score,p,done,musicFrom);
                        if (done) {
                            state.phase = 'stopped';
                            if (!previewState && capture) stopSectionRecording();
                            controls();
                        }
                    }
                });
                await transport.start();
            } catch (problem) {
                if (!previewState && capture) stopSectionRecording();
                state.phase = 'stopped'; controls(); error.textContent = problem.message;
            }
        };
    }

    function historyMarkup(session,index) {
        const stage = session.sections[index]?.studio;
        if (!stage) return '';
        const result = session.stageResults?.[index];
        if (!result) return '<p>Stage not opened.</p>';
        const settings = result.settings || stage.stage || {};
        return `<p>${esc(result.confirmed ? 'Completed' : 'Not confirmed')} · ${esc(result.completed)} cycles ·
            ${esc(result.retries)} restarts${result.repeated ? ' · ' + esc(result.repeated) + ' stage repeats' : ''} ·
            ${esc(timeText(result.activeSeconds))} active · ${esc(timeText(Math.max(0,result.elapsedSeconds - result.activeSeconds)))} other time · ${esc(timeText(result.demoSeconds || 0))} demonstration</p>
            ${stage.lesson?.type === 'unstructured' ? '' : `<p>${esc(settings.key)} ·
            ${esc(M.get(stage.lesson?.variations || [],settings.variation)?.name)} ·
            ${result.achievedTempo ? esc(result.achievedTempo) + ' BPM practised' : esc(settings.tempo) + ' BPM prescribed'} ·
            ${esc(settings.rh ? M.get(stage.rhythms || [],settings.rh)?.name : 'Default RH')} /
            ${esc(settings.lh ? M.get(stage.rhythms || [],settings.lh)?.name : 'Default LH')}</p>`}`;
    }

    return {refreshRecordingControls:()=>player?.refreshControls?.(),show,practiceHome,leaveEditors,back,pause,stopTransport,playerMarkup,connectPlayer,historyMarkup,importMarkup,previewImport,editing,recoveryDrafts,restoreDrafts,hasRecoveryDraft,recoveryPlayer,restorePlayer};
})();
