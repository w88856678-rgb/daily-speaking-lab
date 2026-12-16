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
  const payload=process.env.REVIEW_SAMPLE?await readFile(process.env.REVIEW_SAMPLE):
    Buffer.from(JSON.stringify({dueCount:1,words:[{course:'garden',term:'dig',meaning:'挖',sentence:'Dig here.'}]}));
  await get('review-file').setInputFiles({name:'sample.json',mimeType:'application/json',buffer:payload});
  await get('review-reveal').click();
  assert.ok((await get('review-sample').innerText()).length);
  await get('review-clear').click();
  assert.equal(await get('review-word').textContent(),'');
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
  console.log('Progress, local voice, review import and archived lesson backups passed');
} finally { await browser.close(); }
