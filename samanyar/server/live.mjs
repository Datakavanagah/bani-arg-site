// Wake the signed-in client; never stream records or notification bodies.
export function live(app){
 const groups=new Map();
 app.get('/api/notices/live',(req,res)=>{
  const {org,id}=res.locals.user;
  if(req.query.actor!==id)return res.sendStatus(401);
  const clients=groups.get(org)??new Set();
  groups.set(org,clients);
  res.set({'Content-Type':'text/event-stream','Cache-Control':'no-store'});
  res.write('retry: 5000\n: ready\n\n');
  clients.add(res);
  const pulse=setInterval(()=>res.write(': pulse\n\n'),20000);
  const renew=setTimeout(()=>res.end(),300000);
  res.on('close',()=>{
   clearInterval(pulse);clearTimeout(renew);clients.delete(res);
   if(!clients.size)groups.delete(org);
  });
 });
 app.use('/api',(req,res,next)=>{
  if(!['GET','HEAD'].includes(req.method)&&!['/copilot','/archive/read'].includes(req.path)){
   const org=res.locals.user.org;
   res.once('finish',()=>{
    if(res.statusCode<300)for(const client of groups.get(org)??[])client.write('data: refresh\n\n');
   });
  }
  next();
 });
}
