'use strict';
function nextPending(rows,done,from){
  for(let step=1;step<=rows.length;step++){
    const candidate=(from+step)%rows.length;
    if(!done.has(rows[candidate][0]))return candidate;
  }
  return -1;
}
function weeklyCounts(rows,done){
  const weeks=[];
  for(let start=0;start<rows.length;start+=7){
    const week=rows.slice(start,start+7);
    weeks.push({length:week.length,count:week.filter(r=>done.has(r[0])).length});
  }
  return weeks;
}
if(typeof module!=='undefined')module.exports={nextPending,weeklyCounts};
