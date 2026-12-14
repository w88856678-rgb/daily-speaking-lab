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
