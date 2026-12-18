'use strict';

// Match the lesson exporter's term key. Preserve the spelling on screen.
function termKey(value) {
  return value.normalize('NFKC').replace(/’/g, "'").replace(/\s+/g, ' ')
    .toLowerCase().replace(/^[ .!?;:]+|[ .!?;:]+$/g, '');
}

function readReview(raw) {
  let data;
  try { data=JSON.parse(raw.replace(/^\uFEFF/,'')); }
  catch { throw Error('请检查复习包的 JSON 格式。'); }
  if(!Array.isArray(data?.words) || data.words.length!==data.dueCount || data.dueCount>5000) {
    throw Error('请使用一集一练 review 导出的复习包。');
  }
  const seen=new Set();
  return data.words.map((word,i)=>{
    const fields=['course','term','meaning','sentence'];
    if(fields.some(k=>typeof word?.[k]!=='string' || !word[k].trim() ||
      word[k].length>4000 || (word[k].length>2000 && Array.from(word[k]).length>2000))){
      throw Error('第 '+(i+1)+' 条缺少有效课程、表达、释义或例句。');
    }
    const normalized = termKey(word.term);
    if(!normalized)throw Error('第 '+(i+1)+' 条缺少可复习的表达。');
    const key=JSON.stringify([word.course.trim(),normalized]);
    if(seen.has(key))throw Error('第 '+(i+1)+' 条与同一课程的表达重复。');
    seen.add(key);
    return Object.fromEntries(fields.map(k=>[k,word[k]]));
  });
}
if(typeof module!=='undefined')module.exports={readReview};
