'use strict';
const $ = id => document.getElementById(id);
const storageKey = 'speaking-lab:progress:v1';
const ids = new Set(lessons.map(row => row[0]));
const session = practiceStore(()=>window.localStorage,storageKey,ids);
let index = Math.max(0,lessons.findIndex(row=>row[0]===session.initial.active));
let completed = new Set(session.initial.completed);
let message = '';
if (!session.readable) $('storage-warning').textContent='进度暂时不可读，本次练习只保存在页面内存中。';
function save() {
  const error=session.persist(lessons[index][0],completed);
  $('storage-warning').textContent=error;
  return !error;
}
function update() {
  $('count').textContent = '已完成 '+completed.size+' / '+lessons.length;
  $('progress').max = lessons.length;
  $('progress').value = completed.size;
  $('done').textContent = completed.has(lessons[index][0]) ? '取消本课完成' : '标记本课完成';
  $('export').disabled = !completed.size;
}
function render() {
  const [,title,q,a,zh] = lessons[index];
  $('day').value = index;
  $('prev').disabled = index === 0;
  $('next').disabled = index === lessons.length-1;
  $('title').textContent = title;
  $('question').textContent = q;
  $('sample').textContent = a;
  $('zh').textContent = zh;
  $('answer').hidden = true;
  $('reveal').textContent = '查看回答';
  $('reveal').setAttribute('aria-expanded','false');
  $('speak').textContent = '听问题';
  $('message').textContent = message;
  update();
}
function choose(i) {
  if (i < 0 || i >= lessons.length) return;
  window.speechSynthesis?.cancel();
  index = i;
  message = '';
  render();
  save();
}
lessons.forEach((row,i) => $('day').add(new Option('第 '+(i+1)+' 天　'+row[1],i)));
$('day').onchange = () => choose(Number($('day').value));
$('prev').onclick = () => choose(index-1);
$('next').onclick = () => choose(index+1);
$('done').onclick = () => {
  const id = lessons[index][0];
  if (completed.has(id)) completed.delete(id);
  else completed.add(id);
  update();
  save();
};
$('reveal').onclick = () => {
  const open = $('answer').hidden;
  $('answer').hidden = !open;
  $('reveal').setAttribute('aria-expanded',String(open));
  $('reveal').textContent = open ? '隐藏回答' : '查看回答';
  $('speak').textContent = open ? '听回答' : '听问题';
  window.speechSynthesis?.cancel();
};
$('speak').onclick = () => {
  const synth = window.speechSynthesis;
  const voice = synth?.getVoices().find(v => v.localService && /^en(-|_)/i.test(v.lang));
  const fallback = () => { $('message').textContent = '本地英语语音不可用，请按文字练习。'; };
  if (!voice || !window.SpeechSynthesisUtterance) return fallback();
  synth.cancel();
  const line = new SpeechSynthesisUtterance(lessons[index][$('answer').hidden ? 2 : 3]);
  line.voice = voice;
  line.lang = voice.lang;
  line.rate = 0.9;
  line.onerror = e => { if (!['canceled','interrupted'].includes(e.error)) fallback(); };
  $('message').textContent = '';
  synth.speak(line);
};
$('export').onclick = () => {
  const records = lessons.filter(row=>completed.has(row[0])).map(([id,scene,question,answer,translation]) =>
    ({id,scene,question,answer,translation}));
  const a = document.createElement('a');
  a.download = 'speaking-cards.json';
  a.href = URL.createObjectURL(new Blob([JSON.stringify({version:1,records},null,2)], {type:'application/json'}));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1500);
};
render();
