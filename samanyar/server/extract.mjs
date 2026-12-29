import {createCanvas,loadImage} from '@napi-rs/canvas';
import {imageSize} from 'image-size';
import {createRequire} from 'node:module';
import {copyFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
let worker;
async function recognize(canvas){
  if(!worker){
    const langPath=mkdtempSync(join(tmpdir(),'samanyar-ocr-'));
    try{
      for(const code of ['fas','eng']){
        const name=code+'.traineddata.gz';
        copyFileSync(join(require('@tesseract.js-data/'+code).langPath,name),join(langPath,name));
      }
      worker=await require('tesseract.js').createWorker('fas+eng',1,{cacheMethod:'none',langPath});
    }finally{rmSync(langPath,{recursive:true,force:true})}
  }
  return (await worker.recognize(canvas.toBuffer('image/png'))).data.text;
}
function preview(canvas,pages){
  return {pages,image:canvas.toBuffer('image/jpeg',88).toString('base64')};
}
async function extract({content,filename,page}){
  const bytes=Buffer.from(content);
  if(bytes.subarray(0,5).toString()==='%PDF-'){
    const pdf=await import('pdfjs-dist/legacy/build/pdf.mjs');
    const doc=await pdf.getDocument({data:new Uint8Array(bytes),isEvalSupported:false,useSystemFonts:true,maxImageSize:25000000}).promise;
    if(page>doc.numPages||(!page&&doc.numPages>50))throw Error();
    let text='',ocr=0;
    for(let i=page||1;i<=(page||doc.numPages);i++){
      const p=await doc.getPage(i);
      if(!page){
        const line=(await p.getTextContent()).items.map(x=>x.str).join(' ').trim();
        if(line.length>=12){text+=' '+line;p.cleanup();continue}
        text+=' '+line;
        if(++ocr>10)throw Error();
      }
      const v=p.getViewport({scale:1});
      const viewport=p.getViewport({scale:(page?1500:2200)/Math.max(v.width,v.height)});
      const canvas=createCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height));
      await p.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
      if(page)return preview(canvas,doc.numPages);
      text+=' '+await recognize(canvas);
      p.cleanup();
    }
    return {text,source:ocr?'PDF + OCR':'PDF'};
  }
  if(!page&&/\.(txt|csv|md)$/i.test(filename))return {text:new TextDecoder('utf-8',{fatal:true}).decode(bytes),source:'متن'};
  if(!['89504e470d0a1a0a','ffd8ff'].some(sig=>bytes.toString('hex',0,8).startsWith(sig))&&
     !(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'))throw Error();
  const {width,height}=imageSize(bytes);
  if(!width||!height||width*height>25000000||Math.max(width,height)>20000)throw Error();
  const img=await loadImage(bytes);
  const ratio=Math.min(1,(page?1500:2600)/Math.max(img.width,img.height));
  const canvas=createCanvas(Math.ceil(img.width*ratio),Math.ceil(img.height*ratio));
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  return page?preview(canvas,1):{text:await recognize(canvas),source:'OCR'};
}
process.once('message',async data=>{
  try{process.send(await extract(data))}catch{process.send({error:true})}
});
