(()=>{
  if(document.querySelector(".support-chat-launcher"))return;
  const launcher=document.createElement("button");
  launcher.className="support-chat-launcher";
  launcher.type="button";
  launcher.setAttribute("aria-expanded","false");
  launcher.setAttribute("aria-controls","support-chat-panel");
  launcher.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14v10H9l-4 4V5Z"/><path d="M9 9h6M9 12h4"/></svg><span>دستیار هوشمند</span>';

  const panel=document.createElement("section");
  panel.className="support-chat-panel";
  panel.id="support-chat-panel";
  panel.hidden=true;
  panel.setAttribute("aria-label","گفت‌وگو با دستیار هوشمند بانی ارگ");
  panel.innerHTML=`
    <header class="support-chat-head">
      <div class="support-chat-identity"><span class="support-chat-avatar">AI</span><div class="support-chat-title"><strong>دستیار بانی ارگ</strong><span>راهنمای پروژه و تصمیم‌گیری آگاهانه</span></div></div>
      <button class="support-chat-close" type="button" aria-label="بستن گفت‌وگو"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </header>
    <div class="support-chat-body" aria-live="polite">
      <div class="support-chat-message assistant">سلام؛ درباره پروژه‌های بانی ارگ، مراحل مشارکت و معیارهای ارزیابی هزینه و ریسک سؤال کنید. برای تصمیم‌گیری، اطلاعات پروژه و موارد نامشخص را جدا توضیح می‌دهم.</div>
      <div class="support-chat-suggestions"><button type="button">مراحل ثبت‌نام چیست؟</button><button type="button">پروژه سامان به‌صرفه است؟</button><button type="button">چه ریسک‌هایی دارد؟</button></div>
    </div>
    <form class="support-chat-form">
      <textarea name="message" maxlength="700" rows="1" required placeholder="سؤال خود را بنویسید…" aria-label="پیام شما"></textarea>
      <button class="support-chat-send" type="submit" aria-label="ارسال پیام"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 16-8-5.5 16-3.1-6.1L4 12Z"/><path d="m11.4 13.9 3.2-3.2"/></svg></button>
      <p class="support-chat-privacy">اطلاعات محرمانه، رمز، کد تأیید یا اطلاعات بانکی ارسال نکنید. در حالت AI، متن پرسش برای تولید پاسخ به ارائه‌دهنده مدل ارسال می‌شود.</p>
    </form>`;

  document.body.append(launcher,panel);
  const close=panel.querySelector(".support-chat-close"),body=panel.querySelector(".support-chat-body"),form=panel.querySelector("form"),input=form.elements.message,send=form.querySelector(".support-chat-send");
  const history=[];
  const endpoint="/api/support-chat";
  const toggle=(force)=>{const open=typeof force==="boolean"?force:panel.hidden;panel.hidden=!open;launcher.setAttribute("aria-expanded",String(open));if(open)setTimeout(()=>input.focus(),40)};
  const add=(text,role)=>{const item=document.createElement("div");item.className=`support-chat-message ${role}`;item.textContent=text;body.append(item);body.scrollTop=body.scrollHeight;return item};
  const ask=async(raw)=>{
    const message=String(raw||"").trim();if(message.length<2||send.disabled)return;
    add(message,"user");history.push({role:"user",content:message});input.value="";send.disabled=true;
    const typing=add("در حال آماده‌سازی پاسخ…","assistant typing");
    try{
      const response=await fetch(endpoint,{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({message,history:history.slice(-6,-1)})});
      const payload=await response.json().catch(()=>({}));
      typing.remove();
      if(!response.ok)throw new Error(payload.error||"request_failed");
      const answer=String(payload?.data?.answer||"").trim();
      add(answer||"در حال حاضر پاسخ آماده نیست؛ لطفاً از فرم تماس با ما استفاده کنید.","assistant");
      history.push({role:"assistant",content:answer});
      if(history.length>8)history.splice(0,history.length-8);
    }catch(error){typing.remove();add(error.message==="rate_limited"?"تعداد درخواست‌ها زیاد شده است؛ لطفاً چند دقیقه دیگر دوباره تلاش کنید.":"ارتباط با دستیار برقرار نشد. می‌توانید از فرم تماس با ما استفاده کنید.","assistant")}
    finally{send.disabled=false;input.focus()}
  };
  launcher.addEventListener("click",()=>toggle());close.addEventListener("click",()=>toggle(false));
  form.addEventListener("submit",event=>{event.preventDefault();ask(input.value)});
  input.addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();form.requestSubmit()}});
  panel.querySelectorAll(".support-chat-suggestions button").forEach(button=>button.addEventListener("click",()=>ask(button.textContent)));
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!panel.hidden)toggle(false)});
})();
