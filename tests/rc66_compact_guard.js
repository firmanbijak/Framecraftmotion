() => {
 const rows=[];
 const test=(name,fn)=>{try{fn();rows.push({name,status:'PASS'});}catch(e){rows.push({name,status:'FAIL',error:String(e)});}};
 const ok=(x,m='assertion failed')=>{if(!x)throw Error(m)};
 const src='<!doctype html><html><head><meta name="framecraft-batch" content="1,2"></head><body><canvas></canvas><scr'+'ipt>window.renderScene=(n,t,size)=>{};</scr'+'ipt></body></html>';
 const scene=(i=0,n=1)=>({...makeScene(n),sharedCode:{index:i,scene:n}});
 const compact=(scenes=[scene()],sources=[src])=>({...freshProject(),sharedStorageVersion:1,sharedSources:sources,scenes});
 const suffix=/<\/body\s*>\s*<\/html\s*>$/i;
 const originalCode=(source,n)=>source.replace(suffix,m=>sharedAdapter(n)+m);
 const reject=(p,pattern)=>{let hit=0;const old=String.prototype.replace;String.prototype.replace=function(...args){if(String(args[0])===String(suffix))hit++;return old.apply(this,args)};let err;try{unpackLocalProject(p)}catch(e){err=e}finally{String.prototype.replace=old}ok(err&&pattern.test(err.message),'incorrect error '+err);ok(hit===0,'expanded before validation: '+hit)};
 test('valid compact, exact legacy bytes and roundtrip',()=>{const p=compact([scene(0,1),scene(0,2),{...makeScene(3),code:'inline'}]);p.scenes[0].codeStamp='qa-stamp';p.creative.styleProfile='livingtoon-cinematic@1';const before=JSON.stringify(p);const u=unpackLocalProject(p);ok(u.scenes[0].code===originalCode(src,1));ok(u.scenes[1].code===originalCode(src,2));ok(u.scenes[2].code==='inline');ok(JSON.stringify(p)===before);const n=normalize(p);ok(n.scenes[0].codeStamp==='qa-stamp'&&n.creative.styleProfile==='livingtoon-cinematic@1');ok(JSON.stringify(normalize(packLocalProject(n)))===JSON.stringify(n));});
 test('expanded legacy unchanged',()=>{const p={...freshProject(),scenes:[{...makeScene(1),code:originalCode(src,1)}]};ok(unpackLocalProject(p)===p);ok(normalize(p).scenes[0].code===p.scenes[0].code)});
 test('200 scene boundary',()=>{const p=compact(Array.from({length:200},(_,i)=>scene(0,i+1)));const u=unpackLocalProject(p);ok(u.scenes.length===200&&u.scenes[199].code===originalCode(src,200))});
 test('201 rejected before any expansion',()=>reject(compact(Array.from({length:201},()=>scene())),/200/));
 test('empty scenes',()=>reject(compact([]),/200/));
 test('too many sources',()=>reject(compact([scene()],Array(201).fill(src)),/200/));
 test('wrong source table type',()=>reject(compact([scene()],{}),/tidak valid/));
 test('nonstring unused source',()=>reject(compact([scene()],[src,7]),/rusak/));
 for(const [name,bad] of [['null scene',null],['array scene',[]],['nonstring code',{...scene(),code:9}],['negative index',scene(-1)],['out of range',scene(1)],['fractional index',scene(.5)],['scene zero',scene(0,0)],['scene 201',scene(0,201)],['malformed reference',{...scene(),sharedCode:'0'}],['false reference',{...scene(),sharedCode:false}]])test(name+' rejected before valid first scene expands',()=>reject(compact([scene(),bad]),/rusak|Struktur/));
 test('bad closing tag after valid source',()=>reject(compact([scene(),scene(1)],[src,'broken']),/rusak/));
 test('large repeated source rejected before expansion',()=>{const large='x'.repeat(200000)+'</body></html>';reject(compact(Array.from({length:200},()=>scene()),[large]),/32 Mi/)});
 test('budget includes adapter and inline code; exact threshold allowed',()=>{const cap=32*1024*1024;ok(FC_COMPACT_MAX_CODE_UNITS===cap);const p=compact([scene(),{...makeScene(2),code:'x'.repeat(cap-src.length-sharedAdapter(1).length)}]);ok(planCompactProject(p).length===2);p.scenes[1].code+='x';reject(p,/32 Mi/)});
 test('budget counts UTF-16 surrogate units',()=>{const large='😀'.repeat(100000)+'</body></html>';reject(compact(Array.from({length:200},()=>scene()),[large]),/32 Mi/)});
 test('oversized compact autosave pack rejected',()=>{const large=src.replace('</body>','x'.repeat(200000)+'</body>');const p={...freshProject(),scenes:Array.from({length:200},(_,i)=>({...makeScene(i+1),code:originalCode(large,i+1)}))};let err;try{packLocalProject(p)}catch(e){err=e}ok(err?.code==='FC_COMPACT_LIMIT')});
 test('unsupported schema rejected by normalize',()=>{let err;try{normalize({...compact(),sharedStorageVersion:2})}catch(e){err=e}ok(err&&/Versi/.test(err.message))});
 return rows;
}
