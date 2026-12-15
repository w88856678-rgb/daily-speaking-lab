const test=require('node:test');
const assert=require('node:assert/strict');
const {readReview}=require('./review.js');
const a={course:'tea-s01e01',term:'sit down',sentence:'Please sit down.',meaning:'坐下'};
function parse(words){return readReview(JSON.stringify({dueCount:words.length,words}))}
test('same phrase across episodes remains separate',()=>{
 assert.equal(parse([a,{...a,course:'tea-s01e02'}]).length,2);
 assert.throws(()=>parse([a,{...a,term:'Sit Down '}]));
});
test('reject damaged packs and exclude other fields',()=>{
 assert.throws(()=>readReview('{"dueCount":2,"words":[]}'));
 assert.throws(()=>parse([a,{}]));
 assert.deepEqual(parse([{...a,note:'extra'}]),[a]);
});
