const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try{
const p=await b.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(6000);
await p.goto('http://127.0.0.1:3030/sections.html#reading');
await p.locator('.film video').waitFor();
await p.locator('.film').scrollIntoViewIfNeeded();
if(process.env.SCREEN)await p.screenshot({path:'/tmp/bustanphone.png'});
await p.getByRole('button',{name:'ابدأ التدريب',exact:true}).click();
const quiz=p.locator('.quiz');
await quiz.waitFor();
for(let i=0;i<6;i++){
 await quiz.locator('input[type="radio"]').first().check();
 if(i===5) await p.getByText("سلّم مباشرة",{exact:true}).click();
 else await quiz.locator(':scope>.actions button').last().click();
}
await p.getByRole('link',{name:"تدرّب في المحطة"}).click();
await p.waitForURL('**/sections.html#reading');
await quiz.waitFor();
assert.equal(await quiz.locator('progress').getAttribute('max'),'2');
console.log('Quick flow passed');
}finally{await b.close()}
})()
