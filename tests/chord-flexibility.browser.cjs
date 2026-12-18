// Run with Playwright, Chromium and a server at http://localhost:8766.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function run() {
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
    try {
        const page = await browser.newPage({serviceWorkers:'block'});
        page.setDefaultTimeout(8000);
        const errors = [];
        page.on('pageerror',error => errors.push(error.message));
        await page.goto(process.env.BUILDER_TEST_URL || 'http://localhost:8766');
        const name = 'Independent hand voicings';
        await page.evaluate(async () => {
            const rhythm = (id,hand,unit,notation) => ({id,name:id,description:'',hand,metre:'4/4',
                unit,notation,bars:1,sizes:[],accents:[],archived:false});
            const starter = await fetch('./tests/fixtures/previous-starter.json').then(response => response.json());
            const rhythms = [...data.music.rhythms,
                ...starter.rhythms.filter(rhythm => ['lh-highest-offbeat','rh-all-each-beat'].includes(rhythm.id)),
                rhythm('Alternate LH notes','LH','crotchet','1 2 (1+2) .'),
                {...rhythm('Three notes only','RH','crotchet','* * * *'),sizes:[3]}];
            const example = starter.lessons.find(lesson => lesson.id === 'lesson-harmonic-timeline');
            example.name = 'Technique clipboard fixture';
            const [first,second] = example.variations[0].sections[0].events;
            first.chord = second.chord = {root:'C',quality:''};
            second.bass = '';
            first.techniques = [{id:'source-technique',technique:'finger-test',hand:'RH',offset:24,ticks:24}];
            const technique = {id:'finger-test',name:'Finger test',lesson:example.id,category:'',description:'',
                instructions:'',purpose:'',ticks:24,qualities:[''],inversions:[0],hand:'RH',
                notes:[{offset:0,ticks:24,interval:4,finger:2}]};
            commitData({...data,music:{...data.music,rhythms,lessons:[example],techniques:[technique]}});
            go('Lesson library');
            window.attacks = [];
            PianoInstrument.prepare = async () => ({
                note(pitch,start,end) { attacks.push([pitch,start,end-start]); }
            });
        });
        const action = name => page.locator('button[data-action="'+name+'"]:visible');
        const menu = page.getByRole('button',{name:'More actions for Technique clipboard fixture',exact:true});
        await menu.click();
        await menu.locator('..').getByRole('menuitem',{name:'Edit',exact:true,includeHidden:true}).evaluate(button => button.click());
        const firstChord = page.locator('#partForm [data-event="0"]');
        if (!(await firstChord.evaluate(row => row.open))) await firstChord.locator('[data-event-label]').click();
        await firstChord.locator('[data-chord-accompaniment] summary').click();
        const lhRoot = firstChord.getByRole('spinbutton',{name:'Left-hand root octave',exact:true});
        const rhRoot = firstChord.getByRole('spinbutton',{name:'Right-hand root octave',exact:true});
        await firstChord.locator('[data-field=lhVoicing]').selectOption('0');
        await firstChord.locator('[data-field=inversion]').selectOption('0');
        assert.equal(await lhRoot.inputValue(),await rhRoot.inputValue());
        await lhRoot.fill('3');
        await rhRoot.fill('5');
        await firstChord.locator('[data-field=lhVoicing]').selectOption('rest');
        assert(await lhRoot.isHidden());
        assert(await rhRoot.isVisible());
        await firstChord.locator('[data-field=lhVoicing]').selectOption('0');
        assert.equal(await lhRoot.inputValue(),'3');
        const picker = page.locator('#barAddChord');
        await picker.locator('summary').click();
        await picker.locator('#barAddKind').selectOption('technique');
        await action('bar-add-music:technique').click();
        await action('copy-music:technique:0:0').click();
        await picker.locator('#barAddTarget').selectOption('1');
        await action('bar-add-music:technique').click();
        await action('paste-music:technique:1').click();
        await action('save-exit').click();
        const {applications,octaves,pitches} = await page.evaluate(() => {
            const lesson = data.music.lessons[0];
            const events = lesson.variations[0].sections[0].events;
            const {lh,rh} = Music.eventNotes(events[0],lesson,lesson.key);
            return {applications:events.map(event => event.techniques[0]),
                octaves:[events[0].lhOctave,events[0].rhOctave],pitches:{lh,rh}};
        });
        assert.deepEqual(octaves,[3,5]);
        assert.deepEqual(pitches,{lh:[48,52,55],rh:[72,76,79]});
        assert.notEqual(applications[0].id,applications[1].id);
        assert.deepEqual({...applications[1],id:applications[0].id},applications[0]);
        await action('new').click();
        await page.getByRole('textbox',{name:'Lesson name',exact:true}).fill(name);
        await page.locator('#barAddChord summary').click();
        await page.locator('[data-insert-onset]').fill('3');
        await page.locator('[data-field=insertSymbol]').fill('Cmaj7');
        await page.locator('[data-insert-amount]').fill('2');
        await action('event-insert').click();
        const chord = index => page.locator('#partForm [data-event="'+index+'"]');
        const openChord = async index => {
            const row = chord(index);
            if (!(await row.evaluate(node => node.open))) await row.locator('[data-event-label]').click();
        };
        const onset = chord(1).locator('[data-chord-onset]');
        assert.equal(await onset.inputValue(),'3');
        await onset.fill('4');
        await onset.press('Enter');
        assert.equal(await chord(0).locator('[data-field=amount]').inputValue(),'2');
        assert.equal(await chord(1).locator('[data-field=amount]').inputValue(),'2');
        assert.equal(await onset.inputValue(),'4');
        assert.match(await chord(1).locator('[data-event-label]').textContent(),/Beat 4/);
        const bassRow = index => page.locator(`#barMusicItems [data-bass-event="${index}"]`);
        const openBass = async index => {
            await openChord(index);
            const row = bassRow(index);
            if (!(await row.evaluate(node => node.open))) await row.locator('summary').click();
        };
        const field = (index,name) => (name.startsWith('bass') ? bassRow(index) : chord(index))
            .locator('[data-field='+name+']');
        await openChord(0);
        await chord(0).getByText('Chord operations',{exact:true}).click();
        await action('copy-music:chord:0').click();
        await chord(1).getByText('Chord operations',{exact:true}).click();
        await action('paste-music:chord:1').click();
        assert.equal(await field(1,'chord').inputValue(),'C');
        assert.equal(await field(1,'amount').inputValue(),'2');
        // Set up the original three-plus-one-beat voicing fixture explicitly.
        for (const index of [0,1]) {
            await openChord(index);
            const panel = chord(index).locator('[data-chord-accompaniment]');
            if ((await panel.getAttribute('open')) === null) await panel.locator('summary').click();
        }
        await field(1,'amount').fill('1');
        await field(1,'amount').press('Tab');
        await field(0,'amount').fill('3');
        await field(0,'amount').press('Tab');
        await onset.fill('4');
        await onset.press('Enter');

        const rightRhythm = index => chord(index).locator('[data-lesson-rhythm$=":rh"]');
        for (const index of [0,1]) {
            const panel = chord(index).locator('[data-chord-accompaniment]');
            if ((await panel.getAttribute('open')) === null) await panel.locator('summary').click();
            await rightRhythm(index).selectOption('Three notes only');
            await field(index,'inversion').selectOption('custom');
            await field(index,'pitches').fill('E3 G3');
        }
        const chartError = page.locator('#builderChartError');
        assert.match(await chartError.textContent(),/Bar 1, beat 1.*right hand.*Three notes only/s);
        await rightRhythm(0).selectOption('@block');
        assert.match(await chartError.textContent(),/Bar 1, beat 4.*right hand.*Three notes only/s);
        await chartError.getByRole('button',{name:'Edit this rhythm'}).click();
        assert(await rightRhythm(1).evaluate(field=>field===document.activeElement));
        await rightRhythm(1).selectOption('@block');
        assert.equal(await chartError.textContent(),'');
        await chord(0).locator('[data-chord-accompaniment] summary').click();
        assert.equal(await field(0,'bassMode').inputValue(),'rest');
        await field(0,'lhVoicing').selectOption('custom');
        await field(0,'lhPitches').fill('C3');
        await openBass(0);
        await field(0,'bassMode').selectOption('preset');
        await field(0,'bassOctave').fill('3');
        const firstGuidance = page.locator('#builderGuidance');
        assert.doesNotMatch(await firstGuidance.textContent(),/C₃C₃/);
        await field(0,'bassMode').selectOption('rest');
        async function voice(index,symbol,left,right,lhRhythm,rhRhythm) {
            await openChord(index);
            const accompaniment = chord(index).locator('[data-chord-accompaniment]');
            if ((await accompaniment.getAttribute('open')) === null) await accompaniment.locator('summary').click();
            await field(index,'chord').fill(symbol);
            await field(index,'lhVoicing').selectOption('custom');
            await field(index,'lhPitches').fill(left);
            await field(index,'inversion').selectOption('custom');
            await field(index,'pitches').fill(right);
            await chord(index).locator('[data-lesson-rhythm$=":lh"]').selectOption({label:lhRhythm});
            await chord(index).locator('[data-lesson-rhythm$=":rh"]').selectOption(rhRhythm);
        }
        await voice(0,'Cadd9','C3','E3 G3 D4','Highest note on each offbeat','rh-all-each-beat');
        await voice(1,'Cmaj7','C3','E3 G3 B3','Highest note on each offbeat','rh-all-each-beat');
        assert.deepEqual(await page.evaluate(() => data.music.rhythms
            .filter(rhythm => rhythm.name === 'Highest note on each offbeat').map(rhythm => rhythm.notation)),
            ['. H . H . H . H']);
        await chord(0).locator('summary').filter({hasText:'Playing instructions'}).click();
        await field(0,'instructions').fill('D4 may be omitted on beats 2 and 3 if the pedal carries it.');
        const addMusic = page.locator('#barAddChord');
        await addMusic.locator('summary').click();
        assert.deepEqual(await addMusic.locator('#barAddTarget option').allTextContents(),['Beat 1 · Cadd9','Beat 4 · Cmaj7']);
        assert(await action('bar-add-music:technique').isHidden());
        await addMusic.getByRole('combobox',{name:'What to add'}).selectOption('technique');
        assert(await action('event-insert').isHidden());
        assert(await action('bar-add-music:notes').isHidden());
        await addMusic.getByRole('combobox',{name:'What to add'}).selectOption('notes');
        assert(await action('bar-add-music:notes').isVisible());
        assert(await action('bar-add-music:technique').isHidden());
        await addMusic.getByRole('combobox',{name:'What to add'}).selectOption('technique');
        await action('bar-add-music:technique').click();
        assert(await chord(0).locator('[data-chord-operations][open]').isVisible());
        assert(await chord(0).getByRole('spinbutton',{name:'Right-hand technique reference octave',exact:true}).isVisible());
        assert(await field(0,'lhOctave').isHidden());
        assert(await field(0,'rhOctave').isHidden());
        await addMusic.getByRole('combobox',{name:'What to add'}).selectOption('chord');
        await field(0,'bassMode').selectOption('custom');
        await field(0,'bassNotes').fill('C2');
        const bassRhythm = field(0,'bassRhythm');
        const bassHold = field(0,'bassLength');
        assert.equal(await bassRhythm.locator('option[value="@inherit"]').count(),0);
        const sectionSettings = page.locator('#sectionSettings');
        await sectionSettings.locator('summary').click();
        const sectionRhythm = sectionSettings.locator('[data-lesson-rhythm="section:lh"]');
        await sectionRhythm.selectOption('lh-silence');
        assert.equal(await bassRhythm.locator('option[value="@inherit"]').textContent(),'Use section left-hand rhythm');
        await sectionRhythm.selectOption('');
        assert.equal(await bassRhythm.locator('option[value="@inherit"]').count(),0);
        await bassRhythm.selectOption({label:'Held bass'});
        assert.equal(await bassHold.inputValue(),'');
        await bassHold.fill('4');
        await bassHold.press('Tab');
        await bassRhythm.selectOption('lh-silence');
        assert(await bassHold.isHidden());
        assert.equal(await page.locator('#builderChartError').textContent(),'');
        await bassRhythm.selectOption({label:'Held bass'});
        assert(await bassHold.isVisible());
        assert.equal(await bassHold.inputValue(),'4');
        await openBass(1);
        await field(1,'bassMode').selectOption('rest');
        const addPedal = async (direction = 'down') => {
            if (!(await addMusic.evaluate(panel => panel.open))) await addMusic.locator('summary').click();
            await addMusic.getByRole('combobox',{name:'What to add'}).selectOption('pedal');
            await addMusic.getByRole('textbox',{name:'Position in bar'}).fill('1');
            await addMusic.getByRole('combobox',{name:'Pedal action',exact:true}).selectOption(direction);
            await action('pedal-add').click();
        };
        await addPedal();
        await page.getByRole('button',{name:'Add bar',exact:true}).click();
        await voice(2,'F','F3 A3','C4 F4','Alternate LH notes','rh-all-each-beat');
        await openBass(2);
        await field(2,'bassMode').selectOption('custom');
        await field(2,'bassNotes').fill('F2 C3');
        await field(2,'bassRhythm').selectOption('Alternate LH notes');
        await addPedal('up');
        await page.locator('#editorChartBody [data-chart-bar="0"]').click();
        await page.locator('#editorChartBody [data-chart-bar="1"]').click();
        await field(2,'amount').fill('0.75');
        if (!(await addMusic.evaluate(panel => panel.open))) await addMusic.locator('summary').click();
        await addMusic.getByRole('combobox',{name:'What to add'}).selectOption('fill');
        assert.equal(await page.locator('#fillStart').inputValue(),'4');
        for (const [index,note] of ['A3','Bb3','B3','–'].entries())
            await page.locator('#fillSlots input').nth(index).fill(note);
        await action('apply-bar-fill').click();
        const fillRow = page.locator('[data-existing-fill="0"]');
        const fillSummary = fillRow.locator('summary');
        assert.equal(await fillSummary.textContent(),'Beat 4 · Fill · Right hand');
        assert.deepEqual(await page.locator('#barMusicItems > details:visible > summary').allTextContents(),
            ['Beat 1 · F']);
        await fillSummary.click();
        assert(await page.locator('#fillStart').isHidden());
        await fillSummary.click();
        await page.waitForFunction(() => document.querySelectorAll('#fillSlots input')[1]?.value === 'Bb3');
        assert.equal(await page.locator('#fillSlots input').nth(1).inputValue(),'Bb3');
        assert.equal(await page.locator('#fillSlots input').nth(2).inputValue(),'B3');
        assert.equal(await page.locator('#fillSlots input').last().inputValue(),'–');
        assert(await action('apply-bar-fill').isHidden());
        await page.locator('#fillSlots input').first().fill('(F3A3)');
        await page.locator('#fillStart').fill('3&');
        await page.locator('#fillStart').press('Tab');
        assert.match(await fillSummary.textContent(),/Beat 3&/);
        assert.equal(await page.locator('#fillStart').inputValue(),'3&');
        await page.locator('#fillStart').fill('4');
        await page.locator('#fillStart').press('Tab');
        await page.locator('#editorChartBody [data-chart-bar="0"]').click();
        const guidance = page.locator('#builderGuidance');
        assert.match(await guidance.textContent(),/E₃ G₃ D₄.*E₃ G₃ B₃/s);
        assert.match(await guidance.textContent(),/D4 may be omitted/);
        const finalBeatBass = guidance.locator('tr[data-guidance-start="288"] td').first();
        assert.equal(await finalBeatBass.locator('[title="C₂"] [aria-label="held to release"]').count(),1);
        assert.doesNotMatch(await finalBeatBass.textContent(),/C₂/);
        await page.locator('[data-demo-end]').evaluate(input => {
            input.value = 768;
            input.dispatchEvent(new Event('input',{bubbles:true}));
            input.dispatchEvent(new Event('change',{bubbles:true}));
        });
        await action('audition-bar').click();
        await page.waitForFunction(() => attacks.some(([pitch]) => pitch === 65),null,{timeout:12000});
        const preview = await page.evaluate(() => attacks.filter(([pitch,start]) => start < attacks[0][1]+4-.01));
        assert.equal(preview.filter(([pitch]) => pitch === 36).length,1);
        assert.equal(preview.filter(([pitch]) => pitch === 62).length,3);
        assert.deepEqual(preview.filter(([pitch]) => pitch === 48)
            .map(([,start]) => Math.round((start-preview[0][1])*1000)),[500,1500,2500,3500]);
        await page.locator('#editorMusicalPreview [data-action=stop]').click();
        await action('save-exit').click();
        const row = page.locator('.library-list article').filter({hasText:name});
        await row.getByRole('button',{name:'Practise',exact:true}).click();
        const practice = page.locator('#studioPlayer');
        assert.match(await practice.locator('#studioGuidance').textContent(),/E₃ G₃ D₄.*E₃ G₃ B₃/s);
        const saved = await page.evaluate(name => data.music.lessons.find(lesson => lesson.name === name),name);
        assert.deepEqual(saved.variations[0].sections[0].events.map(event => event.voicing),[
            {lh:[48],rh:[52,55,62]},{lh:[48],rh:[52,55,59]},{lh:[53,57],rh:[60,65]}
        ]);
        assert.deepEqual(saved.variations[0].sections[0].events.map(event => event.bassPart),[
            {notes:[36],rhythm:'@block',ticks:384},{notes:[]},
            {notes:[41,48],rhythm:'Alternate LH notes'}
        ]);
        assert.equal(saved.variations[0].sections[0].events[2].ticks,288);
        assert.deepEqual(saved.variations[0].sections[0].fills,[
            {offset:672,hand:'RH',unit:'semiquaver',slots:[['F3','A3'],['Bb3'],['B3'],'hold']}
        ]);
        assert.deepEqual(saved.variations[0].sections[0].pedalActions,[{offset:0,action:'down'},{offset:384,action:'up'}]);
        await page.evaluate(() => { attacks.length = 0; });
        await practice.locator('[data-field=activity]').selectOption('demo');
        await practice.locator('[data-action=start]').click();
        await page.waitForFunction(() => attacks.some(([pitch]) => pitch === 65),null,{timeout:12000});
        const played = await page.evaluate(length => attacks.slice(0,length).map(entry => entry[0]),preview.length);
        assert.deepEqual(played,preview.map(entry => entry[0]));
        await page.evaluate(() => go('Lesson library'));
        const savedMenu = page.getByRole('button',{name:'More actions for '+name,exact:true});
        await savedMenu.click();
        await savedMenu.locator('..').getByRole('menuitem',{name:'Edit',exact:true,includeHidden:true}).evaluate(button => button.click());
        const bar = index => page.locator('#editorChartBody [data-chart-bar="'+index+'"]');
        await bar(0).click();
        await action('builder-bar:copy').click();
        await bar(2).click();
        await action('builder-bar:earlier').click();
        assert.match(await bar(1).textContent(),/F/);
        await bar(2).click();
        await action('builder-bar:earlier').click();
        assert.match(await bar(1).textContent(),/Cadd9/);
        await bar(2).click();
        await action('builder-bar:copy').click();
        assert.match(await bar(3).textContent(),/F/);
        await bar(1).click();
        await action('builder-bar:later').click();
        await action('save-exit').click();
        const reordered = await page.evaluate(name => {
            const lesson = data.music.lessons.find(lesson => lesson.name === name);
            const section = lesson.variations[0].sections[0];
            const score = Music.resolve(Music.stageDefaults(lesson),lesson,data.music.rhythms);
            return {ticks:score.ticks, spans:score.events.map(event => [event.name,event.start,event.end]),
                fills:section.fills, pedal:score.pedal};
        },name);
        assert.equal(reordered.ticks,1536);
        assert.deepEqual(reordered.spans,[
            ['Cadd9',0,288],['Cmaj7',288,384],['F',384,672],
            ['Cadd9',768,1056],['Cmaj7',1056,1152],['F',1152,1440]
        ]);
        assert.deepEqual(reordered.fills.map(fill => [fill.offset,fill.slots]),[
            [672,[['F3','A3'],['Bb3'],['B3'],'hold']],
            [1440,[['F3','A3'],['Bb3'],['B3'],'hold']]
        ]);
        assert.deepEqual(reordered.pedal,[
            {tick:0,action:'down'},{tick:384,action:'up'},{tick:768,action:'down'},{tick:1152,action:'up'}
        ]);
        async function editLastF() {
            await savedMenu.click();
            await savedMenu.locator('..').getByRole('menuitem',{name:'Edit',exact:true,includeHidden:true}).evaluate(button => button.click());
            await bar(3).click();
        }
        await editLastF();
        await page.locator('#barFills [data-existing-fill]:visible summary').click();
        await action('remove-bar-fill:1').click();
        await openChord(5);
        await chord(5).locator('[data-chord-accompaniment] summary').click();
        await field(5,'amount').fill('1');
        assert.equal(await bar(4).count(),0);
        await action('save-exit').click();
        const lastBar = await page.evaluate(name => {
            const lesson = data.music.lessons.find(lesson => lesson.name === name);
            const score = Music.resolve(Music.stageDefaults(lesson),lesson,data.music.rhythms);
            const section = lesson.variations[0].sections[0];
            return {ticks:score.ticks,end:score.events.at(-1).end,gap:section.events.at(-1).gapAfter,
                fills:section.fills.map(fill => fill.offset)};
        },name);
        assert.deepEqual(lastBar,{ticks:1536,end:1536,gap:undefined,fills:[672]});

        // Recover a lesson that already saved the extra beat in the preceding release.
        await page.evaluate(name => {
            const music = Music.copy(data.music);
            music.lessons.find(lesson => lesson.name === name).variations[0].sections[0].events.at(-1).gapAfter = 96;
            commitData({...data,music});
            go('Lesson library');
        },name);
        await editLastF();
        await bar(4).click();
        page.once('dialog',dialog => dialog.accept());
        await action('builder-bar:delete').click();
        assert.equal(await bar(4).count(),0);
        await action('save-exit').click();
        assert.equal(await page.evaluate(name => Music.sectionTicks(
            data.music.lessons.find(lesson => lesson.name === name).variations[0].sections[0]),name),1536);
        await editLastF();
        await openChord(5);
        await chord(5).locator('[data-chord-accompaniment] summary').click();
        await field(5,'chord').fill('E7');
        await field(5,'pitches').fill('Ab3 B3 D4');
        await field(5,'pitches').press('Tab');
        assert.match(await chord(5).locator('[data-chord-summary]').textContent(),/RH Ab3 B3 D4/);
        assert.match(await page.locator('#builderGuidance').textContent(),/A♭₃ B₃ D₄/);
        await action('save-exit').click();
        await editLastF();
        await openChord(5);
        await chord(5).locator('[data-chord-accompaniment] summary').click();
        assert.equal(await field(5,'pitches').inputValue(),'Ab3 B3 D4');
        assert.match(await page.locator('#builderGuidance').textContent(),/A♭₃ B₃ D₄/);
        await openBass(5);
        await field(5,'bassMode').selectOption('custom');
        await field(5,'bassNotes').fill('F2 C3');
        const lastBassRhythm = field(5,'bassRhythm');
        const beforeCreate = await lastBassRhythm.inputValue();
        await lastBassRhythm.selectOption({label:'Create new rhythm…'});
        await page.getByRole('heading',{name:'Rhythm editor',exact:true}).waitFor();
        page.once('dialog',dialog => dialog.accept());
        await action('cancel').click();
        assert.equal(await lastBassRhythm.inputValue(),beforeCreate);
        await lastBassRhythm.selectOption({label:'Create new rhythm…'});
        const rhythmEditor = page.locator('#studioFields');
        assert.equal(await rhythmEditor.locator('[data-field="hand"]').inputValue(),'LH');
        assert.equal(await rhythmEditor.locator('[data-field="metre"]').inputValue(),'4/4');
        await rhythmEditor.locator('[data-field="name"]').fill('Created for bass accompaniment');
        await action('save-exit').click();
        assert.equal(await lastBassRhythm.locator('option:checked').textContent(),'Created for bass accompaniment');
        assert(await lastBassRhythm.evaluate(select => select === document.activeElement));
        await lastBassRhythm.selectOption({label:'Browse or copy rhythms…'});
        const list = page.locator('.library-list');
        assert.equal(await list.getByRole('heading',{name:'Three notes only',exact:true}).count(),0);
        assert.equal(await page.getByRole('button',{name:'Use inherited rhythm',exact:true}).count(),0);
        const original = list.locator('article').filter({has:page.getByRole('heading',{name:'Alternate LH notes',exact:true})});
        await original.getByRole('button',{name:'Copy',exact:true}).click();
        assert.equal(await rhythmEditor.locator('[data-field="name"]').inputValue(),'Alternate LH notes (copy)');
        await action('save-exit').click();
        const copy = list.locator('article').filter({has:page.getByRole('heading',{name:'Alternate LH notes (copy)',exact:true})});
        assert(await copy.getByRole('radio').isChecked());
        await page.getByRole('button',{name:'Use selected rhythm',exact:true}).click();
        assert.equal(await lastBassRhythm.locator('option:checked').textContent(),'Alternate LH notes (copy)');
        assert(await lastBassRhythm.evaluate(select => select === document.activeElement));
        await action('save-exit').click();
        const assignment = await page.evaluate(name => {
            const lesson = data.music.lessons.find(lesson => lesson.name === name);
            const event = lesson.variations[0].sections[0].events[5];
            const rhythm = data.music.rhythms.find(rhythm => rhythm.name === 'Alternate LH notes (copy)');
            return {bass:event.bassPart.rhythm,chord:event.lh,created:rhythm.id};
        },name);
        assert.equal(assignment.bass,assignment.created);
        assert.notEqual(assignment.chord,assignment.created);
        assert.deepEqual(errors,[]);
        console.log('Browser chord flexibility checks passed.');
    } finally {
        await browser.close();
    }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
