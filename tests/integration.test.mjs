import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, rm, readFile, readdir } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {DECLARATION_VERSION} from '../dist/server/saman-participation.js';

const projectRoot = new URL("../", import.meta.url);

async function availablePort() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function waitFor(url, child) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`application exited with ${child.exitCode}`);
    try { if ((await fetch(url)).ok) return; } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("application did not become ready");
}

function pngFile(name) {
  const bytes=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64");
  return new File([bytes], name, { type:"image/png" });
}

async function expectStatus(response, expected) {
  if (response.status !== expected) assert.fail(`expected HTTP ${expected}, received ${response.status}: ${await response.text()}`);
}

test('content migrations retain existing posts and create editable news items', async () => {
  const db=new DatabaseSync(':memory:');
  try {
    const initial=await readFile(new URL('../drizzle/0000_lush_korath.sql',import.meta.url),'utf8');
    db.exec(initial);
    db.exec("INSERT INTO posts(id,title,excerpt,category,status) VALUES(1,'Existing','Existing text','Existing','draft'),(7,'Another','Another text','Existing','published')");
    db.exec(await readFile(new URL('../drizzle/0007_content_editor.sql',import.meta.url),'utf8'));
    db.exec(await readFile(new URL('../drizzle/0008_saman_groundbreaking_news.sql',import.meta.url),'utf8'));
    db.exec((await readFile(new URL('../drizzle/0009_news_images.sql',import.meta.url),'utf8')).replaceAll('--> statement-breakpoint',''));
    db.exec((await readFile(new URL('../drizzle/0010_saman_construction_videos.sql',import.meta.url),'utf8')).replaceAll('--> statement-breakpoint',''));
    assert.equal(db.prepare('SELECT title FROM posts WHERE id=1').get().title,'Existing');
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM posts WHERE content_type=?').get('news').count,6);
    assert.equal(db.prepare('SELECT published_at FROM posts WHERE source_key=?').get('saman-groundbreaking-1405').published_at,'2026-11-28 08:00:00');
    assert.equal(db.prepare('SELECT image_key FROM posts WHERE source_key=?').get('saman-access-road').image_key,'/assets/saman-access-road-thumbnail.jpg');
    assert.equal(db.prepare('SELECT image_key FROM posts WHERE source_key=?').get('saman-service-technology-park').image_key,'/assets/saman-service-technology-park.jpg');
    assert.equal(db.prepare('SELECT published_at FROM posts WHERE source_key=?').get('saman-site-preparation-1405-08-21').published_at,'2026-11-12 08:00:00');
    assert.equal(db.prepare('SELECT published_at FROM posts WHERE source_key=?').get('saman-excavation-1405-08-28').published_at,'2026-11-19 08:00:00');
    assert.equal(db.prepare('SELECT title FROM posts WHERE id=7').get().title,'Another');
    const visitMigration=(await readFile(new URL('../drizzle/0012_saman_bank_maskan_visit.sql',import.meta.url),'utf8')).replaceAll('--> statement-breakpoint','');
    db.exec(visitMigration);db.exec(visitMigration);
    const visit=db.prepare('SELECT * FROM posts WHERE source_key=?').get('saman-bank-maskan-visit-1405-09-18');
    assert.equal(visit.published_at,'2026-12-09 08:00:00');
    assert.equal(db.prepare('SELECT COUNT(*) count FROM posts WHERE source_key=?').get(visit.source_key).count,1);
    assert.equal(db.prepare('SELECT image_key FROM posts WHERE source_key=?').get('saman-karafarin-agreement').image_key,'/assets/saman-karafarin-agreement.webp');
    db.prepare('UPDATE posts SET image_key=? WHERE source_key=?').run('uploads/custom-cover.png','saman-karafarin-agreement');db.exec(visitMigration);
    assert.equal(db.prepare('SELECT image_key FROM posts WHERE source_key=?').get('saman-karafarin-agreement').image_key,'uploads/custom-cover.png');
  } finally { db.close(); }
});

test('document review and user management are separate dashboard workflows', async () => {
  const adminScript=await readFile(new URL('../dist/client/shahrak/admin/admin.js',import.meta.url),'utf8');
  assert.match(adminScript,/function documentReviewCard/);
  assert.match(adminScript,/function userManagementCard/);
  assert.match(adminScript,/document_review_status/);
  assert.match(adminScript,/data-document-decision="approved"/);
  assert.match(adminScript,/data-document-decision="rejected"/);
  assert.match(adminScript,/document_review_status:decision\.dataset\.documentDecision/);
});

test('new partner organizations and supplied logos are published in the partners directory', async () => {
  const partners=await readFile(new URL('../dist/client/partners/index.html',import.meta.url),'utf8');
  for(const name of ['بانک کارآفرین','پیمانکاری فلاح','شرکت تربت پاک','انجمن انبوه‌سازان تهران','شرکت پترونیل']) assert.match(partners,new RegExp(name));
  for(const asset of ['partner-bank-karafarin-small.webp','partner-torbat-pak.png','partner-tehran-builders-association.png','partner-petrosvil.jpg']) assert.match(partners,new RegExp(asset.replace('.','\\.')));
  assert.match(partners,/partner-fallah-logo/);
  assert.match(partners,/partner-association-logo/);
});

