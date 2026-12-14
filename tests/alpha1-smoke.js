'use strict';
// Run with Node.js >=18: node tests/alpha1-smoke.js
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'..','companion.html'),'utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
for(const x of scripts)new Function(x);
const nodes={};const node=id=>nodes[id]??={innerHTML:'',hidden:true,value:'',classList:{toggle(){},contains(){return false}},addEventListener(){},querySelector(){return null},querySelectorAll(){return []},style:{setProperty(){}}};
const doc={getElementById:node,addEventListener(){},querySelector(){return null},body:node('body'),activeElement:null};
const win={innerWidth:1000,addEventListener(){},__cmpBlob:id=>'images/'+id};
const storage={getItem(){return null},setItem(){}};
const tests={count:0};
const testCode=`
const assert=(v,m)=>{if(!v)throw Error(m); tests.count++};
mode='live';loaded.scenarios=true;D.scenarios=[{id:'s',name:'Test',plannedCharacters:4,fields:[{key:'age',label:'Возраст',type:'short',sec:'basics'},{key:'fav',label:'Цвет',type:'short',sec:'extra'},{key:'keys',label:'Ключи',type:'short',sec:'basics'}],exportTpl:'{name}\\n{age|Возраст: }\\n{fav|Цвет: }'}];ui.scenId='s';
D.heroines=[{id:'h',scenarioId:'s',name:'Анна',f:{age:'25',fav:''},cover:'i2'},{id:'h2',scenarioId:'s',name:'Борис',isHero:true,f:{age:'27'}}];D.images=[{id:'i1',heroineId:'h',scenarioId:'s',assetId:'a.png',createdAt:'2026-01-03'},{id:'i2',heroineId:'h',scenarioId:'s',assetId:'b.png',createdAt:'2026-01-01'},{id:'i3',scenarioId:'other',assetId:'c.png'},{id:'slot',heroineId:'h',scenarioId:'s'}];
assert(hersIn('s').length===2,'unified characters');assert(v2Arts(herOf('h'))[0].id==='i2','cover selected');assert(v2Arts(herOf('h')).length===2,'skip empty arts');assert(v2Fields(scen()).length===2,'service field excluded');assert(v2Count(scen(),herOf('h'))===1,'progress');assert(v2ScenarioArts(scen()).length===2,'scenario isolation');
let html=v2Play(scen());assert((html.match(/class="v2-tile v2-meeting"/g)||[]).length===2,'two future meetings');assert(html.includes('Борис')&&html.includes('Анна'),'all created characters visible');
ui.playProfile='h';html=v2Play(scen());assert(html.includes('Неизвестно')&&!html.includes('Сделать аватаром')&&html.includes('Аватар'),'profile');v2Photo='i1';assert(v2Play(scen()).includes('Сделать аватаром'),'browse not changing cover');
assert(lorebook(scen(),herOf('h')).includes('Возраст: 25')&&!lorebook(scen(),herOf('h')).includes('Цвет:'),'export');
assert(v2Parse('list',' a, ,b ').length===2,'list parse');assert(v2Parse('pairs','x: y\\n: z\\na: ').length===1,'pair parse');
ui.playTab='gallery';assert(!v2Play(scen()).includes('c.png'),'gallery isolation');ui.playTab='diary';D.entries=[{scenarioId:'s',text:'Знакомство'},{scenarioId:'other',text:'OTHER'}];assert(v2Play(scen()).includes('Знакомство')&&!v2Play(scen()).includes('OTHER'),'diary isolation');
ui.mode='work';assert(v2Workshop(scen(),hersIn('s')).includes('Новый промпт'),'workshop profile');
assert(fmt(['','  ','x'],'list')==='x'&&fmt([['x',''],['','y']],'pairs')==='','empty array values');
`;
const source=scripts[2].replace('render(); startDb();',testCode);
assert.notEqual(source,scripts[2],'test insertion');
new Function('document','window','localStorage','tests',source)(doc,win,storage,tests);
console.log('UI/helper checks:',tests.count);
(async()=>{
let data={},calls=0,fail=false,failedLoad=false;
const fakeFetch=async(url,o)=>{if(o?.method==='PUT'){calls++;if(fail)return{ok:false,status:500};data=JSON.parse(o.body).data;return{ok:true}}return failedLoad?{ok:false,status:503}:{ok:true,json:async()=>({data})}};
const run=new Function('fetch','window','console','setTimeout',scripts[0]),win={},log={error(){}};
run(fakeFetch,win,log,fn=>fn());const db=await win.claude.use('db');let snap=[];db.collection('heroines').onSnapshot(s=>snap=s.docs.map(x=>x.data()));
await db.collection('heroines').doc('a').set({name:'A'});assert.equal(data.heroines.a.name,'A');
fail=true;await assert.rejects(db.collection('heroines').doc('a').update({name:'Bad'}));assert.equal(data.heroines.a.name,'A');assert.equal(snap[0].name,'A');
fail=false;await Promise.all([db.collection('heroines').doc('a').update({name:'B'}),db.collection('heroines').doc('b').set({name:'C'})]);assert.equal(data.heroines.a.name,'B');assert.equal(data.heroines.b.name,'C');
await db.collection('heroines').doc('a').delete();assert.equal(data.heroines.a,undefined);failedLoad=true;const bad={};run(fakeFetch,bad,log,fn=>fn());assert.equal(await bad.claude.use('db'),null);
console.log('Storage: 5 scenarios passed; PUT attempts:',calls);
})().catch(e=>{console.error(e);process.exitCode=1});
