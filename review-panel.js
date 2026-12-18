'use strict';
(function(){
 const el=id=>document.getElementById('review-'+id);
 let cards=[],position=0,sequence=0;
 function reveal(open){
   el('sample').hidden=!open;
   el('reveal').setAttribute('aria-expanded',String(open));
   el('reveal').textContent=open?'隐藏答案':'查看释义与例句';
 }
 function show(n){
   if(n<0 || n>=cards.length)return;
   position=n;
   reveal(false);
   el('course').textContent='来源课程　'+cards[n].course;
   el('word').textContent=cards[n].term;
   el('sample').textContent=cards[n].meaning+'　'+cards[n].sentence;
   el('position').textContent=(n+1)+' / '+cards.length;
   el('prev').disabled=n===0;
   el('next').disabled=n===cards.length-1;
 }
 function clear(){
   sequence++;cards=[];position=0;
   reveal(false);
   for(const k of ['course','sample','word','position','message'])el(k).textContent='';
   el('study').hidden=true;
   el('file').value='';
 }
 el('file').onchange=async event=>{
   const file=event.target.files?.[0];
   event.target.value='';
   if(!file)return;
   const id=++sequence;
   try{
     if(file.size>5242880)throw Error('复习包超过 5 MB。');
     const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
     if(id!==sequence)return;
     const next=readReview(raw);
     if(!next.length){el('message').textContent='没有到期记录，保留现有练习。';return;}
     if(cards.length && !confirm('将替换当前临时复习包，继续吗？')){
       el('message').textContent='已取消，继续当前练习。';
       return;
     }
     cards=next;el('study').hidden=false;show(0);
     el('message').textContent='已载入 '+cards.length+' 条。未更改 28 天课程进度。';
   }catch(e){
     if(id===sequence)el('message').textContent=e.name==='Error'?e.message:'请检查文件编码和读取权限。';
   }
 };
 el('prev').onclick=()=>show(position-1);el('next').onclick=()=>show(position+1);
 el('reveal').onclick=()=>reveal(el('sample').hidden);
 el('clear').onclick=clear;
 window.addEventListener('pagehide',clear);
})();
