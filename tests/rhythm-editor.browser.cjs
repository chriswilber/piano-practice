// Run with Playwright, Chromium and a server at http://localhost:8766.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function run() {
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
    try {
        const page = await browser.newPage({viewport:{width:768,height:1024},hasTouch:true});
        const errors = [];
        page.on('dialog',dialog=>dialog.accept());
        page.on('pageerror',error=>errors.push(error.message));
        await page.goto(process.env.BUILDER_TEST_URL || 'http://localhost:8766');
        const action = name => page.locator('button[data-action="'+name+'"]:visible');
        const field = name => page.locator('#studioFields [data-field="'+name+'"]:visible');
        const enterSlots = async pattern => {
            const tokens = pattern.split(' ');
            await field('slots').fill(String(tokens.length));
            await field('slots').press('Tab');
            const slots = page.locator('[data-rhythm-slot]');
            assert.equal(await slots.count(),tokens.length);
            for (const [index,token] of tokens.entries()) {
                const slot = slots.nth(index);
                const action = token === '.' ? 'rest' : token === '–' ? 'hold' : 'play';
                await slot.locator('[data-field="slotAction"]').selectOption(action);
                if (action === 'play') await slot.locator('[data-field="slotNotes"]').fill(token === '*' ? '' : token);
            }
        };
        const saved = () => page.evaluate(()=>structuredClone(data.music));
        const preview = page.locator('#studioPreview');
        const chooseInstrument = name => page.evaluate(kind => localStorage.setItem('piano-studio:instrument',kind),name);
        await page.evaluate(() => go('Settings'));
        await page.locator('#pianoChoice').selectOption('grand');
        await page.getByRole('button',{name:'Download acoustic piano'}).click();
        await page.waitForFunction(()=>document.querySelector('#pianoAvailability')?.textContent.includes('Installed for offline playback'));

        await page.evaluate(() => {
            const prepare = PianoInstrument.prepare;
            window.rhythmProbe = {notes:[],messages:[],buffers:0};
            PianoInstrument.prepare = async (context,report) => {
                const createBufferSource = context.createBufferSource.bind(context);
                context.createBufferSource = () => {
                    rhythmProbe.buffers++;
                    return createBufferSource();
                };
                const instrument = await prepare(context,text => {
                    rhythmProbe.messages.push(text);
                    report(text);
                });
                rhythmProbe.readyAt = context.currentTime;
                return {...instrument,note(pitch,start,end,velocity) {
                    rhythmProbe.notes.push([pitch,start,end-start]);
                    return instrument.note(pitch,start,end,velocity);
                }};
            };
        });
        const fifth = '. F . F . F – –';
        const arpeggio = 'L . M . H – – –';
        const expectPreview = async (instrument,timing) => {
            await chooseInstrument(instrument);
            await page.evaluate(() => { window.rhythmProbe = {notes:[],messages:[],buffers:0}; });
            await action('preview').click();
            await page.waitForFunction(wanted => rhythmProbe.notes.length >= wanted,timing.length);
            const result = await page.evaluate(()=>structuredClone(rhythmProbe));
            const first = result.notes[0][1]-timing[0][1];
            assert(Math.abs(first-result.readyAt-.08)<.075,'first note must start at the expected beat');
            const round = value => Math.round(value*100)/100;
            assert.deepEqual(result.notes.map(([pitch,start,length])=>[pitch,round(start-first),round(length)]),timing);
            assert(!result.messages.some(text=>text.includes('unavailable')),result.messages.join(' '));
            assert.equal(Boolean(result.buffers),instrument === 'grand');
            await preview.locator('[data-action=stop]').click();
            assert.equal(await preview.locator('#studioPlayer').count(),1,'transport must stay inside the preview');
        };
        const leftNotes = [[60,.5,.5],[60,1.5,.5],[60,2.5,1.5]];
        const rightNotes = [[65,0,.5],[69,1,.5],[72,2,2]];

        await page.evaluate(() => go('Rhythm library'));
        await action('new').click();
        await field('hand').selectOption('LH');
        await field('unit').selectOption('quaver');
        await field('previewChord').fill('F');
        await enterSlots('. X . F . F – –');
        await action('preview').click();
        assert.match(await page.locator('#studioMessage').textContent(),/Invalid left-hand event: X/);
        assert.equal(await preview.locator('#studioPlayer').count(),0);
        await enterSlots(fifth);
        await expectPreview('synth',leftNotes);
        assert(!(await saved()).rhythms.some(rhythm=>rhythm.notation===fifth),'preview must not save an unnamed rhythm');
        await field('name').fill('Original left hand');
        await enterSlots('. B . B . B – –');
        await action('save-exit').click();
        await action('new').click();
        await field('name').fill('Original right hand');
        await field('unit').selectOption('quaver');
        await field('previewChord').fill('F');
        await enterSlots(arpeggio);
        await expectPreview('grand',rightNotes);
        await enterSlots('L . L . L – – –');
        await action('save-exit').click();
        for (const [hand,pattern,expected] of [
            ['LH','B B . B',[[53,0,.5],[53,.5,.5],[53,1.5,.5]]],
            ['RH','. . * –',[[65,1,1],[69,1,1],[72,1,1]]]
        ]) {
            await action('new').click();
            await field('name').fill('Half bar '+hand);
            await field('hand').selectOption(hand);
            await field('unit').selectOption('quaver');
            await field('previewChord').fill('F');
            await enterSlots(pattern);
            await expectPreview('synth',expected);
            await action('save-exit').click();
            const rhythm = (await saved()).rhythms.find(item => item.name === 'Half bar '+hand);
            assert.equal(rhythm.slots,4);
            assert.equal(rhythm.notation,pattern);
        }
        const before = await saved();
        const originals = before.rhythms.filter(rhythm=>rhythm.name.startsWith('Original'));

        await page.evaluate(() => go('Lesson library'));
        await action('new').click();
        await field('name').fill('Unsaved contextual lesson');
        const chord = page.locator('#partForm [data-event="0"]');
        if (!(await chord.evaluate(row => row.open))) await chord.locator('[data-event-label]').click();
        await field('chord').fill('F');
        await field('chord').press('Tab');
        await page.getByText('Arrangement settings',{exact:true}).click();
        assert.equal(await page.getByText('Restrict LH rhythms (optional)',{exact:true}).count(),0);
        assert.equal(await page.getByText('Restrict RH rhythms (optional)',{exact:true}).count(),0);
        await page.locator('[data-lesson-rhythm="event-0:rh"]').evaluate(select => {
            select.closest('details').open = true;
        });
        await page.locator('[data-lesson-rhythm="event-0:rh"]').selectOption({label:'Create new rhythm…'});
        await field('name').fill('Octave on three offbeats');
        await field('hand').selectOption('LH');
        await field('unit').selectOption('quaver');
        await enterSlots('. O . O');
        await action('save-exit').click();
        assert.match(await page.locator('#studioMessage').textContent(),/Choose Right hand/);
        assert(!(await saved()).rhythms.some(rhythm=>rhythm.name==='Octave on three offbeats'));
        await action('cancel').click();
        await page.locator('[data-lesson-rhythm="event-0:lh"]').selectOption({label:'Create new rhythm…'});
        await field('name').fill('Octave on three offbeats');
        await field('unit').selectOption('quaver');
        await enterSlots('. O . O . O . .');
        await action('save-exit').click();
        const octave = (await saved()).rhythms.find(rhythm=>rhythm.name==='Octave on three offbeats');
        assert(octave);
        assert.equal(await page.locator('[data-lesson-rhythm="event-0:lh"]').inputValue(),octave.id);
        await page.locator('[data-lesson-rhythm="event-0:lh"]').selectOption('');
        const copyFromLesson = async (hand, name, notation, instrument, notes) => {
            const chooser = page.locator('[data-lesson-rhythm="section:'+hand+'"]');
            if (!(await chooser.isVisible())) await page.locator('#sectionSettings > summary').click();
            await chooser.selectOption({label:'Browse or copy rhythms…'});
            const entry = page.locator('.library-list article').filter({has:page.getByRole('heading',{name,exact:true})});
            await entry.getByRole('button',{name:'Copy',exact:true}).click();
            assert.equal(await field('name').inputValue(),name+' (copy)');
            await enterSlots(notation);
            await field('previewChord').fill('F');
            await expectPreview(instrument,notes);
            assert.deepEqual((await saved()).rhythms.filter(rhythm=>rhythm.name.startsWith('Original')&&!rhythm.name.endsWith('(copy)')),originals);
            await action('save-exit').click();
            const copy = (await saved()).rhythms.find(rhythm=>rhythm.name===name+' (copy)');
            assert(copy && copy.id !== originals.find(rhythm=>rhythm.name===name).id);
            assert.equal(copy.notation,notation);
            assert(!(await saved()).lessons.some(lesson=>lesson.name==='Unsaved contextual lesson'));
            const row = page.locator('.library-list article').filter({has:page.getByRole('heading',{name:copy.name,exact:true})});
            assert(await row.getByRole('radio').isChecked());
            await page.getByRole('button',{name:'Use selected rhythm',exact:true}).click();
            assert.equal(await chooser.inputValue(),copy.id);
            assert.equal(await page.getByRole('textbox',{name:'Lesson name',exact:true}).inputValue(),'Unsaved contextual lesson');
            assert.equal(await field('chord').inputValue(),'F');
            return copy.id;
        };
        const lh = await copyFromLesson('lh','Original left hand',fifth,'grand',leftNotes);
        const rh = await copyFromLesson('rh','Original right hand',arpeggio,'synth',rightNotes);
        await action('save-exit').click();
        const lesson = (await saved()).lessons.find(item=>item.name==='Unsaved contextual lesson');
        assert.equal(lesson.variations[0].sections[0].lh,lh);
        assert.equal(lesson.variations[0].sections[0].rh,rh);
        assert.deepEqual(lesson.variations[0].lhAllowed,[]);
        assert.deepEqual(lesson.variations[0].rhAllowed,[]);
        const originalLH = originals.find(rhythm=>rhythm.hand==='LH').id;
        const originalRH = originals.find(rhythm=>rhythm.hand==='RH').id;
        await page.evaluate(({id,lh,rh,originalRH}) => {
            const music = structuredClone(data.music);
            const variation = music.lessons.find(item=>item.id===id).variations[0];
            variation.lh = lh;
            variation.lhAllowed = [lh];
            variation.rhAllowed = [rh];
            variation.sections[0].events[0].rh = originalRH;
            commitData({...data,music});
            go('Lesson library');
        },{id:lesson.id,lh,rh,originalRH});
        const menu = page.getByRole('button',{name:'More actions for Unsaved contextual lesson',exact:true});
        await menu.click();
        await menu.locator('..').getByRole('menuitem',{name:'Edit',exact:true,includeHidden:true}).evaluate(button=>button.click());
        await page.getByText('Section settings and accompaniment',{exact:true}).click();
        const sectionLH = page.locator('[data-lesson-rhythm="section:lh"]');
        assert(!(await sectionLH.locator('option').evaluateAll(options=>options.map(option=>option.value))).includes(originalRH));
        await sectionLH.selectOption(originalLH);
        await action('save-exit').click();
        const updated = (await saved()).lessons.find(item=>item.id===lesson.id).variations[0];
        assert.equal(updated.sections[0].lh,originalLH);
        assert.equal(updated.lh,lh);
        assert.deepEqual(updated.lhAllowed,[lh,originalLH]);
        assert.equal(updated.sections[0].events[0].rh,originalRH);
        assert.deepEqual(updated.rhAllowed,[rh,originalRH]);
        assert.deepEqual(errors,[]);
        console.log('Standalone and contextual rhythm previews and copy passed.');
    } finally {
        await browser.close();
    }
}

run().catch(error=>{console.error(error);process.exitCode=1;});
