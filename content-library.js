'use strict';

const ContentLibrary = (() => {
    const M = Music;
    const kinds = ['rhythms','lessons','plans'];
    const schemaVersion = 5;
    const emptyState = () => ({version:M.version,rhythms:[],lessons:[],plans:[],allowances:{...M.allowances}});

    function same(a,b) {
        if (a === b) return true;
        if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
        const keys = Object.keys(a);
        return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b,key) && same(a[key],b[key]));
    }

    function inspect(bundle,state) {
        M.need(bundle?.format === 'piano-studio-content' && [1,2,M.version].includes(bundle.version),
            'Choose a supported Piano Practice Studio content file.');
        return Object.fromEntries(kinds.map(kind => {
            M.need(Array.isArray(bundle[kind]), 'Missing ' + kind + ' list.');
            const ids = new Set();
            return [kind,bundle[kind].map(item => {
                M.need(item && typeof item.id === 'string' && item.id.trim() && !ids.has(item.id),
                    'Invalid or duplicate ID in ' + kind + '.');
                ids.add(item.id);
                const existing = M.get(state[kind],item.id);
                const status = !existing ? 'add' :
                    (kind === 'rhythms' && item.id === 'lh-silence') || same(item,existing) ? 'same' : 'different';
                return {item,status};
            })];
        }));
    }

    function merge(state,groups,replace = false) {
        const next = M.copy(state);
        for (const kind of kinds) for (const {item,status} of groups[kind]) {
            if (status === 'add') next[kind].push(M.copy(item));
            if (status === 'different' && replace) next[kind][next[kind].findIndex(entry => entry.id === item.id)] = M.copy(item);
        }
        M.validateState(next);
        return next;
    }

    function upgradeState(state) {
        M.need([1,2,M.version].includes(state?.version),'Unsupported lesson data version.');
        return {...M.copy(state),version:M.version};
    }

    async function suppliedContent() {
        async function read(url) {
            const response = await fetch(url,{cache:'no-cache'});
            if (!response.ok) throw Error('The supplied content could not be loaded.');
            return response.json();
        }
        const directory = new URL('./content/',location.href);
        const manifest = await read(new URL('manifest.json',directory));
        M.need(Array.isArray(manifest?.bundles) && manifest.bundles.length &&
            manifest.bundles.every(path => typeof path === 'string' && /^(?:[a-z0-9-]+\/)*[a-z0-9-]+\.json$/i.test(path)),
            'The supplied content manifest is invalid.');
        const files = await Promise.all(manifest.bundles.map(path => read(new URL(path,directory))));
        const bundle = {format:'piano-studio-content',version:M.version,rhythms:[],lessons:[],plans:[]};
        const empty = emptyState();
        for (const file of files) {
            const groups = inspect(file,empty);
            for (const kind of kinds) bundle[kind].push(...groups[kind].map(entry => entry.item));
        }
        merge(empty,inspect(bundle,empty));
        return bundle;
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
        if (backup.schemaVersion === schemaVersion) return Boolean(backup.music) && kinds.every(kind =>
            Array.isArray(backup.suppliedSeen?.[kind]) && backup.suppliedSeen[kind].every(id => typeof id === 'string'));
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

    function untouchedMirror(lesson) {
        return lesson?.type === 'unstructured' && lesson.category === 'Existing exercises' && !lesson.archived &&
            !lesson.reference && !lesson.preamble && !lesson.success && !lesson.variations?.length &&
            lesson.stages?.length === 1 && same({...lesson.stages[0],id:''},M.stageDefaults(lesson));
    }

    function migrate(snapshot,bundle) {
        M.need(validBackup(snapshot),'Choose a full Piano Practice Studio JSON backup.');
        if (snapshot.schemaVersion === schemaVersion) {
            M.validateState(snapshot.music);
            return snapshot;
        }
        M.need(bundle,'Reconnect to load the supplied content before migrating your library.');
        const music = snapshot.music === undefined ? emptyState() : upgradeState(snapshot.music);
        const seen = Object.fromEntries(kinds.map(kind => [kind,[]]));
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
            const supplied = M.get(bundle.lessons,base);
            const isOriginal = matching(supplied,exercise) && supplied.minutes === exercise.duration;
            if (isOriginal && (!old || (matching(old,exercise) && old.minutes === exercise.duration && untouchedMirror(old)))) {
                if (old) {
                    music.lessons[music.lessons.indexOf(old)] = M.copy(supplied);
                    if (supplied.type !== 'unstructured') for (const plan of music.plans) for (const activity of plan.activities) {
                        if (activity.lesson !== base) continue;
                        for (const stage of activity.stages) Object.assign(stage,{
                            variation:supplied.stages[0].variation,key:supplied.key,rh:'',lh:'',section:'',
                            mode:'authored',tempo:supplied.tempo,count:supplied.count,exactTime:true
                        });
                    }
                }
                sourceById.set(original,base);
            } else if (matching(old,exercise) && old.minutes === exercise.duration) {
                sourceById.set(original,base);
            } else {
                const prefix = old || supplied ? base + '-exercise' : base;
                const id = availableId(music.lessons,prefix);
                music.lessons.push(written(exercise,id,'Migrated exercises'));
                sourceById.set(original,id);
            }
        }
        const starter = M.get(bundle.plans,'plan-original-week');
        let currentPlanId = '';
        for (const [index,old] of snapshot.plans.entries()) {
            const id = availableId(music.plans,'legacy-plan-' + (old.id ?? index+1));
            const starterIds = starter?.activities.map(activity => activity.lesson);
            if (old.title === starter?.name && old.sections.length === starterIds.length &&
                old.sections.every((section,i) => 'legacy-' + section.id === starterIds[i])) seen.plans.push(starter.id);
            const activities = old.sections.map((section,i) => {
                const base = sourceById.get(String(section.id)) || 'legacy-' + section.id;
                let lesson = M.get(music.lessons,base) || M.get(bundle.lessons,base);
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
        return withSupplied({schemaVersion,music,history:snapshot.history,currentPlanId,suppliedSeen:seen},bundle);
    }

    function withSupplied(snapshot,bundle) {
        if (!bundle) return snapshot;
        const groups = inspect(bundle,snapshot.music);
        const seen = {};
        for (const kind of kinds) {
            const previous = new Set(snapshot.suppliedSeen[kind]);
            groups[kind] = groups[kind].filter(entry => !previous.has(entry.item.id));
            seen[kind] = [...previous,...groups[kind].map(entry => entry.item.id)];
        }
        if (!kinds.some(kind => groups[kind].length)) return snapshot;
        return {...snapshot,music:merge(snapshot.music,groups),suppliedSeen:seen};
    }

    function prepare(snapshot,bundle) {
        if (!snapshot) {
            M.need(bundle,'Reconnect to load the supplied content.');
            const fresh = withSupplied({schemaVersion,history:[],currentPlanId:'',music:emptyState(),
                suppliedSeen:Object.fromEntries(kinds.map(kind => [kind,[]]))},bundle);
            return fresh;
        }
        return withSupplied(migrate(snapshot,bundle),bundle);
    }

    return {schemaVersion,kinds,inspect,merge,prepare,suppliedContent};
})();
