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

test('term keys agree on spacing, punctuation, width and apostrophes within an episode',()=>{
  for(const term of ['SIT   DOWN?','ｓｉｔ　ｄｏｗｎ','  Sit\tdown. ']){
    assert.throws(()=>parse([a,{...a,term}]),/重复/);
    assert.equal(parse([a,{...a,course:'tea-s01e02',term}])[1].term,term);
  }
  assert.throws(()=>parse([{...a,term:"let's"},{...a,term:'Let’s!'}]),/重复/);
  assert.throws(()=>parse([{...a,term:'?!'}]),/表达/);
});

test('the length limit counts Unicode characters like the exporting course tool',()=>{
  const sentence='🌱'.repeat(2000);
  assert.equal(parse([{...a,sentence}])[0].sentence,sentence);
  assert.throws(()=>parse([{...a,sentence:sentence+'a'}]));
});
