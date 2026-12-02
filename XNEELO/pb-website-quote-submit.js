/* Phase 21 public intake extension. No secret belongs in this file. */
(()=>{
'use strict';
const tag=document.currentScript, siteKey=tag?.dataset.sitekey||'', endpoint=tag?.dataset.endpoint||'';
if(!siteKey||!endpoint)return;
try{const u=new URL(endpoint);if(u.protocol!=='https:'||u.pathname!=='/api/ecommerce/website-quotation-intake'||u.search||u.hash||u.username||u.password)return;}catch{return;}
const $=id=>document.getElementById(id);
function init(){
 const review=$('pbqr-review');if(!review||$('pb21-submit'))return;
 const box=document.createElement('div');box.style.cssText='padding:12px;border:1px solid #D4A017;border-radius:8px;margin:12px 0';
 const button=document.createElement('button');button.type='button';button.className='pbqr-btn';button.id='pb21-submit';button.textContent='Submit directly to PowerBuild';
 const widget=document.createElement('div');const status=document.createElement('p');status.className='pbqr-note';status.setAttribute('role','status');status.textContent='Direct submission sends your reviewed contact and material details to our sales team. Cloudflare verifies the security challenge. Email remains available.';box.append(button,widget,status);review.append(box);
 let widgetId=null, token='', scriptPromise, busy=false, signature='', requestKey='', completed='';
 const v=id=>$(id)?.value.trim()||'';
 function payload(){return {prepared_reference:$('pbqr-reference')?.textContent.trim()||'',customer_name:v('pbqr-name'),customer_phone:v('pbqr-phone'),requested_branch:v('pbqr-branch'),fulfilment:v('pbqr-type'),delivery_address:v('pbqr-type')==='Delivery'?v('pbqr-address'):'',required_date:v('pbqr-date'),materials:v('pbqr-items'),notes:v('pbqr-notes')};}
 function load(){if(window.turnstile)return Promise.resolve();if(!scriptPromise)scriptPromise=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;s.onload=resolve;s.onerror=()=>{scriptPromise=null;s.remove();reject(Error('Security check could not load.'));};document.head.append(s);});return scriptPromise;}
 function reset(){token='';if(widgetId!==null)window.turnstile?.reset(widgetId);}
 button.addEventListener('click',async()=>{
  if(busy||review.hidden)return;
  const data=payload();const sig=JSON.stringify(data);if(completed===sig){status.textContent='This request was already submitted. Keep the confirmation reference shown above.';return;}
  if(sig!==signature){signature=sig;requestKey=crypto.randomUUID();}
  busy=true;button.disabled=true;let attempted=false;
  try{
   await load();
   if(widgetId===null){widgetId=window.turnstile.render(widget,{sitekey:siteKey,action:'website_quote',callback:t=>{token=t;status.textContent='Security check complete. Click Submit directly to PowerBuild again.';},'expired-callback':()=>{token='';status.textContent='Security check expired. Complete it again.';},'error-callback':()=>{token='';status.textContent='Security check failed. Retry or use email.';}});status.textContent='Complete the security check, then click Submit again.';return;}
   if(!token){status.textContent='Complete the security check first.';return;}
   attempted=true;const r=await fetch(endpoint,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,request_key:requestKey,turnstile_token:token}),signal:AbortSignal.timeout(20000)});
   const result=await r.json();if(!r.ok||!result.ok||typeof result.reference!=='string')throw Error(result.error||'Receipt not confirmed.');
   completed=sig;status.textContent='Received by PowerBuild. Confirmation reference: '+result.reference;const ref=document.createElement('p');ref.className='pbqr-ref';ref.textContent='Confirmed receipt: '+result.reference;try{window.turnstile?.remove(widgetId);}catch{}widgetId=null;token='';widget.replaceChildren();box.append(ref);button.textContent='Request received';
  }catch(e){status.textContent=(e instanceof Error?e.message:'Receipt not confirmed.')+' Retry unchanged or contact the branch; do not assume the request failed.';}
  finally{if(attempted&&completed!==sig)reset();busy=false;button.disabled=completed===sig;}
 });
 const observer=new MutationObserver(()=>{if(!review.hidden){const sig=JSON.stringify(payload());if(sig!==completed&&!busy){button.disabled=false;button.textContent='Submit directly to PowerBuild';if(widgetId!==null&&completed){try{window.turnstile?.remove(widgetId);}catch{}widgetId=null;token='';widget.replaceChildren();}box.querySelectorAll('.pbqr-ref').forEach(x=>x.remove());status.textContent='Direct submission sends your reviewed details to our sales team.';}}});observer.observe(review,{attributes:true,attributeFilter:['hidden']});
}
function ready(){init();if(!$('pb21-submit')){const o=new MutationObserver(()=>{init();if($('pb21-submit'))o.disconnect();});o.observe(document.body,{childList:true,subtree:true});setTimeout(()=>o.disconnect(),10000);}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
