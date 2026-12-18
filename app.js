'use strict';
const $ = id => document.getElementById(id);
const storageKey = 'speaking-lab:progress:v1';
const ids = new Set(lessons.map(row => row[0]));
const session = practiceStore(()=>window.localStorage,storageKey,ids);
let index = Math.max(0,lessons.findIndex(row=>row[0]===session.initial.active));
let completed = new Set(session.initial.completed);
let message = '';
if (!session.readable) $('storage-warning').textContent='进度暂时不可读，本次练习只保存在页面内存中。';
let pendingRestore = null;
function save() {
  if (pendingRestore) {
    pendingRestore = null;
    $('result').textContent = '读取期间已切换课程或修改进度，已取消本次导入。需要恢复时请重新选择备份。';
  }
  const error=session.persist(lessons[index][0],completed);
  $('storage-warning').textContent=error;
  return !error;
}
function update() {
  const pending=nextPending(lessons,completed,index);
  $('pending').disabled = pending===-1 || pending===index;
  $('pending').textContent = pending===-1?'全部已完成':pending===index?'只剩本课':'跳到未练课程';
  $('weeks').textContent=weeklyCounts(lessons,completed).map((w,i)=>'第'+(i+1)+'周 '+w.count+'/'+w.length).join('　');
  lessons.forEach(([id,title],i)=>{
    $('day').options[i].textContent='第 '+(i+1)+' 天　'+title+(completed.has(id)?'（已练）':'');
  });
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
  stopVoice();
  index = i;
  message = '';
  render();
  save();
}
lessons.forEach((row,i) => $('day').add(new Option('第 '+(i+1)+' 天　'+row[1],i)));
$('pending').onclick=()=>choose(nextPending(lessons,completed,index));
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
  stopVoice();
};
let playing=null;
function stopVoice(){
  const previous=playing;
  playing=null;
  if(previous)window.speechSynthesis?.cancel();
  $('speak').textContent=$('answer').hidden?'听问题':'听回答';
}
window.addEventListener('pagehide',stopVoice);
$('speed').onchange=stopVoice;
$('speak').onclick=()=>{
  if(playing){stopVoice();return}
  const synth=window.speechSynthesis;
  const fallback=()=>{stopVoice();$('message').textContent='本地英语语音不可用，请按文字练习。'};
  try {
    const voice=synth?.getVoices().find(v=>v.localService && /^en(-|_)/i.test(v.lang));
    if(!voice || !window.SpeechSynthesisUtterance)return fallback();
    const line=new SpeechSynthesisUtterance(lessons[index][$('answer').hidden ? 2 : 3]);
    playing=line;
    line.voice=voice;
    line.lang=voice.lang;
    line.rate=Number($('speed').value);
    line.onend=()=>{if(playing===line){playing=null;stopVoice()}};
    line.onerror=e=>{
      if(playing!==line)return;
      if(['canceled','interrupted'].includes(e.error))stopVoice();
      else fallback();
    };
    $('speak').textContent='停止朗读';
    $('message').textContent='';
    synth.speak(line);
  }catch{fallback()}
};
$('export').onclick = () => {
  const records = lessons.filter(row=>completed.has(row[0])).map(([id,scene,question,answer,translation]) =>
    ({id,scene,question,answer,translation}));
  download('speaking-cards.json',{version:1,records});
};
function download(name,data) {
  const a=document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:'application/json'}));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1500);
};
render();

$('backup').onclick=()=>download('speaking-progress.json',progressBackup(lessons[index][0],completed));
if (session.archived.length) {
  const older = session.archived;
  $('archive').hidden = false;
  $('archive-note').textContent = '本机另有 '+older.length+' 课已完成，当前题库未收录。'
    +'这些进度单独保留。换设备时请另存一份，恢复相应课程后再导入。';
  $('backup-archive').onclick = () => {
    const active = older.includes(session.initial.active) ? session.initial.active : older[0];
    download('speaking-archive.json', progressBackup(active, older));
  };
}
$('restore').onchange=async event=>{
 const file=event.target.files?.[0];
 event.target.value='';
 if (!file) return;
 const ticket = {};
 pendingRestore = ticket;
 $('result').textContent='正在读取备份…';
 try {
   if(file.size>1024*1024)throw Error('文件超过 1 MB。');
   const raw=await file.arrayBuffer();
   if(pendingRestore!==ticket)return;
   const plan=previewProgress(new TextDecoder('utf-8',{fatal:true}).decode(raw),ids,completed,lessons);
   const target=lessons.findIndex(row=>row[0]===plan.active);
   if(!confirm('增加 '+plan.added+' 课，合并后完成 '+plan.next.size+' 课。切换到第 '+(target+1)+' 课？')){
     $('result').textContent='已取消，本机进度未变。';return;
   }
   const error=session.persist(plan.active,plan.next);
   if(error)throw Error(error);
   stopVoice();
   index=target;completed=plan.next;message='';render();
   $('storage-warning').textContent='';
   $('result').textContent='已合并并保存进度。';
 }catch(error){
   if(pendingRestore!==ticket)return;
   $('result').textContent=(error instanceof TypeError?'无法读取 UTF-8 文件。':error.message)+' 未应用备份。';
 }finally{
   if(pendingRestore===ticket)pendingRestore=null;
 }
};
