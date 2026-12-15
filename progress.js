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
if (typeof module!=='undefined') module.exports={practiceStore};
