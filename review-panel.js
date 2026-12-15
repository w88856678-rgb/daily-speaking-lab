'use strict';
(function(){
 const el=id=>document.getElementById('review-'+id);
 let cards=[],position=0,sequence=0;
 function show(n){
   if(n<0 || n>=cards.length)return;
   position=n;
   el('sample').hidden=true;
   el('word').textContent=cards[n].term;
   el('sample').textContent=cards[n].meaning+'　'+cards[n].sentence;
   el('position').textContent=(n+1)+' / '+cards.length;
   el('prev').disabled=n===0;
   el('next').disabled=n===cards.length-1;
   el('reveal').textContent='查看释义与例句';
 }
 function clear(){
   sequence++;cards=[];position=0;
   for(const k of ['sample','word','position','message'])el(k).textContent='';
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
     if(cards.length && !confirm('将替换当前临时复习包，继续吗？'))return;
     cards=next;el('study').hidden=false;show(0);
     el('message').textContent='已载入 '+cards.length+' 条。未更改 28 天课程进度。';
   }catch(e){
     if(id===sequence)el('message').textContent=e.name==='Error'?e.message:'请检查文件编码和读取权限。';
   }
 };
 el('prev').onclick=()=>show(position-1);el('next').onclick=()=>show(position+1);
 el('reveal').onclick=()=>{
   el('sample').hidden=!el('sample').hidden;
   el('reveal').textContent=el('sample').hidden?'查看释义与例句':'隐藏答案';
 };
 el('clear').onclick=clear;
 window.addEventListener('pagehide',clear);
})();
