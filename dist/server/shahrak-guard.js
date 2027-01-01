const random = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const shapes = [
 'M3 2Q19 -6 17 16Q18 34 5 30Q-3 25 3 2Z','M3 8L11 1V30M4 30H18',
 'M1 7Q7 -4 15 3Q21 10 3 30H18','M1 4Q20 -5 14 10L8 14Q25 18 13 29Q7 33 1 27',
 'M14 30V1L1 21H19','M17 1H3L2 14Q19 8 17 23Q14 35 1 28',
 'M16 2Q1 -1 1 21Q4 37 16 27Q22 9 2 15','M1 2H18L6 30',
 'M9 15C-9 7 8 -6 16 5C22 16 -6 15 3 28C12 37 27 22 9 15Z',
 'M16 15Q1 23 1 7Q6 -5 16 4Q21 28 4 30'
];
// Sample the local glyphs into one distorted stroke layer, without exposing
// the digit strings or reusable per-digit SVG elements to the browser.
function drawDigit(num,i) {
  const dx=12+i*32+random(5),dy=10+random(6),slant=(random(35)-17)/100,phase=random(10);
  let x=0,y=0,start,output='';
  for(const command of shapes[num].match(/[A-Z][^A-Z]*/g)){
    const op=command[0], values=command.slice(1).trim().split(/ +/).map(Number);
    if(op==='M'){[x,y]=start=values;continue;}
    const points=[[x,y]];
    if(op==='Z')points.push(start);
    else if(op==='H')points.push([values[0],y]);
    else if(op==='V')points.push([x,values[0]]);
    else for(let j=0;j<values.length;j+=2)points.push(values.slice(j,j+2));
    const steps=8+random(6);
    for(let k=0;k<=steps;k++){
      const t=k/steps;
      let layer=points;
      while(layer.length>1)layer=layer.slice(1).map((p,j)=>p.map((v,a)=>layer[j][a]*(1-t)+v*t));
      const [u,v]=layer[0];
      output+=(k?'L':'M')+Math.round(dx+u+slant*(v-15)+Math.sin(phase+v/6))+' '+Math.round(dy+v+Math.cos(phase+u/6));
    }
    [x,y]=points.at(-1);
  }
  return output;
}
function picture(answer) {
  const strokes = `<path d="${[...answer].map(drawDigit).join('')}"/>`;
  const lines = Array.from({length:4},()=>`<path d="M0 ${random(56)} Q80 ${random(76)} 178 ${random(56)}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="178" height="56"><rect width="100%" height="100%" fill="#eaf3ff"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#103758" stroke-width="3.5">${strokes}</g><g stroke="#2076aa" opacity=".48">${lines}</g></g></svg>`;
  return 'data:image/svg+xml;base64,' + btoa(svg);
}
export async function createCheck(env,action) {
  const id=crypto.randomUUID(), answer=Array.from({length:5},()=>random(10)).join('');
  const now=Date.now();
  await env.DB.prepare('DELETE FROM shahrak_human_checks WHERE expires<=?').bind(now).run();
  await env.DB.prepare('INSERT INTO shahrak_human_checks(id,action,answer,expires) VALUES(?,?,?,?)').bind(id,action,answer,now+180000).run();
  return {id,image:picture(answer)};
}
export async function checkHuman(env,token,action) {
  if(typeof token!=='string'|| !/^[0-9a-f-]{36}:[0-9]{5}$/.test(token))return 'guard_failed';
  const [id,answer]=token.split(':');
  const row=await env.DB.prepare('DELETE FROM shahrak_human_checks WHERE id=? RETURNING action,answer,expires').bind(id).first();
  if(!row||row.action!==action||row.expires<=Date.now()||row.answer!==answer)return 'guard_failed';
}

export async function allowPhone(env, phone, consume) {
  return await consume(env,'shahrak-otp-minute',phone,1,60) &&
    await consume(env,'shahrak-otp-hour',phone,5,3600);
}
