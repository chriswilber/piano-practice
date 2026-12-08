'use strict';

// Dropbox App Folder storage. The browser is a public OAuth client.
const DropboxStorage = (() => {
    const path = '/piano-practice-studio.json';
    const configKey = 'piano-studio:dropbox';
    const flowKey = configKey + ':authorization';
    let access, expiry = 0, refreshing;
    const config = () => JSON.parse(localStorage.getItem(configKey) || 'null');
    const encode = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    const nonce = () => encode(crypto.getRandomValues(new Uint8Array(32)));
    const redirect = () => new URL('./',location.href).href;

    async function connect(clientId) {
        const verifier = nonce(), state = nonce();
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
        sessionStorage.setItem(flowKey,JSON.stringify({clientId,verifier,state,at:Date.now()}));
        const query = new URLSearchParams({client_id:clientId,response_type:'code',state,
            redirect_uri:redirect(),code_challenge:encode(digest),code_challenge_method:'S256',
            token_access_type:'offline',scope:'files.content.read files.content.write'});
        location.assign('https://www.dropbox.com/oauth2/authorize?'+query);
    }

    async function exchange(values) {
        const response = await fetch('https://api.dropboxapi.com/oauth2/token',{
            method:'POST',body:new URLSearchParams(values),signal:AbortSignal.timeout(30_000)
        });
        if (!response.ok) throw Error('Dropbox sign-in expired or failed. Reconnect in Settings.');
        const token = await response.json();
        access = token.access_token;
        expiry = Date.now()+token.expires_in*1000;
        return token;
    }

    async function completeConnection() {
        const url = new URL(location.href);
        if (!url.searchParams.has('code') && !url.searchParams.has('error')) return;
        const attempt = JSON.parse(sessionStorage.getItem(flowKey) || 'null');
        sessionStorage.removeItem(flowKey);
        const {searchParams} = url;
        const code = searchParams.get('code'), state = searchParams.get('state');
        for (const name of ['code','state','error','error_description']) searchParams.delete(name);
        history.replaceState(history.state,'',url);
        if (!code || !attempt || attempt.state !== state || Date.now()-attempt.at > 600_000) {
            throw Error('Dropbox sign-in did not complete. Reconnect in Settings.');
        }
        const token = await exchange({grant_type:'authorization_code',code,client_id:attempt.clientId,
            code_verifier:attempt.verifier,redirect_uri:redirect()});
        if (!token.refresh_token || !token.account_id) throw Error('Dropbox did not grant offline access.');
        localStorage.setItem(configKey,JSON.stringify({clientId:attempt.clientId,accountId:token.account_id,refresh:token.refresh_token}));
    }

    async function token() {
        const settings = config();
        if (!settings) throw Error('Permanent storage is not configured.');
        if (access && expiry > Date.now()+60_000) return access;
        refreshing ||= exchange({grant_type:'refresh_token',client_id:settings.clientId,
            refresh_token:settings.refresh}).finally(() => { refreshing = undefined; });
        return (await refreshing).access_token;
    }

    async function call(route, args, body) {
        const response = await fetch('https://content.dropboxapi.com/2/files/'+route,{
            method:'POST',
            headers:{Authorization:'Bearer '+await token(),'Dropbox-API-Arg':JSON.stringify(args),
                ...(body === undefined ? {} : {'Content-Type':'application/octet-stream'})},
            body,signal:AbortSignal.timeout(60_000)
        });
        if (response.ok) return response;
        const error = await response.json().catch(() => ({}));
        const tag = error.error?.path?.['.tag'];
        if (route === 'download' && response.status === 409 && tag === 'not_found') return null;
        if (response.status === 409) throw Error('Dropbox has a different library revision. Check for changes before saving again.');
        if (response.status === 401) { expiry = 0; throw Error('Dropbox authorization failed. Reconnect in Settings.'); }
        throw Error('Dropbox request failed ('+response.status+'). Retry when connected.');
    }

    async function read() {
        const response = await call('download',{path});
        if (!response) return null;
        const rev = JSON.parse(response.headers.get('Dropbox-API-Result') || 'null')?.rev;
        const payload = await response.json();
        if (!rev || payload.format !== 1 || !payload.commitId || !payload.snapshot) {
            throw Error('The Dropbox library is invalid or uses a different format.');
        }
        return {rev,...payload};
    }

    async function write(snapshot,commitId,rev) {
        const response = await call('upload',{path,mode:rev ? {'.tag':'update',update:rev} : {'.tag':'add'},
            autorename:false,strict_conflict:true},JSON.stringify({format:1,commitId,snapshot}));
        const receipt = await response.json();
        if (!receipt.rev) throw Error('Dropbox did not acknowledge the library revision.');
        return receipt.rev;
    }

    function disconnect() {
        access = undefined;
        expiry = 0;
        localStorage.removeItem(configKey);
    }

    return {connect,completeConnection,read,write,disconnect,account:() => {
        const settings = config();
        return settings ? settings.clientId+':'+settings.accountId : '';
    }};
})();
