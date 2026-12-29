import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const template=`
import React from 'react';
import {createRoot} from 'react-dom/client';
import {Drawer} from '/src/showcase/components/ui/Drawer';
import {Modal} from '/src/showcase/components/ui/Modal';
function App(){
 const [first,drawer]=React.useState(false),[second,modal]=React.useState(false);
 return <>
  <button onClick={()=>drawer(true)}>Start</button>
  <Drawer title="Panel" open={first} onClose={()=>drawer(false)}>
    <button onClick={()=>modal(true)}>Next</button>
    <button onClick={()=>{drawer(false);modal(true)}}>Replace</button>
  </Drawer>
  <Modal title="Confirm" open={second} onClose={()=>modal(false)}>
    <input aria-label="Note"/>
    <button onClick={()=>drawer(false)}>Close underlying</button>
  </Modal>
 </>;
}
createRoot(document.getElementById('root')).render(<App/>);
`;
const server=await createServer({root,cacheDir:'qa/node_modules/.vite',configFile:false,server:{host:'127.0.0.1',port:0},
  plugins:[{name:'overlay-test',
    configureServer(s){s.middlewares.use((req,res,next)=>{
      if(req.url!=='/overlay-test')return next();
      res.setHeader('content-type','text/html');
      res.end('<body style="overflow:auto"><div id="root"></div><script type="module" src="/overlay-test.jsx"></script></body>');
    })},
    resolveId(id){if(id==='/overlay-test.jsx')return root+'overlay-test.jsx'},
    load(id){if(id.endsWith('/overlay-test.jsx'))return template}
  }]});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({channel:process.env.QA_BROWSER||'chrome',headless:true});
  const p=await browser.newPage();
  p.setDefaultTimeout(10000);
  await p.goto(server.resolvedUrls.local[0]+'overlay-test');
  const btn=name=>p.getByRole('button',{name,exact:true});
  const dialog=name=>p.getByRole('dialog',{name,exact:true});
  const overflow=()=>p.evaluate(()=>document.body.style.overflow);
  for(const action of ['Next','Replace','Close underlying']){
    await btn('Start').click();
    await btn(action==='Replace'?'Replace':'Next').click();
    if(action==='Close underlying')await btn(action).click();
    await dialog('Confirm').waitFor();
    await p.keyboard.press('Shift+Tab');
    assert.ok(await dialog('Confirm').evaluate(el=>el.contains(document.activeElement)));
    assert.equal(await overflow(),'hidden');
    await p.keyboard.press('Escape');
    await dialog('Confirm').waitFor({state:'hidden'});
    if(action==='Next'){
      assert.ok(await btn('Next').evaluate(el=>el===document.activeElement));
      assert.equal(await overflow(),'hidden');
      await p.keyboard.press('Escape');
    }
    await dialog('Panel').waitFor({state:'hidden'});
    assert.equal(await overflow(),'auto');
    assert.ok(await btn('Start').evaluate(el=>el===document.activeElement));
  }
  console.log('overlay stacking, replacement, focus and scroll passed');
}finally{
  await browser?.close();
  await server.close();
}
