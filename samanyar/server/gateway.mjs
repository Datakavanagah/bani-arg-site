import express from 'express';
import {createServer} from 'node:https';
import {request} from 'node:http';


import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

import {accessSync} from 'node:fs';
export function gateway(tls,port=4310){
const root=fileURLToPath(new URL('../dist/',import.meta.url));
accessSync(join(root,'index.html'));

const app=express();
app.disable('x-powered-by');
app.use((req,res,next)=>{
  res.set({'Content-Security-Policy':"frame-ancestors 'self'; base-uri 'self'; form-action 'self'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
  if(/^\/(demo|preview|classic)(\/|$)/i.test(req.path))return res.sendStatus(404);
  next();
});
app.use('/api',(req,res)=>{
  if(!/^\/[a-zA-Z0-9_/-]+$/.test(req.path)||/^\/+sample(\/|$)/i.test(req.path))return res.sendStatus(404);
  const headers={};
  for(const name of ['cookie','content-type','x-account','x-samanyar','accept'])
    if(req.headers[name])headers[name]=req.headers[name];
  const proxy=request({host:'127.0.0.1',port,path:'/api'+req.url,method:req.method,headers},up=>{
    for(const name of ['content-type','content-disposition','cache-control','retry-after'])
      if(up.headers[name])res.setHeader(name,up.headers[name]);
    if(up.headers['set-cookie'])res.setHeader('Set-Cookie',up.headers['set-cookie'].map(v=>/; Secure/i.test(v)?v:v+'; Secure'));
    res.status(up.statusCode);up.pipe(res);
  });
  proxy.on('error',()=>{if(!res.headersSent)res.sendStatus(502);else res.destroy()});
  res.on('close',()=>proxy.destroy());
  req.on('aborted',()=>proxy.destroy());
  req.pipe(proxy);
});
app.use(express.static(root,{index:false}));
app.get(/.*/,(_req,res)=>res.sendFile(join(root,'index.html')));
return createServer(tls,app);
}
