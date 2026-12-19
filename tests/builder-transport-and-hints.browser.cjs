// Run with Playwright and Chromium installed against a local HTTP server.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function run() {
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
    try {
        const page = await browser.newPage({viewport:{width:768,height:1024},hasTouch:true,serviceWorkers:'block'});
        const errors = [];
        page.on('pageerror',error => errors.push(error.message));
        page.setDefaultTimeout(8000);
        await page.goto(process.env.BUILDER_TEST_URL || 'http://localhost:8766');
        const name = 'Builder transport and hint fixture';
        await page.evaluate(async name => {
            const library = await fetch('./tests/fixtures/previous-starter.json').then(response => response.json());
            const lesson = library.lessons.find(lesson => lesson.id === 'lesson-harmonic-timeline');
            const section = lesson.variations[0].sections[0];
            const base = section.events[0];
            const chord = (root,quality,ticks,rh) => ({...base,ticks,chord:{root,quality},bass:'',
                lh:'@block',rh:'@block',voicing:{lh:[],rh},harmonyChanges:[],figures:[],techniques:[]});
            section.events = [chord('C','add9',288,[52,55,62]),chord('C','maj7',96,[59]),
                chord('F','',288,[53,57,60])];
            lesson.variations[0].sections.push({...section,id:'ending',name:'Ending',events:[chord('G','',192,[67])]});
            section.events[2].gapAfter = 96;
            section.events[2].chartHints = [{id:'custom:chord-hint',offset:0,text:'Existing chord hint'}];
            section.fills = [{offset:672,hand:'RH',unit:'semiquaver',slots:[['A3'],['Bb3'],['B3'],'hold']}];
            Object.assign(lesson,{name,count:0,tempo:240,targetTempo:0});
            Object.assign(lesson.stages[0],{count:0,tempo:240});
            commitData({...data,music:{...data.music,lessons:[lesson]}});
            window.scheduled = [];
            PianoInstrument.prepare = async () => ({note(...args){window.scheduled.push(args);}});
            PianoInstrument.click = () => {};
            go('Lesson library');
        },name);

        const action = name => page.locator('button[data-action="'+name+'"]:visible');
        const bar = index => page.locator('#editorChartBody [data-chart-bar="'+index+'"]');
        const chord = index => page.locator('#partForm [data-event="'+index+'"]');
        const panel = page.getByRole('group',{name:'Demo transport'});
        const hint = wording => page.locator('[data-hint-index]').filter({has:page.locator('textarea[data-hint-field="text"]').filter({hasText:wording})});
        const marker = (index,wording) => bar(index).locator('.chart-hint').filter({hasText:wording});
        const open = async () => {
            const menu = page.getByRole('button',{name:'More actions for '+name});
            await menu.click();
            await menu.locator('..').getByRole('menuitem',{name:'Edit',includeHidden:true}).evaluate(button => button.click());
            await panel.waitFor();
        };
        await open();
        const preview = page.locator('#builderBarDetails > #builderPreview');
        assert.equal(await preview.locator('summary').textContent(),'Preview');
        assert((await page.getByRole('button',{name:'Add bar',exact:true}).boundingBox()).y < (await panel.boundingBox()).y);
        assert((await panel.boundingBox()).y < (await page.locator('#builderGuidance').boundingBox()).y);
        await preview.locator('summary').tap();
        assert(await panel.isHidden());
        await preview.locator('summary').tap();
        assert(await panel.getByRole('slider',{name:'Piano volume'}).isVisible());
        const chordSpacing = () => bar(0).locator('.chart-symbols').evaluate(row => {
            const bounds = row.getBoundingClientRect();
            const chords = [...row.querySelectorAll('.chart-symbol')].map(element => {
                const range = document.createRange();
                range.selectNodeContents(element);
                const text = range.getBoundingClientRect();
                return {left:text.left,right:text.right,lines:range.getClientRects().length};
            });
            return {left:chords[0].left-bounds.left,right:bounds.right-chords[1].right,
                gap:chords[1].left-chords[0].right,lines:chords.map(chord => chord.lines)};
        });
        for (const width of [768,390]) {
            await page.setViewportSize({width,height:1024});
            const spaced = await chordSpacing();
            assert(spaced.left >= 2 && spaced.left < 15,'opening chord sits just inside the left barline');
            assert(spaced.right >= 3 && spaced.gap >= 3,'late chord clears both its neighbour and the barline');
            assert.deepEqual(spaced.lines,[1,1],'both chord symbols stay on one line');
        }
        await page.setViewportSize({width:768,height:1024});
        const stored = await page.evaluate(() => structuredClone(data));
        await chord(0).locator('summary').first().tap();
        const start = chord(0).getByRole('textbox',{name:'Start position'});
        const view = chord(0).getByRole('combobox',{name:'Editing'});
        assert.equal(await start.inputValue(),'1');
        await start.fill('5');
        await start.press('Tab');
        assert.equal(await start.inputValue(),'5');
        assert.equal(await start.getAttribute('aria-invalid'),'true');
        assert.match(await chord(0).locator('[data-onset-issue]').textContent(),/within the chart bar/);
        assert.equal(await start.inputValue(),'5');
        await start.fill('2');
        await start.press('Enter');
        assert.equal(await start.getAttribute('aria-invalid'),null);
        assert.match(await chord(0).locator('summary').first().textContent(),/Beat 2/);
        assert.match(await chord(1).locator('summary').first().textContent(),/Beat 4/);
        assert.match(await chord(0).locator('[data-chord-summary]').textContent(),/3 tempo beats/);
        for (const mode of ['technique','notes','chord']) await view.selectOption(mode);
        assert.equal(await start.inputValue(),'2');
        assert.match(await bar(0).textContent(),/Cadd9.*Cmaj7/s);
        assert.equal(await bar(0).locator('.chart-overlap').getAttribute('aria-label'),'Cadd9 overlaps Cmaj7');
        assert(await page.locator('#builderGuidance [data-from="288"]').count());
        await action('audition-bar').tap();
        await page.waitForFunction(() => scheduled.some(([pitch]) => pitch === 59));
        const hits = await page.evaluate(() => scheduled);
        const lower = hits.find(hit => hit[0] === 52);
        const higher = hits.find(hit => hit[0] === 59);
        assert(Math.abs(lower[2]-lower[1]-.75) < .001);
        assert(Math.abs(higher[1]-lower[1]-.5) < .001);
        await panel.getByRole('button',{name:'Stop'}).tap();

        const setBuilderSlider = (name,value) => page.locator('#builderTimeline').getByRole('slider',{name}).evaluate((input,tick) => {
            input.value = tick;
            input.dispatchEvent(new Event('input',{bubbles:true}));
            input.dispatchEvent(new Event('change',{bubbles:true}));
        },value);
        const wholeArrangement = page.getByRole('checkbox',{name:'Whole arrangement'});
        const sectionChooser = page.locator('#builderSection');
        const bounds = () => page.locator('#builderTimeline [data-demo-seek]').evaluate(slider =>
            [slider.min,slider.max]);
        const previewRange = () => page.locator('#builderTimeline [data-demo-start], #builderTimeline [data-demo-end]')
            .evaluateAll(handles => handles.map(handle => handle.value));
        const visibleBars = () => page.locator('#editorChartBody [data-chart-bar]')
            .evaluateAll(bars => bars.map(bar => bar.dataset.chartBar));
        assert.equal(await wholeArrangement.isChecked(),false);
        assert.deepEqual(await visibleBars(),['0','1']);
        assert.deepEqual(await bounds(),['0','768']);
        await setBuilderSlider('Preview end',960);
        await setBuilderSlider('Playback position',800);
        assert.equal(await page.locator('#builderBarHeading').textContent(),'Bar 2');
        assert.equal(await sectionChooser.inputValue(),'0');

        await sectionChooser.focus();
        await sectionChooser.selectOption('1');
        assert.equal(await sectionChooser.inputValue(),'1');
        assert.equal(await sectionChooser.evaluate(select => select === document.activeElement),false,
            'changing sections must not refocus the native picker after rendering');
        assert.deepEqual(await visibleBars(),['2']);
        assert.deepEqual(await bounds(),['768','960']);
        assert.deepEqual(await previewRange(),['768','960']);
        await sectionChooser.selectOption('0');
        assert.deepEqual(await previewRange(),['0','768']);

        await wholeArrangement.check();
        assert.deepEqual(await visibleBars(),['0','1','2']);
        assert.deepEqual(await bounds(),['0','960']);
        await setBuilderSlider('Preview end',960);
        await setBuilderSlider('Playback position',800);
        assert.equal(await page.locator('#builderBarHeading').textContent(),'Bar 3');
        assert.match(await page.locator('#builderGuidance').textContent(),/Bar 3 guidance/);
        assert.match(await page.locator('#barMusicItems [data-event]:visible > summary').textContent(),/^Beat 1 · G$/);
        assert.equal(await page.locator('#builderSection').inputValue(),'1');
        assert.equal(await bar(2).getAttribute('aria-current'),'true');
        await wholeArrangement.uncheck();
        assert.deepEqual(await visibleBars(),['2']);
        assert.deepEqual(await previewRange(),['768','960']);
        assert.equal(await bar(2).getAttribute('aria-current'),'true');
        await wholeArrangement.check();
        assert.deepEqual(await previewRange(),['0','960']);
        assert.equal(await bar(2).getAttribute('aria-current'),'true');
        await page.locator('#builderPreviewTempo').dispatchEvent('change');
        assert.equal(await page.locator('#builderBarHeading').textContent(),'Bar 3');
        assert.equal(await page.locator('#builderTimeline [data-demo-seek]').inputValue(),'800');
        await setBuilderSlider('Playback position',96);
        assert.equal(await page.locator('#builderBarHeading').textContent(),'Bar 1');
        assert.equal(await page.locator('#builderSection').inputValue(),'0');
        assert.equal(await start.inputValue(),'2','unsaved chord timing survives the section switch');
        assert.equal(await page.locator('#builderTimeline [data-demo-end]').inputValue(),'960');
        await setBuilderSlider('Playback position',744);
        await panel.getByRole('button',{name:'Demo'}).tap();
        await page.waitForFunction(() => document.getElementById('builderBarHeading').textContent === 'Bar 3');
        await page.locator('#barMusicItems [data-event]:visible > summary').focus();
        assert(await panel.getByRole('button',{name:'Resume'}).isVisible());
        await panel.getByRole('button',{name:'Stop'}).tap();
        assert.equal(await page.locator('#builderBarHeading').textContent(),'Bar 1');

        await bar(1).tap();
        await action('builder-area:presentation').tap();
        assert((await panel.boundingBox()).y > (await bar(1).boundingBox()).y);
        await page.locator('#chartHintPosition').fill('4');
        await page.locator('#chartHintText').fill('Play A–B♭–B');
        await action('add-chart-hint').tap();
        const fillHint = hint('Play A–B♭–B').getByRole('textbox',{name:'Position in bar'});
        assert.equal(await marker(1,'Play A–B♭–B').getAttribute('data-hint-tick'),'672');
        const beatFourHint = marker(1,'Play A–B♭–B');
        const beatFourPosition = await beatFourHint.getAttribute('style');
        assert(await beatFourHint.evaluate(element => {
            const bar = element.closest('[data-chart-bar]').getBoundingClientRect();
            return (element.getBoundingClientRect().right-bar.left)/bar.width > .9;
        }));
        const wording = hint('Play A–B♭–B').getByRole('textbox',{name:'Wording'});
        const twoLines = 'Play A–B♭–B\nHold the last note';
        await wording.fill(twoLines);
        await wording.press('Tab');
        assert.equal(await beatFourHint.evaluate(element => element.innerText),twoLines);
        await fillHint.fill('4e');
        await fillHint.press('Tab');
        assert.equal(await marker(1,'Play A–B♭–B').getAttribute('data-hint-tick'),'696');
        assert.notEqual(await marker(1,'Play A–B♭–B').getAttribute('style'),beatFourPosition);
        await fillHint.fill('4');
        await fillHint.press('Enter');
        assert.equal(await marker(1,'Play A–B♭–B').getAttribute('data-hint-tick'),'672');
        const legacy = hint('Existing chord hint').getByRole('textbox',{name:'Position in bar'});
        await legacy.fill('4&');
        await legacy.press('Enter');
        assert.equal(await marker(1,'Existing chord hint').getAttribute('data-hint-tick'),'720');
        await bar(2).tap();
        await page.locator('#chartHintPosition').fill('4');
        await page.locator('#chartHintText').fill('Rest here');
        await action('add-chart-hint').tap();
        assert.equal(await marker(2,'Rest here').getAttribute('data-hint-tick'),'1056');

        assert.equal(await page.getByRole('button',{name:'Select multiple bars'}).count(),0);
        const timeline = page.locator('#builderTimeline');
        const startHandle = timeline.getByRole('slider',{name:'Preview start'});
        const endHandle = timeline.getByRole('slider',{name:'Preview end'});
        const seek = timeline.getByRole('slider',{name:'Playback position'});
        assert((await timeline.boundingBox()).y > (await bar(2).boundingBox()).y);
        const moveSlider = (slider,value) => slider.evaluate((input,value) => {
            input.value = value;
            input.dispatchEvent(new Event('input',{bubbles:true}));
        },value);
        const finishSlider = slider => slider.dispatchEvent('change');
        await bar(1).tap();
        assert.equal(await startHandle.inputValue(),'384');
        assert.equal(await endHandle.inputValue(),'768');
        await bar(0).tap();
        assert.equal(await startHandle.inputValue(),'0');
        assert.equal(await endHandle.inputValue(),'384');
        assert.equal(await seek.getAttribute('max'),'960');
        await moveSlider(endHandle,768);
        await finishSlider(endHandle);
        assert.equal(await endHandle.inputValue(),'768');
        assert.equal(await bar(0).getAttribute('aria-current'),'true');
        await panel.getByRole('checkbox',{name:'Loop'}).check();
        await panel.getByRole('button',{name:'Demo'}).tap();
        await panel.getByRole('button',{name:'Pause'}).tap();
        await seek.press('End');
        assert.match(await seek.getAttribute('aria-valuetext'),/Bar 2/);
        await panel.getByRole('button',{name:'Resume'}).tap();
        await page.waitForFunction(() => {
            const seek = document.querySelector('[data-demo-seek]');
            return Number(seek.value) < 768 &&
                document.querySelector('[data-audition-status]').textContent.startsWith('Bar 1');
        });
        await panel.getByRole('button',{name:'Restart'}).tap();
        await page.waitForFunction(() => document.querySelector('[data-audition-status]').textContent === 'Bar 1 · Beat 1');
        await panel.getByRole('button',{name:'Stop'}).tap();

        await endHandle.press('End');
        const rangeTrack = timeline.locator('.demo-range');
        await rangeTrack.scrollIntoViewIfNeeded();
        const track = await rangeTrack.boundingBox();
        const touch = await page.context().newCDPSession(page);
        const dragHandle = async (from,to,y) => {
            await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:from,y}]});
            await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:to,y}]});
            await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        };
        const beatThree = track.x+12+(track.width-24)*192/960;
        await dragHandle(track.x+12,beatThree+3,track.y+track.height/2-13);
        assert.equal(await startHandle.inputValue(),'192');
        await startHandle.press('ArrowRight');
        assert.equal(await startHandle.getAttribute('aria-valuetext'),'Bar 1 · Beat 3e');
        await startHandle.press('ArrowRight');
        assert.equal(await startHandle.getAttribute('aria-valuetext'),'Bar 1 · Beat 3la');
        await startHandle.press('ArrowRight');
        assert.equal(await startHandle.getAttribute('aria-valuetext'),'Bar 1 · Beat 3&');
        await startHandle.press('ArrowRight');
        assert.equal(await startHandle.getAttribute('aria-valuetext'),'Bar 1 · Beat 3li');
        await dragHandle(track.x+track.width-12,track.x+track.width*2/3,track.y+track.height/2+13);
        assert(Number(await endHandle.inputValue()) < 700);
        const [rangeFrom,rangeTo] = await Promise.all([startHandle.inputValue(),endHandle.inputValue()]);
        await page.touchscreen.tap(track.x+track.width/2,track.y+track.height/2);
        assert.equal(await startHandle.inputValue(),rangeFrom);
        assert.equal(await endHandle.inputValue(),rangeTo);
        assert(Math.abs(Number(await seek.inputValue())-480) < 4);
        await touch.detach();
        await startHandle.press('Home');
        await endHandle.press('End');
        await moveSlider(seek,696);
        assert.equal(await seek.getAttribute('aria-valuetext'),'Bar 2 · Beat 4e');
        assert.match(await page.locator('#builderGuidance .is-sounding[data-from="696"]').textContent(),/B♭/);
        await moveSlider(seek,695);
        assert.equal(await seek.getAttribute('aria-valuetext'),'Bar 2 · After beat 4');
        assert.equal(await page.locator('#builderGuidance .is-sounding[data-from="696"]').count(),0);
        assert.match(await page.locator('#builderGuidance .is-sounding[data-from="672"]').textContent(),/A/);
        await moveSlider(seek,288);
        assert.equal(await seek.getAttribute('aria-valuetext'),'Bar 1 · Beat 4');
        assert.equal(await page.locator('#builderGuidance .is-sounding[data-from="696"]').count(),0);
        await finishSlider(seek);
        await moveSlider(startHandle,672);
        await finishSlider(startHandle);
        await moveSlider(endHandle,720);
        assert.equal(await bar(0).getAttribute('data-in-passage'),null);
        assert.deepEqual(await bar(1).evaluate(bar => ['--passage-from','--passage-to']
            .map(name => bar.style.getPropertyValue(name))),['75%','87.5%']);
        assert.equal(await seek.inputValue(),'672');
        assert.equal(await page.locator('#builderGuidance .is-sounding[data-from="696"]').count(),0);
        assert.match(await page.locator('#builderGuidance .is-sounding[data-from="672"]').textContent(),/A/);
        await finishSlider(endHandle);
        assert.equal(await startHandle.getAttribute('aria-valuetext'),'Bar 2 · Beat 4');
        assert.equal(await endHandle.getAttribute('aria-valuetext'),'Bar 2 · Beat 4&');
        assert.equal(await seek.getAttribute('min'),'0');
        assert.equal(await seek.getAttribute('max'),'960');
        await seek.press('End');
        assert.equal(await seek.inputValue(),'704');
        await page.evaluate(() => { window.scheduled.length = 0; });
        await panel.getByRole('button',{name:'Restart'}).tap();
        await page.waitForFunction(() => scheduled.filter(([pitch]) => pitch === 58).length >= 2);
        assert.deepEqual(await page.evaluate(() => [...new Set(scheduled.map(([pitch]) => pitch))]),[57,58]);
        await moveSlider(seek,696);
        await page.waitForFunction(() => scheduled.some(([pitch,start,end]) => pitch === 58 && Math.abs(end-start-.10) < .001));
        assert.match(await page.locator('#builderGuidance .is-sounding[data-from="696"]').textContent(),/B♭/);
        await finishSlider(seek);
        await panel.getByRole('button',{name:'Stop'}).tap();
        await moveSlider(startHandle,767);
        await finishSlider(startHandle);
        assert.equal(await startHandle.inputValue(),'719');
        assert.equal(await endHandle.inputValue(),'720');
        assert.deepEqual(await page.evaluate(() => structuredClone(data)),stored,'Demo leaves persisted practice and lesson data untouched');

        await action('save-exit').tap();
        await open();
        await bar(1).tap();
        await action('builder-area:presentation').tap();
        assert.equal(await fillHint.inputValue(),'4');
        assert.equal(await wording.inputValue(),twoLines);
        assert.equal(await beatFourHint.evaluate(element => element.innerText),twoLines);
        assert.equal(await marker(1,'Play A–B♭–B').getAttribute('data-hint-tick'),'672');
        const score = await page.evaluate(() => {
            const lesson = data.music.lessons[0];
            const score = Music.resolve(Music.stageDefaults(lesson),lesson,data.music.rhythms);
            return {events:score.events.map(({start,ticks}) => [start,ticks]),
                fill:Music.hits(score).filter(hit => hit.tick >= 672 && hit.tick < 768).map(hit => [hit.tick,hit.notes])};
        });
        assert.deepEqual(score.events,[[96,288],[288,96],[384,288],[768,192]]);
        assert.deepEqual(score.fill,[[672,[57]],[696,[58]],[720,[59]]]);
        await action('save-exit').tap();
        await page.evaluate(() => {
            const music = structuredClone(data.music);
            const variation = music.lessons[0].variations[0];
            const [source,target] = variation.sections;
            const chord = root => ({chord:{root,quality:''},octave:3,bassOctave:2,ticks:384,
                inversion:0,phase:'restart',rh:'@block',lh:'@block'});
            source.events = ['C','D','E','F'].map(chord);
            source.pedalActions = [{offset:384,action:'down'},{offset:576,action:'up'}];
            source.fills = [{offset:768+96,hand:'RH',unit:'crotchet',slots:[['E4']]}];
            source.chartHints = [{id:'bar:hold',offset:768+96,text:'Hold here'}];
            target.events = [chord('G')];
            delete target.chartHints;
            delete target.fills;
            variation.chart = {breaks:[3,5]};
            commitData({...data,music});
            go('Lesson library');
        });
        await open();
        await action('builder-area:music').tap();
        await bar(1).tap();
        await action('builder-bar:select').tap();
        await bar(2).tap();
        const selected = () => page.locator('#editorChartBody [data-chart-bar][aria-pressed="true"]')
            .evaluateAll(bars => bars.map(bar => Number(bar.dataset.chartBar)));
        assert.deepEqual(await selected(),[1,2]);
        await action('builder-bar:copy').tap();
        assert.deepEqual(await selected(),[3,4]);
        await action('builder-bar:earlier').tap();
        assert.deepEqual(await selected(),[2,3]);
        await action('builder-bar:later').tap();
        assert.deepEqual(await selected(),[3,4]);
        await page.getByText('Move selection to section',{exact:true}).tap();
        await page.getByLabel('Destination section').selectOption('1');
        await action('builder-bar:transfer').tap();
        assert.equal(await sectionChooser.inputValue(),'1');
        assert.deepEqual(await selected(),[5,6]);
        await action('save-exit').tap();
        const moved = await page.evaluate(() => {
            const variation = data.music.lessons[0].variations[0];
            return {roots:variation.sections.map(section => section.events.map(event => event.chord.root)),
                pedal:variation.sections.map(section => section.pedalActions),
                fills:variation.sections.map(section => section.fills.map(fill => fill.offset)),
                hints:variation.sections.map(section => section.chartHints.map(hint => hint.offset)),
                breaks:variation.chart.breaks};
        });
        assert.deepEqual(moved,{
            roots:[['C','D','E','F'],['G','D','E']],
            pedal:[[{offset:384,action:'down'},{offset:576,action:'up'}],[{offset:384,action:'down'},{offset:576,action:'up'}]],
            fills:[[864],[864]],hints:[[864],[864]],breaks:[3,5]
        });
        await open();
        await sectionChooser.selectOption('1');
        await bar(5).tap();
        await action('builder-bar:select').tap();
        await bar(6).tap();
        page.once('dialog',dialog => dialog.accept());
        await action('builder-bar:delete').tap();
        await action('save-exit').tap();
        assert.deepEqual(await page.evaluate(() => data.music.lessons[0].variations[0].sections[1].events
            .map(event => event.chord.root)),['G']);
        assert.deepEqual(errors,[]);
        console.log('Builder transport, chord overlap and timed presentation hints passed.');
    } finally {
        await browser.close();
    }
}
run().catch(error => {console.error(error); process.exitCode = 1;});
