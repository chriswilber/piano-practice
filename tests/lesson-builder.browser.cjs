// Run against a local server with Playwright and Chromium installed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright');

async function run() {
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
    try {
        const page = await browser.newPage({viewport:{width:768,height:1024},hasTouch:true,serviceWorkers:'block',acceptDownloads:true});
        page.setDefaultTimeout(4000);
        const errors = [];
        page.on('pageerror',error => errors.push(error.message));
        page.on('dialog',dialog => dialog.accept());
        const url = process.env.BUILDER_TEST_URL || 'http://localhost:8766';
        await page.goto(url);
        await page.evaluate(async () => {
            await (await document.fonts.ready);
            const bundle = await fetch('./content/studio-v1.json').then(response=>response.json());
            const template = Music.copy(bundle.lessons.find(lesson=>lesson.id === 'lesson-harmonic-timeline'));
            const variation = template.variations[0];
            const part = variation.sections[0];
            template.id = 'test-fill';
            template.name = 'Test fill and held bass';
            template.count = 0;
            template.tempo = 60;
            template.targetTempo = 120;
            variation.chart = {breaks:[3],endings:[{bar:4,number:1}]};
            const first = Music.copy(part.events[0]);
            first.ticks = 384;
            first.harmonyChanges = [{offset:179,chord:{root:'C',quality:'maj7'}}];
            const fill = {...Music.copy(part.events[0]),chord:{root:'F',quality:''},ticks:384,
                bass:'',bassOctave:2,custom:null,inversion:0,rh:'',lh:'',harmonyChanges:[],
                figures:[{id:'moving',hand:'RH',mode:'replace',offset:288,ticks:24,notes:[4]},
                    {id:'next',hand:'RH',mode:'replace',offset:312,ticks:24,notes:[5]}],
                chartHints:[{id:'custom:line',offset:288,text:'Chromatic line'}]};
            const exception = {...Music.copy(fill),figures:[{id:'ending',hand:'RH',mode:'add',offset:312,ticks:48,notes:[7]}]};
            part.events = [first,fill,Music.copy(fill),exception];
            const placements = Music.copy(template);
            placements.id = 'test-timed-placement';
            placements.name = 'Test timed-note placement';
            placements.targetTempo = 0;
            const plain = {...Music.copy(fill),figures:[],harmonyChanges:[]};
            delete plain.chartHints;
            placements.variations[0].chart = {};
            placements.variations[0].sections[0].events = [
                {...Music.copy(plain),ticks:192},
                {...Music.copy(plain),ticks:192,figures:[
                    {id:'off-grid',hand:'RH',mode:'add',offset:5,ticks:19,notes:[7],metadata:{comment:'Keep this'}}]},
                {...Music.copy(plain),ticks:576,figures:[{id:'over-line',hand:'LH',mode:'add',offset:389,ticks:17,notes:[0]}]}
            ];
            bundle.lessons.push(template,placements);
            const music = ContentLibrary.merge(data.music,ContentLibrary.inspect(bundle,data.music),false);
            const history = [{id:'past-practice',sections:[{duration:10}],sectionAudio:['data:audio/wav;base64,UklGRg=='],
                stageResults:[{completed:2}],notes:['Preserve this note.']}];
            commitData({...data,music,history});
        });
        const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem(key)));
        const stateBefore = await stored();
        const open = async name => {
            const menu = page.getByRole('button',{name:'More actions for '+name,exact:true});
            await menu.scrollIntoViewIfNeeded();
            await menu.click();
            await menu.locator('..').getByRole('menuitem',{name:'Edit',exact:true,includeHidden:true}).evaluate(button => button.click());
            await page.locator('#editorChartBody [data-chart-bar]').first().waitFor();
        };
        const action = name => page.locator('button[data-action="'+name+'"]:visible');
        await page.evaluate(() => go('Lesson library'));
        for (const item of stateBefore.music.lessons) {
            if (item.archived || item.type === 'unstructured') continue;
            await open(item.name);
            const tempo = page.getByRole('combobox',{name:'Preview tempo'});
            assert.equal(await tempo.inputValue(),item.targetTempo ? 'target' : 'default');
            await action('save-exit').click();
            await page.locator('.library-list').waitFor();
        }
        assert.deepEqual(await stored(),stateBefore,'opening and saving stored lessons must preserve the full snapshot');

        await open('Test fill and held bass');
        const helpButton = page.getByRole('button',{name:'Which tool should I use?'});
        const help = page.getByRole('dialog',{name:'Which tool should I use?'});
        await helpButton.click();
        assert.deepEqual(await help.locator('li strong').allTextContents(),['Chord.','Rhythm.','Technique.','Timed notes and fills.']);
        await help.getByRole('button',{name:'Close',exact:true}).click();
        assert(await help.isHidden());
        assert(await helpButton.evaluate(button=>button===document.activeElement));
        assert.deepEqual(await stored(),stateBefore,'opening help should not change the lesson or practice history');
        const lessonDefaults = page.locator('#lessonSettings');
        assert(await lessonDefaults.evaluate(panel => Boolean(panel.compareDocumentPosition(
            document.getElementById('builderSection')) & Node.DOCUMENT_POSITION_FOLLOWING)));
        await lessonDefaults.locator('summary').click();
        const leftRhythm = await lessonDefaults.getByRole('combobox',{name:'Lesson LH'}).boundingBox();
        const rightRhythm = await lessonDefaults.getByRole('combobox',{name:'Lesson RH'}).boundingBox();
        assert.equal(leftRhythm.y,rightRhythm.y);
        assert.ok(leftRhythm.x < rightRhythm.x,'the left-hand rhythm must appear on the left');
        assert.equal(await lessonDefaults.locator('select[multiple]').count(),0);
        await action('builder-area:practice').click();
        const choices = page.locator('#practiceRhythmChoices');
        await choices.getByText('Practice rhythm choices',{exact:true}).click();
        const permittedLeft = choices.getByRole('listbox',{name:'Left-hand rhythms'});
        const originalAllowed = await permittedLeft.evaluate(field=>[...field.selectedOptions].map(option=>option.value));
        await permittedLeft.scrollIntoViewIfNeeded();
        const beforeChange = await permittedLeft.evaluate(field => {
            window.permittedRhythmField = field;
            return scrollY;
        });
        const otherSelection = originalAllowed.length ? [] : [await permittedLeft.locator('option').first().getAttribute('value')];
        await permittedLeft.selectOption(otherSelection);
        assert.deepEqual(await permittedLeft.evaluate(field=>[...field.selectedOptions].map(option=>option.value)),otherSelection);
        assert(await choices.evaluate(panel=>panel.open));
        assert(await permittedLeft.evaluate(field=>field === window.permittedRhythmField));
        assert.equal(await page.evaluate(() => scrollY),beforeChange);
        await permittedLeft.selectOption(originalAllowed);
        await action('builder-area:music').click();
        const openingChord = page.locator('#partForm [data-event]:visible');
        const preview = openingChord.locator('[data-chord-preview]');
        const fields = openingChord.locator('.voicing-grid');
        const issue = openingChord.locator('[data-chord-error]');
        const previewSummary = () => preview.locator('[data-chord-summary]').textContent();
        await openingChord.getByText('Accompaniment and voicing',{exact:true}).click();
        const initialSummary = await previewSummary();
        assert.match(initialSummary,/Cadd9.*Bar 1, beat 1/s);
        await fields.locator('[data-field=inversion]').selectOption('1');
        const revisedSummary = await previewSummary();
        assert.notEqual(revisedSummary,initialSummary);
        await fields.locator('[data-field=bass]').fill('E');
        assert.match(await previewSummary(),/Bass E/);
        await fields.locator('[data-field=bass]').fill('');
        assert.equal(await previewSummary(),revisedSummary);
        assert(await issue.isHidden());
        await fields.locator('[data-field=amount]').fill('1');
        await fields.locator('[data-field=unit]').selectOption('beats');
        assert.equal(await previewSummary(),revisedSummary);
        assert(await preview.locator('[data-chord-stale]').isVisible());
        assert.match(await issue.textContent(),/harmonyChanges/i);
        await fields.locator('[data-field=unit]').selectOption('bars');
        assert(await preview.locator('[data-chord-stale]').isHidden());
        assert(await issue.isHidden());
        await action('cancel').click();
        assert.deepEqual(await stored(),stateBefore);
        await open('Test fill and held bass');
        await action('builder-area:presentation').click();
        await page.getByText('Advanced chart markings',{exact:true}).click();
        const layout = page.locator('#chartLayout');
        await layout.locator('[data-field=endings]').fill('4:');
        assert.match(await page.locator('#builderChartError').textContent(),/ending number/);
        assert.equal(await page.locator('#editorChartBody [data-chart-bar]').count(),4);
        await action('save-exit').click();
        assert.deepEqual(await stored(),stateBefore);
        await layout.locator('[data-field=endings]').fill('4:1');
        await action('builder-area:music').click();
        await page.locator('[data-chart-bar="1"]').click();
        const chord = page.locator('#partForm [data-event]:visible');
        await chord.locator('[data-field=chord]').fill('%');
        await chord.locator('[data-field=chord]').press('Tab');
        assert.match(await page.locator('#builderChartError').textContent(),/Unsupported chord/);
        assert.equal(await page.locator('#editorChartBody [data-chart-bar]').count(),4);
        await chord.locator('[data-field=chord]').fill('F');
        await action('cancel').click();
        assert.deepEqual(await stored(),stateBefore);

        await open('Test fill and held bass');
        await page.locator('[data-chart-bar="1"]').click();
        const currentBar = page.locator('#editorChartBody [aria-current="true"]');
        const highlight = await currentBar.evaluate(bar => ({
            bar:getComputedStyle(bar).backgroundColor,
            symbols:getComputedStyle(bar.querySelector('.chart-symbols')).backgroundColor,
            outline:getComputedStyle(bar).outlineStyle
        }));
        assert.deepEqual(highlight,{bar:'rgb(210, 230, 217)',symbols:'rgba(0, 0, 0, 0)',outline:'none'});
        await page.keyboard.press('Tab');
        assert.equal(await page.locator('[data-chart-bar="2"]').evaluate(bar=>getComputedStyle(bar).outlineStyle),'solid');
        await action('builder-multi').click();
        await page.locator('[data-chart-bar="2"]').click();
        assert.equal(await page.locator('[data-chart-bar="1"]').evaluate(bar=>getComputedStyle(bar).backgroundColor),'rgb(227, 238, 229)');
        await action('builder-multi').click();
        assert.deepEqual(await chord.locator(':scope > details > summary').allTextContents(),[
            'Add chord','Accompaniment and voicing','Sustain pedal','Playing instructions',
            'Techniques and chord operations','Timed notes and fills','Add notes across selected bars…'
        ]);
        assert.equal(await chord.getByText('Advanced timed figures',{exact:true}).count(),0);
        await chord.getByText('Add notes across selected bars…',{exact:true}).click();
        assert.equal(await chord.locator('[data-fill-editor][open]').count(),0);
        const targetBars = chord.locator('[data-fill-targets]');
        assert.equal(await targetBars.textContent(),'Target bars 2, 3');
        const source = chord.locator('[data-fill-field=source] option').first();
        assert.match(await source.textContent(),/^RH · 4 · A/);
        await chord.locator('[data-fill-field=extra]').fill('A4');
        await action('fill-review:2').click();
        assert.match(await chord.locator('[data-fill-issue]').textContent(),/already plays.*bar 2/i);
        assert.equal(await action('fill-apply:2').count(),0);
        const selectBars = async indices => {
            await page.locator('[data-chart-bar="'+indices[0]+'"]').click();
            await action('builder-multi').click();
            for (const index of indices.slice(1)) await page.locator('[data-chart-bar="'+index+'"]').click();
            await action('builder-multi').click();
        };
        await selectBars([1,3,2]);
        assert.equal(await targetBars.textContent(),'Target bars 2, 3, 4');
        await chord.locator('[data-fill-field=extra]').fill('F4');
        await action('fill-review:2').click();
        assert.match(await chord.locator('[data-fill-issue]').textContent(),/no matching fill onset in bar 4/i);
        assert.equal(await action('fill-apply:2').count(),0);
        await selectBars([1,2]);
        assert.equal(await targetBars.textContent(),'Target bars 2, 3');
        await chord.locator('[data-fill-field=extra]').fill('F4');
        await action('fill-review:2').click();
        assert.match(await chord.locator('[data-fill-review]').textContent(),/Bars 2, 3/);
        const fillReview = chord.locator('[data-fill-review]');
        const renderSpacing = () => fillReview.locator('.chart-guidance').first().evaluate(guide => {
            const labels = [...guide.querySelectorAll('tr:last-child td:last-child .chart-text-strike')]
                .map(strike=>strike.firstChild);
            const [first,next] = labels.map(label => {
                const range = document.createRange();
                range.selectNodeContents(label);
                return range.getBoundingClientRect();
            });
            return {first:labels[0].textContent,next:labels[1].textContent,gap:next.left-first.right};
        });
        const tablet = await renderSpacing();
        assert.match(tablet.first,/^\([AF]{2}\)$/);
        assert(tablet.next.length > 0 && tablet.gap > 0);
        await page.setViewportSize({width:390,height:844});
        assert((await renderSpacing()).gap > 0);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
        await page.setViewportSize({width:768,height:1024});
        await page.evaluate(() => {
            const prepare = PianoInstrument.prepare;
            window.previewPitches = [];
            window.previewClicks = [];
            const click = PianoInstrument.click;
            PianoInstrument.click = (...args) => {
                window.previewClicks.push(args[2]);
                return click(...args);
            };
            PianoInstrument.prepare = async (...args) => {
                const instrument = await prepare(...args);
                return {...instrument,note(...note) {
                    window.previewPitches.push(note[0]);
                    return instrument.note(...note);
                }};
            };
        });
        const transportPanel = page.locator('#editorMusicalPreview');
        const stopPreview = transportPanel.locator('[data-action=stop]');
        const previewTempo = page.getByRole('combobox',{name:'Preview tempo'});
        assert.equal(await previewTempo.locator('option:checked').textContent(),'Target · 120 BPM');
        const expectBeatSpacing = async seconds => {
            await page.waitForFunction(() => window.previewClicks.length >= 2);
            const [first,second] = await page.evaluate(() => window.previewClicks);
            assert(Math.abs(second-first-seconds)<.001);
            await stopPreview.click();
            await page.evaluate(() => {
                window.previewClicks.length = 0;
                window.previewPitches.length = 0;
            });
        };
        await action('audition-bar').click();
        await expectBeatSpacing(.5);
        await previewTempo.selectOption('default');
        assert.equal(await previewTempo.locator('option:checked').textContent(),'Default · 60 BPM');
        await action('audition-bar').click();
        await expectBeatSpacing(1);
        await previewTempo.selectOption('target');
        await action('fill-hear:2').click();
        await page.waitForFunction(() => window.previewPitches.length > 0);
        await stopPreview.click();
        await action('fill-apply:2').click();
        assert.deepEqual(await stored(),stateBefore);
        await page.evaluate(() => { window.previewPitches.length = 0; });
        const chartBars = page.locator('#editorChartBody [data-chart-bar]');
        const playingChord = page.locator('#editorChartBody [data-chart-bar="1"] .chart-symbol.is-active');
        await action('audition-passage').click();
        await page.waitForFunction(() => window.previewPitches.length > 0);
        await playingChord.waitFor();
        const playbackSettings = transportPanel.locator('details');
        await playbackSettings.locator('summary').click();
        const pianoVolume = playbackSettings.getByRole('slider',{name:'Piano volume'});
        const metronomeVolume = playbackSettings.getByRole('slider',{name:'Metronome volume'});
        assert.ok(await pianoVolume.isEnabled());
        assert.ok(await metronomeVolume.isEnabled());
        await pianoVolume.press('Home');
        await metronomeVolume.press('End');
        assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('piano-studio:volume'))),
            {piano:0,metronome:1});
        assert.ok(await stopPreview.isEnabled(),'volume adjustments must leave playback running');

        assert.equal(await page.locator('#studioChart').count(),0,'editor playback must use the builder chart');
        assert.equal(await chartBars.count(),4);
        assert.equal(await page.locator('#editorChartBody [aria-current="true"]').getAttribute('data-chart-bar'),'2');
        assert.equal(await page.locator('#editorChartBody [aria-pressed="true"]').count(),2);
        assert.equal(await page.locator('#studioPlayer, #studioGuidance').count(),0);
        assert.match(await transportPanel.locator('[role=status]').textContent(),/^Bar [12] · Beat /);
        const pausePreview = transportPanel.locator('[data-action=pause]');
        await pausePreview.click();
        assert.equal(await pausePreview.textContent(),'Continue');
        await pausePreview.click();
        await page.waitForFunction(() =>
            document.querySelector('#editorMusicalPreview [data-action=pause]')?.textContent === 'Pause');
        await stopPreview.click();
        assert.equal(await page.locator('#editorChartBody .chart-symbol.is-active').count(),0);
        assert.equal(await page.locator('#editorChartBody [aria-pressed="true"]').count(),2);
        await chartBars.first().click();
        assert.equal(await transportPanel.locator('[data-action=stop]').count(),0);
        assert.deepEqual(await stored(),stateBefore,'audition must not write practice data');
        await action('builder-area:presentation').click();
        await page.locator('[data-field=assistanceDefault]').selectOption('chart');
        await action('save-exit').click();
        await page.locator('.library-list').waitFor();

        const after = await stored();
        assert.deepEqual(after.history,stateBefore.history);
        assert.deepEqual(after.music.plans,stateBefore.music.plans);
        const beforeLesson = stateBefore.music.lessons.find(lesson=>lesson.id==='test-fill');
        const afterLesson = after.music.lessons.find(lesson=>lesson.id==='test-fill');
        const resolved = await page.evaluate(([before,after]) => [before,after].map(lesson => {
            const score = Music.resolve({...Music.stageDefaults(lesson),name:lesson.name},
                {...lesson,techniqueDefinitions:data.music.techniques},data.music.rhythms);
            return {hits:Music.hits(score).map(hit=>[hit.hand,hit.tick,hit.end,hit.notes,hit.accent]),harmonies:score.harmonies};
        }),[beforeLesson,afterLesson]);
        assert.deepEqual(resolved[0].harmonies,resolved[1].harmonies);
        const added = resolved[1].hits.filter(hit=>!resolved[0].hits.some(previous=>JSON.stringify(hit)===JSON.stringify(previous)));
        assert.deepEqual(added,[['rh',672,696,[65],false],['rh',1056,1080,[65],false]]);
        assert.deepEqual(resolved[1].hits.filter(hit=>!added.includes(hit)),resolved[0].hits);
        const restored = structuredClone(afterLesson);
        delete restored.assistanceDefault;
        const events = restored.variations[0].sections[0].events;
        events[1].figures.pop();
        events[2].figures.pop();
        assert.deepEqual(restored,beforeLesson,'all other published and hidden content must survive');
        const menu = page.getByRole('button',{name:'More actions for Test fill and held bass',exact:true});
        await menu.click();
        const exported = page.waitForEvent('download');
        await page.locator('.overflow-menu:visible').getByRole('menuitem',{name:'Export JSON'}).click();
        const path = await (await exported).path();
        assert.deepEqual(JSON.parse(fs.readFileSync(path,'utf8')).lessons[0],afterLesson);
        await page.evaluate(() => go('Import into library'));
        await page.locator('#studioImport').setInputFiles(path);
        await page.getByText('Already in your library',{exact:false}).first().waitFor();
        assert.deepEqual(await stored(),after);
        const editedBundle = JSON.parse(fs.readFileSync(path,'utf8'));
        const editedFigure = editedBundle.lessons[0].variations[0].sections[0].events[1].figures[0];
        editedFigure.ticks -= 1;
        await page.locator('#studioImport').setInputFiles({name:'edited-lesson.json',mimeType:'application/json',
            buffer:Buffer.from(JSON.stringify(editedBundle))});
        await page.getByText('Different version on this device',{exact:false}).first().waitFor();
        await page.locator('#replaceStudioContent').check();
        await page.locator('#commitStudioContent').click();
        const reimported = await stored();
        assert.deepEqual(reimported.music.lessons.find(lesson=>lesson.id===afterLesson.id),editedBundle.lessons[0]);
        assert.deepEqual(reimported.history,after.history);
        await page.evaluate(() => go('Lesson library'));
        await open('Test fill and held bass');
        await action('builder-area:presentation').click();
        const secondBar = page.locator('#editorChartBody [data-chart-bar="1"]');
        await secondBar.click();
        const hintFlag = secondBar.locator('.chart-hint').filter({hasText:'Chromatic line'});
        const wording = page.locator('[data-hint-index]').filter({has:page.locator('[data-hint-field="text"][value="Chromatic line"]')});
        assert.equal(await hintFlag.getAttribute('data-review'),'true');
        await wording.getByRole('button',{name:'Keep wording',exact:true}).click();
        assert.equal(await hintFlag.getAttribute('data-review'),'false');
        assert.equal(await wording.getByRole('textbox',{name:'Wording'}).inputValue(),'Chromatic line');
        await action('save-exit').click();
        await open('Test fill and held bass');
        assert.equal(await hintFlag.getAttribute('data-review'),'false');
        const reviewed = (await stored()).music.lessons.find(lesson=>lesson.id===afterLesson.id);
        const reviewHint = reviewed.variations[0].sections[0].events[1].chartHints[0];
        assert.equal(reviewHint.key,'C');
        assert(reviewHint.basis);
        delete reviewHint.key;
        delete reviewHint.basis;
        assert.deepEqual(reviewed,editedBundle.lessons[0],'review should only update the wording fingerprint');
        await secondBar.click();
        const secondBarAccompaniment = page.locator('[data-event="1"]').getByText('Accompaniment and voicing',{exact:true});
        await secondBarAccompaniment.click();
        await page.locator('[data-lesson-rhythm="event-1:lh"]').selectOption('lh-octave');
        assert.equal(await hintFlag.getAttribute('data-review'),'true','a later arrangement change should request review again');

        await action('cancel').click();
        await open('Test timed-note placement');
        const firstPlacement = page.locator('[data-event="0"]');
        const midPlacement = page.locator('[data-event="1"]');
        const longPlacement = page.locator('[data-event="2"]');
        const showNotes = async event => {
            if (!(await event.locator('[data-fill-editor]').evaluate(node=>node.open))) {
                await event.getByText('Timed notes and fills',{exact:true}).click();
            }
        };
        const acrossEmpty = firstPlacement.locator('[data-fill-across]');
        await acrossEmpty.locator('summary').click();
        await acrossEmpty.getByText('Add a timed note to this chord to use as the match.').waitFor();
        assert(await acrossEmpty.getByRole('button',{name:'Review affected bars'}).isDisabled());
        await showNotes(firstPlacement);
        assert(await firstPlacement.getByText('No timed notes yet',{exact:true}).isVisible());
        await action('fill-add:0').click();
        const newRow = page.getByRole('group',{name:'New timed note'});
        assert.equal(await newRow.getByRole('textbox',{name:'Onset'}).inputValue(),'');
        await action('save-exit').click();
        assert.match(await page.locator('#studioMessage').textContent(),/unfinished timed notes/);
        await newRow.getByRole('textbox',{name:'Onset'}).fill('1');
        await newRow.getByRole('textbox',{name:'Length'}).fill('0.25');
        await newRow.getByRole('textbox',{name:'Notes'}).fill('A3');
        await newRow.getByRole('textbox',{name:'Notes'}).press('Tab');

        assert(await acrossEmpty.getByRole('button',{name:'Review affected bars'}).isEnabled());
        await acrossEmpty.locator('summary').click();
        const firstNote = firstPlacement.getByRole('group',{name:'Timed note 1',exact:true});
        await firstNote.getByRole('textbox',{name:'Notes'}).fill('A3 F4');
        await firstNote.getByRole('textbox',{name:'Notes'}).press('Tab');
        await action('fill-add:0').click();
        await newRow.getByRole('textbox',{name:'Onset'}).fill('1');
        await newRow.getByRole('textbox',{name:'Length'}).fill('0.5');
        await newRow.getByRole('textbox',{name:'Notes'}).fill('C4');
        await newRow.getByRole('textbox',{name:'Notes'}).press('Tab');
        assert.equal(await firstPlacement.locator('[data-timed-note]').count(),2);

        await showNotes(midPlacement);
        const midNote = midPlacement.getByRole('group',{name:'Timed note 1',exact:true});
        assert.equal(await midNote.getByRole('textbox',{name:'Onset'}).inputValue(),'3+5t');
        const midOnset = midNote.getByRole('textbox',{name:'Onset'});
        await midOnset.fill('3');
        await midOnset.press('Tab');
        await midOnset.fill('4e');
        await midOnset.press('Tab');
        await action('fill-add:1').click();
        await newRow.getByRole('textbox',{name:'Onset'}).fill('4&');
        await newRow.getByRole('textbox',{name:'Length'}).fill('0.5');
        await newRow.getByRole('textbox',{name:'Notes'}).fill('B3');
        await newRow.getByRole('textbox',{name:'Notes'}).press('Tab');
        const guidance = page.locator('#builderGuidance');
        await guidance.locator('summary').click();
        assert.match(await guidance.textContent(),/B/);
        await page.locator('[data-chart-bar="2"]').click();
        await showNotes(longPlacement);
        const longOnset = longPlacement.getByRole('textbox',{name:'Onset'});
        assert.equal(await longOnset.inputValue(),'3:1+5t');
        await longOnset.fill('3:1&');
        await longOnset.press('Tab');
        await page.setViewportSize({width:390,height:844});
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert(await longPlacement.getByRole('combobox',{name:'Action'}).isVisible());
        await action('save-exit').click();
        await page.locator('.library-list').waitFor();
        const placed = (await stored()).music.lessons.find(item=>item.id==='test-timed-placement');
        const placedEvents = placed.variations[0].sections[0].events;
        assert.deepEqual(placedEvents[0].figures.map(figure=>[figure.offset,figure.ticks,figure.notes]),[
            [0,24,[-8,0]], [0,48,[-5]]
        ]);
        assert.deepEqual(placedEvents[1].figures[0],{id:'off-grid',hand:'RH',mode:'add',offset:120,ticks:19,
            notes:[7],metadata:{comment:'Keep this'}});
        assert.deepEqual(placedEvents[1].figures.slice(1).map(figure=>[figure.offset,figure.ticks]),[[144,48]]);
        assert.equal(placedEvents[2].figures[0].offset,432);
        assert.equal(placedEvents[2].figures[0].ticks,17);
        const placedHits = await page.evaluate(item => {
            const score = Music.resolve({...Music.stageDefaults(item),name:item.name},item,data.music.rhythms);
            return Music.hits(score).filter(hit=>[312,336,816].includes(hit.tick)).map(hit=>[hit.hand,hit.tick,hit.end]);
        },placed);
        assert.deepEqual(placedHits,[['rh',312,331],['rh',336,384],['lh',816,833]]);
        await open('Test timed-note placement');
        await showNotes(midPlacement);
        assert.equal(await midOnset.inputValue(),'4e');
        assert.equal(await midPlacement.getByRole('group',{name:'Timed note 2',exact:true})
            .getByRole('textbox',{name:'Onset'}).inputValue(),'4&');
        await action('cancel').click();
        await page.setViewportSize({width:768,height:1024});
        const authoringStarted = Date.now();
        await action('new').click();
        assert.match(await chord.locator('[data-chord-summary]').textContent(),/C.*RH C4 E4 G4.*Bar 1, beat 1/s);
        await page.locator('[data-field=name]:visible').fill('Eight-bar chart');
        const progression = ['C','Am','F','G','Cadd9','Am','F','Cmaj7'];
        for (const [index,symbol] of progression.entries()) {
            if (index) await action('builder-bar:add').click();
            await page.locator('#partForm [data-event]:visible [data-field=chord]').fill(symbol);
        }
        const openingPicker = chord.locator('[data-chord-picker=chord]');
        const symbol = openingPicker.getByRole('combobox');
        const accompaniment = chord.getByText('Accompaniment and voicing',{exact:true});
        const initialTop = await accompaniment.evaluate(summary => summary.getBoundingClientRect().top+scrollY);
        await symbol.fill('C');
        assert(await openingPicker.getByRole('option',{name:'Cadd9',exact:true}).isVisible());
        assert(await openingPicker.getByRole('option',{name:'Cmaj7',exact:true}).isVisible());
        assert.equal(await openingPicker.getByRole('option',{name:'F',exact:true}).count(),0);
        assert.equal(await accompaniment.evaluate(summary => summary.getBoundingClientRect().top+scrollY),initialTop);
        await symbol.press('Escape');
        assert.equal(await symbol.getAttribute('aria-expanded'),'false');
        await symbol.fill('C Add-9');
        assert.equal(await page.locator('#builderChartError').textContent(),'');
        await symbol.press('ArrowDown');
        assert.equal(await openingPicker.getByRole('option',{selected:true}).textContent(),'Cadd9');
        await symbol.press('Enter');
        assert.equal(await symbol.inputValue(),'Cadd9');
        assert.equal(await symbol.getAttribute('aria-expanded'),'false');
        await page.getByText('Lesson settings',{exact:true}).click();
        const defaultRhythm = page.locator('[data-lesson-rhythm="default:lh"]');
        const existingRhythm = await defaultRhythm.locator('option:not([data-create-rhythm])').nth(1).getAttribute('value');
        await defaultRhythm.selectOption(existingRhythm);
        assert.equal(await defaultRhythm.inputValue(),existingRhythm);
        assert.equal(await page.locator('#editorChartBody [data-chart-bar]').count(),8);

        await chord.getByText('Accompaniment and voicing',{exact:true}).click();
        const override = chord.locator('[data-lesson-rhythm="event-7:lh"]');
        const firstRowAlignment = await chord.locator('.voicing-grid').evaluate(grid => {
            const bass = grid.querySelector('[data-field="bass"]').getBoundingClientRect();
            const octave = grid.querySelector('[data-field="bassOctave"]').getBoundingClientRect();
            return Math.abs(bass.bottom-octave.bottom);
        });
        assert(firstRowAlignment < 2);
        const fallback = override.locator('option').first();
        assert.match(await fallback.textContent(),/\(lesson default\)$/);
        await page.getByText('Section settings and accompaniment',{exact:true}).click();
        const sectionRhythm = page.locator('[data-lesson-rhythm="section:lh"]');
        assert.match(await sectionRhythm.locator('option').first().textContent(),/\(lesson default\)$/);
        await sectionRhythm.selectOption(existingRhythm);
        assert.match(await fallback.textContent(),/\(section default\)$/);
        await sectionRhythm.selectOption('');
        assert.match(await fallback.textContent(),/\(lesson default\)$/);
        await override.selectOption(existingRhythm);
        assert.equal(await override.inputValue(),existingRhythm);
        await override.selectOption('');
        assert.equal(await override.inputValue(),'');
        await override.selectOption({label:'Create new rhythm…'});
        await page.getByRole('heading',{name:'Rhythm editor',exact:true}).waitFor();
        assert.equal(await page.locator('[data-field="hand"]').inputValue(),'LH');
        await action('cancel').click();
        assert.equal(await override.inputValue(),'');
        await override.selectOption({label:'Create new rhythm…'});
        await page.locator('[data-field="name"]:visible').fill('Created from the lesson');
        await action('save-exit').click();
        await override.waitFor();
        assert.equal(await override.locator('option:checked').textContent(),'Created from the lesson');
        assert.equal(await page.locator('[data-field="name"]:visible').first().inputValue(),'Eight-bar chart');
        const rhythmId = await override.inputValue();
        const customNotes = chord.locator('[data-custom-notes]');
        const voicing = chord.getByRole('combobox',{name:'Right-hand voicing'});
        assert.ok(await customNotes.isHidden());
        await voicing.selectOption('custom');
        assert.ok(await customNotes.isVisible());
        const selectorBounds = await voicing.boundingBox();
        const notesBounds = await customNotes.boundingBox();
        assert.ok(notesBounds.x > selectorBounds.x && Math.abs(notesBounds.y-selectorBounds.y) < 4);
        await customNotes.fill('E4 G4 C5 D5');
        assert.match(await chord.locator('[data-chord-summary]').textContent(),/RH E4 G4 C5 D5/);
        await page.setViewportSize({width:390,height:844});
        assert.ok((await customNotes.boundingBox()).y > (await voicing.boundingBox()).y);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert(await page.locator('#editorChartBody [data-chart-bar]').first().evaluate(el=>el.getBoundingClientRect().height >= 44));
        const insertion = chord.locator('[data-add-chord]');
        await insertion.locator('summary').click();
        await insertion.getByRole('textbox',{name:'Starts at'}).fill('3');
        await insertion.getByRole('textbox',{name:'New chord symbol'}).fill('G/B');
        await action('event-insert:7').click();
        assert.match(await page.locator('[data-chart-bar="7"]').textContent(),/G\/B/);
        assert.equal(await page.locator('#editorChartBody [data-chart-bar]').count(),8);
        const nextChord = page.locator('#partForm [data-event="8"]');
        assert(await nextChord.getByText('Accompaniment and voicing',{exact:true}).isVisible());
        assert(await nextChord.locator('[data-field=chord]').evaluate(input=>input===document.activeElement));
        await action('save-exit').click();
        await page.locator('.library-list').waitFor();
        assert(Date.now()-authoringStarted < 120000);
        const authored = (await stored()).music.lessons.find(lesson=>lesson.name==='Eight-bar chart');
        assert(authored.lh);
        const authoredEvents = authored.variations[0].sections[0].events;
        assert.equal(authoredEvents.length,9);
        assert.equal(authoredEvents[7].lh,rhythmId);
        assert.deepEqual(authoredEvents[7].custom,[4,7,12,14]);
        assert.equal(authoredEvents[7].chord.quality,'add9');
        assert.equal(authoredEvents[7].ticks,192);
        assert.deepEqual(authoredEvents[8].chord,{root:'G',quality:''});
        assert.equal(authoredEvents[8].bass,'B');
        assert.equal(authoredEvents[8].phase,'continue');
        assert.equal(authoredEvents[8].ticks,192);
        assert(!authoredEvents.some(event=>event.harmonyChanges?.length));
        await open('Eight-bar chart');
        await page.locator('#lessonSettings summary').click();
        await page.getByRole('spinbutton',{name:'Target tempo (optional)',exact:true}).fill('90');
        const sectionChooser = page.getByRole('combobox',{name:'Section',exact:true});
        const sectionName = page.getByRole('textbox',{name:'Section name',exact:true});
        const sectionNames = () => sectionChooser.locator('option').allTextContents();
        assert.deepEqual(await sectionNames(),['Section','Create new section']);
        await sectionChooser.selectOption({label:'Create new section'});
        assert.equal(await sectionChooser.inputValue(),'1');
        assert.equal(await sectionName.inputValue(),'New section');
        assert(await sectionName.evaluate(field => field === document.activeElement));
        await sectionName.fill('Bridge');
        assert.deepEqual(await sectionNames(),['Section','Bridge','Create new section']);
        await sectionChooser.selectOption('0');
        await sectionChooser.selectOption({label:'Create new section'});
        await sectionName.fill('Ending');
        assert.deepEqual(await sectionNames(),['Section','Bridge','Ending','Create new section']);
        await page.getByRole('button',{name:'Move section earlier'}).click();
        assert.deepEqual(await sectionNames(),['Section','Ending','Bridge','Create new section']);
        assert.equal(await sectionChooser.inputValue(),'1');
        assert.equal(await page.locator('#builderBarHeading').textContent(),'Bar 9');
        await page.getByRole('button',{name:'Move section later'}).click();
        assert.deepEqual(await sectionNames(),['Section','Bridge','Ending','Create new section']);
        assert.equal(await page.locator('#builderBarHeading').textContent(),'Bar 10');
        await action('save-exit').click();
        await page.locator('.library-list').waitFor();
        const updatedLesson = (await stored()).music.lessons.find(lesson=>lesson.name==='Eight-bar chart');
        assert.deepEqual(updatedLesson.variations[0].sections.map(section=>section.name),['Section','Bridge','Ending']);
        assert.deepEqual(updatedLesson.variations[0].sections[0],authored.variations[0].sections[0]);
        await open('Eight-bar chart');
        const pedalEditor = page.locator('#partForm [data-event]:visible [data-pedal-editor]');
        const addPedal = () => pedalEditor.getByRole('button',{name:'Add pedal action'}).click();
        const pedalRow = index => pedalEditor.locator('[data-pedal-row]').nth(index);
        const pedalOnset = index => pedalRow(index).getByRole('textbox',{name:'Pedal onset'});
        await pedalEditor.getByText('Sustain pedal',{exact:true}).click();
        await addPedal();
        await pedalOnset(0).fill('1&');
        await page.locator('#editorChartBody [data-chart-bar="1"]').click();
        await pedalEditor.getByText('Sustain pedal',{exact:true}).click();
        await addPedal();
        await pedalOnset(0).fill('9');
        assert.match(await page.locator('#builderChartError').textContent(),/valid pedal onset/);
        await pedalOnset(0).fill('1+5t');
        await pedalRow(0).getByRole('combobox',{name:'Pedal action'}).selectOption('up');
        await addPedal();
        await pedalOnset(1).fill('1+6t');
        await addPedal();
        await pedalRow(2).getByRole('button',{name:'Remove pedal action'}).click();
        await page.locator('#builderGuidance summary').click();
        assert.match(await page.locator('#builderGuidance').textContent(),/1\+5t · Pedal up/);
        assert.match(await page.locator('#builderGuidance').textContent(),/1\+6t · Pedal down/);
        await page.evaluate(() => {
            const prepare = PianoInstrument.prepare;
            window.scheduledPedalTails = [];
            PianoInstrument.prepare = async (...args) => {
                const instrument = await prepare(...args);
                return {...instrument,note(...note) {
                    if (note[4]?.elapsed > 0) window.scheduledPedalTails.push(note[2]-note[1]);
                    return instrument.note(...note);
                }};
            };
        });
        await action('audition-bar').click();
        await page.waitForFunction(() => window.scheduledPedalTails.length > 0);
        await stopPreview.click();
        await action('save-exit').click();
        await page.locator('.library-list').waitFor();
        const savedPedals = (await stored()).music.lessons.find(lesson=>lesson.name==='Eight-bar chart')
            .variations[0].sections[0].events.slice(0,2).map(event => event.pedalActions);
        assert.deepEqual(savedPedals,[[{offset:48,action:'down'}],[{offset:5,action:'up'},{offset:6,action:'down'}]]);
        await page.evaluate(() => go('Rhythm library'));
        await page.locator('.library-list article').filter({hasText:'Created from the lesson'})
            .getByRole('button',{name:'Edit',exact:true}).click();
        await page.evaluate(() => { window.previewPitches.length = 0; });
        await page.getByRole('button',{name:'Preview rhythm',exact:true}).click();
        const rhythmPreview = page.locator('#studioPreview #studioPlayer');
        await rhythmPreview.locator('#studioPlaybackSettings summary').click();
        assert.equal(await rhythmPreview.locator('#studioTargetTempo').count(),0);
        assert.equal(await rhythmPreview.getByRole('slider',{name:'Piano volume'}).inputValue(),'0');
        assert.equal(await rhythmPreview.getByRole('slider',{name:'Metronome volume'}).inputValue(),'1');
        await page.waitForFunction(() => window.previewPitches.length > 0);
        await page.evaluate(() => go('Lesson library'));
        const lessonRow = page.locator('.library-list article').filter({hasText:'Eight-bar chart'});
        await lessonRow.getByRole('button',{name:'Practise',exact:true}).click();
        const practice = page.locator('#studioPlayer');
        const settings = practice.locator('#studioPlaybackSettings');
        await settings.locator('summary').click();
        const pedalGuidance = settings.getByRole('checkbox',{name:'Show sustain pedal guidance'});
        assert.match(await practice.locator('#studioGuidance').textContent(),/Pedal down/);
        await pedalGuidance.uncheck();
        assert.doesNotMatch(await practice.locator('#studioGuidance').textContent(),/Pedal down/);
        await pedalGuidance.check();
        const practiceTempo = settings.getByRole('spinbutton',{name:'Tempo (BPM)',exact:true});
        assert.equal(await practiceTempo.inputValue(),String(updatedLesson.tempo));
        assert.equal(await practiceTempo.getAttribute('aria-describedby'),'studioTargetTempo');
        assert.equal(await settings.locator('#studioTargetTempo').textContent(),'Lesson target · 90 BPM');
        await practiceTempo.fill('68');
        await practiceTempo.press('Tab');
        assert.equal(await practiceTempo.inputValue(),'68');
        assert.equal(await settings.locator('#studioTargetTempo').textContent(),'Lesson target · 90 BPM');
        assert.equal(await settings.getByRole('slider',{name:'Piano volume'}).inputValue(),'0');
        await settings.locator('[data-field=count]').selectOption('1');
        await settings.locator('[data-field=click]').uncheck();
        await page.evaluate(() => {
            window.practiceClicks = 0;
            const click = PianoInstrument.click;
            PianoInstrument.click = (...args) => { window.practiceClicks++; return click(...args); };
        });
        await practice.locator('[data-action=record]').click();
        await page.waitForFunction(() => capture?.recorder?.state === 'recording' && window.practiceClicks > 0);
        await settings.getByRole('slider',{name:'Piano volume'}).press('End');
        await settings.getByRole('slider',{name:'Metronome volume'}).press('Home');
        assert.equal(await page.evaluate(() => capture.recorder.state),'recording');
        await practice.locator('[data-action=pause]').click();
        await page.waitForFunction(() => capture?.recorder?.state === 'paused');
        await practice.locator('[data-action=pause]').click();
        await page.waitForFunction(() => capture?.recorder?.state === 'recording');
        await practice.locator('[data-action=stop]').click();
        await page.locator('#sectionPlayback audio').waitFor();
        assert.match(await page.locator('#sectionPlayback audio').getAttribute('src'),/^data:audio/);
        assert.deepEqual(errors,[]);
        console.log('Browser lesson builder regression passed.');
    } finally {
        await browser.close();
    }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
