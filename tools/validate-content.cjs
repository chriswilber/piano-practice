const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const ctx=vm.createContext({});
for(const file of ['music.js','content-library.js']) vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
const C=vm.runInContext('ContentLibrary',ctx);
try {
 if(!process.argv[2]) throw Error('Usage: node tools/validate-content.cjs content.json [backup.json]');
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
 const state=C.prepare(process.argv[3]?read(process.argv[3]):null).music;
 const bundle=read(process.argv[2]);
 C.merge(state,C.inspect(bundle,state),true);
 console.log(JSON.stringify({valid:true,errors:[]},null,2));
} catch(e) {
 console.log(JSON.stringify({valid:false,pathBasis:'merged candidate library',errors:e.report||[{path:'$',code:'IMPORT_VALIDATION',message:e.message}]},null,2));
 process.exitCode=1;
}
