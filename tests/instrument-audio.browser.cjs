// Run with Playwright, Chromium and a server at http://localhost:8766.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function run() {
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
    try {
        const context = await browser.newContext({viewport:{width:768,height:1024},hasTouch:true});
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('dialog', dialog => dialog.accept());
        await page.goto(process.env.BUILDER_TEST_URL || 'http://localhost:8766');
        await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
        const openSettings = () => page.getByRole('button',{name:'Settings',exact:true}).click();
        await openSettings();
        const choice = page.locator('#pianoChoice');
        const description = page.locator('#pianoDescription');
        const status = page.locator('#pianoAvailability');
        const piano = page.getByRole('slider',{name:'Piano volume'});
        const click = page.getByRole('slider',{name:'Metronome volume'});
        const set = (control, value) => control.evaluate((input, value) => {
            input.value = value;
            input.dispatchEvent(new Event('input',{bubbles:true}));
        }, value);
        const waitText = (selector, text) => page.waitForFunction(
            ({selector,text}) => document.querySelector(selector)?.textContent.includes(text), {selector,text});
        assert.match(await description.textContent(), /No additional download/);
        await choice.selectOption('grand');
        await waitText('#pianoDescription','1.75 MB');
        await page.locator('#pianoPreview').click();
        await waitText('#pianoPreviewMessage','Using synthesised piano');
        await page.getByRole('button',{name:'Download acoustic piano'}).click();
        await waitText('#pianoAvailability','Installed for offline playback');
        await choice.selectOption('synth');
        assert.match(await status.textContent(), /Installed for offline playback/);
        assert.match(await description.textContent(), /No additional download/);
        await set(piano,.4);
        await set(click,.25);
        await choice.selectOption('grand');
        assert.equal(await piano.inputValue(),'0.4');
        assert.equal(await click.inputValue(),'0.25');

        await context.setOffline(true);
        await page.reload();
        await openSettings();
        assert.equal(await piano.inputValue(),'0.4');
        assert.equal(await click.inputValue(),'0.25');
        assert.equal(await choice.inputValue(),'grand');
        await waitText('#pianoAvailability','Installed for offline playback');
        await page.locator('#pianoPreview').click();
        await page.waitForFunction(() => ac?.state === 'running');
        await set(piano,1);
        await set(click,1);

        const results = await page.evaluate(async () => {
            const passages = {
                singles:[[0,.5,[33]],[.65,.5,[48]],[1.30,.5,[60]],[1.95,.5,[72]],[2.60,.5,[84]]],
                chords:[[0,.75,[40,52,55,59,64]],[1,.75,[43,50,59,62,67]],[2,.75,[48,60,64,67,74]]],
                broken:Array.from({length:16}, (_, i) => [i*.17,.45,[[36,48,55,60,64,67,72,76][i%8]]]),
                sustained:[[0,2.8,[36,48]], [.05,1.6,[55,60,64,67]], [.65,1.6,[57,62,65,69]],
                    [1.3,1.6,[59,64,67,71]], [2,1.1,[60,65,69,72]]],
                stress:Array.from({length:4}, (_, i) => [i*.04,1.6,[36,43,48,55,60,64,67,72]]),
                limiter:[[0,1,Array(32).fill(60)]]
            };
            const level = amplitude => 20*Math.log10(amplitude);

            async function render(kind, passage, {pianoVolume=1, metronomeVolume=1, clicks=false} = {}) {
                localStorage.setItem('piano-studio:instrument',kind);
                for (const [source,value] of Object.entries({piano:pianoVolume,metronome:metronomeVolume})) {
                    const input = document.querySelector(`[data-audio-volume="${source}"]`);
                    input.value = value;
                    input.dispatchEvent(new Event('input'));
                }
                const offline = new OfflineAudioContext(1,48000*3.5,48000);
                const instrument = await PianoInstrument.prepare(offline, text => {
                    if (text.includes('unavailable')) throw Error(text);
                });
                for (const [at,length,notes,pedal] of passage) {
                    for (const note of notes) instrument.note(note,at+.08,at+.08+length,note<55 ? .10 : .0775,pedal);
                }
                if (clicks) PianoInstrument.click(offline,1550,.08,.14);
                const data = (await offline.startRendering()).getChannelData(0);
                // BS.1770 K-weighting filters at 48 kHz. Use ungated RMS over a fixed window.
                const filters = [
                    {b:[1.53512485958697,-2.69169618940638,1.19839281085285],a:[-1.69065929318241,.73248077421585]},
                    {b:[1,-2,1],a:[-1.99004745483398,.99007225036621]}
                ].map(filter => ({...filter,x1:0,x2:0,y1:0,y2:0}));
                let energy = 0, peak = 0;
                for (const sample of data) {
                    peak = Math.max(peak,Math.abs(sample));
                    let value = sample;
                    for (const filter of filters) {
                        const y = filter.b[0]*value + filter.b[1]*filter.x1 + filter.b[2]*filter.x2 -
                            filter.a[0]*filter.y1 - filter.a[1]*filter.y2;
                        filter.x2 = filter.x1; filter.x1 = value;
                        filter.y2 = filter.y1; filter.y1 = value = y;
                    }
                    energy += value**2;
                }
                const windowPeak = (from,to) => data.subarray(from*48000,to*48000)
                    .reduce((peak,sample) => Math.max(peak,Math.abs(sample)),0);
                return {weightedDb:level(Math.sqrt(energy/data.length)),peak,peakDb:level(peak),
                    afterKeyUp:windowPeak(.5,.6),afterDamping:windowPeak(1.4,1.5)};
            }

            const measurements = {};
            for (const [name,passage] of Object.entries(passages)) {
                measurements[name] = {};
                for (const kind of ['synth','grand']) {
                    measurements[name][kind] = await render(kind,passage,{clicks:name === 'stress' || name === 'limiter'});
                }
            }
            const pianoOnly = await render('synth',passages.chords,{metronomeVolume:0,clicks:true});
            const pianoReference = await render('synth',passages.chords);
            const clickOnly = await render('synth',passages.chords,{pianoVolume:0,clicks:true});
            const clickReference = await render('synth',[],{clicks:true});
            const silence = await render('synth',passages.chords,{pianoVolume:0,metronomeVolume:0,clicks:true});
            const half = await render('synth',passages.chords,{pianoVolume:.5});
            const pedal = {};
            for (const kind of ['synth','grand']) pedal[kind] = {
                dry:await render(kind,[[0,.125,[60]]]),
                wet:await render(kind,[[0,.9,[60],{elapsed:0}]]),
                chased:await render(kind,[[0,.9,[60],{elapsed:.7}]])
            };
            return {pedal,measurements,pianoOnly,pianoReference,clickOnly,clickReference,silence,half};
        });
        console.table(Object.entries(results.measurements).map(([passage,{synth,grand}]) => ({
            passage,synthWeighted:synth.weightedDb.toFixed(2),grandWeighted:grand.weightedDb.toFixed(2),
            synthPeak:synth.peakDb.toFixed(2),grandPeak:grand.peakDb.toFixed(2)
        })));
        for (const {dry,wet,chased} of Object.values(results.pedal)) {
            assert.ok(wet.afterKeyUp > .001 && wet.afterKeyUp > dry.afterKeyUp*10);
            assert.ok(chased.peak > .001 && chased.peak < wet.peak);
            assert.ok(wet.afterDamping < .00001);
        }
        assert.ok(Math.abs(results.pianoOnly.peak - results.pianoReference.peak) < 1e-6);
        assert.ok(Math.abs(results.clickOnly.peak - results.clickReference.peak) < 1e-6);
        assert.equal(results.silence.peak,0);
        assert.ok(Math.abs(results.half.peak - results.pianoReference.peak/2) < 1e-6);
        for (const [name,{synth,grand}] of Object.entries(results.measurements)) {
            assert.ok(Math.max(synth.peak,grand.peak) < 1, name+' clips');
            if (name !== 'stress' && name !== 'limiter') assert.ok(Math.abs(synth.weightedDb-grand.weightedDb) < 4, name+' loudness mismatch');
        }
        assert.deepEqual(errors,[]);
    } finally {
        await browser.close();
    }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
