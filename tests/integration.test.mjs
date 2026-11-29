import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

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
  return new File([Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0])], name, { type:"image/png" });
}

async function expectStatus(response, expected) {
  if (response.status !== expected) assert.fail(`expected HTTP ${expected}, received ${response.status}: ${await response.text()}`);
}

test("Node production runtime completes registration, OTP, finalization, login and encrypted backup", { timeout:30_000 }, async () => {
  const [appPort, smsPort] = await Promise.all([availablePort(), availablePort()]);
  const dataDirectory = await mkdtemp(join(tmpdir(), "bani-arg-integration-"));
  let lastSms = null;
  const smsServer = createServer(async (request, response) => {
    const chunks=[]; for await (const chunk of request) chunks.push(chunk);
    lastSms=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    response.writeHead(200,{"content-type":"application/json"});response.end('{"id":"local-test"}');
  });
  await new Promise((resolve) => smsServer.listen(smsPort,"127.0.0.1",resolve));

  const child=spawn(process.execPath,["runtime/node-server.mjs"],{
    cwd:new URL(".",projectRoot),stdio:["ignore","pipe","pipe"],
    env:{...process.env,PORT:String(appPort),HOST:"127.0.0.1",DATA_DIR:dataDirectory,
      ADMIN_USERNAME:"integration-admin",ADMIN_PASSWORD:"AdminPass1234",ADMIN_SESSION_SECRET:"a".repeat(48),
      FUKATIS_ADMIN_USERNAME:"city-admin",FUKATIS_ADMIN_PASSWORD_HASH:"pbkdf2$100000$BwcHBwcHBwcHBwcHBwcHBw$wQIBzuA34IR8QG0efyK4zUjRl5EVVjr5ENGRVW3QiA0",
      OTP_SECRET:"b".repeat(48),RATE_LIMIT_SECRET:"c".repeat(48),INTEGRATIONS_ENCRYPTION_KEY:"d".repeat(48),
      SMS_PROVIDER:"test-stub",SMS_API_URL:`http://127.0.0.1:${smsPort}/send`,SMS_API_KEY:"test-only",SMS_SENDER:"test"},
  });
  let childOutput="";child.stdout.on("data",(chunk)=>childOutput+=chunk);child.stderr.on("data",(chunk)=>childOutput+=chunk);
  const base=`http://127.0.0.1:${appPort}`;
  const request=(path,options={})=>fetch(`${base}${path}`,{...options,headers:{origin:base,...options.headers}});
  try {
    await waitFor(`${base}/api/health`,child);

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

    const cityAdminLogin=await request("/api/fukatis/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:"city-admin",password:"CityPass1234"})});
    await expectStatus(cityAdminLogin,200);
    assert.equal((await cityAdminLogin.json()).role,"admin");

    const form=new FormData();
    Object.entries({full_name:"کاربر تست یکپارچه",phone:"09120000001",username:"integration_user",password:"UserPass1234",national_id:"0012345678",license_number:"TEST-1",property_type:"A",bank_loan:"0"}).forEach(([key,value])=>form.set(key,value));
    form.set("identity_file",pngFile("identity.png"));form.set("license_file",pngFile("license.png"));
    const registerResponse=await request("/api/fukatis/register",{method:"POST",body:form});
    await expectStatus(registerResponse,201);
    const registration=await registerResponse.json();
    const otp=String(lastSms?.message||"").match(/\d{6}/)?.[0];assert.match(otp||"",/^\d{6}$/);

    const verifyResponse=await request("/api/fukatis/verify",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token:registration.token,code:otp})});
    await expectStatus(verifyResponse,200);

    const finalForm=new FormData();finalForm.set("token",registration.token);finalForm.set("accept_contract","1");finalForm.set("confirm_identity","1");finalForm.set("signature_file",pngFile("signature.png"));
    const finalizeResponse=await request("/api/fukatis/finalize",{method:"POST",body:finalForm});
    await expectStatus(finalizeResponse,200);
    const secondFinalForm=new FormData();secondFinalForm.set("token",registration.token);secondFinalForm.set("signature_file",pngFile("signature.png"));
    const secondFinalize=await request("/api/fukatis/finalize",{method:"POST",body:secondFinalForm});
    await expectStatus(secondFinalize,200);
    const properties=await (await request("/api/fukatis/properties")).json();
    assert.equal(Number(properties.data.find((item)=>item.code==="A").reserved),1,"capacity must be reserved exactly once");

    const login=await request("/api/fukatis/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:"integration_user",password:"UserPass1234"})});
    await expectStatus(login,200);

    lastSms=null;
    const resetRequest=await request("/api/fukatis/reset-password/request",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:"integration_user",phone:"09120000001",national_id:"0012345678"})});
    await expectStatus(resetRequest,200);
    const resetOtp=String(lastSms?.message||"").match(/\d{6}/)?.[0];assert.match(resetOtp||"",/^\d{6}$/);
    const reset=await request("/api/fukatis/reset-password",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:"integration_user",password:"NewPass1234",code:resetOtp})});
    await expectStatus(reset,200);

    const adminLogin=await request("/api/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:"integration-admin",password:"AdminPass1234"})});
    await expectStatus(adminLogin,200);
    const adminCookie=adminLogin.headers.get("set-cookie")?.split(";")[0];assert.ok(adminCookie);
    const serviceHeaders={"content-type":"application/json",cookie:adminCookie};
    const secretValue="must-never-be-returned";
    const saveServices=await request("/api/admin/external-services",{method:"PUT",headers:serviceHeaders,body:JSON.stringify({payment_name:"آزمایشی",payment_api_url:"https://payments.invalid/api",payment_api_key:secretValue,sms_name:"آزمایشی",sms_api_url:"https://sms.invalid/api",sms_sender:"3000",sms_api_key:secretValue,backup_email:"backup@example.com",resend_from_email:"backup@example.com",resend_api_key:secretValue,backup_daily_enabled:false})});
    await expectStatus(saveServices,200);
    const savedText=await (await request("/api/admin/external-services",{headers:{cookie:adminCookie}})).text();
    assert.doesNotMatch(savedText,new RegExp(secretValue));assert.match(savedText,/"api_key_configured":true/);
    const backup=await request("/api/admin/backups/download",{method:"POST",headers:serviceHeaders,body:"{}"});
    await expectStatus(backup,200);
    const envelope=JSON.parse(await backup.text());assert.equal(envelope.format,"bani-arg-encrypted-backup");assert.doesNotMatch(JSON.stringify(envelope),/integration_user/);
  } finally {
    child.kill("SIGTERM");
    await Promise.race([new Promise((resolve)=>child.once("exit",resolve)),new Promise((resolve)=>setTimeout(resolve,3000))]);
    await new Promise((resolve)=>smsServer.close(resolve));
    await rm(dataDirectory,{recursive:true,force:true});
    if (child.exitCode && child.exitCode !== 0 && child.exitCode !== null) console.error(childOutput);
  }
});
