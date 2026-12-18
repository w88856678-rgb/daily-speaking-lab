import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.TEST_CHROMIUM || undefined});
try {
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(4000);
  await page.addInitScript(()=>{
    window.calls=[];
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices:()=>[{localService:true,lang:'en-US'}],
      speak:u=>window.calls.push(u.rate),
      cancel:()=>window.calls.push('stop')
    }});
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
  });
  await page.goto(new URL('index.html',import.meta.url).href);
  const get=id=>page.locator('#'+id);
  await get('speed').selectOption('0.7');
  await get('speak').click(); await get('next').click();
  assert.deepEqual(await page.evaluate(()=>window.calls),[0.7,'stop']);
  await get('done').click();
  await page.locator('details summary').first().click();
  const [file]=await Promise.all([page.waitForEvent('download'),get('backup').click()]);
  const bytes=await readFile(await file.path());
  await get('done').click();
  const load=async confirm=>{
    page.once('dialog',d=>confirm?d.accept():d.dismiss());
    await get('restore').setInputFiles({name:'session.json',mimeType:'application/json',buffer:bytes});
    await get('result').getByText(confirm?/已合并/:/已取消/).waitFor();
  };
  await load(false);assert.match(await get('count').textContent(),/完成 0/);
  await load(true);assert.match(await get('count').textContent(),/完成 1/);
  await get('pending').click();
  await page.reload();
  assert.equal(await get('day').inputValue(),'2');
  await page.locator('#series-review summary').click();
  const first={course:'garden-s01e01',term:'dig',meaning:'挖',sentence:'Dig here.'};
  const payload=process.env.REVIEW_SAMPLE?await readFile(process.env.REVIEW_SAMPLE):
    Buffer.from(JSON.stringify({dueCount:2,words:[first,{...first,course:'garden-s01e02'}]}));
  const words=JSON.parse(payload.toString('utf8').replace(/^\uFEFF/,'')).words;
  const upload=buffer=>get('review-file').setInputFiles({name:'sample.json',mimeType:'application/json',buffer});
  await upload(payload);
  await get('review-reveal').click();
  const course=get('review-course');
  assert.ok((await course.innerText()).includes(words[0].course));
  assert.equal(await get('review-reveal').getAttribute('aria-expanded'),'true');
  assert.ok((await get('review-sample').innerText()).length);
  if(words.length>1){
    await get('review-next').click();
    assert.ok((await course.innerText()).includes(words[1].course));
    assert.equal(await get('review-reveal').getAttribute('aria-expanded'),'false');
    assert.ok(await get('review-sample').isHidden());
  }
  const retained=await course.innerText();
  await upload(Buffer.from(JSON.stringify({dueCount:2,words:[first,{...first,term:' DIG? '}]})));
  await get('review-message').getByText(/重复/).waitFor();
  assert.equal(await course.innerText(),retained);
  page.once('dialog',dialog=>dialog.dismiss());
  await upload(payload);
  await get('review-message').getByText(/已取消/).waitFor();
  assert.equal(await course.innerText(),retained);
  await get('review-clear').click();
  for(const id of ['review-word','review-course','review-sample'])assert.equal(await get(id).textContent(),'');
  assert.match(await get('count').textContent(),/完成 1/);
  // Emulate a catalog revision and a previously completed lesson now missing from it.
  const key='speaking-lab:progress:v1';
  await page.evaluate(k=>{
    const old=JSON.parse(localStorage.getItem(k));
    old.completed.push('retired');
    localStorage.setItem(k,JSON.stringify(old));
  },key);
  await page.reload();
  await page.locator('details summary').first().click();
  assert.match(await get('archive-note').innerText(),/另有 1 课/);
  assert.match(await get('count').innerText(),/完成 1 /);
  await get('next').click();
  await get('done').click();
  assert.match(await get('count').innerText(),/完成 2 /);
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(saved.completed.length,3);
  assert.ok(saved.completed.includes('retired'));
  const exportFile=async id=>{
    const [item]=await Promise.all([page.waitForEvent('download'),get(id).click()]);
    return JSON.parse(await readFile(await item.path(),'utf8'));
  };
  const regular=await exportFile('backup');
  assert.equal(regular.completed.length,2);
  assert.ok(!regular.completed.includes('retired'));
  const archive=await exportFile('backup-archive');
  assert.deepEqual(archive,{format:'daily-speaking-progress',version:1,active:'retired',completed:['retired']});
  await get('restore').setInputFiles({
    name:'archive.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(archive))
  });
  await get('result').getByText(/当前题库没有/).waitFor();
  assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),saved);
  // Delay one read without making the test depend on filesystem timing.
  await page.evaluate(()=>{
    const original=File.prototype.arrayBuffer;
    File.prototype.arrayBuffer=function(){
      if(this.name!=='delayed.json')return original.call(this);
      return new Promise((resolve,reject)=>{
        window.finishRead=()=>resolve(original.call(this));
        window.failRead=()=>reject(new Error('Earlier read failed'));
      });
    };
  });
  const delayed=()=>get('restore').setInputFiles({
    name:'delayed.json',mimeType:'application/json',buffer:bytes,
  });
  await delayed();
  await load(true);
  await page.evaluate(()=>window.failRead());
  assert.match(await get('result').textContent(),/已合并/);
  let prompts=0;
  page.on('dialog',dialog=>{prompts++;return dialog.dismiss()});
  for(const id of ['next','done']){
    await delayed();
    await get(id).click();
    const current=await page.evaluate(k=>localStorage.getItem(k),key);
    await page.evaluate(()=>window.finishRead());
    await get('result').getByText(/已取消本次导入/).waitFor();
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),current);
  }
  assert.equal(prompts,0);
  console.log('Progress, stale imports, local voice, review and archive passed');
} finally { await browser.close(); }
