import puppeteer from 'puppeteer-core';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({channel:'chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:390,height:667,deviceScaleFactor:1});
for(const h of ['#/home','#/mine','#/map']){
  await p.goto('http://127.0.0.1:5174/projects/food-map-v2/app/index.html?demo=1&clock=12:10&rated=1'+h,{waitUntil:'networkidle0'}); await sleep(250);
  const r=await p.evaluate(()=>{window.scrollTo(0,300);return{scrollH:document.scrollingElement.scrollHeight,innerH:innerHeight,scrollY:window.scrollY,tab:!!document.querySelector('.tabbar')}});
  console.log(h,JSON.stringify(r));
}
await b.close();
