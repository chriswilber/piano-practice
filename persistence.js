'use strict';

// Checkpoint records belong to a browser tab. The committed library keeps its
// existing key and format so old backups and installed clients remain readable.
const Persistence = (() => {
    const scale = 300;
    const checkpointInterval = 10_000;
    let storage, prefix, slot, read, restore, checkpointAt, checkpointError, saveError;
    let dataKey, applyRemote, cloudError, syncing, syncAgain, permanentAt, availableRecords;
    let tracked = {};
    let pending = 0;
    let savedRaw;
    let ready = false;
    const serial = value => JSON.stringify(value);

    function setup(key, capture, recover, apply) {
        if (ready) return;
        storage = localStorage;
        dataKey = key;
        applyRemote = apply;
        prefix = key + ':recovery:';
        read = capture;
        restore = recover;
        slot = prefix + crypto.randomUUID();
        ready = true;
        const meta = JSON.parse(storage.getItem(key+':cloud') || 'null');
        if (meta?.account === DropboxStorage.account()) {
            pending = Math.max(0,pending-(meta.covered || 0));
            permanentAt = meta.at;
        }
        refresh();
        setInterval(checkpoint,checkpointInterval);
        document.addEventListener('visibilitychange', () => { if (document.hidden) checkpoint(); });
        addEventListener('pagehide', () => checkpoint());
        addEventListener('storage', event => {
            if (!event.key || event.key.startsWith(prefix)) {
                availableRecords = undefined;
                refresh();
            }
        });
    }

    function readRecord(name) {
        try {
            const value = JSON.parse(storage.getItem(name));
            return value?.version === 1 && value.activities && value.at ? value : null;
        } catch { return null; }
    }

    function records() {
        const result = [];
        const retired = JSON.parse(savedRaw)?.persistenceRetired || [];
        try {
            for (let i = 0; i < storage.length; i++) {
                const name = storage.key(i);
                if (!name?.startsWith(prefix) || name === slot) continue;
                const value = readRecord(name);
                if (value) {
                    for (const id of retired) delete value.activities[id];
                    if (Object.keys(value.activities).length) result.push({name,...value});
                }
            }
        } catch {}
        return result.sort((a,b) => b.at-a.at);
    }

    function compareLists(before = [], after = []) {
        const previous = new Map(before.map((item,index) => [item.id ?? index,serial(item)]));
        let units = 0;
        after.forEach((item,index) => {
            const id = item.id ?? index;
            if (previous.get(id) !== serial(item)) units++;
            previous.delete(id);
        });
        return units + previous.size;
    }

    function weight(previous, activity) {
        if (activity.kind === 'practice') return Math.max(0,(activity.bars || 0)-(previous?.bars || 0));
        const a = previous?.item, b = activity.item;
        if (!a || !b) return 1;
        if (activity.kind === 'plans') {
            return compareLists(a.activities?.flatMap(entry => entry.stages) || [],
                b.activities?.flatMap(entry => entry.stages) || []);
        }
        if (activity.kind === 'rhythms') {
            const before = String(a.notation || '').trim().split(/\s+/);
            const after = String(b.notation || '').trim().split(/\s+/);
            const beat = Music.metres[b.metre]?.beat || 1;
            const unit = Music.units[b.unit] || beat;
            const beats = new Set();
            for (let i = 0; i < Math.max(before.length,after.length); i++) {
                if (before[i] !== after[i]) beats.add(Math.floor(i*unit/beat));
            }
            return beats.size;
        }
        if (activity.kind !== 'lessons' && activity.resourceKind !== 'songs') return 1;
        const events = item => (item.variations || []).flatMap(variation =>
            (variation.sections || []).flatMap(section => section.events || []));
        const chords = item => events(item).map(({customPhrases,figures,...chord}) => chord);
        const phrases = item => (item.variations || []).flatMap(variation => (variation.sections || []).flatMap(section =>
            [...(section.customPhrases ?? section.fills ?? []),
                ...(section.events || []).flatMap(event => event.customPhrases ?? event.figures ?? [])]));
        return compareLists(chords(a),chords(b)) + compareLists(phrases(a),phrases(b)) +
            ['tempo','targetTempo','key','lh','rh'].filter(key => a[key] !== b[key]).length;
    }

    function observe() {
        if (!ready) return;
        const next = {};
        for (const [id, activity] of Object.entries(read())) {
            const prior = tracked[id];
            const {variation,part,area,chartBar, ...content} = activity;
            const raw = serial(content);
            const snapshot = raw === prior?.raw ? prior.activity : structuredClone(activity);
            const first = !prior;
            const units = first || raw === prior?.raw ? 0 : weight(prior.activity,snapshot);
            next[id] = {
                activity:snapshot, raw,
                units: (prior?.units || 0) + units,
                covered: prior?.covered || 0,
                revision: (prior?.revision || 0) + (raw !== prior?.raw ? 1 : 0),
                checkpointed: prior?.checkpointed || 0,
                dirty: Boolean(prior?.dirty || activity.kind === 'practice' && activity.hasWork || !first && raw !== prior?.raw)
            };
        }
        tracked = next;
        refresh();
    }

    function checkpoint() {
        if (!ready) return;
        observe();
        const activities = Object.fromEntries(Object.entries(tracked)
            .filter(([,record]) => record.dirty)
            .map(([id,{activity,units}]) => [id,{activity,units}]));
        try {
            if (Object.values(tracked).some(record => record.dirty && record.revision !== record.checkpointed)) {
                const at = Date.now();
                storage.setItem(slot,serial({version:1,at,activities}));
                checkpointAt = at;
                for (const record of Object.values(tracked)) {
                    record.covered = record.units;
                    record.checkpointed = record.revision;
                }
            } else if (!Object.keys(activities).length) storage.removeItem(slot);
            checkpointError = '';
        } catch { checkpointError = 'Browser checkpoint failed. Free device storage and retry.'; }
        refresh();
    }

    function reconcile() {
        // Immediately retire a saved or discarded checkpoint so a reload
        // cannot resurrect it. Retain any other drafts in the same slot.
        observe();
        if (!ready) return;
        const existing = readRecord(slot);
        if (existing && Object.keys(existing.activities).some(id => !tracked[id])) {
            try {
                for (const id of Object.keys(existing.activities)) if (!tracked[id]) delete existing.activities[id];
                if (Object.keys(existing.activities).length) storage.setItem(slot,serial(existing));
                else storage.removeItem(slot);
            } catch { checkpointError = 'Could not retire a browser checkpoint. Check device storage.'; }
        }
        refresh();
    }

    function recover(name) {
        const entry = readRecord(name);
        if (!entry) return;
        for (const id of JSON.parse(savedRaw)?.persistenceRetired || []) delete entry.activities[id];
        if (!Object.keys(entry.activities).length) return;
        for (const record of Object.values(entry.activities)) record.at = entry.at;
        if (!restore(entry.activities)) return;
        observe();
        for (const [id,record] of Object.entries(tracked)) {
            if (!entry.activities[id]) continue;
            record.units = record.covered = entry.activities[id].units;
            record.dirty = true;
            record.checkpointed = 0;
        }
        checkpoint();
        if (!checkpointError) storage.removeItem(name);
        availableRecords = undefined;
        refresh();
    }

    function refresh() {
        const footer = document.getElementById('persistenceStatus');
        if (!footer) return;
        const red = Object.values(tracked).reduce((total,record) => total+record.units-record.covered,0);
        const amber = pending + Object.values(tracked).reduce((total,record) => total+Math.max(record.covered,Number(record.dirty && record.revision === record.checkpointed)),0);
        const atRisk = red || Object.values(tracked).some(record => record.dirty && record.revision !== record.checkpointed);
        footer.style.setProperty('--red',atRisk ? 'max(3px, '+Math.min(red/scale*100,100)+'%)' : '0px');
        footer.style.setProperty('--amber',Math.min(amber/scale*100,100)+'%');
        const message = [atRisk && 'Work still at risk',amber > 0 && 'Work checkpointed on this device',
            !atRisk && !amber && 'No outstanding work',
            DropboxStorage.account() ? (syncing ? 'Checking Dropbox' : 'Dropbox connected') : 'Permanent storage is not configured',
            permanentAt && 'Last permanent save: '+new Date(permanentAt).toLocaleString(),
            checkpointAt && 'Last browser checkpoint: '+new Date(checkpointAt).toLocaleString(),
            !atRisk && amber >= scale && 'You’ve built up a substantial amount of unsaved work. Save when you’re ready.',
            checkpointError,saveError,cloudError].filter(Boolean).join('. ');
        footer.querySelector('[data-persistence-message]').textContent = message;
        footer.querySelector('[data-persistence-error]').textContent = checkpointError || saveError || cloudError || '';
        footer.querySelector('[data-cloud-retry]').hidden = !DropboxStorage.account();
        const list = footer.querySelector('[data-persistence-recovery]');
        const available = ready ? availableRecords ||= records() : [];
        footer.querySelector('[data-persistence-offer]').textContent = available.length ? ' · Recovery available' : '';
        if (!footer.open) return;
        const signature = serial(available.map(({name,at}) => [name,at]));
        if (list.dataset.signature === signature) return;
        list.dataset.signature = signature;
        list.replaceChildren();
        for (const {name,at,activities} of available) {
            const row = document.createElement('p');
            const names = Object.values(activities).map(({activity}) => activity.item?.name || activity.active?.title || 'Draft');
            row.append(names.join(' / ')+' · '+new Date(at).toLocaleString()+' ');
            for (const [label, action] of [['Recover',() => recover(name)],['Discard',() => {
                if (confirm('Discard this browser checkpoint?')) storage.removeItem(name);
                availableRecords = undefined;
                refresh();
            }]]) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'alt';
                button.textContent = label;
                button.onclick = action;
                row.append(button);
            }
            list.append(row);
        }
    }

    function loaded(raw, units = 0) { savedRaw = raw; pending = units; availableRecords = undefined; refresh(); }

    function commit(key, snapshot, activityId, {localOnly = false} = {}) {
        observe();
        const units = localOnly ? 0 : activityId ? tracked[activityId]?.units || 1 : 1;
        try {
            if (localStorage.getItem(key) !== savedRaw) throw Error('This library changed in another tab. Reload before saving.');
            const previous = JSON.parse(savedRaw);
            if (serial(snapshot) === savedRaw) {
                saveError = '';
                if (!localOnly) queueMicrotask(() => sync());
                return previous;
            }
            const retired = activityId ? [...(previous.persistenceRetired || []),activityId].slice(-256) : previous.persistenceRetired || [];
            const next = {...snapshot,persistencePending:(previous.persistencePending || 0)+units,
                persistenceCommitId:localOnly ? previous.persistenceCommitId : crypto.randomUUID(),persistenceRetired:retired};
            const raw = serial(next);
            localStorage.setItem(key,raw);
            loaded(raw,pending+units);
            saveError = '';
            refresh();
            if (!localOnly) queueMicrotask(() => sync());
            return next;
        } catch (error) {
            saveError = 'Save failed. '+error.message;
            refresh();
            throw error;
        }
    }

    function cloudFailure(error) {
        cloudError = error.message || 'Dropbox is unavailable. Your changes are saved in this browser.';
        refresh();
    }

    function sync(interactive = false) {
        if (!ready || !DropboxStorage.account()) return;
        if (syncing) {
            syncAgain = Boolean(syncAgain || interactive);
            return syncing;
        }
        syncing = syncNow(interactive).catch(cloudFailure).finally(() => {
            syncing = null;
            refresh();
            if (syncAgain !== undefined) {
                const nextInteractive = syncAgain;
                syncAgain = undefined;
                sync(nextInteractive);
            }
        });
        refresh();
        return syncing;
    }

    function reviewFirstConnection(plan,local,remote) {
        const dialog = document.createElement('dialog');
        dialog.className = 'dropbox-review';
        dialog.setAttribute('aria-labelledby','dropboxReviewTitle');
        const summary = Object.entries(plan.summary).filter(([,count]) => Object.values(count).some(Boolean));
        dialog.innerHTML = `<form method="dialog">
            <h2 id="dropboxReviewTitle">Review first Dropbox sync</h2>
            <p>Work found on either side will be included. Identical entries appear once.</p>
            <table><thead><tr><th scope="col">Content</th><th scope="col">Device only</th>
                <th scope="col">Dropbox only</th><th scope="col">Identical</th><th scope="col">Conflicts</th></tr></thead>
                <tbody>${summary.map(([kind,count]) => `<tr><th scope="row">${esc(kind)}</th>
                    <td>${count.device}</td><td>${count.dropbox}</td><td>${count.same}</td><td>${count.conflicts}</td></tr>`).join('')}</tbody></table>
            <div data-conflicts></div>
            <p role="alert"></p>
            <div class="row"><button type="submit">Apply and sync</button>
                <button type="button" class="alt" data-cancel>Cancel</button></div>
            <div class="row"><button type="button" class="alt" data-device-backup>Export device copy</button>
                <button type="button" class="alt" data-dropbox-backup>Export Dropbox copy</button></div>
        </form>`;

        const fields = plan.conflicts.map(({label,onDevice,inDropbox}) => {
            const field = document.createElement('fieldset');
            field.innerHTML = `<legend>${esc(label)}</legend><label>Version to keep
                <select required><option value="">Choose a version</option>
                    <option value="device">This device</option><option value="dropbox">Dropbox</option></select></label>`;
            for (const [side,item] of [['This device',onDevice],['Dropbox',inDropbox]]) {
                const details = document.createElement('details');
                const heading = document.createElement('summary');
                heading.textContent = side;
                const values = document.createElement('pre');
                values.textContent = JSON.stringify(item,(key,value) =>
                    typeof value === 'string' && value.startsWith('data:') ? '[Recording]' : value,2);
                details.append(heading,values);
                field.append(details);
            }
            dialog.querySelector('[data-conflicts]').append(field);
            return field.querySelector('select');
        });

        dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
        dialog.querySelector('[data-device-backup]').onclick = () => download('piano-device-backup.json',serial(local),'application/json');
        dialog.querySelector('[data-dropbox-backup]').onclick = () => download('piano-dropbox-backup.json',serial(remote),'application/json');
        return new Promise(resolve => {
            let snapshot;
            dialog.querySelector('form').onsubmit = event => {
                event.preventDefault();
                try {
                    snapshot = plan.resolve(fields.map(field => field.value));
                    dialog.close();
                } catch (error) {
                    dialog.querySelector('[role="alert"]').textContent = error.message;
                }
            };
            dialog.onclose = () => { dialog.remove(); resolve(snapshot); };
            document.body.append(dialog);
            dialog.showModal();
        });
    }

    async function syncNow(interactive) {
        const account = DropboxStorage.account();
        const metaKey = dataKey+':cloud';
        const stored = JSON.parse(storage.getItem(metaKey) || 'null');
        const meta = stored?.account === account ? stored : {};
        const remote = await DropboxStorage.read();
        if (DropboxStorage.account() !== account) return;
        const raw = storage.getItem(dataKey);
        if (raw !== savedRaw) throw Error('The library changed in another tab. Reload to check Dropbox.');
        const local = JSON.parse(raw);
        const atStart = pending;
        const id = local.persistenceCommitId || 'initial-library';
        const units = local.persistencePending || 0;

        function remember(rev, commitId, covered) {
            permanentAt = Date.now();
            storage.setItem(metaKey,JSON.stringify({account,rev,commitId,covered,at:permanentAt}));
        }

        if (remote && (remote.commitId === id && local.persistenceCommitId || meta.commitId === id && remote.rev === meta.rev)) {
            // Also recovers a lost acknowledgement after an upload.
            if (meta.commitId !== id || !meta.at) remember(remote.rev,id,units);
            else permanentAt = meta.at;
            pending = 0;
        } else if (!remote || remote.rev === meta.rev) {
            if (!remote && meta.rev && !interactive) throw Error('The Dropbox library is missing. Check Dropbox to recreate it.');
            if (!remote && meta.rev && !confirm('Recreate the missing Dropbox library from this device?')) return;
            const {persistencePending,persistenceCommitId,persistenceRetired,...snapshot} = local;
            const commitId = local.persistenceCommitId || crypto.randomUUID();
            const rev = await DropboxStorage.write(snapshot,commitId,remote?.rev);
            if (DropboxStorage.account() !== account) return;
            remember(rev,id,units);
            pending = Math.max(0,pending-atStart);
        } else {
            const clean = meta.commitId === id || !local.persistenceCommitId && !local.history.length &&
                ['songs','lessons','plans','rhythms','techniques'].every(kind => !(local.music[kind] || []).some(item => item.id !== 'lh-silence')) &&
                Object.entries(Music.allowances).every(([name,value]) => (local.music.allowances?.[name] ?? value) === value);
            if (!clean && !interactive) throw Error(meta.rev
                ? 'Dropbox and this device contain different saved work. Check Dropbox to review.'
                : 'This device and Dropbox both have saved work. Check Dropbox to review the first sync.');
            if (!clean && !meta.rev) {
                if (Object.keys(read()).length) throw Error('Finish or discard open work before reviewing the first Dropbox sync.');
                const plan = ContentLibrary.reconcileFirstConnection(local,remote.snapshot);
                const snapshot = await reviewFirstConnection(plan,local,remote.snapshot);
                if (!snapshot || DropboxStorage.account() !== account) return;
                const checkLocal = () => {
                    if (storage.getItem(dataKey) !== raw || Object.keys(read()).length) {
                        throw Error('Work on this device changed. Check Dropbox to review again.');
                    }
                };
                checkLocal();
                const mergedId = crypto.randomUUID();
                const rev = await DropboxStorage.write(snapshot,mergedId,remote.rev);
                if (DropboxStorage.account() !== account) return;
                // A save during the upload stays local for a fresh review.
                checkLocal();
                const incoming = {...snapshot,persistenceCommitId:mergedId,persistencePending:0,
                    persistenceRetired:local.persistenceRetired || []};
                loaded(applyRemote(incoming),0);
                remember(rev,mergedId,0);
                cloudError = '';
                return;
            }
            if (!clean) {
                if (Object.values(read()).length) throw Error('Finish or discard open work before resolving this Dropbox conflict.');
                if (confirm('Load the Dropbox library on this device? A copy of this device’s library will be exported first.')) {
                    download('piano-device-backup.json',raw,'application/json');
                } else {
                    if (!confirm('Save this device’s library to Dropbox? A copy of the current Dropbox library will be exported first.')) return;
                    download('piano-dropbox-backup.json',serial(remote.snapshot),'application/json');
                    const {persistencePending,persistenceCommitId,persistenceRetired,...snapshot} = local;
                    const rev = await DropboxStorage.write(snapshot,local.persistenceCommitId || crypto.randomUUID(),remote.rev);
                    if (DropboxStorage.account() !== account) return;
                    remember(rev,id,units);
                    pending = Math.max(0,pending-atStart);
                    cloudError = '';
                    return;
                }
            }
            if (storage.getItem(dataKey) !== raw) throw Error('The library changed while checking Dropbox. Check again.');
            const incoming = {...remote.snapshot,persistenceCommitId:remote.commitId,persistencePending:0,persistenceRetired:local.persistenceRetired || []};
            loaded(applyRemote(incoming),0);
            remember(remote.rev,remote.commitId,0);
        }
        cloudError = '';
    }

    return {setup,observe,checkpoint,reconcile,refresh,loaded,commit,sync,cloudFailure};
})();
