const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=vm.runInNewContext(fs.readFileSync('music.js','utf8')+'\nMusic');
const t={id:'sus2',name:'Sus2 fill',lesson:'example',hand:'RH',ticks:96,category:'Fill',description:'',instructions:'',purpose:'',qualities:[''],inversions:[0],notes:[{offset:0,ticks:96,interval:2},{offset:0,ticks:24,interval:-3},{offset:24,ticks:24,interval:-1},{offset:48,ticks:24,interval:-3},{offset:72,ticks:24,interval:-5}]};
const e={chord:{root:'C',quality:''},inversion:0,ticks:384,techniques:[{id:'a',technique:t.id,hand:'RH',offset:288,ticks:96}]};
for(const [root,name] of [[60,'C'],[65,'F']]){
 const f=M.techniqueFigures(e,{rhRoot:root,name},[t]).figures;
 assert.equal(JSON.stringify(f.map(n=>[n.offset,n.ticks,n.pitches[0]])),JSON.stringify([[288,96,root+2],[288,24,root-3],[312,24,root-1],[336,24,root-3],[360,24,root-5]]));
}
assert.throws(()=>M.techniqueFigures({...e,inversion:1},{rhRoot:60,name:'C'},[t]));
assert.throws(()=>M.techniqueFigures({...e,ticks:383},{rhRoot:60,name:'C'},[t]));
assert.throws(()=>M.techniqueFigures(e,{rhRoot:60,name:'C'},[]));
console.log('Technique resolver fixture passed');
