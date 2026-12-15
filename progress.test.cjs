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
