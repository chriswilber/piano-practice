'use strict';

const ContentLibrary = (() => {
    const M = Music;
    const kinds = ['rhythms','songs','lessons','plans','techniques'];
    const schemaVersion = 6;
    const silence = {id:'lh-silence',name:'No accompaniment',hand:'LH',metre:'',unit:'',
        notation:'.',bars:1,accents:[],sizes:[],description:'',archived:false};
    const emptyState = () => ({version:M.version,rhythms:[M.copy(silence)],songs:[],lessons:[],plans:[],techniques:[],allowances:{...M.allowances}});

    function same(a,b) {
        if (a === b) return true;
        if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
        const keys = Object.keys(a);
        return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b,key) && same(a[key],b[key]));
    }

    function sectionList(lesson) {
        return (Array.isArray(lesson?.variations) ? lesson.variations : []).flatMap(variation =>
            Array.isArray(variation?.sections) ? variation.sections.filter(Boolean) : []);
    }

    function removeSectionRhythms(lesson) {
        for (const section of sectionList(lesson)) {
            delete section.lh;
            delete section.rh;
        }
    }

    function currentLesson(lesson) {
        const hasLegacyPhrases = (owner,field) => Object.hasOwn(owner,field);
        if (!sectionList(lesson).some(section => Object.hasOwn(section,'lh') || Object.hasOwn(section,'rh') ||
            hasLegacyPhrases(section,'fills') || (Array.isArray(section.events) && section.events.some(event => event && hasLegacyPhrases(event,'figures'))))) return lesson;
        const copy = M.copy(lesson);
        removeSectionRhythms(copy);
        for (const section of sectionList(copy)) {
            const convert = (owner,field) => {
                if (!hasLegacyPhrases(owner,field)) return;
                M.need(Array.isArray(owner[field]) && (owner.customPhrases === undefined || Array.isArray(owner.customPhrases)),
                    'Invalid custom phrase data.');
                owner.customPhrases = [...(owner.customPhrases || []),...owner[field]];
                delete owner[field];
                if (!owner.customPhrases.length) delete owner.customPhrases;
            };
            convert(section,'fills');
            if (Array.isArray(section.events)) for (const event of section.events) if (event) convert(event,'figures');
        }
        return copy;
    }

    function splitSong(lesson,id) {
        const source = currentLesson(lesson);
        const song = {id,name:source.name,type:'song',archived:Boolean(source.archived)};
        for (const field of ['description','reference','category',...M.songMusicFields])
            if (Object.hasOwn(source,field)) song[field] = source[field];
        return {song,lesson:M.lessonWithoutSongMusic({...source,type:'song',songId:id})};
    }

    function currentResources(source) {
        const existing = source.songs ?? [];
        M.need(Array.isArray(existing),'Invalid songs list.');
        const songs = existing.map(currentLesson);
        const taken = new Set(songs.map(song => song.id));
        let changed = source.songs == null || songs.some((song,i) => song !== existing[i]);
        const lessons = source.lessons.map(original => {
            const lesson = currentLesson(original);
            changed ||= lesson !== original;
            if (lesson?.type !== 'song' || lesson.songId || !lesson.variations?.length) return lesson;
            const id = availableSongId('song-from-lesson:'+lesson.id,taken);
            const split = splitSong(lesson,id);
            taken.add(id);
            songs.push(split.song);
            changed = true;
            return split.lesson;
        });
        return changed ? {...source,songs,lessons} : source;
    }

    function availableSongId(base,taken) {
        let id = base;
        for (let suffix = 2; taken.has(id); suffix++) id = base+'-'+suffix;
        return id;
    }

    function inspect(bundle,state) {
        M.need(bundle?.format === 'piano-studio-content' && bundle.version === M.version,
            'Choose a Piano Practice Studio v4 content file. Convert older lesson packages before importing.');
        M.need(Array.isArray(bundle.lessons),'Missing lessons list.');
        bundle = currentResources(bundle);
        return Object.fromEntries(kinds.map(kind => {
            const items = kind === 'techniques' ? bundle[kind] ?? [] : bundle[kind];
            M.need(Array.isArray(items), 'Missing ' + kind + ' list.');
            const ids = new Set();
            return [kind,items.map(source => {
                const item = kind === 'lessons' ? currentLesson(source) : source;
                M.need(item && typeof item.id === 'string' && item.id.trim() && !ids.has(item.id),
                    'Invalid or duplicate ID in ' + kind + '.');
                ids.add(item.id);
                const existing = M.get(state[kind] || [],item.id);
                const status = !existing ? 'add' :
                    (kind === 'rhythms' && item.id === 'lh-silence') || same(item,existing) ? 'same' : 'different';
                return {item,status};
            })];
        }));
    }

    function merge(state,groups,replace = false) {
        const next = M.copy(state);
        next.techniques ??= [];
        next.songs ??= [];
        next.version = M.version;
        for (const kind of kinds) for (const {item,status} of groups[kind]) {
            if (status === 'add') next[kind].push(M.copy(item));
            if (status === 'different' && replace) next[kind][next[kind].findIndex(entry => entry.id === item.id)] = M.copy(item);
        }
        M.validateState(next);
        return next;
    }

    function upgradeState(state) {
        M.need([1,2,3,M.version].includes(state?.version),'Unsupported lesson data version.');
        const copy = M.copy(state);
        return currentResources({...copy,techniques:copy.techniques ?? [],version:M.version});
    }

    function validBackup(backup) {
        const sections = items => Array.isArray(items) && items.every(item =>
            item && typeof item === 'object' && Number.isFinite(item.duration) && item.duration >= 0);
        const plan = item => item && sections(item.sections) && item.sections.length > 0;
        const recording = value => typeof value === 'string' &&
            /^data:(?:audio\/|video\/(?:webm|mp4)[;,]|application\/octet-stream[;,])/i.test(value);
        const recordings = (items,check) => items === undefined || (Array.isArray(items) && items.every(check));
        if (!backup || !Array.isArray(backup.history) || !backup.history.every(session =>
            plan(session) && Array.isArray(session.notes) && Array.isArray(session.ratings) &&
            recordings(session.audio,recording) && recordings(session.sectionAudio,value => value === null || recording(value)))) return false;
        if ([5,schemaVersion].includes(backup.schemaVersion)) return Boolean(backup.music);
        return [undefined,2,3,4].includes(backup.schemaVersion) &&
            sections(backup.library) && Array.isArray(backup.plans) && backup.plans.every(plan);
    }

    function written(exercise,id,category) {
        const result = {id,name:exercise.title,type:'unstructured',category,
            instructions:exercise.exercise || '',considerations:exercise.variations || '',minutes:exercise.duration,
            reference:'',archived:false,variations:[]};
        result.stages = [{...M.stageDefaults(result),id:'default',minutes:result.minutes,retries:0}];
        return result;
    }

    function sourceInstructions(exercise) {
        const text = exercise.exercise || '';
        return exercise.id === 'e5' ? text
            .replace('Select a broken chord pattern from the dropdown.','Select a right-hand rhythm in Playback and practice settings.')
            .replace('Choose a progression in Listen & practise','Choose a voicing variation in Playback and practice settings') : text;
    }

    function matching(lesson,exercise) {
        return lesson && lesson.name === exercise.title &&
            [exercise.exercise || '',sourceInstructions(exercise)].includes(lesson.instructions || '') &&
            (lesson.considerations || '') === (exercise.variations || '');
    }

    function migrate(snapshot) {
        M.need(validBackup(snapshot),'Choose a full Piano Practice Studio JSON backup.');
        if ([5,schemaVersion].includes(snapshot.schemaVersion)) {
            const music = snapshot.music;
            M.need([1,2,3,M.version].includes(music?.version) &&
                kinds.every(kind => ['techniques','songs'].includes(kind) && music[kind] === undefined || Array.isArray(music[kind])),
                'Unsupported musical library in backup.');
            // Historical sessions carry their own snapshots, independently of the current content contract.
            if (music.version === M.version) M.validateState(music);
            const updated = currentResources(music);
            if (music.version === M.version && updated !== music) M.validateState(updated);
            if (snapshot.schemaVersion === schemaVersion && !Object.hasOwn(snapshot,'suppliedSeen') &&
                music.techniques !== undefined && updated === music) return snapshot;
            const {suppliedSeen,...saved} = snapshot;
            return {...saved,schemaVersion,music:{...updated,techniques:updated.techniques ?? []}};
        }
        const music = snapshot.music === undefined ? emptyState() : upgradeState(snapshot.music);
        if (!M.get(music.rhythms,silence.id)) music.rhythms.push(M.copy(silence));
        const sourceById = new Map();
        function availableId(items,base) {
            let id = base;
            for (let suffix = 2; M.get(items,id); suffix++) id = base + '-' + suffix;
            return id;
        }
        for (const [index,exercise] of snapshot.library.entries()) {
            const original = String(exercise.id ?? 'unnamed-' + (index+1));
            const base = 'legacy-' + original;
            const old = M.get(music.lessons,base);
            if (matching(old,exercise) && old.minutes === exercise.duration) {
                sourceById.set(original,base);
            } else {
                const prefix = old ? base + '-exercise' : base;
                const id = availableId(music.lessons,prefix);
                music.lessons.push(written(exercise,id,'Migrated exercises'));
                sourceById.set(original,id);
            }
        }
        let currentPlanId = '';
        for (const [index,old] of snapshot.plans.entries()) {
            const id = availableId(music.plans,'legacy-plan-' + (old.id ?? index+1));
            const activities = old.sections.map((section,i) => {
                const base = sourceById.get(String(section.id)) || 'legacy-' + section.id;
                let lesson = M.get(music.lessons,base);
                if (!matching(lesson,section)) {
                    lesson = written(section,availableId(music.lessons,id + '-section-' + (i+1)), 'Migrated weekly plan');
                    music.lessons.push(lesson);
                }
                const stage = {...M.copy(lesson.stages[0]),id:'default',name:section.title,
                    completion:'time',minutes:section.duration,retries:0,partial:0};
                // Old weekly plans timed the pianist independently of the demo cycle.
                if (lesson.type !== 'unstructured') stage.exactTime = true;
                return {id:'activity-' + (i+1),name:section.title,lesson:lesson.id,stages:[stage]};
            });
            music.plans.push({id,name:old.title,week:old.week || '',target:0,
                description:old.description || '',instructions:old.instructions || '',activities});
            currentPlanId = id;
        }
        M.validateState(music);
        return {schemaVersion,music,history:snapshot.history,currentPlanId};
    }

    function prepare(snapshot) {
        return snapshot ? migrate(snapshot) : {schemaVersion,history:[],currentPlanId:'',music:emptyState()};
    }

    function reconcileFirstConnection(deviceBackup,dropboxBackup) {
        const device = prepare(deviceBackup);
        const dropbox = prepare(dropboxBackup);
        const deviceMusic = upgradeState(device.music);
        const dropboxMusic = upgradeState(dropbox.music);
        const conflicts = [];
        const summary = {};
        const choices = new Map();

        function choose(label,onDevice,inDropbox) {
            const index = conflicts.length;
            conflicts.push({label,onDevice,inDropbox});
            return () => {
                M.need(choices.has(index),'Choose a version for '+label+'.');
                return choices.get(index) === 'device' ? onDevice : inDropbox;
            };
        }

        function combine(kind,deviceItems,dropboxItems) {
            const identities = items => {
                const ids = new Map();
                for (const item of items) {
                    if (!item.id) continue;
                    M.need(!ids.has(item.id),'Duplicate ID in '+kind+'. Export both libraries before proceeding.');
                    ids.set(item.id,item);
                }
                return ids;
            };
            const deviceIds = identities(deviceItems);
            const dropboxIds = identities(dropboxItems);
            const count = summary[kind] = {device:0,dropbox:0,same:0,conflicts:0};
            const entries = dropboxItems.map(item => {
                const other = item.id ? deviceIds.get(item.id) : deviceItems.find(entry => !entry.id && same(entry,item));
                if (!other) { count.dropbox++; return () => item; }
                if (same(other,item)) { count.same++; return () => item; }
                count.conflicts++;
                return choose(kind+' · '+(item.name || item.title || item.id),other,item);
            });
            for (const item of deviceItems) {
                if (item.id ? dropboxIds.has(item.id) : dropboxItems.some(entry => !entry.id && same(entry,item))) continue;
                count.device++;
                entries.push(() => item);
            }
            return () => entries.map(entry => entry());
        }

        const library = Object.fromEntries(kinds.map(kind =>
            [kind,combine(kind,deviceMusic[kind],dropboxMusic[kind])]));
        const history = combine('practice sessions',device.history,dropbox.history);
        const allowances = Object.entries(M.allowances).map(([name,defaultValue]) => {
            const a = deviceMusic.allowances?.[name] ?? defaultValue;
            const b = dropboxMusic.allowances?.[name] ?? defaultValue;
            const value = a === b || b === defaultValue ? () => a : a === defaultValue ? () => b :
                choose('Learning allowances · '+name,a,b);
            return [name,value];
        });

        function resolve(selections) {
            choices.clear();
            selections.forEach((side,index) => {
                if (side === 'device' || side === 'dropbox') choices.set(index,side);
            });
            const music = {...dropboxMusic, ...Object.fromEntries(kinds.map(kind => [kind,library[kind]()]))};
            music.allowances = Object.fromEntries(allowances.map(([name,value]) => [name,value()]));
            const currentPlanId = [device.currentPlanId,dropbox.currentPlanId]
                .find(id => M.get(music.plans,id)) || '';
            // History views display newest entries first by reversing storage order.
            const sessions = history().sort((a,b) =>
                (a.started || Date.parse(a.date) || 0)-(b.started || Date.parse(b.date) || 0));
            M.validateState(music);
            return {schemaVersion,music,history:sessions,currentPlanId};
        }

        return {summary,conflicts,resolve};
    }

    return {same,currentLesson,splitSong,currentResources,inspect,merge,prepare,reconcileFirstConnection,removeSectionRhythms};
})();