test('registration flow validates signing before SMS and survives a page refresh', async () => {
  const [server,client]=await Promise.all([
    readFile(new URL('../dist/server/index.js',import.meta.url),'utf8'),
    readFile(new URL('../dist/client/shahrak/register/register.js',import.meta.url),'utf8'),
  ]);
  const start=server.indexOf('url.pathname === "/api/fukatis/register"');
  const secretCheck=server.indexOf('!fukatisSessionSecret(env)',start);
  const formRead=server.indexOf('request.formData()',start);
  const tokenCreation=server.indexOf('const continuationToken = await createFukatisToken',start);
  const smsSend=server.indexOf('await issueChallenge(env, "registration"',start);
  assert.ok(secretCheck>start&&secretCheck<formRead);
  assert.ok(tokenCreation>formRead&&tokenCreation<smsSend);
  assert.match(client,/sessionStorage\.setItem\(storageKey/);
  assert.match(client,/\/api\/fukatis\/verify\/resend/);
});

test("Node production runtime completes registration, OTP, finalization, login and encrypted backup", { timeout:30_000 }, async () => {
  const [appPort, smsPort] = await Promise.all([availablePort(), availablePort()]);
  const dataDirectory = await mkdtemp(join(tmpdir(), "bani-arg-integration-"));
  let lastSms = null;
  let lastSmsApiKey = null;
  const smsServer = createServer(async (request, response) => {
    const chunks=[]; for await (const chunk of request) chunks.push(chunk);
    lastSmsApiKey=request.headers["x-api-key"]||null;
    lastSms=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    response.writeHead(200,{"content-type":"application/json"});response.end('{"status":1,"message":"ok","data":{"messageId":89545112,"cost":1}}');
  });
  await new Promise((resolve) => smsServer.listen(smsPort,"127.0.0.1",resolve));

  const child=spawn(process.execPath,["runtime/node-server.mjs"],{
    cwd:new URL(".",projectRoot),stdio:["ignore","pipe","pipe"],
    env:{...process.env,PORT:String(appPort),HOST:"127.0.0.1",DATA_DIR:dataDirectory,
      ADMIN_USERNAME:"integration-admin",ADMIN_PASSWORD:"AdminPass1234",ADMIN_SESSION_SECRET:"a".repeat(48),
      FUKATIS_SESSION_SECRET:"e".repeat(48),
      FUKATIS_ADMIN_USERNAME:"city-admin",FUKATIS_ADMIN_PASSWORD_HASH:"pbkdf2$100000$BwcHBwcHBwcHBwcHBwcHBw$wQIBzuA34IR8QG0efyK4zUjRl5EVVjr5ENGRVW3QiA0",
      OTP_SECRET:"b".repeat(48),RATE_LIMIT_SECRET:"c".repeat(48),INTEGRATIONS_ENCRYPTION_KEY:"d".repeat(48),
      SMS_PROVIDER:"sms.ir",SMS_API_URL:`http://127.0.0.1:${smsPort}/send`,SMS_API_KEY:"test-only",SMS_IR_TEMPLATE_ID:"100000",SMS_IR_PARAMETER_NAME:"CODE"},
  });
  let childOutput="";child.stdout.on("data",(chunk)=>childOutput+=chunk);child.stderr.on("data",(chunk)=>childOutput+=chunk);
  const base=`http://127.0.0.1:${appPort}`;
  const resetRateWindows=()=>{const c=new DatabaseSync(join(dataDirectory,'bani-arg.sqlite'));c.exec('UPDATE request_limits SET window_started=0');c.close();};
  const request=async(path,options={})=>{
    const action=({'/api/fukatis/login':'login','/api/fukatis/register':'register','/api/fukatis/reset-password/request':'reset','/api/fukatis/verify/resend':'resend'})[path];
    if(action&&options.method==='POST'){
      const {id}=await (await fetch(base+'/api/fukatis/human-check?action='+action)).json();
      const db=new DatabaseSync(join(dataDirectory,'bani-arg.sqlite'));
      try {
        const humanToken=id+':'+db.prepare('SELECT answer FROM shahrak_human_checks WHERE id=?').get(id).answer;
        if(options.body instanceof FormData)options.body.set('humanToken',humanToken);
        else options.body=JSON.stringify({...JSON.parse(options.body),humanToken});
      }finally{db.close()}
    }
    return fetch(`${base}${path}`,{...options,headers:{origin:base,...options.headers}});
  };
  try {
    await waitFor(`${base}/api/health`,child);
    const bareLogin=humanToken=>fetch(base+'/api/fukatis/login',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({humanToken})});
    await expectStatus(await bareLogin(),403);
    const checks=new DatabaseSync(join(dataDirectory,'bani-arg.sqlite'));
    try {
      for(const mode of ['wrong','expired','different','valid']){
        const res=await request('/api/fukatis/human-check?action='+(mode==='different'?'register':'login'));
        const payload=await res.json();
        assert.deepEqual(Object.keys(payload).sort(),['id','image']);
        const {id}=payload;
        const {answer}=checks.prepare('SELECT answer FROM shahrak_human_checks WHERE id=?').get(id);
        if(mode==='expired')checks.prepare('UPDATE shahrak_human_checks SET expires=0 WHERE id=?').run(id);
        const code=mode==='wrong'?String((Number(answer)+1)%100000).padStart(5,'0'):answer;
        await expectStatus(await bareLogin(id+':'+code),mode==='valid'?401:403);
        assert.equal(checks.prepare('SELECT COUNT(*) AS n FROM shahrak_human_checks WHERE id=?').get(id).n,0);
      }
    }finally{checks.close()}
    resetRateWindows();
    const migrationBackups=await readdir(join(dataDirectory,'migration-backups'));assert.equal(migrationBackups.length,1);
    const migrationCopy=new DatabaseSync(join(dataDirectory,'migration-backups',migrationBackups[0]),{readOnly:true});try{assert.equal(Object.values(migrationCopy.prepare('PRAGMA quick_check').get())[0],'ok');assert.ok(migrationCopy.prepare("SELECT name FROM sqlite_master WHERE name='fukatis_registrations'").get());assert.equal(migrationCopy.prepare("SELECT name FROM sqlite_master WHERE name='security_events'").get(),undefined);}finally{migrationCopy.close();}
    const newsPath='/news/arak-wastewater-investment-1405-09-23/';const newsPage=await request(newsPath);await expectStatus(newsPage,200);const newsHtml=await newsPage.text();assert.match(newsHtml,/NewsArticle/);assert.match(newsHtml,/2026-12-14T08:00:00Z/);assert.match(newsHtml,/width="1280" height="577"/);assert.match(newsHtml,/سرمایه‌گذاری مشترک/);const cover=newsHtml.match(/class="news-article-image"[^>]+src="([^"]+)"/);assert.ok(cover);const photo=await request(cover[1]);await expectStatus(photo,200);assert.match(photo.headers.get('content-type'),/image\/webp/);
    for(const listing of ['/news/','/shahrak/','/shahrak/documents/','/sitemap-content.xml']){const page=await request(listing);await expectStatus(page,200);assert.ok((await page.text()).includes('arak-wastewater-investment-1405-09-23'));}

    for(const page of ['/','/shahrak/','/shahrak/register/']){
      const response=await request(page),html=await response.text();
      assert.equal(response.status,200);
      assert.equal((html.match(/data-bani-foundation/g)||[]).length,1);
      assert.match(html,/\/assets\/site-foundation\.js/);
      assert.ok(!html.includes('zibal-trust-v4.js')); // No remote executable in account pages.
    }
    await expectStatus(await request("/api/internal/daily-backup",{method:"POST"}),401);

    const videoRange = await request("/assets/project-news-01.mp4", { headers: { range:"bytes=0-1023" } });
    await expectStatus(videoRange, 206);
    assert.equal(videoRange.headers.get("accept-ranges"), "bytes");
    assert.equal(videoRange.headers.get("content-range"), "bytes 0-1023/25775779");
    assert.equal((await videoRange.arrayBuffer()).byteLength, 1024);

    const supportChat=await request("/api/support-chat",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({message:"پیشرفت پروژه سامان چقدر است؟",history:[]})});
    await expectStatus(supportChat,200);
    const supportPayload=await supportChat.json();
    assert.equal(supportPayload.data.mode,"knowledge");
    assert.match(supportPayload.data.answer,/۱۰ درصد/);

    const addressChat=await request("/api/support-chat",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({message:"آدرس دفتر بانی ارگ کجاست؟",history:[]})});
    await expectStatus(addressChat,200);
    assert.match((await addressChat.json()).data.answer,/استان مرکزی، شهر اراک، عباس آباد، کوچه عضد ۲، ساختمان صدف، طبقه همکف، واحد ۳۶/);

    const chartChat=await request("/api/support-chat",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({message:"چارت سازمانی و اعضای تیم چه کسانی هستند؟",history:[]})});
    await expectStatus(chartChat,200);
    const chartAnswer=(await chartChat.json()).data.answer;
    assert.match(chartAnswer,/پنج معاونت/);
    assert.match(chartAnswer,/نام اشخاص.*منتشر نشده/);

    const newsChat=await request("/api/support-chat",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({message:"آخرین اخبار پروژه چیست؟",history:[]})});
    await expectStatus(newsChat,200);
    const newsAnswer=(await newsChat.json()).data.answer;
    assert.match(newsAnswer,/آخرین خبرهای منتشرشده/);
    assert.match(newsAnswer,/مجتمع صنفی سامان/);

    for(const question of ['این پروژه به صرفه هست؟','چه ریسک‌هایی دارد؟','با طلا مقایسه کن']){
      const answerResponse=await request('/api/support-chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:question,history:[]})});await expectStatus(answerResponse,200);const answer=(await answerResponse.json()).data;assert.equal(answer.mode,'knowledge');assert.match(answer.answer,/سود نقدی/);assert.ok(answer.answer.length>200);
    }

    const cityAdminLogin=await request("/api/fukatis/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:"city-admin",password:"CityPass1234"})});
    await expectStatus(cityAdminLogin,200);
    assert.equal((await cityAdminLogin.json()).role,"admin");
    const cityAdminCookie=cityAdminLogin.headers.get("set-cookie")?.split(";")[0];assert.ok(cityAdminCookie);

    const form=new FormData();
    Object.entries({full_name:"کاربر تست یکپارچه",phone:"09120000001",username:"integration_user",password:"UserPass1234",national_id:"0012345678",license_number:"TEST-1",property_type:"A",bank_loan:"0"}).forEach(([key,value])=>form.set(key,value));
    form.set("identity_file",pngFile("identity.png"));form.set("license_file",pngFile("license.png"));
    form.set('accept_consultation','1');
    await expectStatus(await request('/api/fukatis/register',{method:'POST',body:form}),422);
    form.set('accept_terms','1');form.set('terms_version','stale');
    await expectStatus(await request('/api/fukatis/register',{method:'POST',body:form}),422);
    form.set('terms_version','saman-2026-12-13-v1');
    const registerResponse=await request("/api/fukatis/register",{method:"POST",body:form});
    await expectStatus(registerResponse,201);
    const registration=await registerResponse.json();
    const otp=String(lastSms?.parameters?.find((item)=>item.name==="CODE")?.value||"");assert.match(otp,/^\d{6}$/);
    assert.equal(lastSms.mobile,"09120000001");
    assert.equal(lastSms.templateId,100000);
    assert.equal(lastSmsApiKey,"test-only");

    const unverifiedLogin=await request("/api/fukatis/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:"integration_user",password:"UserPass1234"})});
    await expectStatus(unverifiedLogin,200);
    const pendingContinuation=await unverifiedLogin.json();
    assert.equal(pendingContinuation.role,"registration");
    assert.equal(pendingContinuation.step,2);
    assert.equal(unverifiedLogin.headers.get('set-cookie'),null,'unverified user receives no dashboard session');
    const phoneLogin=await request('/api/fukatis/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'09120000001',password:'UserPass1234'})});
    await expectStatus(phoneLogin,200);assert.equal((await phoneLogin.json()).step,2);
    await expectStatus(await request('/api/fukatis/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'09120000001',password:'WrongPass1234'})}),401);
    const resume=(token)=>request('/api/fukatis/registration/resume',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token})});
    await expectStatus(await resume('invalid'),401);
    await expectStatus(await request('/api/fukatis/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'integration_user',password:'WrongPass1234'})}),401);
    assert.equal((await (await resume(pendingContinuation.token)).json()).step,2);
    const sessionWithoutOtp=await (await request('/api/fukatis/session')).json();assert.equal(sessionWithoutOtp.authenticated,false);

    const verifyResponse=await request("/api/fukatis/verify",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token:registration.token,code:otp})});
    await expectStatus(verifyResponse,200);
    assert.equal((await (await resume(pendingContinuation.token)).json()).step,3,'server state overrides old client step');
    const verifiedLogin=await request('/api/fukatis/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'integration_user',password:'UserPass1234'})});
    const verifiedContinuation=await verifiedLogin.json();assert.equal(verifiedContinuation.role,'registration');assert.equal(verifiedContinuation.step,3);
    const afterOtp=await (await request("/api/fukatis/admin-summary",{headers:{cookie:cityAdminCookie}})).json();
    const pendingReview=afterOtp.data.registrations.find((item)=>item.username==="integration_user");
    assert.equal(pendingReview.status,"verified");
    assert.equal(pendingReview.document_review_status,"pending");
    assert.equal(afterOtp.data.reporting.accounts.total,afterOtp.data.kpis.registrations);
    assert.ok(afterOtp.data.reporting.accounts.incomplete>=1);
    assert.equal(afterOtp.data.reporting.finance.verified_rial,0);
    await expectStatus(await request('/api/fukatis/admin-summary'),401);
    assert.equal(afterOtp.data.backup.daily_enabled,false);
    assert.equal(afterOtp.data.backup.last_run,null);
    assert.equal(afterOtp.data.backup.includes_uploaded_files,false);

    const finalForm=new FormData();finalForm.set("token",registration.token);finalForm.set("accept_readiness","1");finalForm.set('declaration_version',DECLARATION_VERSION);finalForm.set("confirm_identity","1");finalForm.set("signature_file",pngFile("signature.png"));
    finalForm.set('declaration_version','stale-version');await expectStatus(await request('/api/fukatis/finalize',{method:'POST',body:finalForm}),409);finalForm.set('declaration_version',DECLARATION_VERSION);
    const finalizeResponse=await request("/api/fukatis/finalize",{method:"POST",body:finalForm});
    await expectStatus(finalizeResponse,200);
    const consultationCookie=finalizeResponse.headers.get('set-cookie')?.split(';')[0];assert.ok(consultationCookie);
    const consultationSummary=await (await request('/api/fukatis/payment/summary',{headers:{cookie:consultationCookie}})).json();
    assert.equal(consultationSummary.consultation_required,true);assert.equal(consultationSummary.consultation_paid,false);
    assert.equal(consultationSummary.invoices.length,1);assert.equal(consultationSummary.invoices[0].amount_rial,10000000);
    await expectStatus(await request('/api/fukatis/payment/create',{method:'POST',headers:{cookie:consultationCookie,'content-type':'application/json'},body:JSON.stringify({invoice_id:consultationSummary.invoices[0].id,amount:1})}),503);
    await expectStatus(await request('/api/fukatis/registrations/'+pendingReview.id,{method:'PATCH',headers:{cookie:cityAdminCookie,'content-type':'application/json'},body:JSON.stringify({status:'approved'})}),409);
    await expectStatus(await request('/api/fukatis/admin/invoices'),401);
    await expectStatus(await request('/api/fukatis/admin/invoices',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}),401);
    assert.equal((await (await resume(verifiedContinuation.token)).json()).step,4);
    const secondFinalForm=new FormData();secondFinalForm.set("token",registration.token);secondFinalForm.set("signature_file",pngFile("signature.png"));
    const secondFinalize=await request("/api/fukatis/finalize",{method:"POST",body:secondFinalForm});
    await expectStatus(secondFinalize,200);
    const properties=await (await request("/api/fukatis/properties")).json();
    assert.equal(properties.project_units,200);assert.deepEqual(properties.data,[],"property selection is retired");
    const participation=await (await request('/api/fukatis/participation/summary',{headers:{cookie:consultationCookie}})).json();
    await expectStatus(await request('/api/fukatis/participation/summary'),401);
    await expectStatus(await request('/api/fukatis/participation/leaderboard'),401);
    assert.equal(participation.declaration.version,DECLARATION_VERSION);assert.equal(participation.sms.state,'pending');assert.equal(participation.wallet.balance_rial,0);
    const records=new DatabaseSync(join(dataDirectory,'bani-arg.sqlite'));
    try {assert.equal(records.prepare('SELECT COUNT(*) n FROM participation_declarations').get().n,1);assert.equal(records.prepare('SELECT COUNT(*) n FROM readiness_sms_outbox').get().n,1);assert.equal(records.prepare('SELECT COUNT(*) n FROM fukatis_capacity_reservations').get().n,0);}finally{records.close();}

    const login=await request("/api/fukatis/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:"integration_user",password:"UserPass1234"})});
    await expectStatus(login,200);
    assert.equal((await login.json()).role,'user');

    const accountPath='/api/fukatis/admin/accounts/'+pendingReview.id;
    await expectStatus(await request(accountPath),401);
    await expectStatus(await request(accountPath,{headers:{cookie:consultationCookie}}),401);
    await expectStatus(await request(accountPath+'/wallet',{method:'POST',headers:{cookie:consultationCookie,'content-type':'application/json'},body:JSON.stringify({})}),401);
    const accountBody={reason:'آزمون حذف و بازیابی حساب',confirm_username:'integration_user'};
    await expectStatus(await request(accountPath+'/archive',{method:'POST',headers:{cookie:cityAdminCookie,'content-type':'application/json'},body:JSON.stringify(accountBody)}),200);
    assert.equal((await (await request('/api/fukatis/session',{headers:{cookie:consultationCookie}})).json()).authenticated,false);
    await expectStatus(await resume(verifiedContinuation.token),401);
    await expectStatus(await request('/api/fukatis/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'integration_user',password:'UserPass1234'})}),403);
    await expectStatus(await request(accountPath+'/restore',{method:'POST',headers:{cookie:cityAdminCookie,'content-type':'application/json'},body:JSON.stringify(accountBody)}),200);
    assert.equal((await (await request('/api/fukatis/session',{headers:{cookie:consultationCookie}})).json()).authenticated,false,'restoration must not revive old sessions');
    // Start the next login scenario in a fresh rate-limit window in this disposable database only.
    const rateClock=new DatabaseSync(join(dataDirectory,'bani-arg.sqlite'));try{rateClock.exec('UPDATE request_limits SET window_started=0');}finally{rateClock.close();}
    const cityHeaders={cookie:cityAdminCookie,'content-type':'application/json'};
    // Exercise sensitive management authorization boundaries against a real local runtime.
    for(const path of ['/api/fukatis/admin-summary','/api/fukatis/registrations','/api/fukatis/admin/invoices','/api/fukatis/admin/notifications','/api/fukatis/admin/sms-delivery','/api/fukatis/admin/security-events','/api/fukatis/admin/activity','/api/fukatis/admin/participation-access','/api/fukatis/admin/support','/api/fukatis/admin/site-config','/api/fukatis/documents/'+pendingReview.id+'/identity','/api/admin/external-services','/api/admin/backups/status']){
      await expectStatus(await request(path),401);
      await expectStatus(await request(path,{headers:{cookie:consultationCookie}}),401);
    }
    for(const [path,method] of [['/api/fukatis/admin/settings','PUT'],['/api/fukatis/admin/invoices','POST'],['/api/fukatis/admin/notifications','POST'],['/api/fukatis/admin/support?user='+pendingReview.id,'POST'],['/api/fukatis/admin/site-config','PUT'],[accountPath+'/wallet','POST']]){
      const denied=await request(path,{method,headers:{...cityHeaders,origin:'https://untrusted.invalid'},body:'{}'});
      await expectStatus(denied,403);assert.equal((await denied.json()).error,'invalid_origin');
    }
    const configPath='/api/fukatis/admin/site-config';
    const saveConfig=(mode,title)=>request(configPath,{method:'PUT',headers:cityHeaders,body:JSON.stringify({mode,config:{content:{hero_title:title}},note:'isolated integration test'})});
    await expectStatus(await saveConfig('draft','draft integration title'),200);
    let configState=await (await request(configPath,{headers:cityHeaders})).json();assert.equal(configState.draft.content.hero_title,'draft integration title');assert.notEqual(configState.published.content.hero_title,'draft integration title');
    const draftRevision=configState.revisions[0].id;
    await expectStatus(await saveConfig('publish','published integration title'),200);
    configState=await (await request(configPath,{headers:cityHeaders})).json();assert.equal(configState.published.content.hero_title,'published integration title');
    await expectStatus(await request(configPath+'/revisions/'+draftRevision+'/restore',{method:'POST',headers:cityHeaders,body:'{}'}),200);
    configState=await (await request(configPath,{headers:cityHeaders})).json();assert.equal(configState.published.content.hero_title,'draft integration title');

    const newLogin=await request('/api/fukatis/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'integration_user',password:'UserPass1234'})});const userCookie=newLogin.headers.get('set-cookie')?.split(';')[0];assert.ok(userCookie);
    for(const page of ['/shahrak/register/','/shahrak/login/','/shahrak/register/index.html','/shahrak/login/index.html']){
      const redirected=await request(page,{headers:{cookie:userCookie},redirect:'manual'});await expectStatus(redirected,302);assert.equal(redirected.headers.get('location'),'/shahrak/profile/');assert.match(redirected.headers.get('cache-control'),/no-store/);
      const adminRedirect=await request(page,{headers:cityHeaders,redirect:'manual'});await expectStatus(adminRedirect,302);assert.equal(adminRedirect.headers.get('location'),'/shahrak/admin/');
    }
    await expectStatus(await request('/shahrak/register/',{headers:{cookie:'fukatis_user=forged'},redirect:'manual'}),200);
    await expectStatus(await request('/api/fukatis/register',{method:'POST',headers:{cookie:userCookie,'content-type':'application/json'},body:'{}'}),409);
    await expectStatus(await request('/api/fukatis/admin/document-sms',{headers:{cookie:userCookie}}),401);
    const supportSend=(cookie,text,key=crypto.randomUUID(),path='/api/fukatis/support')=>request(path,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({message:text,request_id:key})});
    await expectStatus(await request('/api/fukatis/support'),401);await expectStatus(await request('/api/fukatis/admin/support',{headers:{cookie:userCookie}}),401);
    const supportKey=crypto.randomUUID();await expectStatus(await supportSend(userCookie,'پیام پشتیبانی آزمایشی',supportKey),201);await expectStatus(await supportSend(userCookie,'پیام پشتیبانی آزمایشی',supportKey),200);await expectStatus(await supportSend(userCookie,'متن متفاوت',supportKey),409);
    const threads=await (await request('/api/fukatis/admin/support',{headers:cityHeaders})).json();assert.ok(threads.data.some(x=>x.id===pendingReview.id));
    await expectStatus(await supportSend(cityAdminCookie,'پاسخ آزمایشی پشتیبان',crypto.randomUUID(),'/api/fukatis/admin/support?user='+pendingReview.id),201);
    const supportThread=await (await request('/api/fukatis/support?user=999',{headers:{cookie:userCookie}})).json();assert.equal(supportThread.data.length,2);assert.equal(supportThread.data[1].sender,'admin');
    const ai=body=>request('/api/fukatis/assistant',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});await expectStatus(await ai({message:'حداقل مبلغ چقدر است؟'}),422);const aiAnswer=await (await ai({message:'حداقل مبلغ چقدر است؟',ai_consent:true})).json();assert.match(aiAnswer.data.answer,/۱۰ هزار/);
    const consentDb=new DatabaseSync(join(dataDirectory,'bani-arg.sqlite'));try{const accepted=consentDb.prepare('SELECT terms_version,terms_accepted_at FROM fukatis_registrations WHERE id=?').get(pendingReview.id);assert.equal(accepted.terms_version,'saman-2026-12-13-v1');assert.ok(accepted.terms_accepted_at);}finally{consentDb.close();}
    const notificationsPath='/api/fukatis/admin/notifications';
    const notify=body=>request(notificationsPath,{method:'POST',headers:cityHeaders,body:JSON.stringify(body)});
    await expectStatus(await request(notificationsPath),401);await expectStatus(await request(notificationsPath,{headers:{cookie:userCookie}}),401);
    await expectStatus(await notify({target:'',title:'عنوان',message:'متن'}),422);
    await expectStatus(await notify({target:'all',title:'عنوان',message:'متن'}),422);
    await expectStatus(await notify({target:'missing-user',title:'عنوان',message:'متن'}),404);
    await expectStatus(await notify({target:'integration_user',title:'',message:'متن'}),422);
    const targeted=await notify({target:'integration_user',title:'اطلاعیه خصوصی <script>',message:'خط اول\nخط دوم'});await expectStatus(targeted,201);const targetedId=(await targeted.json()).id;assert.ok(targetedId);
    await expectStatus(await notify({target:'all',confirm_all:true,title:'اطلاعیه عمومی آزمون',message:'عمومی'}),201);
    const records2=new DatabaseSync(join(dataDirectory,'bani-arg.sqlite'));try{records2.exec("INSERT INTO fukatis_registrations(tracking_code,full_name,phone,username,password_hash,national_id,license_number,property_type,property_label,status,verified_at,signed_at) SELECT 'OTHER-TEST','کاربر دوم','09120000002','other_user',password_hash,'0000000000','TEST-2','PARTICIPATION','مشارکت','completed',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP FROM fukatis_registrations WHERE username='integration_user'");}finally{records2.close();}
    await expectStatus(await notify({target:'other_user',title:'اطلاعیه مخصوص نفر دوم',message:'خصوصی نفر دوم'}),201);
    const notices=(await (await request('/api/fukatis/profile',{headers:{cookie:userCookie}})).json()).notifications;assert.equal(notices.length,2);assert.ok(notices.some(n=>n.id===targetedId&&n.body==='خط اول\nخط دوم'));assert.ok(!notices.some(n=>n.title==='اطلاعیه مخصوص نفر دوم'));
    const otherLogin=await request('/api/fukatis/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'other_user',password:'UserPass1234'})});const otherCookie=otherLogin.headers.get('set-cookie')?.split(';')[0];assert.ok(otherCookie);const otherNotices=(await (await request('/api/fukatis/profile',{headers:{cookie:otherCookie}})).json()).notifications;assert.equal(otherNotices.length,2);const otherSupport=await (await request('/api/fukatis/support',{headers:{cookie:otherCookie}})).json();assert.equal(otherSupport.data.length,0);assert.ok(!otherNotices.some(n=>n.id===targetedId));
    const history=await request(notificationsPath,{headers:cityHeaders});await expectStatus(history,200);assert.equal((await history.json()).data.length,3);
    const review=(version,decision,reason)=>request('/api/fukatis/registrations/'+pendingReview.id,{method:'PATCH',headers:cityHeaders,body:JSON.stringify({document_review_status:decision,document_version:version,rejection_reason:reason})});
    await expectStatus(await request('/api/fukatis/registrations/'+pendingReview.id,{method:'PATCH',headers:{cookie:userCookie,'content-type':'application/json'},body:JSON.stringify({document_review_status:'rejected',document_version:1,rejection_reason:'تلاش غیرمجاز کاربر'})}),401);
    await expectStatus(await review(1,'rejected',''),422);
    await expectStatus(await review(1,'rejected','تصویر جواز خوانا نیست؛ تصویر واضح ارسال کنید.'),200);
    const rejectedProfile=(await (await request('/api/fukatis/profile',{headers:{cookie:userCookie}})).json());assert.equal(rejectedProfile.user.document_review_status,'rejected');assert.match(rejectedProfile.user.document_rejection_reason,/خوانا نیست/);assert.ok(rejectedProfile.notifications.some(n=>n.title==='مدارک شما نیاز به اصلاح دارد'&&n.body.includes('خوانا نیست')));
    const replacements=(file)=>{const f=new FormData();f.set('document_version','1');f.set('request_id',crypto.randomUUID());if(file)f.set('license_file',file);return f;};
    const uploadDocs=(f,cookie=userCookie)=>request('/api/fukatis/participation/documents',{method:'POST',headers:{cookie},body:f});
    await expectStatus(await request('/api/fukatis/participation/documents',{method:'POST',body:replacements(pngFile('license.png'))}),401);
    await expectStatus(await uploadDocs(replacements()),422);
    await expectStatus(await uploadDocs(replacements(new File(['fake-image'], 'fake.png',{type:'image/png'}))),422);
    await expectStatus(await uploadDocs(replacements(pngFile('other-account.png')),otherCookie),409);
    const rejectedBefore=await (await request('/api/fukatis/profile',{headers:{cookie:userCookie}})).json();assert.equal(rejectedBefore.user.document_review_status,'rejected');
    const originalDocuments=new DatabaseSync(join(dataDirectory,'bani-arg.sqlite'));const oldDocuments=originalDocuments.prepare('SELECT identity_object_key,license_object_key,signature_object_key FROM fukatis_registrations WHERE id=?').get(pendingReview.id);originalDocuments.close();
    const corrected=replacements(pngFile('correct-license.png'));const concurrentUploads=await Promise.all([uploadDocs(corrected),uploadDocs(corrected)]);assert.ok(concurrentUploads.some(r=>r.status===200));assert.ok(concurrentUploads.every(r=>[200,409].includes(r.status)));await expectStatus(await uploadDocs(corrected),200);
    const afterResubmission=(await (await request('/api/fukatis/profile',{headers:{cookie:userCookie}})).json()).user;assert.equal(afterResubmission.document_review_status,'pending');assert.equal(afterResubmission.document_version,2);assert.equal(afterResubmission.document_rejection_reason,'');
    const revisionRecords=new DatabaseSync(join(dataDirectory,'bani-arg.sqlite'));try{const current=revisionRecords.prepare('SELECT identity_object_key,license_object_key,signature_object_key FROM fukatis_registrations WHERE id=?').get(pendingReview.id);assert.equal(current.identity_object_key,oldDocuments.identity_object_key);assert.notEqual(current.license_object_key,oldDocuments.license_object_key);assert.equal(current.signature_object_key,oldDocuments.signature_object_key);assert.equal(revisionRecords.prepare('SELECT COUNT(*) n FROM document_upload_revisions').get().n,1);assert.throws(()=>revisionRecords.exec('DELETE FROM document_upload_revisions'),/document_history_immutable/);}finally{revisionRecords.close();}
    await expectStatus(await review(1,'approved',''),409);await expectStatus(await review(2,'rejected','جواز هنوز خوانا نیست؛ دوباره اصلاح کنید.'),200);const secondReject=(await (await request('/api/fukatis/profile',{headers:{cookie:userCookie}})).json());assert.equal(secondReject.user.document_review_status,'rejected');assert.ok(secondReject.notifications.some(n=>n.body.includes('هنوز خوانا نیست')));const again=replacements(pngFile('second-correction.png'));again.set('document_version','2');await expectStatus(await uploadDocs(again),200);await expectStatus(await review(3,'approved',''),200);await expectStatus(await review(3,'approved',''),409);
    assert.equal((await (await request('/api/fukatis/profile',{headers:{cookie:userCookie}})).json()).user.document_review_status,'approved');
    await expectStatus(await uploadDocs(replacements(pngFile('another.png'))),409);

    await expectStatus(await request(accountPath+'/archive',{method:'POST',headers:cityHeaders,body:JSON.stringify(accountBody)}),200);await expectStatus(await notify({target:'integration_user',title:'عنوان',message:'متن'}),404);await expectStatus(await request(accountPath+'/restore',{method:'POST',headers:cityHeaders,body:JSON.stringify(accountBody)}),200);
    for(const amount of ['-1000','1.5','abc1000','1e6'])await expectStatus(await request('/api/fukatis/admin/transactions',{method:'POST',headers:cityHeaders,body:JSON.stringify({username:'integration_user',reference:'manual-test',amount_toman:amount,status:'approved'})}),422);
    await expectStatus(await request('/api/fukatis/admin/transactions',{method:'POST',headers:cityHeaders,body:JSON.stringify({username:'integration_user',reference:'manual-test',amount_toman:'۱٬۰۰۰',status:'approved'})}),201);
    await expectStatus(await request('/api/fukatis/admin/license-codes',{method:'POST',headers:cityHeaders,body:JSON.stringify({license_code:'TEST-LICENSE',title:'تست کد جواز',status:'active'})}),200);
    await expectStatus(await request('/api/fukatis/admin/license-codes',{method:'POST',headers:cityHeaders,body:JSON.stringify({license_code:'!',title:'نامعتبر'})}),422);
    await expectStatus(await request('/api/fukatis/admin/settings',{method:'PUT',headers:cityHeaders,body:JSON.stringify({support_phone:'08600000000',project_status:'تست محلی'})}),200);
    const citySummary=(await (await request('/api/fukatis/admin-summary',{headers:cityHeaders})).json()).data;assert.ok(citySummary.licenseCodes.some(r=>r.license_code==='TEST-LICENSE'));assert.equal(citySummary.settings.support_phone,'08600000000');assert.equal(citySummary.reporting.wallet.balance_rial,0,'manual receipt is not a wallet credit');
    await expectStatus(await request('/api/posts',{method:'POST',headers:cityHeaders,body:JSON.stringify({title:'خبر پیش‌نویس تست مدیریت شهرک',excerpt:'آزمون',body:'متن آزمون',content_type:'news',status:'draft'})}),201);
    lastSms=null;
    const resetRequest=await request("/api/fukatis/reset-password/request",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:"integration_user",phone:"09120000001",national_id:"0012345678"})});
    await expectStatus(resetRequest,200);
    const reusedOtp=String(lastSms?.parameters?.find((item)=>item.name==="CODE")?.value||"");
    const reused=await request('/api/fukatis/reset-password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'integration_user',password:'UserPass1234',code:reusedOtp})});await expectStatus(reused,422);assert.equal((await reused.json()).error,'password_reused');
    resetRateWindows();
    await expectStatus(await request('/api/fukatis/reset-password/request',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'integration_user',phone:'09120000001',national_id:'0012345678'})}),200);
    const resetOtp=String(lastSms?.parameters?.find((item)=>item.name==="CODE")?.value||"");assert.match(resetOtp,/^\d{6}$/);
    const reset=await request("/api/fukatis/reset-password",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:"integration_user",password:"NewPass1234",code:resetOtp})});
    await expectStatus(reset,200);
    await expectStatus(await resume(verifiedContinuation.token),401);

    const adminLogin=await request("/api/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:"integration-admin",password:"AdminPass1234"})});
    await expectStatus(adminLogin,200);
    const adminCookie=adminLogin.headers.get("set-cookie")?.split(";")[0];assert.ok(adminCookie);
    const serviceHeaders={"content-type":"application/json",cookie:adminCookie};
    await expectStatus(await request('/api/messages'),401);
    await expectStatus(await request('/api/messages',{headers:{cookie:adminCookie}}),200);
    const leadCreated=await request('/api/leads',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'آزمون',phone:'09120000002',interest:'پروژه',investment_range:'آزمایشی'})});await expectStatus(leadCreated,201);
    const leadId=(await leadCreated.json()).id;
    await expectStatus(await request(`/api/leads/${leadId}`,{method:'PATCH',headers:serviceHeaders,body:JSON.stringify({status:'reviewing',notes:'یادداشت محفوظ'})}),200);
    await expectStatus(await request(`/api/leads/${leadId}`,{method:'PATCH',headers:serviceHeaders,body:JSON.stringify({status:'contacted'})}),200);
    const leadList=await (await request('/api/leads',{headers:{cookie:adminCookie}})).json();assert.equal(leadList.data.find(item=>item.id===leadId).notes,'یادداشت محفوظ');
    const unauthenticatedPost=await request('/api/posts',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:'No access',excerpt:'No access',body:'body',status:'published'})});
    await expectStatus(unauthenticatedPost,401);
    const createPost=await request('/api/posts',{method:'POST',headers:serviceHeaders,body:JSON.stringify({title:'خبر آزمون <script>',excerpt:'خلاصه آزمون',body:'پاراگراف نخست\n\nپاراگراف دوم',content_type:'news',category:'اخبار',status:'published'})});
    await expectStatus(createPost,201);
    const postId=(await createPost.json()).id;
    const imagePayload=new FormData();imagePayload.set('image',pngFile('cover.png'));
    await expectStatus(await request(`/api/admin/posts/${postId}/image`,{method:'POST',body:imagePayload}),401);
    const invalidImage=new FormData();invalidImage.set('image',new File(['not-a-png'],'cover.png',{type:'image/png'}));
    await expectStatus(await request(`/api/admin/posts/${postId}/image`,{method:'POST',headers:{cookie:adminCookie},body:invalidImage}),422);
    const validImage=new FormData();validImage.set('image',pngFile('cover.png'));
    await expectStatus(await request(`/api/admin/posts/${postId}/image`,{method:'POST',headers:{cookie:adminCookie},body:validImage}),201);
    const uploaded=await request(`/media/content/${postId}`);await expectStatus(uploaded,200);assert.equal(uploaded.headers.get('content-type'),'image/png');
    const publicPost=await request(`/content/${postId}/`);await expectStatus(publicPost,200);
    const postHtml=await publicPost.text();assert.match(postHtml,/خبر آزمون &lt;script&gt;/);assert.doesNotMatch(postHtml,/<script>خبر آزمون/);assert.match(postHtml,/پاراگراف دوم/);assert.match(postHtml,new RegExp(`https://bamarak.com/content/${postId}/`));assert.match(postHtml,new RegExp(`/media/content/${postId}`));
    const unslashedNews=await request('/news',{redirect:'manual'});await expectStatus(unslashedNews,301);assert.match(unslashedNews.headers.get('location')||'',/\/news\/$/);
    const newsListing=await (await request('/news/')).text();assert.match(newsListing,new RegExp(`/content/${postId}/`));assert.ok(newsListing.indexOf('خبر آزمون')<newsListing.indexOf('احداث راه دسترسی مجتمع صنفی سامان'),'newer news must appear first');assert.match(newsListing,/class="content-date"/);
    assert.match(newsListing,/احداث راه دسترسی مجتمع صنفی سامان/);assert.match(newsListing,/سامان سرویس/);assert.ok(newsListing.includes('/watch/saman-groundbreaking-1405/1/'));assert.match(newsListing,/آماده‌سازی پروژه مجتمع صنفی سامان/);assert.match(newsListing,/خاک‌برداری مجتمع صنفی سامان/);assert.ok(newsListing.includes('/watch/saman-site-preparation-1405-08-21/1/'));assert.ok(newsListing.includes('/watch/saman-excavation-1405-08-28/1/'));assert.match(newsListing,/۷ آذر ۱۴۰۵/);
    const bankArticle=await request('/news/saman-karafarin-agreement/');await expectStatus(bankArticle,200);assert.match(await bankArticle.text(),/بانک کارآفرین/);
    const visitResponse=await request('/news/saman-bank-maskan-visit-1405-09-18/');await expectStatus(visitResponse,200);
    const visitHtml=await visitResponse.text();assert.match(visitHtml,/بازدید معاون بانک مسکن/);assert.match(visitHtml,/۱۸ آذر ۱۴۰۵/);assert.ok(visitHtml.includes('/watch/saman-bank-maskan-visit-1405-09-18/1/'));assert.match(visitHtml,/NewsArticle/);assert.doesNotMatch(visitHtml,/<video\b/);assert.match(visitHtml,/saman-bank-maskan-visit-1405-09-18\.webp/);
    const visitImageUrl=JSON.parse(visitHtml.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'][0].image[0];
    const visitCover=await request(new URL(visitImageUrl).pathname);await expectStatus(visitCover,200);assert.match(visitCover.headers.get('content-type'),/image\/webp/);
    for(const path of ['/shahrak/','/shahrak/documents/','/sitemap-content.xml','/sitemap-videos.xml'])assert.match(await (await request(path)).text(),/saman-bank-maskan-visit-1405-09-18/);
    const homepageHtml=await (await request('/')).text();assert.match(homepageHtml,/name="business-profile-verification" content="i3tRXKD1lvzZYgzTZgEXIANE4VygaEvvLjBiJYZp48I"/);assert.doesNotMatch(homepageHtml,/<div class="site-loader"/);assert.match(homepageHtml,/fetchpriority="high"/);
    const accessRoad=await request('/news/saman-access-road/');await expectStatus(accessRoad,200);const accessRoadHtml=await accessRoad.text();assert.match(accessRoadHtml,/احداث راه دسترسی/);assert.match(accessRoadHtml,/saman-access-road-plan/);assert.match(accessRoadHtml,/نقشه فنی مسیر راه دسترسی/);
    const serviceTechnology=await request('/news/saman-service-technology-park/');await expectStatus(serviceTechnology,200);assert.match(await serviceTechnology.text(),/class="news-article-image"/);
    const groundbreaking=await request('/news/saman-groundbreaking-1405/');await expectStatus(groundbreaking,200);const groundbreakingHtml=await groundbreaking.text();assert.match(groundbreakingHtml,/مراسم کلنگ‌زنی/);assert.ok(groundbreakingHtml.includes('/watch/saman-groundbreaking-1405/1/'));assert.doesNotMatch(groundbreakingHtml,/<video\b/);assert.match(groundbreakingHtml,/BreadcrumbList/);assert.match(groundbreakingHtml,/ImageObject/);
    const groundbreakingVideo=await request('/assets/saman-groundbreaking-1405.mp4',{headers:{range:'bytes=0-127'}});await expectStatus(groundbreakingVideo,206);assert.equal((await groundbreakingVideo.arrayBuffer()).byteLength,128);
    const preparation=await request('/news/saman-site-preparation-1405-08-21/');await expectStatus(preparation,200);const preparationHtml=await preparation.text();assert.ok(preparationHtml.includes('/watch/saman-site-preparation-1405-08-21/1/'));assert.match(preparationHtml,/rel="canonical" href="https:\/\/bamarak\.com\/news\/saman-site-preparation-1405-08-21\/"/);assert.match(preparationHtml,/max-video-preview:-1/);assert.match(preparationHtml,/article:published_time/);
    const excavation=await request('/news/saman-excavation-1405-08-28/');await expectStatus(excavation,200);const excavationHtml=await excavation.text();assert.ok(excavationHtml.includes('/watch/saman-excavation-1405-08-28/1/'));assert.ok(excavationHtml.includes('/watch/saman-excavation-1405-08-28/2/'));assert.doesNotMatch(excavationHtml,/<video\b/);
    for(const videoPath of ['/assets/saman-site-preparation-1405-08-21.mp4','/assets/saman-excavation-1405-08-28-1.mp4','/assets/saman-excavation-1405-08-28-2.mp4']) {const ranged=await request(videoPath,{headers:{range:'bytes=0-127'}});await expectStatus(ranged,206);assert.equal((await ranged.arrayBuffer()).byteLength,128);}
    for(const samanPath of ['/shahrak/','/shahrak/documents/']) {const samanHtml=await (await request(samanPath)).text();assert.match(samanHtml,/آماده‌سازی پروژه مجتمع صنفی سامان/);assert.match(samanHtml,/خاک‌برداری مجتمع صنفی سامان/);assert.match(samanHtml,/saman-news-grid/);}
    const adminPosts=await (await request('/api/posts',{headers:{cookie:adminCookie}})).json();const bankPost=adminPosts.data.find(item=>item.source_key==='saman-karafarin-agreement');assert.ok(bankPost,'bank article must be editable in dashboard');assert.ok(adminPosts.data.some(item=>item.id===1&&item.source_key===null),'existing seeded articles must remain available');
    for(const sourceKey of ['saman-access-road','saman-service-technology-park']) {const seeded=adminPosts.data.find(item=>item.source_key===sourceKey);assert.ok(seeded);const seededImage=await request(`/media/content/${seeded.id}`);await expectStatus(seededImage,200);assert.equal(seededImage.headers.get('content-type'),'image/jpeg');}
    const legacyBank=await request(`/content/${bankPost.id}/`,{redirect:'manual'});await expectStatus(legacyBank,301);assert.match(legacyBank.headers.get('location')||'',/\/news\/saman-karafarin-agreement\/$/);
    const sitemap=await (await request('/sitemap-content.xml')).text();assert.match(sitemap,new RegExp(`/content/${postId}/`));assert.match(sitemap,/\/news\/saman-groundbreaking-1405\//);assert.match(sitemap,/\/news\/saman-access-road\//);assert.match(sitemap,/\/news\/saman-service-technology-park\//);
    const videoSitemap=await (await request('/sitemap-videos.xml')).text();assert.match(videoSitemap,/xmlns:video=/);assert.match(videoSitemap,/saman-groundbreaking-1405\.mp4/);assert.match(videoSitemap,/saman-site-preparation-1405-08-21\.mp4/);assert.match(videoSitemap,/saman-excavation-1405-08-28-1\.mp4/);assert.match(videoSitemap,/saman-excavation-1405-08-28-2\.mp4/);assert.match(videoSitemap,/<video:title>مراسم کلنگ‌زنی/);
    const watchPages=Array.from(videoSitemap.matchAll(/<loc>https:\/\/bamarak\.com([^<]+)<\/loc>/g),m=>m[1]);
    assert.equal(new Set(watchPages).size,5);
    for(const path of watchPages){
      assert.ok(path.startsWith('/watch/'));
      const res=await request(path);await expectStatus(res,200);
      const html=await res.text();
      assert.ok(html.includes('rel="canonical" href="https://bamarak.com'+path+'"'));
      assert.equal(html.match(/<video\b/g)?.length,1);
      const schema=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
      assert.equal(schema['@type'],'VideoObject');
      assert.ok(html.includes('src="'+new URL(schema.contentUrl).pathname+'"'));
      assert.ok(videoSitemap.includes('<video:content_loc>'+schema.contentUrl+'</video:content_loc>'));
    }
    await expectStatus(await request('/watch/saman-groundbreaking-1405/2/'),404);
    const articleResponse=await request('/api/posts',{method:'POST',headers:serviceHeaders,body:JSON.stringify({title:'مقاله آزمون',excerpt:'خلاصه مقاله',body:'متن مقاله',content_type:'article',category:'دیدگاه',status:'published'})});
    await expectStatus(articleResponse,201);const articleId=(await articleResponse.json()).id;
    const articlesPage=await (await request('/articles/')).text();assert.match(articlesPage,new RegExp(`/content/${articleId}/`));assert.match(articlesPage,/saman-dehi-sonof-mozahem/);
    const articlePage=await (await request(`/content/${articleId}/`)).text();assert.match(articlePage,/dynamic-reading-page/);assert.match(articlePage,/متن مقاله/);
    const homeInsights=await (await request('/api/insights')).json();assert.ok(homeInsights.data.some(item=>item.id===articleId&&item.url===`/content/${articleId}/`));assert.ok(homeInsights.data.every(item=>item.id!==postId),'news must not appear in article previews');
    const archivePost=await request(`/api/posts/${postId}`,{method:'PATCH',headers:serviceHeaders,body:JSON.stringify({status:'archived'})});await expectStatus(archivePost,200);
    await expectStatus(await request(`/content/${postId}/`),404);
    await expectStatus(await request(`/media/content/${postId}`),404);
    assert.doesNotMatch(await (await request('/sitemap-content.xml')).text(),new RegExp(`/content/${postId}/`));
    const editPath=accountPath+'/profile';
    const editProfile=(body,headers=cityHeaders)=>request(editPath,{method:'POST',headers,body:JSON.stringify(body)});
    await expectStatus(await editProfile({},{}),401);
    await expectStatus(await editProfile({skip_phone_verification:true,confirm_phone_override:true},{cookie:otherCookie,'content-type':'application/json'}),401);
    await expectStatus(await editProfile({},{...cityHeaders,origin:'https://foreign.invalid'}),403);
    const accountDetails=(await (await request(accountPath,{headers:cityHeaders})).json()).user;
    assert.equal(accountDetails.national_id,'0012345678');assert.equal(accountDetails.profile_version,1);
    const profileBody={full_name:'نام اصلاح‌شدهٔ کاربر آزمایشی',national_id:'1234567890',phone:accountDetails.phone,license_number:accountDetails.license_number,bank_loan:1,profile_version:1,request_key:crypto.randomUUID(),reason:'اصلاح اطلاعات بر اساس مدارک جدید',confirm_username:'integration_user'};
    const beforeEdit=new DatabaseSync(join(dataDirectory,'bani-arg.sqlite'));const declarationBefore=beforeEdit.prepare('SELECT * FROM participation_declarations WHERE registration_id=?').get(pendingReview.id);const walletBefore=beforeEdit.prepare('SELECT COALESCE(SUM(amount_rial),0) n FROM wallet_entries WHERE registration_id=?').get(pendingReview.id).n;const sessionBefore=beforeEdit.prepare('SELECT session_version,document_version FROM fukatis_registrations WHERE id=?').get(pendingReview.id);beforeEdit.exec('UPDATE request_limits SET window_started=0');beforeEdit.close();
    const beforeEditLogin=await request('/api/fukatis/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'integration_user',password:'NewPass1234'})});await expectStatus(beforeEditLogin,200);const beforeEditCookie=beforeEditLogin.headers.get('set-cookie').split(';')[0];
    await expectStatus(await editProfile({...profileBody,national_id:'bad'}),422);
    await expectStatus(await editProfile({...profileBody,national_id:'0000000000'}),409);
    await expectStatus(await editProfile(profileBody),200);
    await expectStatus(await editProfile(profileBody),200);
    await expectStatus(await editProfile({...profileBody,full_name:'changed replay'}),409);
    await expectStatus(await editProfile({...profileBody,request_key:crypto.randomUUID()}),409);
    assert.equal((await (await request('/api/fukatis/session',{headers:{cookie:beforeEditCookie}})).json()).authenticated,false);
    const afterEdit=new DatabaseSync(join(dataDirectory,'bani-arg.sqlite'));const changed=afterEdit.prepare('SELECT * FROM fukatis_registrations WHERE id=?').get(pendingReview.id);assert.equal(changed.profile_version,2);assert.equal(changed.session_version,sessionBefore.session_version+1);assert.equal(changed.document_review_status,'rejected');assert.equal(changed.document_version,sessionBefore.document_version+1);assert.equal(changed.full_name,profileBody.full_name);assert.equal(changed.national_id,profileBody.national_id);assert.deepEqual(afterEdit.prepare('SELECT * FROM participation_declarations WHERE registration_id=?').get(pendingReview.id),declarationBefore);assert.equal(afterEdit.prepare('SELECT COALESCE(SUM(amount_rial),0) n FROM wallet_entries WHERE registration_id=?').get(pendingReview.id).n,walletBefore);assert.equal(afterEdit.prepare('SELECT COUNT(*) n FROM account_profile_events').get().n,1);assert.throws(()=>afterEdit.exec('DELETE FROM account_profile_events'),/profile_history_immutable/);afterEdit.close();
    const phoneBody={...profileBody,profile_version:2,request_key:crypto.randomUUID(),phone:'09120000003'};
    await expectStatus(await editProfile(phoneBody),422);
    await expectStatus(await request(editPath+'/phone-code',{method:'POST',headers:cityHeaders,body:JSON.stringify({phone:phoneBody.phone,profile_version:2})}),200);
    const changeCode=String(lastSms.parameters.find(p=>p.name==='CODE').value);assert.equal(lastSms.mobile,'09120000003');
    await expectStatus(await editProfile({...phoneBody,phone:'09120000004',phone_code:changeCode}),422);
    await expectStatus(await editProfile({...phoneBody,phone_code:changeCode}),200);
    const phoneCheck=new DatabaseSync(join(dataDirectory,'bani-arg.sqlite'));assert.equal(phoneCheck.prepare('SELECT phone FROM fukatis_registrations WHERE id=?').get(pendingReview.id).phone,phoneBody.phone);assert.equal(phoneCheck.prepare('SELECT COUNT(*) n FROM account_profile_events').get().n,2);phoneCheck.close();

    const secretValue="must-never-be-returned";
    const saveServices=await request("/api/admin/external-services",{method:"PUT",headers:serviceHeaders,body:JSON.stringify({payment_name:"آزمایشی",payment_api_url:"https://payments.invalid/api",payment_api_key:secretValue,sms_name:"آزمایشی",sms_api_url:"https://sms.invalid/api",sms_sender:"3000",sms_api_key:secretValue,backup_email:"backup@example.com",resend_from_email:"backup@example.com",resend_api_key:secretValue,backup_daily_enabled:false})});
    await expectStatus(saveServices,200);
    const savedText=await (await request("/api/admin/external-services",{headers:{cookie:adminCookie}})).text();
    assert.doesNotMatch(savedText,new RegExp(secretValue));assert.match(savedText,/"api_key_configured":true/);
    const backup=await request("/api/admin/backups/download",{method:"POST",headers:serviceHeaders,body:"{}"});
    await expectStatus(backup,200);
    const envelope=JSON.parse(await backup.text());assert.equal(envelope.format,"bani-arg-encrypted-backup");assert.doesNotMatch(JSON.stringify(envelope),/integration_user/);
    const backupKey=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode('backup:'+'d'.repeat(48))),{name:'AES-GCM'},false,['decrypt']);
    const packed=Buffer.from(envelope.data,'base64'),iv=Buffer.from(envelope.iv,'base64');
    const decoded=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},backupKey,packed)));
    assert.equal(decoded.format,'bani-arg-backup');assert.ok(decoded.tables.fukatis_registrations.some(u=>u.username==='integration_user'));assert.ok(decoded.tables.support_messages.length>=2);
    for(const table of ['wallet_ledger','payment_transactions','payment_invoices','document_review_events','document_upload_revisions','participation_declarations','account_profile_events'])assert.ok(Array.isArray(decoded.tables[table]),table+' must be backed up');
    const altered=Buffer.from(packed);altered[0]^=1;await assert.rejects(crypto.subtle.decrypt({name:'AES-GCM',iv},backupKey,altered),'tampered backup must fail authentication');
    const backupSummary=await (await request('/api/fukatis/admin-summary',{headers:{cookie:cityAdminCookie}})).json();
    assert.equal(backupSummary.data.backup.last_run.status,'success');
    assert.equal(Boolean(backupSummary.data.backup.last_run.email_sent),false);
    assert.equal('email' in backupSummary.data.backup,false);
    resetRateWindows();
    for(let i=0;i<8;i++)await expectStatus(await request('/api/fukatis/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'integration_user',password:'WrongPass1234'})}),401);
    await expectStatus(await request('/api/fukatis/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'integration_user',password:'NewPass1234'})}),429);
    resetRateWindows();await expectStatus(await request('/api/fukatis/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'integration_user',password:'NewPass1234'})}),200);

  } finally {
    child.kill("SIGTERM");
    await Promise.race([new Promise((resolve)=>child.once("exit",resolve)),new Promise((resolve)=>setTimeout(resolve,3000))]);
    await new Promise((resolve)=>smsServer.close(resolve));
    await rm(dataDirectory,{recursive:true,force:true});
    if (child.exitCode && child.exitCode !== 0 && child.exitCode !== null) console.error(childOutput);
  }
});
