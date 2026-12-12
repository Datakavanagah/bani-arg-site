// Capture the form before the event dispatch ends; currentTarget becomes null after await.
export function bindAsyncForm(form,action,onError=console.error){
 let busy=false;
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;busy=true;
  const buttons=[...form.querySelectorAll('button[type="submit"]')],wasDisabled=buttons.map(b=>b.disabled);
  buttons.forEach(b=>b.disabled=true);form.setAttribute('aria-busy','true');
  try{await action(form);}catch(error){onError(error);}finally{busy=false;buttons.forEach((b,i)=>b.disabled=wasDisabled[i]);form.removeAttribute('aria-busy');}
 });
}
