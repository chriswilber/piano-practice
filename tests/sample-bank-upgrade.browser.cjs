// Run with Playwright and Chromium against a local copy of the application.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright');

async function run() {
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH, headless:true});
    try {
        const context = await browser.newContext();
        const page = await context.newPage();
        page.on('dialog', dialog => dialog.accept());
        await page.goto(process.env.BUILDER_TEST_URL || 'http://localhost:8766');
        await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

        // Seed a complete v1 installation with the original bytes and marker.
        await page.evaluate(async () => {
            localStorage.setItem('piano-studio:instrument', 'grand');
            const pack = await fetch('piano-samples-v1.json').then(response => response.json());
            const samples = await Promise.all(pack.samples.map(async sample => [
                sample.id, await fetch(sample.url).then(response => response.arrayBuffer())
            ]));
            const db = await new Promise((resolve, reject) => {
                const request = indexedDB.open('piano-studio-instruments', 1);
                request.onupgradeneeded = () => request.result.createObjectStore('samples');
                request.onerror = () => reject(request.error);
                request.onsuccess = () => resolve(request.result);
            });
            await new Promise((resolve, reject) => {
                const tx = db.transaction('samples', 'readwrite');
                const store = tx.objectStore('samples');
                for (const [id, bytes] of samples) store.put(bytes, 'salamander-grand:1:' + id);
                store.put('legacy', 'salamander-grand:1:ready');
                tx.oncomplete = resolve;
                tx.onabort = () => reject(tx.error);
            });
            db.close();
        });

        async function render(label, sampleRate) {
            const result = await page.evaluate(async ({sampleRate, capture}) => {
                const context = new OfflineAudioContext(1, sampleRate * 28, sampleRate);
                const originalDecode = context.decodeAudioData.bind(context);
                let bytes = 0;
                let count = 0;
                let maximumDuration = 0;
                context.decodeAudioData = async data => {
                    const pcm = await originalDecode(data);
                    bytes += pcm.length * pcm.numberOfChannels * 4;
                    count++;
                    maximumDuration = Math.max(maximumDuration, pcm.duration);
                    return pcm;
                };
                const start = performance.now();
                const instrument = await PianoInstrument.prepare(context, message => {
                    if (message.includes('unavailable')) throw Error(message);
                });
                const ms = performance.now() - start;
                if (!capture) return {bytes, count, maximumDuration, ms};
                const chord = (notes, onset, damping, velocity = .075) => {
                    for (const pitch of notes) instrument.note(pitch, onset, damping, velocity);
                };
                // Released chord held by the pedal, then left to decay.
                chord([36, 48, 55, 60, 64], .25, 11, .09);
                // New chord precedes the pedal lift, keeping the held keys ringing.
                chord([41, 53, 60, 65, 69], 12, 13.47);
                chord([43, 55, 59, 62, 67], 13.4, 16.2);
                chord([36, 48, 55, 60, 64], 16.15, 20);
                // Dry bass, middle, and treble, including pitch-shifted notes.
                [[34, 22], [60, 23.4], [85, 24.8], [108, 26.2]].forEach(([pitch, at]) =>
                    chord([pitch], at, at + .5));
                const pcm = (await context.startRendering()).getChannelData(0);
                const wav = new ArrayBuffer(44 + pcm.length * 2);
                const view = new DataView(wav);
                const tag = (offset, value) => [...value].forEach((char, i) =>
                    view.setUint8(offset + i, char.charCodeAt(0)));
                tag(0, 'RIFF');
                view.setUint32(4, wav.byteLength - 8, true);
                tag(8, 'WAVEfmt ');
                view.setUint32(16, 16, true);
                view.setUint16(20, 1, true);
                view.setUint16(22, 1, true);
                view.setUint32(24, sampleRate, true);
                view.setUint32(28, sampleRate * 2, true);
                view.setUint16(32, 2, true);
                view.setUint16(34, 16, true);
                tag(36, 'data');
                view.setUint32(40, pcm.length * 2, true);
                pcm.forEach((value, i) => view.setInt16(44 + i * 2, value * 32767, true));
                const binary = new Uint8Array(wav);
                let encoded = '';
                for (let i = 0; i < binary.length; i += 24576) {
                    encoded += btoa(String.fromCharCode(...binary.subarray(i, i + 24576)));
                }
                return {bytes, count, maximumDuration, ms, encoded};
            }, {sampleRate, capture:Boolean(process.env.COMPARISON_OUTPUT && sampleRate === 48000)});
            const {encoded, ...metrics} = result;
            if (encoded) fs.writeFileSync(process.env.COMPARISON_OUTPUT + '/' + label + '.wav', Buffer.from(encoded, 'base64'));
            assert.equal(metrics.count, 30);
            console.log(label, sampleRate, metrics);
            return metrics;
        }

        const settings = () => page.getByRole('button', {name:'Settings', exact:true}).click();
        await context.setOffline(true);
        await page.reload();
        await settings();
        await page.getByText('Previous piano remains available offline.', {exact:false}).waitFor();
        await render('existing', 44100);
        const old = await render('existing', 48000);
        await context.setOffline(false);
        let downloads = 0;
        await page.route('**/audio/salamander-v2/*.mp3', async route => {
            downloads++;
            if (downloads === 2) await route.fulfill({status:503});
            else await route.continue();
        });
        await page.getByRole('button', {name:'Update acoustic piano'}).click();
        await page.getByText('A piano sample could not be downloaded.', {exact:false}).waitFor();
        await context.setOffline(true);
        await page.reload();
        await settings();
        await page.getByText('Previous piano remains available offline.', {exact:false}).waitFor();
        await render('existing-after-interruption', 44100);
        await context.setOffline(false);
        await page.getByRole('button', {name:'Resume installation'}).click();
        await page.getByText('Installed for offline playback', {exact:false}).waitFor();
        assert.equal(downloads, 22, '21 revised samples fetched, plus one failed request');
        assert.equal(await page.locator('#pianoChoice').inputValue(), 'grand');
        await context.setOffline(true);
        await page.reload();
        await settings();
        await page.getByText('Installed for offline playback', {exact:false}).waitFor();
        await render('revised', 44100);
        const revised = await render('revised', 48000);
        assert.ok(revised.maximumDuration <= 8);
        assert.ok(revised.bytes < old.bytes);
        const keys = await page.evaluate(async () => {
            const db = await new Promise((resolve, reject) => {
                const request = indexedDB.open('piano-studio-instruments', 1);
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
            return new Promise((resolve, reject) => {
                const request = db.transaction('samples').objectStore('samples').getAllKeys();
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
        });
        assert.equal(keys.length, 31);
        assert.ok(keys.every(key => key.startsWith('salamander-grand:2:')));
    } finally {
        await browser.close();
    }
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
