const PianoInstrument = (() => {
    const preferenceKey = 'piano-studio:instrument';
    const storeName = 'samples';
    const manifests = new Map();
    let databaseRequest;
    let prepared;
    let preparing;
    let operation;
    let message = '';
    let fallbackPreference = 'synth';
    const voices = new Set();

    const volumeKey = 'piano-studio:volume';
    const defaultVolumes = {piano:1, metronome:.65};
    const volumes = {...defaultVolumes};
    try {
        const saved = JSON.parse(localStorage.getItem(volumeKey));
        for (const source of Object.keys(volumes)) {
            const value = saved?.[source];
            if (Number.isFinite(value) && value >= 0 && value <= 1) volumes[source] = value;
        }
    } catch {}

    const calibration = {synth:.40, grand:1.70};
    let mixer;

    function outputs(context) {
        if (mixer?.context === context) return mixer;
        const piano = context.createGain();
        const metronome = context.createGain();
        piano.gain.value = volumes.piano;
        metronome.gain.value = volumes.metronome;

        // Leave headroom for an accented click (.14) even at full piano volume.
        const limiter = context.createWaveShaper();
        limiter.curve = Float32Array.from({length:2049}, (_, index) => {
            const value = index / 1024 - 1;
            const magnitude = Math.abs(value);
            return magnitude <= .7 ? value :
                Math.sign(value) * (.7 + .14 * (1 - Math.exp(-(magnitude - .7) / .14)));
        });
        limiter.connect(piano);
        piano.connect(context.destination);
        metronome.connect(context.destination);

        const instrumentInput = level => {
            const input = context.createGain();
            input.gain.value = level;
            input.connect(limiter);
            return input;
        };
        mixer = {context, piano, metronome,
            synth:instrumentInput(calibration.synth), grand:instrumentInput(calibration.grand)};
        return mixer;
    }

    function volumeControls(includePiano = true) {
        const control = (source, label) => `<label>${label}
            <input type="range" data-audio-volume="${source}" min="0" max="1" step=".05" value="${volumes[source]}">
        </label>`;
        return (includePiano ? control('piano', 'Piano volume') : '') +
            control('metronome', 'Metronome volume');
    }

    function connectVolumes(host) {
        for (const control of host.querySelectorAll('[data-audio-volume]')) {
            control.oninput = () => {
                const source = control.dataset.audioVolume;
                volumes[source] = control.valueAsNumber;
                const parameter = mixer?.[source].gain;
                if (parameter) parameter.setTargetAtTime(volumes[source], mixer.context.currentTime, .008);
                for (const peer of document.querySelectorAll(`[data-audio-volume="${source}"]`)) {
                    if (peer !== control) peer.value = volumes[source];
                }
                try { localStorage.setItem(volumeKey, JSON.stringify(volumes)); }
                catch {}
            };
        }
    }

    function click(context, frequency, start, level) {
        strike(outputs(context).metronome, frequency, start, start + .045, level, .009);
    }

    function preference() {
        try { return localStorage.getItem(preferenceKey) || fallbackPreference; }
        catch { return fallbackPreference; }
    }

    function manifest(previous = false) {
        const url = previous ? './piano-samples-v1.json' : './piano-samples.json';
        if (!manifests.has(url)) {
            manifests.set(url, fetch(url).then(response => {
                if (!response.ok) throw Error('The acoustic piano manifest is unavailable.');
                return response.json();
            }).catch(error => {
                manifests.delete(url);
                throw error;
            }));
        }
        return manifests.get(url);
    }

    async function previousInstallation() {
        const pack = await manifest(true);
        const {token} = await readStatus(pack);
        return token ? {pack, token} : undefined;
    }

    function database() {
        return databaseRequest ||= new Promise((resolve, reject) => {
            const request = indexedDB.open('piano-studio-instruments', 1);
            request.onupgradeneeded = () => request.result.createObjectStore(storeName);
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                const db = request.result;
                db.onversionchange = () => {
                    db.close();
                    databaseRequest = undefined;
                    prepared = undefined;
                };
                resolve(db);
            };
        }).catch(error => {
            databaseRequest = undefined;
            throw error;
        });
    }

    async function transact(mode, work) {
        const db = await database();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(storeName, mode);
            const result = work(transaction.objectStore(storeName));
            transaction.oncomplete = () => resolve(result?.result);
            transaction.onabort = () => reject(transaction.error || Error('Piano storage operation aborted.'));
        });
    }

    const prefix = pack => pack.id + ':' + pack.version + ':';
    const sampleKey = (pack, sample) => prefix(pack) + sample.id;
    const readyKey = pack => prefix(pack) + 'ready';

    async function readStatus(pack) {
        const db = await database();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(storeName, 'readonly');
            const store = transaction.objectStore(storeName);
            const keys = store.getAllKeys(IDBKeyRange.bound(prefix(pack), prefix(pack) + '\uffff'));
            const ready = store.get(readyKey(pack));
            transaction.oncomplete = () => {
                const saved = new Set(keys.result);
                const count = pack.samples.filter(sample => saved.has(sampleKey(pack, sample))).length;
                resolve({count, token: count === pack.samples.length ? ready.result : undefined});
            };
            transaction.onabort = () => reject(transaction.error);
        });
    }

    async function valid(sample, bytes) {
        if (bytes?.byteLength !== sample.bytes) return false;
        const digest = await crypto.subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('') === sample.sha256;
    }

    async function decode(pack, context, signal) {
        const samples = [];
        for (const sample of pack.samples) {
            signal?.throwIfAborted();
            const bytes = await transact('readonly', store => store.get(sampleKey(pack, sample)));
            if (!await valid(sample, bytes)) throw Error('A piano sample is missing or damaged. Reinstall the piano.');
            samples.push({...sample, buffer: await context.decodeAudioData(bytes)});
        }
        signal?.throwIfAborted();
        return samples;
    }

    async function install(pack, context, signal, previous) {
        prepared = undefined;
        await transact('readwrite', store => store.delete(readyKey(pack)));
        let completed = 0;
        for (const sample of pack.samples) {
            signal.throwIfAborted();
            const key = sampleKey(pack, sample);
            const saved = await transact('readonly', store => store.get(key));
            if (!await valid(sample, saved)) {
                const previousSample = previous?.samples.find(entry =>
                    entry.id === sample.id && entry.sha256 === sample.sha256);
                let bytes = previousSample && await transact('readonly', store =>
                    store.get(sampleKey(previous, previousSample)));
                if (!await valid(sample, bytes)) {
                    const response = await fetch(sample.url, {signal, cache:'no-store'});
                    if (!response.ok) throw Error('A piano sample could not be downloaded.');
                    bytes = await response.arrayBuffer();
                    if (!await valid(sample, bytes)) throw Error('A piano download failed its integrity check.');
                }
                signal.throwIfAborted();
                await transact('readwrite', store => store.put(bytes, key));
            }
            completed += sample.bytes;
            setMessage('Installing acoustic piano… ' + Math.floor(completed / pack.downloadBytes * 100) + '%');
        }
        setMessage('Checking that the acoustic piano can play…');
        const samples = await decode(pack, context, signal);
        const token = crypto.randomUUID();
        await transact('readwrite', store => {
            store.put(token, readyKey(pack));
            const cursor = store.openKeyCursor();
            cursor.onsuccess = () => {
                const entry = cursor.result;
                if (!entry) return;
                if (entry.key.startsWith(pack.id + ':') && !entry.key.startsWith(prefix(pack))) {
                    store.delete(entry.key);
                }
                entry.continue();
            };
        });
        prepared = {token, context, samples};
    }

    function midi(note) {
        if (typeof note === 'number') return note;
        const [, letter, sharp, octave] = note.match(/^([A-G])(#?)(\d)$/);
        return {C:0,D:2,E:4,F:5,G:7,A:9,B:11}[letter] + Number(Boolean(sharp)) + 12 * (Number(octave) + 1);
    }

    function synthesizer(context) {
        const output = outputs(context).synth;
        return {
            note(note, start, end, velocity, pedal) {
                const hz = 440 * 2 ** ((midi(note) - 69) / 12);
                const partials = [
                    strike(output, hz, start, end, velocity, 1.8, pedal),
                    strike(output, hz * 2.002, start, end, velocity * .42, .55, pedal),
                    strike(output, hz * 3.009, start, end, velocity * .19, .20, pedal),
                    strike(output, hz * 4.026, start, end, velocity * .09, .08, pedal)
                ];
                return () => partials.forEach(release => release?.());
            }
        };
    }

    function cancel(voice, time) {
        if (voice.end <= time) return;
        if (voice.cancelAt <= time) return;
        const end = Math.min(voice.end, time + .012);
        const level = time <= voice.start ? 0 : voice.level *
            Math.max(0, Math.min(1, (time - voice.start) / .003, (voice.naturalStop - time) / voice.release));
        voice.gain.gain.cancelScheduledValues(time);
        voice.gain.gain.setValueAtTime(level, time);
        voice.gain.gain.linearRampToValueAtTime(0, end);
        voice.source.stop(end);
        voice.end = end;
        voice.cancelAt = time;
    }

    function sampler(context, samples) {
        const output = outputs(context).grand;
        const synth = synthesizer(context);
        return {
            note(note, start, damping, velocity, pedal) {
                const pitch = midi(note);
                const sample = samples.reduce((nearest, candidate) =>
                    Math.abs(candidate.midi - pitch) < Math.abs(nearest.midi - pitch) ? candidate : nearest);
                if (Math.abs(sample.midi - pitch) > 1) return synth.note(pitch, start, damping, velocity, pedal);
                start = Math.max(start, context.currentTime);
                const rate = 2 ** ((pitch - sample.midi) / 12);
                const elapsed = pedal?.elapsed || 0;
                const duration = sample.buffer.duration / rate - elapsed;
                if (duration <= .006) return;
                const release = pitch < 48 ? .25 : .16;
                const naturalEnd = start + duration;
                const releaseAt = Math.min(Math.max(damping, start + .003), naturalEnd - Math.min(.03,duration/2));
                const end = Math.min(releaseAt + release, naturalEnd);

                const overlapping = [...voices].filter(voice => voice.cancelAt > start && voice.end > start);
                if (overlapping.length >= 32) cancel(overlapping[0], start);

                const source = context.createBufferSource();
                const gain = context.createGain();
                const level = Math.min(.25, velocity * 2.5);
                source.buffer = sample.buffer;
                source.playbackRate.value = rate;
                gain.gain.setValueAtTime(0, start);
                gain.gain.linearRampToValueAtTime(level, start + .003);
                gain.gain.setValueAtTime(level, releaseAt);
                gain.gain.linearRampToValueAtTime(0, end);
                source.connect(gain);
                gain.connect(output);
                const voice = {source, gain, level, start, end, naturalStop:end, release:end-releaseAt, cancelAt:Infinity};
                voices.add(voice);
                source.onended = () => {
                    voices.delete(voice);
                    source.disconnect();
                    gain.disconnect();
                };
                source.start(start,elapsed*rate);
                source.stop(end);
                return () => cancel(voice,context.currentTime);
            }
        };
    }

    function stop() {
        for (const voice of voices) {
            const now = voice.source.context.currentTime;
            if (voice.start >= now) {
                voice.source.stop(now);
                voice.cancelAt = now;
                voice.end = now;
            } else cancel(voice, now);
        }
    }

    async function prepare(context, report) {
        if (preference() !== 'grand') return synthesizer(context);
        report('Preparing acoustic piano…');
        try {
            let pack = await manifest();
            let {token} = await readStatus(pack);
            if (!token) {
                const previous = await previousInstallation();
                if (!previous) throw Error('Install the acoustic piano in Settings.');
                ({pack, token} = previous);
            }
            if (prepared?.token !== token || prepared.context !== context) {
                if (preparing?.token !== token || preparing.context !== context) {
                    const request = {token, context};
                    request.promise = decode(pack, context).then(samples => {
                        const loaded = {token, context, samples};
                        if (preparing === request) prepared = loaded;
                        return loaded;
                    }).finally(() => {
                        if (preparing === request) preparing = undefined;
                    });
                    preparing = request;
                }
                const loaded = await preparing.promise;
                report('');
                return sampler(context, loaded.samples);
            }
            report('');
            return sampler(context, prepared.samples);
        } catch (error) {
            prepared = undefined;
            report('Acoustic piano unavailable. Using synthesised piano. ' +
                (error.name === 'EncodingError' ? 'Reinstall it in Settings.' : error.message));
            return synthesizer(context);
        }
    }

    function setMessage(text) {
        message = text;
        const status = document.getElementById('pianoInstallMessage');
        if (status) status.textContent = text;
    }

    async function mount(host) {
        if (!host) return;
        host.innerHTML = `<h3>Piano sound</h3>
            <label for="pianoChoice">Playback instrument</label>
            <select id="pianoChoice">
                <option value="synth">Synthesised piano</option>
                <option value="grand">Acoustic grand</option>
            </select>
            <p id="pianoDescription"></p>
            <div class="studio-grid">${volumeControls()}</div>
            <div class="row" style="margin-top:12px">
                <button id="pianoPreview">Preview selected piano</button>
            </div>
            <h4>Acoustic sample pack</h4>
            <div class="row">
                <button id="pianoDownload" hidden></button>
                <button id="pianoCancel" class="alt" hidden>Cancel download</button>
                <button id="pianoRemove" class="alt" hidden>Remove downloads</button>
            </div>
            <p id="pianoAvailability" class="muted">Checking acoustic piano availability…</p>
            <p id="pianoInstallMessage" role="status"></p>
            <p id="pianoPreviewMessage" role="status"></p>
            <small>Salamander Grand Piano V3 by <a href="https://archive.org/details/SalamanderGrandPianoV3">Alexander Holm</a>
                · <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a> ·
                Reduced to one layer, shortened and encoded as mono MP3 for this app.</small>`;
        const choice = host.querySelector('#pianoChoice');
        const preview = host.querySelector('#pianoPreview');
        const download = host.querySelector('#pianoDownload');
        const cancelButton = host.querySelector('#pianoCancel');
        const remove = host.querySelector('#pianoRemove');
        const availability = host.querySelector('#pianoAvailability');
        const previewMessage = host.querySelector('#pianoPreviewMessage');
        connectVolumes(host);
        const description = host.querySelector('#pianoDescription');
        let size;
        function describeInstrument() {
            description.textContent = choice.value === 'grand'
                ? 'Based on recordings of a real acoustic grand piano. Requires an optional ' +
                    (size ? size + ' sample download' : 'sample download') + ' for offline playback.'
                : 'Electronically generated piano sound. No additional download required.';
        }
        choice.value = preference();
        describeInstrument();
        setMessage(message);
        choice.onchange = () => {
            stopAudio();
            previewMessage.textContent = '';
            fallbackPreference = choice.value;
            describeInstrument();
            if (choice.value === 'synth') {
                prepared = undefined;
                preparing = undefined;
            }
            try { localStorage.setItem(preferenceKey, choice.value); }
            catch { setMessage('The preference could only be saved for this visit.'); }
        };
        preview.onclick = async () => {
            stopAudio();
            const generation = audioGeneration;
            previewMessage.textContent = '';
            try {
                ac = ac || new (window.AudioContext || window.webkitAudioContext)();
                await ac.resume();
                if (generation !== audioGeneration) return;
                const instrument = await prepare(ac, text => {
                    if (generation === audioGeneration) previewMessage.textContent = text;
                });
                if (generation !== audioGeneration) return;
                const time = ac.currentTime + .08;
                [45, 57, 60, 64, 69, 76].forEach((note, index) => {
                    const start = time + index * .14;
                    instrument.note(note, start, time + 1.25, .085);
                });
                for (const pitch of [43, 59, 62, 67]) instrument.note(pitch, time + 1.4, time + 2.25, .08);
            } catch (error) {
                if (generation === audioGeneration) previewMessage.textContent = error.message;
            }
        };
        try {
            const pack = await manifest();
            size = (pack.downloadBytes / 1e6).toFixed(2) + ' MB';
            describeInstrument();
            let previous;
            async function refresh() {
                const {count, token} = await readStatus(pack);
                previous = token ? undefined : await previousInstallation();
                if (!host.isConnected) return;
                download.hidden = false;
                preview.disabled = Boolean(operation);
                download.disabled = Boolean(operation);
                download.textContent = token ? 'Reinstall acoustic piano' :
                    count ? 'Resume installation' : previous ? 'Update acoustic piano' : 'Download acoustic piano';
                cancelButton.hidden = !operation?.controller;
                cancelButton.disabled = Boolean(operation?.controller?.signal.aborted);
                remove.hidden = !count && !previous;
                remove.disabled = Boolean(operation);
                availability.textContent = token ? 'Installed for offline playback · ' + size :
                    count ? `Update or installation in progress (${count}/${pack.samples.length}) · ${size} total` :
                        'Optional download · ' + size + ' · Stored on this device';
                if (previous) availability.textContent += ' · Previous piano remains available offline.';
                setMessage(message);
            }

            async function run(work, controller) {
                if (operation) return;
                stopAudio();
                operation = {controller};
                preview.disabled = true;
                try {
                    await refresh();
                    await work();
                } catch (error) {
                    setMessage(controller?.signal.aborted ? 'Installation cancelled. Saved samples can be reused.' :
                        error.name === 'QuotaExceededError' ? 'There is insufficient browser storage for the acoustic piano.' :
                        'Acoustic piano: ' + error.message);
                } finally {
                    operation = undefined;
                    mount(document.getElementById('pianoSettings'));
                }
            }

            download.onclick = async () => {
                const reinstall = download.textContent === 'Reinstall acoustic piano';
                if (!confirm((reinstall ? 'Reinstall' : previous ? 'Update' : 'Install') + ' the acoustic piano on this device? Download up to ' + size + '.')) return;
                const controller = new AbortController();
                try {
                    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
                    const resumed = ac.resume();
                    resumed.catch(() => {});
                    await run(async () => {
                        await resumed;
                        controller.signal.throwIfAborted();
                        if (reinstall) await clearDownloads();
                        await install(pack, ac, controller.signal, previous?.pack);
                        setMessage('Acoustic piano installed. Select Acoustic grand to use it for piano playback.');
                    }, controller);
                } catch (error) {
                    setMessage(error.message);
                }
            };
            cancelButton.onclick = () => {
                operation?.controller?.abort();
                cancelButton.disabled = true;
            };
            remove.onclick = () => run(async () => {
                await clearDownloads();
                setMessage('Acoustic piano downloads removed.');
            });
            await refresh();
        } catch (error) {
            availability.textContent = 'Acoustic piano storage is unavailable. ' + error.message;
        }
    }

    async function clearDownloads() {
        prepared = undefined;
        preparing = undefined;
        await transact('readwrite', store => store.clear());
    }

    async function reset() {
        if (operation) throw Error('Finish or cancel the instrument download before resetting.');
        stop();
        await clearDownloads();
        localStorage.removeItem(preferenceKey);
        localStorage.removeItem(volumeKey);
        Object.assign(volumes, defaultVolumes);
        fallbackPreference = 'synth';
        if (mixer) {
            for (const source of Object.keys(volumes)) {
                mixer[source].gain.setTargetAtTime(volumes[source], mixer.context.currentTime, .008);
            }
        }
    }

    return {prepare, stop, mount, reset, click, volumeControls, connectVolumes};
})();
