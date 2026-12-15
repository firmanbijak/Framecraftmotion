'use strict';
const $=id=>document.getElementById(id), KEY='framecraft-v45-creative';
const uid=()=>globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now();
const styles=[...$('style').options].map(o=>o.value), engines=[...$('engine').options].map(o=>o.value), ratios=[...$('ratio').options].map(o=>o.value);
const options=id=>[...$(id).options].map(o=>o.value), pick=(id,v)=>options(id).includes(v)?v:options(id)[0];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const str=(x,d='')=>typeof x==='string'?x:d;
function toast(s,kind='info'){const el=$('toast');el.textContent=s;el.dataset.kind=kind;el.setAttribute('role',kind==='error'?'alert':'status');el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,kind==='error'?6500:4000);}
function status(s,error=false){$('renderStatus').textContent=s;$('renderStatus').classList.toggle('error',error);}
async function copyText(t){try{await navigator.clipboard.writeText(t);return true;}catch{let el=document.createElement('textarea');el.value=t;el.style.cssText='position:fixed;left:-9999px';document.body.append(el);el.select();let ok=false;try{ok=document.execCommand('copy');}catch{}el.remove();return ok;}}
function download(name,content,type){let url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
function slug(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'animation';}
function abortError(){return new DOMException('Dibatalkan','AbortError');}
function checkAbort(signal){if(signal?.aborted)throw abortError();}
function waitExport(ms,signal){checkAbort(signal);return new Promise((res,rej)=>{let t=setTimeout(()=>{signal?.removeEventListener('abort',stop);res();},Math.max(0,ms));function stop(){clearTimeout(t);rej(abortError());}signal?.addEventListener('abort',stop,{once:true});});}
function boundedExport(p,signal,ms,message){return new Promise((resolve,reject)=>{let t;const finish=(fn,v)=>{clearTimeout(t);signal?.removeEventListener('abort',cancel);fn(v);};function cancel(){finish(reject,abortError());}t=setTimeout(()=>finish(reject,Error(message)),ms);signal?.addEventListener('abort',cancel,{once:true});p.then(v=>finish(resolve,v),e=>finish(reject,e));if(signal?.aborted)cancel();});}
