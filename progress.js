'use strict';

function practiceStore(getStorage, key, ids) {
  let raw, initial = {active:null,completed:[]}, readable=false;
  try {
    raw = getStorage().getItem(key);
    if (raw !== null) {
      const decoded = JSON.parse(raw);
      if (!Array.isArray(decoded?.completed) || decoded.completed.some(id=>typeof id!=='string')) throw Error();
      initial = {active:decoded.active, completed:decoded.completed.filter(id=>ids.has(id))};
    }
    readable = true;
  } catch { /* Leave an unreadable previous session untouched. */ }
  return {
    initial, readable,
    persist(active,completed) {
      if (!readable) return '旧进度无法读取，已暂停覆盖。请先导出本次练习。';
      try {
        const storage=getStorage();
        if (storage.getItem(key)!==raw) return '其他页面已改变进度，请导出后刷新。';
        const next=JSON.stringify({active,completed:[...completed]});
        storage.setItem(key,next);
        raw=next;
        return '';
      } catch {
        return '进度未能保存，关闭页面前请导出本次练习。';
      }
    }
  };
}

function progressBackup(active,completed) {
  return {format:'daily-speaking-progress',version:1,active,completed:[...completed]};
}

function previewProgress(text,ids,completed,curriculum=[]) {
  let file;
  try { file=JSON.parse(text.replace(/^\uFEFF/,'')); } catch { throw Error('请选择有效的 JSON 文件。'); }
  if(file?.version===1 && !file.format && Array.isArray(file.records)) {
    const lessonsById=new Map(curriculum.map(row=>[row[0],row]));
    const finished=file.records.map(card=>{
      const entry=lessonsById.get(card?.id);
      if(!entry || [card.scene,card.question,card.answer,card.translation].some((v,i)=>v!==entry[i+1])){
        throw Error('卡片与当前题库不一致，无法从中重建进度。');
      }
      return card.id;
    });
    if(!finished.length)throw Error('卡片中没有练习记录。');
    file=progressBackup(finished[finished.length-1],finished);
  }
  if(file?.format!=='daily-speaking-progress' || file.version!==1 || !Array.isArray(file.completed)) {
    throw Error('不支持此进度版本。');
  }
  if(!ids.has(file.active) || file.completed.some(id=>!ids.has(id))) throw Error('备份包含当前题库没有的课程。');
  if(new Set(file.completed).size!==file.completed.length) throw Error('同一课程重复出现，请核对文件。');
  const next=new Set([...completed,...file.completed]);
  return {active:file.active, next, added:next.size-completed.size};
}
if(typeof module!=='undefined') module.exports={practiceStore,progressBackup,previewProgress};
