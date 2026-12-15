const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const rows = vm.runInNewContext(fs.readFileSync(__dirname+'/lessons.js','utf8')+'\nlessons');
test('four weeks of lessons with distinct IDs',()=>{
  assert.equal(rows.length,28);
  assert.equal(new Set(rows.map(x=>x[0])).size,28);
});
test('every prompt has an English response and a Chinese translation',()=>{
  for (const row of rows) {
    assert.equal(row.length,5);
    assert.ok(row.every(s=>typeof s==='string' && s.trim()));
    assert.match(row[2],/\?/);
    assert.match(row[3],/[a-z]/i);
    assert.match(row[4],/\p{Script=Han}/u);
  }
});
const {weeklyCounts,nextPending} = require('./practice.js');
test('pending navigation wraps to skipped lessons, including a partially completed week',()=>{
 const completed=new Set(rows.map(r=>r[0]));
 assert.equal(nextPending(rows,completed,27),-1);
 completed.delete(rows[1][0]);
 assert.equal(nextPending(rows,completed,27),1);
 assert.deepEqual(weeklyCounts(rows,completed).map(w=>w.count),[6,7,7,7]);
 assert.equal(weeklyCounts(rows.slice(0,9),completed)[1].length,2);
});
