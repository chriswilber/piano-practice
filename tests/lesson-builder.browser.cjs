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
            const bundle = await fetch('./tests/fixtures/previous-starter.json').then(response=>response.json());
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
        const addBarChord = page.locator('#barAddChord');
        await addBarChord.locator('summary').click();
        const beat = addBarChord.getByRole('textbox',{name:'Starts at'});
        await beat.fill('1');
        const newBarSymbol = addBarChord.getByRole('combobox',{name:'New chord symbol'});
        await newBarSymbol.fill('Cmaj7');
        await action('event-insert').click();
        assert.match(await addBarChord.locator('[data-insert-issue]').textContent(),/already starts there/);
        await beat.fill('2+83t');
        await action('event-insert').click();
        assert.equal(await page.locator('#partForm [data-event]:visible').count(),2);
        assert.equal(await page.getByText('Legacy chart-only chord changes',{exact:true}).count(),0);
        assert.deepEqual(await stored(),stateBefore);
        await action('cancel').click();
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
        assert.equal(await page.locator('[data-lesson-rhythm^="default:"], [data-lesson-rhythm^="variation:"]').count(),0);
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
        const expandChord = async row => {
            if (!(await row.evaluate(node => node.open))) await row.locator('[data-event-label]').click();
        };
        const openingChord = page.locator('#partForm [data-event="0"]');
        const preview = openingChord.locator('[data-chord-preview]');
        const fields = openingChord.locator('[data-chord-accompaniment]');
        const issue = openingChord.locator('[data-chord-error]');
        const previewSummary = () => preview.locator('[data-chord-summary]').textContent();
        await expandChord(openingChord);
        await openingChord.getByText('Chord voicing and timing',{exact:true}).click();
        const initialSummary = await previewSummary();
        assert.match(initialSummary,/Cadd9.*Bar 1, beat 1/s);
        await fields.locator('[data-field=inversion]').selectOption('1');
        const revisedSummary = await previewSummary();
        assert.notEqual(revisedSummary,initialSummary);
        const openingBass = page.locator('[data-bass-event="0"]');
        await openingBass.locator('summary').click();
        await openingBass.locator('[data-field=bass]').fill('E');
        assert.match(await previewSummary(),/Bass E/);
        await openingBass.locator('[data-field=bass]').fill('');
        assert.equal(await previewSummary(),revisedSummary);
        assert(await issue.isHidden());
        await openingChord.locator('[data-field=amount]').fill('1');
        await openingChord.locator('[data-field=unit]').selectOption('beats');
        assert.equal(await previewSummary(),revisedSummary);
        assert(await preview.locator('[data-chord-stale]').isVisible());
        assert.match(await issue.textContent(),/harmonyChanges/i);
        await openingChord.locator('[data-field=unit]').selectOption('bars');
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
        await expandChord(chord);
        await chord.locator('[data-field=chord]').fill('%');
        await chord.locator('[data-field=chord]').press('Tab');
        assert.match(await page.locator('#builderChartError').textContent(),/Unsupported chord/);
        assert.equal(await page.locator('#editorChartBody [data-chart-bar]').count(),4);
        await page.locator('#editorChartBody [data-chart-bar="2"]').click();
        assert.equal(await page.locator('#builderBarHeading').textContent(),'Bar 3');
        assert.equal(await chord.locator('[data-field=chord]').inputValue(),'F');
        await action('builder-bar:delete').click();
        assert.equal(await page.locator('#editorChartBody [data-chart-bar]').count(),3);
        assert.match(await page.locator('#builderChartError').textContent(),/Unsupported chord/);
        await page.locator('#editorChartBody [data-chart-bar="1"]').click();
        assert.equal(await chord.locator('[data-field=chord]').inputValue(),'%');
        await chord.locator('[data-field=chord]').fill('F');
        assert.equal(await page.locator('#builderChartError').textContent(),'');
        await action('cancel').click();
        assert.deepEqual(await stored(),stateBefore);

        await open('Test fill and held bass');
        await page.locator('[data-chart-bar="1"]').click();
        const currentBar = page.locator('#editorChartBody [aria-current="true"]');
        const highlight = await currentBar.evaluate(bar => ({
            range:bar.hasAttribute('data-in-passage'),
            symbols:getComputedStyle(bar.querySelector('.chart-symbols')).backgroundColor,
            outline:getComputedStyle(bar).outlineStyle
        }));
        assert.deepEqual(highlight,{range:true,symbols:'rgba(0, 0, 0, 0)',outline:'none'});
        await page.keyboard.press('Tab');
        assert.equal(await page.locator('[data-chart-bar="2"]').evaluate(bar=>getComputedStyle(bar).outlineStyle),'solid');
        await page.locator('[data-chart-bar="2"]').click();
        assert.equal(await page.locator('[data-chart-bar="1"]').getAttribute('aria-current'),null);
        assert.equal(await page.locator('[data-chart-bar="2"]').getAttribute('aria-current'),'true');
        assert(await chord.locator('[data-fill-editor]').isHidden());
        assert(await chord.locator('[data-chord-operations]').isHidden());
        assert.equal(await page.getByText('Add notes across selected bars…',{exact:true}).count(),0);
        const selectMusic = async kind => {
            const panel = page.locator('#barAddChord');
            if ((await panel.getAttribute('open')) === null) await panel.locator('summary').click();
            await panel.locator('#barAddKind').selectOption(kind);
        };
        await selectMusic('notes');
        assert.equal(await chord.locator('[data-music-editor=chord]').getAttribute('hidden'),null);
        await page.locator('[data-chart-bar="2"]').click();
        await expandChord(chord);
        await chord.locator('[data-chord-editor]').selectOption('notes');
        await chord.locator('[data-fill-editor] summary').click();
        await action('fill-add:2').click();
        const newFill = chord.getByRole('group',{name:'New timed note'});
        await newFill.getByRole('textbox',{name:'Onset'}).fill('4');
        await newFill.getByRole('textbox',{name:'Length'}).fill('.25');
        await newFill.getByRole('textbox',{name:'Notes'}).fill('F4');
        await newFill.getByRole('textbox',{name:'Notes'}).press('Tab');
        await action('copy-music:notes:2:2').click();
        await page.locator('[data-chart-bar="1"]').click();
        await expandChord(chord);
        await chord.locator('[data-chord-editor]').selectOption('notes');
        await chord.locator('[data-fill-editor] summary').click();
        await action('paste-music:notes:1').click();
        assert.match(await page.locator('#studioMessage').textContent(),/Timed note pasted/);
        assert.equal(await chord.getByRole('group',{name:'Timed note 3'}).getByRole('textbox',{name:'Notes'}).inputValue(),'F4');
        await page.locator('[data-chart-bar="2"]').click();
        await page.locator('[data-demo-start]').evaluate(input => {
            input.value = 384;
            input.dispatchEvent(new Event('input',{bubbles:true}));
            input.dispatchEvent(new Event('change',{bubbles:true}));
        });
        await page.setViewportSize({width:390,height:844});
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
        assert.deepEqual(await stored(),stateBefore);
        await page.evaluate(() => { window.previewPitches.length = 0; });
        const chartBars = page.locator('#editorChartBody [data-chart-bar]');
        const playingChord = page.locator('#editorChartBody [data-chart-bar="1"] .chart-symbol.is-active');
        await action('audition-bar').click();
        await page.waitForFunction(() => window.previewPitches.length > 0);
        await playingChord.waitFor();
        const pianoVolume = transportPanel.getByRole('slider',{name:'Piano volume'});
        const metronomeVolume = transportPanel.getByRole('slider',{name:'Metronome volume'});
        assert.ok(await pianoVolume.isEnabled());
        assert.ok(await metronomeVolume.isEnabled());
        await pianoVolume.press('Home');
        await metronomeVolume.press('End');
        assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('piano-studio:volume'))),
            {piano:0,metronome:1});
        assert.ok(await stopPreview.isEnabled(),'volume adjustments must leave playback running');

        assert.equal(await page.locator('#studioChart').count(),0,'editor playback must use the builder chart');
        assert.equal(await chartBars.count(),4);
        assert.equal(await page.locator('#editorChartBody [aria-current="true"]').count(),1);
        assert.match(await page.locator('#builderBarHeading').textContent(),/^Bar [23]$/);
        assert.equal(await page.locator('#builderTimeline [data-demo-start]').inputValue(),'384');
        assert.equal(await page.locator('#studioPlayer, #studioGuidance').count(),0);
        assert.match(await transportPanel.locator('[role=status]').textContent(),/^Bar [23] · Beat /);
        const pausePreview = transportPanel.locator('[data-action=pause]');
        await pausePreview.click();
        assert.equal(await pausePreview.textContent(),'Resume');
        await pausePreview.click();
        await page.waitForFunction(() =>
            document.querySelector('#editorMusicalPreview [data-action=pause]')?.textContent === 'Pause');
        await stopPreview.click();
        assert.equal(await page.locator('#editorChartBody .chart-symbol.is-active').count(),0);
        assert.equal(await page.locator('#builderTimeline [data-demo-start]').inputValue(),'384');
        await chartBars.first().click();
        assert(await stopPreview.isDisabled());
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
        const wording = page.locator('[data-hint-index]').filter({has:page.locator('textarea[data-hint-field="text"]').filter({hasText:'Chromatic line'})});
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
        const secondBarAccompaniment = page.locator('[data-event="1"]').getByText('Chord voicing and timing',{exact:true});
        await expandChord(page.locator('[data-event="1"]'));
        await secondBarAccompaniment.click();
        await page.locator('[data-lesson-rhythm="event-1:lh"]').selectOption('lh-octave');
        assert.equal(await hintFlag.getAttribute('data-review'),'true','a later arrangement change should request review again');

        await action('cancel').click();
        await open('Test timed-note placement');
        const firstPlacement = page.locator('[data-event="0"]');
        const midPlacement = page.locator('[data-event="1"]');
        const longPlacement = page.locator('[data-event="2"]');
        const showNotes = async event => {
            await selectMusic('notes');
            await expandChord(event);
            await event.locator('[data-chord-editor]').selectOption('notes');
            if (!(await event.locator('[data-fill-editor]').evaluate(node=>node.open))) {
                await event.getByText('Timed notes and fills',{exact:true}).click();
            }
        };
        await selectMusic('notes');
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
        await newRow.getByRole('textbox',{name:'Notes'}).fill('Bb3');
        await newRow.getByRole('textbox',{name:'Notes'}).press('Tab');
        const guidance = page.locator('#builderGuidance');
        assert.match(await guidance.textContent(),/B♭₃/);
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
        assert.equal(await midPlacement.getByRole('group',{name:'Timed note 2',exact:true})
            .getByRole('textbox',{name:'Notes'}).inputValue(),'Bb3');
        assert.match(await guidance.textContent(),/B♭₃/);
        await action('cancel').click();
        await page.setViewportSize({width:768,height:1024});
        const authoringStarted = Date.now();
        await action('new').click();
        assert.match(await chord.locator('[data-chord-summary]').textContent(),/C.*RH C4 E4 G4.*Bar 1, beat 1/s);
        await page.locator('[data-field=name]:visible').fill('Eight-bar chart');
        const progression = ['C','Am','F','G','Cadd9','Am','F','Cmaj7'];
        for (const [index,symbol] of progression.entries()) {
            if (index) await action('builder-bar:add').click();
            await expandChord(chord);
            await page.locator('#partForm [data-event]:visible [data-field=chord]').fill(symbol);
        }
        const openingPicker = chord.locator('[data-chord-picker=chord]');
        const symbol = openingPicker.getByRole('combobox');
        const accompaniment = chord.getByText('Chord voicing and timing',{exact:true});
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
        await symbol.fill('Cad');
        const addNine = openingPicker.getByRole('option',{name:'Cadd9',exact:true});
        await addNine.evaluate(option => {
            const send = (type,y) => {
                const touch = new Touch({identifier:1,target:option,clientX:20,clientY:y});
                option.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,
                    touches:type === 'touchend' ? [] : [touch],changedTouches:[touch]}));
            };
            send('touchstart',60);
            send('touchmove',30);
            send('touchend',30);
        });
        assert.equal(await symbol.inputValue(),'Cad','scrolling the suggestions does not choose a chord');
        await addNine.scrollIntoViewIfNeeded();
        const symbolTop = await symbol.evaluate(input => input.getBoundingClientRect().top);
        await addNine.tap();
        assert.equal(await symbol.inputValue(),'Cadd9');
        assert(Math.abs(await symbol.evaluate(input => input.getBoundingClientRect().top)-symbolTop) < 2);
        assert.match(await chord.locator('[data-chord-summary]').textContent(),/Cadd9/);
        await chord.getByText('Chord voicing and timing',{exact:true}).click();
        const override = chord.locator('[data-lesson-rhythm="event-7:lh"]');
        const leftVoicing = chord.getByRole('combobox',{name:'Left-hand voicing',exact:true});
        const rightVoicing = chord.getByRole('combobox',{name:'Right-hand voicing',exact:true});
        assert(Math.abs((await leftVoicing.boundingBox()).y-(await rightVoicing.boundingBox()).y) < 2);
        const fallback = override.locator('option').first();
        const initialFallback = await fallback.textContent();
        await page.getByText('Section settings and accompaniment',{exact:true}).click();
        const sectionRhythm = page.locator('[data-lesson-rhythm="section:lh"]');
        const existingRhythm = await sectionRhythm.locator('option:not([data-create-rhythm])').nth(1).getAttribute('value');
        await sectionRhythm.selectOption(existingRhythm);
        assert.match(await fallback.textContent(),/\(section default\)$/);
        await sectionRhythm.selectOption('');
        assert.equal(await fallback.textContent(),initialFallback);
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
        const customNotes = chord.getByRole('textbox',{name:'Custom notes with octaves'});
        const voicing = chord.getByRole('combobox',{name:'Right-hand voicing'});
        assert.ok(await customNotes.isHidden());
        await voicing.selectOption('custom');
        assert.ok(await customNotes.isVisible());
        const selectorBounds = await voicing.boundingBox();
        const notesBounds = await customNotes.boundingBox();
        assert.ok(notesBounds.y > selectorBounds.y);
        await customNotes.fill('');
        assert.match(await page.locator('#builderChartError').textContent(),
            /Bar \d+, beat \d+ · .+\. Right-hand voicing is set to Explicit notes/);
        await customNotes.fill('E4 G4 C5 D5');
        assert.equal(await page.locator('#builderChartError').textContent(),'');
        assert.match(await chord.locator('[data-chord-summary]').textContent(),/RH E4 G4 C5 D5/);
        await page.setViewportSize({width:390,height:844});
        assert.ok((await customNotes.boundingBox()).y > (await voicing.boundingBox()).y);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert(await page.locator('#editorChartBody [data-chart-bar]').first().evaluate(el=>el.getBoundingClientRect().height >= 44));
        const insertion = page.locator('#barAddChord');
        assert.equal(await insertion.locator('xpath=ancestor::fieldset').count(),0);
        await insertion.locator('summary').click();
        await insertion.getByRole('textbox',{name:'Starts at'}).fill('3');
        const newSymbol = insertion.getByRole('combobox',{name:'New chord symbol'});
        await newSymbol.fill('G/');
        const slashChoice = insertion.getByRole('option',{name:'G/B',exact:true});
        // iPad can dismiss the keyboard and swallow the synthesized click.
        await slashChoice.evaluate(option => option.addEventListener('click',event => event.stopPropagation(),{once:true}));
        await slashChoice.tap();
        assert.equal(await newSymbol.inputValue(),'G/B');
        assert.equal(await newSymbol.getAttribute('aria-expanded'),'false');
        await action('event-insert').click();
        assert.match(await page.locator('[data-chart-bar="7"]').textContent(),/G\/B/);
        assert.equal(await page.locator('#editorChartBody [data-chart-bar]').count(),8);
        const nextChord = page.locator('#partForm [data-event="8"]');
        assert.equal(await page.locator('#partForm [data-event]:visible').count(),2);
        assert.match(await nextChord.locator('[data-event-label]').textContent(),/^Beat 3 · G\/B/);
        assert(await nextChord.locator('[data-chord-accompaniment][open]').isVisible());
        const timing = nextChord.locator('.chord-timing-grid');
        assert.deepEqual(await timing.locator('input,select').evaluateAll(fields =>
            fields.map(field => field.value)),['G/B','3','1','crotchet']);
        assert(await nextChord.locator('[data-field=chord]').evaluate(input=>input===document.activeElement));
        await nextChord.getByRole('combobox',{name:'Right-hand voicing'}).selectOption('1');
        await insertion.locator('summary').click();
        await insertion.getByRole('textbox',{name:'Starts at'}).fill('4');
        await newSymbol.fill('F');
        await action('event-insert').click();
        assert.match(await page.locator('#partForm [data-event="9"] [data-event-label]').textContent(),/^Beat 4 · F/);
        await action('save-exit').click();
        await page.locator('.library-list').waitFor();
        assert(Date.now()-authoringStarted < 120000);
        const authored = (await stored()).music.lessons.find(lesson=>lesson.name==='Eight-bar chart');
        assert.equal(authored.lh,'');
        const authoredEvents = authored.variations[0].sections[0].events;
        assert.equal(authoredEvents.length,10);
        assert.equal(authoredEvents[7].lh,rhythmId);
        assert.deepEqual(authoredEvents[7].voicing.rh,[64,67,72,74]);
        assert.equal(authoredEvents[7].chord.quality,'add9');
        assert.equal(authoredEvents[7].ticks,192);
        assert.deepEqual(authoredEvents[8].chord,{root:'G',quality:''});
        assert.equal(authoredEvents[8].chartBass,'B');
        assert.equal(authoredEvents[8].inversion,1);
        assert.equal(authoredEvents[8].phase,'continue');
        assert.equal(authoredEvents[8].ticks,96);
        assert.equal(authoredEvents[8].durationUnit,'crotchet');
        assert.equal(authoredEvents[8].durationAmount,1);
        assert.equal(authoredEvents[8].gapAfter,undefined);
        assert.equal(authoredEvents[9].ticks,96);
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
        const expression = page.locator('#partForm').getByRole('region',{name:'Expression',exact:true});
        const pedalEditor = expression.locator(':scope > [data-pedal-editor]');
        const addPanel = page.locator('#barAddChord');
        const addHeading = addPanel.locator(':scope > summary');
        assert.equal(await addHeading.textContent(),'Add to bar');
        assert.equal(await pedalEditor.locator('[data-action="pedal-add"]').count(),0);
        assert.equal(await page.locator('[data-action="add-event"]').count(),0);
        const draftOnset = addPanel.getByRole('textbox',{name:'Position in bar'});
        const addPedal = async (position,direction = 'down') => {
            await selectMusic('pedal');
            await draftOnset.fill(position);
            await addPanel.getByRole('combobox',{name:'Pedal action',exact:true}).selectOption(direction);
            await addPanel.getByRole('button',{name:'Add pedal action',exact:true}).click();
        };
        const pedalRow = index => pedalEditor.locator(`[data-pedal-row="${index}"]`);
        const pedalOnset = index => pedalRow(index).getByRole('textbox',{name:'Onset',exact:true});
        await addPedal('9','up');
        assert.match(await addPanel.locator('#barPedalIssue').textContent(),/within the chart bar/);
        assert.equal(await pedalEditor.locator('[data-pedal-row]').count(),0);
        await addPedal('1&');
        assert(await draftOnset.evaluate(input => document.activeElement === input));
        assert.equal(await pedalOnset(0).inputValue(),'1&');
        const pedalAction = index => pedalRow(index).getByRole('combobox',{name:'Action',exact:true});
        assert.deepEqual(await pedalAction(0).locator('option').allTextContents(),['Down','Up']);
        await page.setViewportSize({width:390,height:844});
        const onsetBox = await pedalOnset(0).boundingBox();
        const actionBox = await pedalAction(0).boundingBox();
        const removeBox = await pedalRow(0).getByRole('button',{name:'Remove pedal action'}).boundingBox();
        assert.equal(onsetBox.y,actionBox.y,'pedal controls share a row on phones');
        assert(actionBox.x >= onsetBox.x+onsetBox.width);
        assert(removeBox.y >= onsetBox.y+onsetBox.height);
        await page.setViewportSize({width:768,height:1024});
        await page.locator('#editorChartBody [data-chart-bar="1"]').click();
        assert.equal(await page.locator('#builderBarHeading').textContent(),'Bar 2');
        await addPedal('1+5t','up');
        await addPedal('1+5t');
        assert.deepEqual(await pedalEditor.locator('[data-pedal-select]').allTextContents(),
            ['1+5t · Pedal up','1+5t · Pedal down']);
        assert.deepEqual(await page.locator('#builderGuidance [data-pedal-cue]').allTextContents(),
            ['1+5t · Pedal up','1+5t · Pedal down']);
        await pedalOnset(2).fill('1+6t');
        await pedalOnset(2).press('Tab');
        await addPedal('3');
        await pedalRow(3).getByRole('button',{name:'Remove pedal action'}).click();
        assert(await addHeading.evaluate(summary => document.activeElement === summary));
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
            .variations[0].sections[0].pedalActions;
        assert.deepEqual(savedPedals,[{offset:48,action:'down'},{offset:389,action:'up'},{offset:390,action:'down'}]);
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
        const toggleRow = settings.locator('.playback-toggles');
        assert.deepEqual((await toggleRow.locator('label').allTextContents()).map(label => label.trim()),
            ['Metronome','Subdivisions','Sustain pedal','Hints']);
        const volumeRow = settings.locator('.playback-toggles + .studio-grid');
        const pianoSlider = volumeRow.getByRole('slider',{name:'Piano volume'});
        const clickSlider = volumeRow.getByRole('slider',{name:'Metronome volume'});
        const practiceTimeline = practice.getByRole('group',{name:'Practice passage'});
        const startBar = practiceTimeline.getByRole('slider',{name:'Start bar'});
        const endBar = practiceTimeline.getByRole('slider',{name:'End bar'});
        const [chart,timeline,play,toggles,piano,metronome] = await Promise.all([
            practice.locator('#studioChart').boundingBox(),practiceTimeline.boundingBox(),
            practice.getByRole('button',{name:'Play',exact:true}).boundingBox(),
            toggleRow.boundingBox(),pianoSlider.boundingBox(),clickSlider.boundingBox()
        ]);
        assert(chart.y+chart.height <= timeline.y && timeline.y < play.y && play.y < toggles.y && toggles.y < piano.y);
        const totalBars = await practice.locator('#studioChart [data-chart-bar]').count();
        await endBar.press('ArrowLeft');
        assert.equal(await endBar.getAttribute('aria-valuetext'),'Bar '+(totalBars-1));
        assert.equal(await practice.locator('#studioChart [data-in-passage]').count(),totalBars-1);
        await endBar.press('End');
        await startBar.press('ArrowRight');
        assert.equal(await startBar.getAttribute('aria-valuetext'),'Bar 2');
        assert.equal(await practice.locator('#studioChart [aria-current="true"]').getAttribute('data-chart-bar'),'1');
        await startBar.press('Home');
        assert.equal(piano.y,metronome.y);
        assert(piano.x < metronome.x);
        await page.setViewportSize({width:390,height:844});
        assert((await pianoSlider.boundingBox()).y < (await clickSlider.boundingBox()).y);
        await page.setViewportSize({width:768,height:1024});
        const barGuidance = practice.locator('#studioGuideDetails');
        assert((await barGuidance.boundingBox()).y > (await settings.boundingBox()).y);
        const playhead = practiceTimeline.getByRole('slider',{name:'Playback position'});
        const seekPractice = value => playhead.evaluate((input,value) => {
            input.value = value;
            input.dispatchEvent(new Event('input',{bubbles:true}));
            input.dispatchEvent(new Event('change',{bubbles:true}));
        },value);
        const practiceTotals = () => page.evaluate(() => ({
            seconds:active.stageResults[0].activeSeconds,bars:active.activityBars || 0
        }));
        await barGuidance.getByText('How to play this bar',{exact:true}).click();
        assert(await practice.locator('#studioGuidance').isHidden());
        assert(await practice.locator('#studioBar').isHidden());
        const beforeSeek = await practiceTotals();
        await seekPractice(1.75);
        assert.equal(await playhead.getAttribute('aria-valuetext'),'Bar 2 · Beat 4');
        assert.equal(await practice.locator('#studioChart [aria-current="true"]').getAttribute('data-chart-bar'),'1');
        assert(await practice.locator('#studioBar').isHidden());
        assert(await practice.locator('#studioChart').isVisible());
        assert.deepEqual(await practiceTotals(),beforeSeek);
        await barGuidance.getByText('How to play this bar',{exact:true}).click();
        assert.match(await practice.locator('#studioGuidance').textContent(),/Bar 2 guidance/);
        await startBar.press('ArrowRight');
        await startBar.press('Home');
        const pedalGuidance = toggleRow.getByRole('checkbox',{name:'Sustain pedal',exact:true});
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
        await endBar.evaluate(input => {
            input.value = 2;
            input.dispatchEvent(new Event('input',{bubbles:true}));
            input.dispatchEvent(new Event('change',{bubbles:true}));
        });
        await seekPractice(1.75);
        await practice.getByRole('button',{name:'Play',exact:true}).click();
        await page.waitForFunction(() => document.getElementById('studioPosition').textContent === 'Playback complete.');
        const afterSeek = await practiceTotals();
        assert(afterSeek.seconds > beforeSeek.seconds && afterSeek.seconds-beforeSeek.seconds < 1.5);
        assert.equal(afterSeek.bars,beforeSeek.bars);
        await endBar.press('End');
        await settings.locator('[data-field=count]').selectOption('0');
        await practice.getByRole('button',{name:'Play',exact:true}).click();
        await seekPractice(2.5);
        await page.waitForFunction(() => {
            const seek = document.querySelector('#practiceTimeline [data-demo-seek]');
            return Number(seek.value) > 2.5 && Number(seek.value) < 3;
        });
        await practice.getByRole('button',{name:'Stop',exact:true}).click();
        await settings.locator('[data-field=count]').selectOption('1');
        await settings.locator('[data-field=click]').uncheck();
        await page.evaluate(() => {
            window.practiceClicks = 0;
            const click = PianoInstrument.click;
            PianoInstrument.click = (...args) => { window.practiceClicks++; return click(...args); };
        });
        await practice.locator('[data-action=record]').click();
        await page.waitForFunction(() => capture?.recorder?.state === 'recording' && window.practiceClicks > 0);
        assert(await playhead.isDisabled());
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
