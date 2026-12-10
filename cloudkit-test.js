'use strict';

const el = id => document.getElementById(id);
const status = message => { el('status').textContent = message; };
const settingsKey = 'piano-studio:cloudkit-test';
const recordName = 'piano-practice-studio-sync-test';
let database, current, readyToSave, busy;

function result(response) {
    if (response.hasErrors) throw response.errors[0];
    return response.records[0];
}

function showRecord() {
    el('record').textContent = current ? 'Saved in iCloud: '+current.fields.note.value : 'No note saved yet.';
}

function operation(run) {
    return async () => {
        if (busy || !database) return;
        busy = true;
        el('save').disabled = el('read').disabled = true;
        try { await run(); }
        catch (error) {
            status('CloudKit request failed. Read from iCloud before trying another save.'+
                (error.message ? ' '+error.message : ''));
        } finally {
            busy = false;
            el('read').disabled = false;
            el('save').disabled = !readyToSave;
        }
    };
}

const read = operation(async () => {
    readyToSave = false;
    const response = await database.fetchRecords([recordName]);
    const error = response.errors?.[0];
    if (response.hasErrors && [error?.ckErrorCode,error?.serverErrorCode].some(code => code === 'NOT_FOUND')) {
        current = undefined;
    } else {
        current = result(response);
    }
    showRecord();
    readyToSave = true;
    status('Connected to your private iCloud database.');
});

el('read').onclick = read;
el('save').onclick = operation(async () => {
    if (!readyToSave) return;
    readyToSave = false;
    const record = {recordName,recordType:'PianoSyncTest',
        fields:{note:{value:el('note').value}}};
    if (current) record.recordChangeTag = current.recordChangeTag;
    current = result(await database.saveRecords([record]));
    readyToSave = true;
    showRecord();
    status('iCloud confirmed the save.');
});

async function connect(settings) {
    status('Connecting to iCloud…');
    const script = document.createElement('script');
    script.src = 'https://cdn.apple-cloudkit.com/ck/2/cloudkit.js';
    await new Promise((resolve,reject) => {
        window.addEventListener('cloudkitloaded',resolve,{once:true});
        script.onerror = () => reject(Error('Apple’s CloudKit script could not load.'));
        document.head.append(script);
    });
    CloudKit.configure({containers:[{containerIdentifier:settings.container,environment:'development',
        apiTokenAuth:{apiToken:settings.token,persist:true}}]});
    const container = CloudKit.getDefaultContainer();
    const connected = () => {
        database = container.privateCloudDatabase;
        el('test').hidden = false;
        read();
    };
    const identity = await container.setUpAuth();
    if (identity) connected();
    else status('Sign in with your Apple Account to continue.');
    container.whenUserSignsIn().then(connected).catch(() => status('Apple sign-in did not complete.'));
    container.whenUserSignsOut().then(() => location.reload()).catch(() => {});
}

function start() {
    const settings = JSON.parse(localStorage.getItem(settingsKey) || 'null');
    if (!settings || new URLSearchParams(location.search).has('setup')) {
        el('setup').hidden = false;
        el('container').value = settings?.container || '';
        status('Enter the development container and web API token to activate this test.');
        el('setup').onsubmit = event => {
            event.preventDefault();
            localStorage.setItem(settingsKey, JSON.stringify({
                container:el('container').value.trim(),token:el('token').value.trim()
            }));
            location.replace(location.pathname);
        };
        return;
    }
    el('configure').hidden = false;
    connect(settings).catch(error => status('Could not connect to iCloud. '+error.message));
}

start();
