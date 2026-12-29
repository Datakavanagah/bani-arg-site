import QRCode from 'qrcode';
import {gateway} from './gateway.mjs';
import {readFileSync} from 'node:fs';
import {isIPv4} from 'node:net';
import {networkInterfaces} from 'node:os';
import {X509Certificate} from 'node:crypto';
import {lookup} from 'node:dns/promises';
const env=process.env,host=env.SAMANYAR_LAN_IP,name=env.SAMANYAR_NAME||host;
if(!isIPv4(host)||! /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
 ||!Object.values(networkInterfaces()).flat().some(n=>n.address===host))
 throw Error('Set SAMANYAR_LAN_IP to a private IPv4 address assigned to this server');
const tls={cert:readFileSync(env.SAMANYAR_CERT),key:readFileSync(env.SAMANYAR_KEY)};
const c=new X509Certificate(tls.cert);
if(Date.now()<Date.parse(c.validFrom)||Date.now()>=Date.parse(c.validTo))throw Error('Check certificate dates');
if(!(isIPv4(name)?c.checkIP(name):c.checkHost(name))||
 !(await lookup(name,{all:true,family:4})).some(n=>n.address===host))throw Error('Check certificate identity and LAN DNS');
const app=gateway(tls);
if(process.argv.includes('--check')) console.log('Address, DNS, TLS identity, key and build OK. Verify client trust separately.');
else {
 const health=await fetch('http://127.0.0.1:4310/health',{signal:AbortSignal.timeout(5000)});
 if(!health.ok||!(await health.json()).ok)throw Error('Start local API first');
 const url='https://'+name+':8443/desk';
 const code=await QRCode.toString(url,{type:'terminal',small:true});
 app.listen(8443,host,()=>console.log('Employee URL '+url+'\n'+code));
}
