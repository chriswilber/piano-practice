// Run against a local HTTP server with Playwright and Chromium installed.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function run() {
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
    try {
        const page = await browser.newPage({viewport:{width:768,height:1024},hasTouch:true,serviceWorkers:'block'});
        page.setDefaultTimeout(8000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(process.env.BUILDER_TEST_URL || 'http://localhost:8766');
        const name = 'Chart-first timing fixture';
        await page.evaluate(async name => {
            const starter = await fetch('./tests/fixtures/previous-starter.json').then(response => response.json());
            const lesson = starter.lessons.find(lesson => lesson.id === 'lesson-harmonic-timeline');
            const section = lesson.variations[0].sections[0];
            const base = section.events[0];
            const chord = (quality,ticks) => ({...base,ticks,chord:{root:'C',quality},bass:'',
                lh:'@block',rh:'@block',voicing:{lh:[48],rh:[55,64]},harmonyChanges:[],figures:[],techniques:[]});
            section.events = [
                {...chord('add9',192),bassPart:{notes:[36],rhythm:'@block',ticks:384}},
                chord('maj7',192),chord('',96),chord('',96),chord('sus4',192)
            ];
            section.fills = [
                {offset:48,hand:'LH',unit:'quaver',slots:[['G2'],[],['G2'],[],['G2'],[],['G2']]},
                {offset:72,hand:'RH',unit:'semiquaver',slots:[['Ab4']]}
            ];
            section.pedalActions = [{offset:0,action:'down'},{offset:192,action:'up'},{offset:192,action:'down'}];
            Object.assign(lesson,{name,count:0,tempo:60,targetTempo:0});
            commitData({...data,music:{...data.music,lessons:[lesson]}});
            PianoInstrument.prepare = async () => ({note() {}});
            go('Lesson library');
        },name);

        const resolved = () => page.evaluate(() => {
            const lesson = data.music.lessons[0];
            const score = Music.resolve(Music.stageDefaults(lesson),lesson,data.music.rhythms);
            return {harmony:score.harmonies,notes:Music.hits(score),sounding:Music.soundingHits(score),pedal:score.pedal,
                events:lesson.variations[0].sections[0].events};
        });
        const open = async () => {
            const menu = page.getByRole('button',{name:'More actions for '+name});
            await menu.click();
            await menu.locator('..').getByRole('menuitem',{name:'Edit',includeHidden:true}).evaluate(button => button.click());
            await page.locator('#builderBarPanes').waitFor();
        };
        const action = name => page.locator(`button[data-action="${name}"]:visible`);
        const save = async () => {
            await action('save-exit').click();
            await page.locator('.library-list').waitFor();
        };
        const initial = await resolved();
        await open();
        await save();
        await open();
        assert.deepEqual(await resolved(),initial,'untouched save preserves resolved notes and ordered pedal');
        const guide = page.locator('#builderGuidance');
        const bar = index => page.locator(`#editorChartBody [data-chart-bar="${index}"]`);
        const panes = page.locator('#builderBarPanes');
        const barHeading = page.locator('#builderBarDetails > summary');
        const build = page.locator('#partForm');
        assert((await guide.boundingBox()).x < (await build.boundingBox()).x,'iPad portrait shows both panes side by side');
        const rhBeat = tick => guide.locator(`tr[data-guidance-start="${tick}"] td:nth-of-type(2)`).last();
        const octaves = guide.getByRole('checkbox',{name:'Show octave numbers'});
        assert(await octaves.isChecked());
        assert.equal(await guide.locator('.chart-voicing').count(),0);
        assert.match(await guide.innerText(),/C₂/);
        assert.match(await guide.innerText(),/C₃/);
        assert(await guide.locator('.chart-octave').first().isVisible());
        await octaves.uncheck();
        assert.match(await guide.innerText(),/C₂/);
        assert.match(await guide.innerText(),/C₃/);
        assert.equal(await guide.locator('.chart-octave:visible').count(),0);
        await save();
        await open();
        assert.equal(await octaves.isChecked(),false);
        assert.equal(await page.evaluate(() => localStorage.getItem('piano-studio:guidance-octaves')),'off');
        await octaves.check();
        assert.equal(await rhBeat(0).locator('.chart-continuation').count(),1);
        assert.equal(await rhBeat(96).locator('[aria-label="held to release"]').count(),1);
        assert.equal((await rhBeat(96).locator('.chart-group').textContent()).trim(),'');
        assert.deepEqual(initial.notes.filter(hit => hit.hand === 'rh' && hit.tick >= 384 && hit.tick < 576)
            .map(hit => [hit.tick,hit.end,hit.notes]),[[384,480,[55,64]],[480,576,[55,64]]]);
        const guidanceToggle = page.getByRole('checkbox',{name:'How to play this bar'});
        await guidanceToggle.uncheck();
        assert(await guide.isHidden());
        await guidanceToggle.check();
        assert(await guide.isVisible());
        const keyboard = page.locator('#builderKeyboard');
        assert.equal(await keyboard.locator('[data-preview-pitch]').count(),88);
        assert.deepEqual(await keyboard.locator('small').allTextContents(),
            ['C1','C2','C3','C4','C5','C6','C7','C8']);
        const playhead = page.getByRole('slider',{name:'Playback position'});
        await playhead.press('ArrowRight');
        assert.equal(await keyboard.locator('[data-preview-pitch="36"]').getAttribute('data-playing'),'pressed');
        assert.equal(await keyboard.locator('[data-preview-pedal]').getAttribute('aria-label'),'Pedal down');
        await bar(1).tap();
        assert.match(await rhBeat(384).textContent(),/G₃ E₄/);
        assert.match(await rhBeat(480).textContent(),/G₃ E₄/);
        await bar(0).tap();

        const add = page.locator('#barAddChord');
        await add.locator('summary').tap();
        assert.deepEqual(await add.locator('option').evaluateAll(options => options.slice(0,7).map(option => option.textContent)),
            ['Chord','Chord repeat','Bass','Fill','Technique','Custom notes','Pedal action']);
        await add.locator('#barAddKind').selectOption('bass');
        await action('bar-add-music:bass').tap();
        const bass = page.locator('[data-bass-event="0"]');
        assert.equal(await bass.locator('[data-field=bassLength]').inputValue(),'4');
        const first = page.locator('[data-event="0"]');
        assert(await first.evaluate(row => row.open));
        assert.equal(await first.locator('[data-bass-event]').count(),1);
        await first.locator('[data-chord-accompaniment] summary').tap();
        await first.locator('[data-field=pitches]').fill('G3 E4 A4');
        await first.locator('[data-field=pitches]').press('Tab');
        assert(await first.locator('[data-field=pitches]').isVisible());
        const height = await page.evaluate(() => {
            const chart = document.getElementById('editorChart').getBoundingClientRect();
            return Math.ceil(document.scrollingElement.scrollHeight-window.scrollY-chart.top+32);
        });
        await page.setViewportSize({width:768,height});
        await page.evaluate(() => window.scrollTo(0,document.scrollingElement.scrollHeight));
        const chart = page.locator('#editorChart');
        const beforeSelect = await chart.boundingBox();
        const target = await bar(1).boundingBox();
        await page.touchscreen.tap(target.x+target.width/2,target.y+target.height/2);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
        assert.equal(await barHeading.textContent(),'Bar 2');
        const afterSelect = await chart.boundingBox();
        assert(Math.abs(afterSelect.y-beforeSelect.y) <= 1,
            'tapping a shorter bar keeps the chart in place ('+beforeSelect.y+' → '+afterSelect.y+')');
        assert(await page.locator('#studioFields').evaluate(fields => Boolean(fields.style.minHeight)),
            'the shorter bar needs extra room at the bottom of the page');
        await bar(0).press('Enter');
        assert(await bar(0).evaluate(bar => document.activeElement === bar));
        assert(Math.abs((await chart.boundingBox()).y-beforeSelect.y) <= 1,'keyboard selection keeps the chart in place');
        await page.setViewportSize({width:768,height:1024});
        await barHeading.tap();
        await panes.waitFor({state:'hidden'});
        assert(await guide.isHidden());
        assert(await build.isHidden());
        await page.locator('#builderTimeline [data-demo-seek]').press('ArrowRight');
        assert(await panes.isHidden(),'scrubbing the chart leaves the bar editor collapsed');
        assert.equal(await bar(0).locator('.chart-symbol.is-active').count(),1);
        await bar(1).tap();
        assert(await panes.isHidden());
        assert.equal(await barHeading.textContent(),'Bar 2');
        await bar(0).tap();
        await barHeading.press('Enter');
        await panes.waitFor({state:'visible'});
        assert.equal(await first.locator('[data-field=pitches]').inputValue(),'G3 E4 A4');
        assert.equal(await bass.locator('[data-field=bassLength]').inputValue(),'4');
        await save();

        const afterChordEdit = await resolved();
        const left = state => state.notes.filter(hit => hit.hand === 'lh');
        const right = state => state.notes.filter(hit => hit.hand === 'rh');
        assert.deepEqual(left(afterChordEdit),left(initial),'chord voicing edit preserves held bass and offbeats');
        assert.notDeepEqual(right(afterChordEdit),right(initial));
        assert.deepEqual(afterChordEdit.events.slice(1),initial.events.slice(1));
        assert.deepEqual(afterChordEdit.pedal,initial.pedal);

        await open();
        await first.locator('[data-event-label]').tap();
        await bass.locator('summary').tap();
        await bass.locator('[data-field=bassNotes]').fill('D2');
        await save();
        const afterBassEdit = await resolved();
        assert.deepEqual(right(afterBassEdit),right(afterChordEdit));
        assert.deepEqual(left(afterBassEdit).filter(hit => hit.notes.includes(38)).map(hit => [hit.tick,hit.end]),[[0,384]]);
        assert.deepEqual(left(afterBassEdit).filter(hit => hit.notes.includes(43)).map(hit => hit.tick),[48,144,240,336]);

        await open();
        await page.locator('[data-pedal-editor] > summary').tap();
        const pedal = page.locator('[data-pedal-select]');
        await pedal.filter({hasText:'3 · Pedal up'}).tap();
        assert.equal(await guide.locator('[data-pedal-cue].is-selected').getAttribute('aria-label'),'3 · Pedal up');
        await pedal.filter({hasText:'3 · Pedal down'}).tap();
        assert.equal(await guide.locator('[data-pedal-cue].is-selected').getAttribute('aria-label'),'3 · Pedal down');
        await action('audition-bar').tap();
        assert(await panes.isVisible());
        assert.equal(await guide.locator('[data-pedal-cue].is-selected').getAttribute('aria-label'),'3 · Pedal down');
        await guide.locator('.chart-group[data-from="48"].is-sounding').waitFor();
        await guide.locator('.chart-group[data-from="72"].is-sounding').waitFor();
        await guide.locator('.chart-group[data-from="192"].is-sounding').first().waitFor();
        assert.deepEqual(await guide.locator('[data-pedal-cue][data-from="192"].is-sounding').evaluateAll(cues => cues.map(cue => cue.getAttribute('aria-label'))),
            ['3 · Pedal up','3 · Pedal down']);
        await page.locator('#editorMusicalPreview [data-action=stop]').tap();
        assert.equal(await guide.locator('.is-sounding').count(),0);
        assert.deepEqual(await resolved(),afterBassEdit,'Demo does not save or alter resolved music');
        await add.locator('summary').tap();
        await add.locator('#barAddKind').selectOption('repeat');
        await add.locator('#barRepeatOnset').fill('2');
        await action('repeat-add').tap();
        assert.equal(await bar(0).locator('.chart-symbol').allTextContents().then(symbols => symbols.join(' ')),
            'Cadd9 / Cmaj7');
        await action('repeat-remove:0:96').tap();
        assert.equal(await bar(0).locator('.chart-symbol').count(),2);
        await add.locator('#barRepeatOnset').fill('2');
        await action('repeat-add').tap();
        await first.locator('[data-field=chord]').fill('Cadd9/E');
        await first.locator('[data-field=chord]').press('Tab');
        assert.match(await bar(0).textContent(),/Cadd9\/E/);
        assert.match(await guide.textContent(),/Chart says\s+Cadd9\/E. Lowest sounding note is D₂/);
        await save();
        await open();
        const authored = await resolved();
        assert.deepEqual(authored.events[0].chordRepeats,[96]);
        assert.equal(authored.events[0].chartBass,'E');
        assert.deepEqual(authored.events[0].bassPart.notes,[38]);
        assert.deepEqual(authored.notes.filter(hit => hit.hand === 'rh' && hit.notes.includes(69))
            .map(hit => [hit.tick,hit.end]),[[0,96],[96,192]]);
        assert.deepEqual(authored.notes.filter(hit => hit.notes.includes(38)).map(hit => [hit.tick,hit.end]),[[0,384]]);

        await bar(1).tap();
        const last = build.locator('[data-event="4"]');
        await last.locator('[data-event-label]').tap();
        await last.locator('[data-chord-accompaniment] > summary').tap();
        await last.locator('[data-field=unit]').selectOption('beats');
        await last.locator('[data-field=amount]').fill('1');
        await action('builder-bar:add').tap();
        await bar(2).waitFor();
        await save();
        const extended = await resolved();
        assert.deepEqual(extended.events.map(event => event.ticks),[192,192,96,96,96,384]);
        assert.deepEqual(extended.pedal,authored.pedal);
        await open();
        await page.locator('#builderSection').selectOption('@new');
        const whole = page.getByRole('checkbox',{name:'Whole arrangement'});
        const chartBars = page.locator('#editorChartBody [data-chart-bar]');
        assert.equal(await whole.isChecked(),false);
        const scopedBars = await chartBars.evaluateAll(bars => bars.map(bar => bar.dataset.chartBar));
        const currentBar = page.locator('#editorChartBody [aria-current="true"][data-chart-bar]');
        const originalIndex = await currentBar.getAttribute('data-chart-bar');
        assert.ok(Number(originalIndex) > 0,'section view retains arrangement bar numbers');
        const start = page.getByRole('slider',{name:'Preview start'});
        const end = page.getByRole('slider',{name:'Preview end'});
        const sectionMin = await start.getAttribute('min');
        assert.equal(Number(sectionMin),Number(originalIndex)*384);
        assert.equal(await end.inputValue(),await end.getAttribute('max'),'section selection previews through its end');
        await end.press('ArrowLeft');
        const range = [await start.inputValue(),await end.inputValue()];
        await whole.check();
        assert.ok(await chartBars.count() > scopedBars.length);
        assert.equal(await start.getAttribute('min'),'0');
        assert.equal(await currentBar.getAttribute('data-chart-bar'),originalIndex);
        assert.deepEqual([await start.inputValue(),await end.inputValue()],range);
        await whole.uncheck();
        assert.deepEqual(await chartBars.evaluateAll(bars => bars.map(bar => bar.dataset.chartBar)),scopedBars);
        assert.equal(await start.getAttribute('min'),sectionMin);
        assert.equal(await currentBar.getAttribute('data-chart-bar'),originalIndex);
        assert.deepEqual([await start.inputValue(),await end.inputValue()],range);
        await start.press('Home');
        assert.equal(await start.inputValue(),sectionMin);
        assert.equal(await currentBar.getAttribute('data-chart-bar'),originalIndex);
        assert.deepEqual(errors,[]);
        console.log('Chart-first builder passed at 768 × 1024 with touch enabled.');
    } finally {
        await browser.close();
    }
}
run().catch(error => {console.error(error); process.exitCode = 1;});
