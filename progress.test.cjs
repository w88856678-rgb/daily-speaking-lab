const test=require('node:test');
const assert=require('node:assert/strict');
const {practiceStore}=require('./progress.js');
function memory(raw=null){
 return {raw, getItem(){return this.raw;},setItem(key,value){this.raw=value;}};
}
const open = storage=>practiceStore(()=>storage,'session',new Set(['a','b']));
test('invalid JSON and browser storage failures never overwrite a previous session',()=>{
 const broken=memory('{');assert.ok(open(broken).persist('a',[]));assert.equal(broken.raw,'{');
 const blocked=practiceStore(()=>{throw Error()},'key',new Set());
 assert.ok(blocked.persist('b',[]));
 const full=memory();full.setItem=()=>{throw Error()};assert.ok(open(full).persist('b',[]));
});
test('a later write from a stale tab is rejected',()=>{
 const storage=memory(),one=open(storage),two=open(storage);
 assert.equal(one.persist('a',new Set(['a'])),'');
 assert.ok(two.persist('b',[]));
 assert.deepEqual(open(storage).initial.completed,['a']);
});

const {progressBackup,previewProgress}=require('./progress.js');
test('preview is additive and rejects missing or ambiguous identifiers',()=>{
 const ids=new Set(['a','b']),active=new Set(['a']),file=progressBackup('b',['b']);
 const proposal=previewProgress(JSON.stringify(file),ids,active);
 assert.deepEqual([...active],['a']);assert.equal(proposal.added,1);
 assert.deepEqual([...proposal.next],['a','b']);
 for(const change of [{active:'c'},{completed:['c']},{version:2},{completed:['b','b']}]){
   assert.throws(()=>previewProgress(JSON.stringify({...file,...change}),ids,active));
 }
});
test('older card exports recover only lessons whose original contents still match',()=>{
 const curriculum=[['a','场景','Q?','Yes','是']],ids=new Set(['a']);
 const records=[{id:'a',scene:'场景',question:'Q?',answer:'Yes',translation:'是'}];
 const preview=()=>previewProgress(JSON.stringify({version:1,records}),ids,new Set(),curriculum);
 assert.equal(preview().added,1);
 records[0].answer='No';
 assert.throws(preview);
});

test('switching catalogs, editing and merging keep absent courses out of the current count',()=>{
  const storage=memory(JSON.stringify({active:'old',completed:['old','a','old']}));
  const current=open(storage);
  assert.deepEqual(current.initial.completed,['a']);
  assert.deepEqual(current.archived,['old']);
  const archive=JSON.stringify(progressBackup('old',current.archived));
  const restored=previewProgress(archive,new Set(['old','a']),new Set(['a']));
  assert.deepEqual([...restored.next],['a','old']);
  assert.equal(current.persist('b',new Set()),'');
  const other=open(storage);
  const merge=previewProgress(JSON.stringify(progressBackup('b',['b'])),new Set(['a','b']),new Set());
  assert.equal(other.persist(merge.active,merge.next),'');
  assert.deepEqual(open(storage).initial.completed,['b']);
  const all=practiceStore(()=>storage,'session',new Set(['old','a','b']));
  assert.deepEqual(all.initial.completed,['b','old']);
  assert.deepEqual(all.archived,[]);
  assert.equal(all.persist('old',new Set(['b'])),'');
  assert.deepEqual(open(storage).archived,[]);
});

test('invalid local IDs leave the original session intact',()=>{
  for (const patch of [{active:[]},{completed:['a',' ']},{completed:[false]}]) {
    const raw=JSON.stringify({active:'a',completed:['a'],...patch});
    const storage=memory(raw);
    const session=open(storage);
    assert.equal(session.readable,false);
    assert.ok(session.persist('b',[]));
    assert.equal(storage.raw,raw);
  }
});
