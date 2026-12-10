// Run with the app served on localhost:8766 and Playwright Chromium installed.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function run() {
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
    try {
        const page = await browser.newPage({serviceWorkers:'block',acceptDownloads:true});
        const errors = [];
        page.on('pageerror',error => errors.push(error.message));
        page.on('dialog',dialog => dialog.accept());
        const url = process.env.BUILDER_TEST_URL || 'http://localhost:8766';
        await page.goto(url);
        await page.getByRole('button',{name:/Lesson library/}).click();
        await page.getByRole('button',{name:'+ New lesson',exact:true}).click();
        const name = page.locator('#studioFields [data-field="name"]').first();
        await name.fill('Recovered unfinished lesson');
        const footer = page.locator('#persistenceStatus');
        const status = footer.locator('[data-persistence-message]');
        await status.waitFor({state:'attached'});
        assert.match(await status.textContent(),/Work still at risk/);
        await footer.locator('summary').click();
        await page.evaluate(() => {
            const put = Storage.prototype.setItem;
            Storage.prototype.setItem = function(name,value) {
                if (name.includes(':recovery:')) throw Error('test quota');
                return put.call(this,name,value);
            };
            window.restoreStorage = () => { Storage.prototype.setItem = put; };
        });
        await footer.getByRole('button',{name:'Checkpoint now'}).click();
        assert.match(await status.textContent(),/Browser checkpoint failed/);
        assert.match(await status.textContent(),/Work still at risk/);
        await page.evaluate(() => window.restoreStorage());
        await footer.getByRole('button',{name:'Checkpoint now'}).click();
        assert.doesNotMatch(await status.textContent(),/Work still at risk/);
        await page.reload();
        await page.getByText('Recovery available').waitFor();
        await footer.locator('summary').click();
        await footer.getByRole('button',{name:'Recover',exact:true}).click();
        assert.equal(await name.inputValue(),'Recovered unfinished lesson');
        await page.getByRole('button',{name:'Cancel',exact:true}).click();
        await page.reload();
        assert.equal(await footer.locator('[data-persistence-offer]').textContent(),'');

        await page.getByRole('button',{name:/Lesson library/}).click();
        await page.getByRole('button',{name:'+ New lesson',exact:true}).click();
        await name.fill('Practice');
        const save = page.getByRole('button',{name:'Save',exact:true});
        await save.click();
        assert.equal(await name.inputValue(),'Practice');
        assert.doesNotMatch(await status.textContent(),/Work still at risk/);
        await name.fill('Practice recovery');
        await save.click();
        assert.equal(await name.inputValue(),'Practice recovery');
        await name.fill('Discard this name');
        await page.getByRole('button',{name:'Cancel',exact:true}).click();
        await page.getByText('Practice recovery',{exact:true}).waitFor();
        assert.equal(await page.getByText('Discard this name',{exact:true}).count(),0);
        await page.getByRole('button',{name:'Practise',exact:true}).click();
        await page.locator('#sectionNotes').fill('Use both hands');
        await page.locator('#sectionRating').selectOption('Developing');
        await footer.locator('summary').click();
        await footer.getByRole('button',{name:'Checkpoint now'}).click();
        await page.reload();
        await footer.locator('summary').click();
        await footer.getByRole('button',{name:'Recover',exact:true}).click();
        assert.equal(await page.locator('#sectionNotes').inputValue(),'Use both hands');
        assert.equal(await page.locator('#sectionRating').inputValue(),'Developing');
        await page.getByRole('button',{name:'End session',exact:true}).click();
        await page.getByRole('button',{name:'Discard session',exact:true}).click();

        const first = await page.evaluate(async () => {
            DropboxStorage.account = () => 'first-connection';
            const lesson = structuredClone(data.music.lessons[0]);
            lesson.name = 'Laptop lesson edit';
            const snapshot = {...ContentLibrary.prepare(null),music:{...data.music,lessons:[lesson]}};
            window.firstConnection = {
                remote:{snapshot,commitId:'laptop',rev:'before'},
                writes:0
            };
            DropboxStorage.read = async () => structuredClone(window.firstConnection.remote);
            DropboxStorage.write = async (snapshot,commitId,expectedRevision) => {
                if (expectedRevision !== window.firstConnection.remote.rev) throw Error('Wrong Dropbox revision');
                window.firstConnection.writes++;
                window.firstConnection.remote = {snapshot,commitId,rev:'after'};
                return 'after';
            };
            commitData({...data,history:[{id:'ipad',title:'iPad session',sections:[{duration:1}],
                notes:['Practise again'],ratings:[],sectionAudio:['data:audio/wav;base64,UklGRg==']}]});
            await Persistence.sync();
            return window.firstConnection.writes;
        });
        assert.equal(first,0);
        const beginReview = () => page.evaluate(() => { Persistence.sync(true); });
        await beginReview();
        const review = page.getByRole('dialog',{name:'Review first Dropbox sync'});
        await review.getByRole('button',{name:'Cancel',exact:true}).click();
        await review.waitFor({state:'detached'});
        assert.equal(await page.evaluate(() => window.firstConnection.writes),0);
        await beginReview();
        await review.getByRole('combobox',{name:'Version to keep'}).selectOption('dropbox');
        await page.evaluate(() => { window.firstConnection.remote.rev = 'changed-during-review'; });
        await review.getByRole('button',{name:'Apply and sync'}).click();
        await page.waitForFunction(() => document.querySelector('[data-persistence-message]').textContent.includes('Wrong Dropbox revision'));
        assert.equal(await page.evaluate(() => window.firstConnection.writes),0);
        assert.equal(await page.evaluate(() => data.music.lessons[0].name),'Practice recovery');

        await beginReview();
        await review.getByRole('combobox',{name:'Version to keep'}).selectOption('dropbox');
        await review.getByRole('button',{name:'Apply and sync'}).click();
        await page.waitForFunction(() => data.music.lessons[0].name === 'Laptop lesson edit');
        const reconciled = await page.evaluate(() => ({
            local:data.history[0].sectionAudio[0],
            remote:window.firstConnection.remote.snapshot.history[0].sectionAudio[0],
            writes:window.firstConnection.writes
        }));
        assert.deepEqual(reconciled,{local:'data:audio/wav;base64,UklGRg==',remote:'data:audio/wav;base64,UklGRg==',writes:1});

        // Mock the provider boundary. First save creates the remote file,
        // subsequent writes must use the observed revision.
        const sync = await page.evaluate(async () => {
            let remote, revision = 0;
            DropboxStorage.account = () => 'mock-account';
            DropboxStorage.read = async () => remote;
            DropboxStorage.write = async (snapshot,commitId,rev) => {
                if (rev !== remote?.rev) throw Error('wrong revision');
                remote = {snapshot,commitId,rev:String(++revision)};
                return remote.rev;
            };
            commitData({...data,history:[{title:'One'}]});
            await Persistence.sync();
            commitData({...data,history:[...data.history,{title:'Two'}]});
            await Persistence.sync();
            const saved = remote.snapshot.history.map(row => row.title);
            remote = {...remote,rev:'external',commitId:'external',snapshot:{...remote.snapshot,history:[]}};
            commitData({...data,history:[...data.history,{title:'Three'}]});
            await Persistence.sync();
            return {saved,remote:remote.rev,local:data.history.map(row => row.title)};
        });
        assert.deepEqual(sync,{saved:['One','Two'],remote:'external',local:['One','Two','Three']});
        assert.match(await status.textContent(),/different saved work/);
        assert.deepEqual(errors,[]);
        console.log('Persistence browser checks passed');
    } finally {
        await browser.close();
    }
}
run().catch(error => {console.error(error);process.exitCode = 1;});
