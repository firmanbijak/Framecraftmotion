# Style Studio SS1 — policy and persistence contract v3

Scope M02 project-model.js and M03 storage.js; no gallery, UI, AI, clipboard, renderer, media, import/export UI, lifecycle integration or deployment. Source packs retain original bytes as prefixes. The new functions are not connected to the legacy UI.

## Canonical format
framecraft.style / schemaVersion 1. Raw JSON or exactly one json fence. Exactly the fields in Jarit 7615103731, strict nested shape. Four 3-second scenes, at least two themes; look 2d/3d; finish scribble/clean/glossy/glow; pace energik/santai; sourceMode manual/photo/video; three six-digit HEX colors. Background paper/dusk/night, each top/bottom/pattern; pattern allowlist supplied by approved runtime registry. No registry available means validation rejects, not accepts arbitrary names. ISO UTC metadata timestamps. Proposed numerical bounds: 320 KiB UTF-8 envelope, depth 8, 2048 values, 128 items per array, 64 KiB per scene code, 256 KiB aggregate code. Unknown, duplicate (including escaped duplicates), prototype-pollution fields and malformed JSON rejected. Code remains inert text. SS1-MOD-01: prompt must contain 4–7 linguistic sentence segments, counted using Intl.Segmenter (id, sentence); non-letter-only segments and unavailable segmentation fail closed. This is structural, not semantic validation.

## Demo SFX — ratification 7617920606
Each demo scene may omit sfx or contain an array of at most 8 cues, each exactly id, at, gain. ID is non-empty and case-sensitive, registered/enabled in M11 only; at is finite seconds in [0, scene duration], gain finite in [0,1]. Nondecreasing at and no duplicate id/at. No URL, path, callback, playback property, or coercion. Missing/empty is valid, retained as supplied, and model.demoSfxStatus(raw) reports scene and aggregate INCOMPLETE/WARNING (SFX belum tersedia), not a save blocker. Non-empty unknown IDs reject. Production M11 allowlist is empty and no executable lookup is present yet; default rejects all non-empty cues. The optional second model argument is trusted test-only lookup injection; never use user input or a production fixture. No M11 modification, asset or registry added. Future production lookup integration belongs to M11/SS5 and needs verified assets. Storage validates canonical outgoing raw and raw records returned by listOwned (array of records with raw string); never rewrites cues; corrupt/unknown read rejects. Authoritative service retains independent validation before commit; no application wiring or staging here. Positive production cue NOT RUN.

## Identity and default
Personal IDs stable lowercase ASCII, 1–64 chars; reserved built-in IDs and founder/Firman namespaces cannot be written via personal save. Current catalog references are read-only. Default livingtoon-classic@2 is the existing official profile confirmed by Jarit 7615441895. Founder templates are read/use-only and consume no personal slots. Missing personal reference resolves to default in the pure resolver; no project/scene/artifact or in-flight job is mutated. Existing legacy project profile behavior unchanged.

## Authoritative package and storage
SS-05 (7615087762 / 7615302117), not SS-03 (GeraiKita SS4): Reguler 5 / Creator 15 / Pro 30, unknown tier 0. No localStorage quota or fallback account identity. createStyleStudioStorage(model, service) defaults to unavailable; without authoritative service writes fail closed. Service authenticates owner from session, supplies plan from membership authority and enforces namespace and immutable Founder catalog. Client sends operation and canonical raw only, not owner/plan/review flags. Server must independently parse raw, enforce size/schema/security, bind trusted NO NOSE/runtime review to exact candidate (SS1-SEC-01: recursively frozen parsed candidate; canonical commit raw captured before review; no reparse after approval) and perform membership, ownership, slot count and write in one serialized database transaction. planStyleStudioSave is a pure policy reference for that transaction, not an endpoint or a database; no caller-supplied state may be trusted. Same owned ID replaces with no slot increase, new ID consumes a slot; cross-owner/namespace conflict, quota, failed review or failed transaction preserves old state. Server must manage timestamps, approval/consent and version/concurrency conflict semantics; no secrets or raw reference media in exports. Future SS6/SS7 provide rename/delete/import orchestration; A04 same-owned-ID valid import overwrites atomically without extra confirmation; delete confirmation required and missing reference silently resolves to default. No personal writes or paid calls enabled until actual service exists.

## NO NOSE
Eyes, eyebrows, mouth and expressions permitted; noses, nostrils, dots/lines/protrusions/shading representing a nose prohibited. Structural parsing cannot certify visual/code semantics. No render/eval in SS1. Trusted runtime/security and visual review must precede save (ambiguous = reject pending review). This applies to future creation/edit/repair/enhance/import/demo; none of those UI/runtime paths implemented here.

## Evidence and blockers
Prior 19 isolated probes were source-only; independent Jessica QA found SS1-MOD-01, and Beaked found SS1-SEC-01. Current targeted regression suite below passed in V8 (11 groups); full assembled host script syntax parsed in V8. Test registry 'none' is a synthetic fixture, not a production pattern. Approved registry remains OPEN; absent/unknown pattern rejects. Default is confirmed. Authoritative account service, concurrency, semantic NO NOSE and browser runtime remain OPEN. No local storage fallback or paid media activation.

Assembler v10: 97 entries, all 95 original entries in original relative order. Added M02 7442 bytes, M03 2700 bytes, immediately before closing script in that order; both legacy prefixes preserved. Total 565897 bytes, BEDA from develop 555755 bytes; removing only the two new fragments restores the exact baseline. Unused/incomplete guard probes passed. Distribution generated by executing the byte-consumption algorithm with ORDER read from updated Python source in V8; Python CLI and node --check not available with connector source in local runtime, so official Python invocation and browser smoke test remain NOT RUN. Independent rerun required. Draft, not merge-ready.

## Reproducible targeted regression (V8)
Extract the two SS1 declaration suffixes from M02/M03 (after the original 11879/8548 UTF-8 bytes), concatenate them before this harness, and evaluate the returned promise in V8 or Node. This tests a pure reference planner with a mock write counter, not a database transaction.

```js
(async()=>{
  "use strict";
  const check=(v,msg)=>{if(!v)throw Error(msg)};
  const rejects=(fn,msg)=>{let failed=false;try{fn()}catch(e){failed=true}check(failed,msg)};
  const model=createStyleStudioModel({patterns:["none"]}); // synthetic fixture ONLY
  const stamp="2026-12-11T00:00:00.000Z";
  const sentence=n=>Array.from({length:n},(_,i)=>["Use soft colors.","Draw expressive eyes.","Keep the motion smooth.","Avoid all noses.","Use clear silhouettes.","Maintain continuity.","Use gentle lighting.","Keep the background simple."][i]).join(" ");
  const candidate={format:"framecraft.style",schemaVersion:1,id:"personal-one",name:"Test Style",sourceMode:"manual",prompt:sentence(4),look:"2d",finish:"clean",colors:["#FFFFFF","#123456","#000000"],pace:"santai",mascot:"",background:Object.fromEntries(["paper","dusk","night"].map(t=>[t,{top:"#FFFFFF",bottom:"#000000",pattern:"none"}])),tags:[],demo:Array.from({length:4},(_,i)=>({text:"one two three",emphasis:"one",theme:i%2?"night":"paper",visual:"Test scene",duration:3,code:"drawNose()"})),metadata:{createdAt:stamp,updatedAt:stamp},completionMarker:"=== AKHIR PERINTAH ==="};
  const raw=JSON.stringify(candidate),checks=[];
  for(const n of [1,3,4,7,8]){
    const input=JSON.stringify({...candidate,prompt:sentence(n)});
    if(n===4||n===7)check(model.parse(input).prompt===sentence(n),"sentence acceptance "+n);
    else rejects(()=>model.parse(input),"sentence rejection "+n);
    checks.push("prompt "+n);
  }
  rejects(()=>model.parse(JSON.stringify({...candidate,prompt:"One sentence."})),"Jessica exact repro");checks.push("Jessica repro");
  for(const plan of ["Reguler","Creator","Pro"]){
    const records=Array.from({length:model.quota(plan)},(_,i)=>({id:i?"personal-"+i:candidate.id,owner:"account",raw:"previous"}));
    const state={owner:"account",plan,records};
    const before=JSON.stringify(state);
    let writes=0;
    function save(input,review){const p=planStyleStudioSave(model,state,input,review);writes++;return p}
    rejects(()=>save(raw,c=>{try{c.demo[0].code="safe()"}catch(e){}return c.demo[0].code==="safe()"}),"nested mutation bypass "+plan);
    check(writes===0&&JSON.stringify(state)===before,"mutation changed state "+plan);
    rejects(()=>save(raw,()=>false),"review rejection "+plan);
    check(writes===0&&JSON.stringify(state)===before,"rejection changed state "+plan);
    rejects(()=>save(raw,c=>{c.demo[0].code="safe()";return true}),"strict mutation "+plan);
    check(writes===0&&JSON.stringify(state)===before,"strict mutation changed state "+plan);
    const p=save(raw,c=>{check(Object.isFrozen(c)&&Object.isFrozen(c.demo)&&Object.isFrozen(c.demo[0])&&Object.isFrozen(c.background.paper),"not deeply frozen");return JSON.stringify(c)===JSON.stringify(model.parse(raw))});
    check(p.raw===JSON.stringify(model.parse(raw))&&p.slotsAfter===records.length&&p.operation==="replace"&&writes===1&&JSON.stringify(state)===before,"commit binding "+plan);
    rejects(()=>save(JSON.stringify({...candidate,id:"new-style"}),()=>true),"quota exceeded "+plan);
    check(writes===1&&JSON.stringify(state)===before,"quota changed state");
    checks.push("mutation/rejection/binding/quota "+plan);
  }
  const empty={owner:"account",plan:"Reguler",records:[]};
  const snapshot=JSON.stringify(empty);let inserts=0;
  for(const review of [()=>false,c=>{try{c.demo[0].code="safe()"}catch(e){}return c.demo[0].code==="safe()"}]){
    rejects(()=>{planStyleStudioSave(model,empty,raw,review);inserts++},"insert review rejected");
  }
  check(inserts===0&&JSON.stringify(empty)===snapshot,"new slot changed");
  checks.push("rejected inserts consume no slot");
  check(model.defaultId==="livingtoon-classic@2"&&model.reference("missing",[])===model.defaultId,"default");
  rejects(()=>createStyleStudioModel().parse(raw),"missing registry");
  check(model.quota("Reguler")===5&&model.quota("Creator")===15&&model.quota("Pro")===30&&model.quota("unknown")===0,"quota");
  let absent=false;try{await createStyleStudioStorage(model).save(raw)}catch(e){absent=true}check(absent,"missing service");
  checks.push("default/registry/quota/service");
  return checks;
})()
```

## Temuan 5 targeted retest (v2)
Ratified SFX contract implemented in M02/M03 only; R01–R16 16/16 PASS on source and distribution (99 variants each), 30 SFX groups each PASS including synthetic lookup only, missing/empty warning, bounds/order/duplicate/unknown reject, save/read preservation and SFX review mutation. No real service or browser tested. Assembler v12: 97 fragments, 95 unchanged; SS1 M02 9209 bytes, M03 3781 bytes; distribution 568745 bytes. Actual previous distribution deinterleaved by old ORDER, M02/M03/M11 source packs matched directly, updated ORDER reassembled in V8, full host script syntax PASS. Not independent fresh 21-pack retrieval or Python CLI. Earlier v10 evidence above is historical. Draft; Jessica full retest pending, Temuan 3 separate.

## Finding 3 — explicit QA/dev persistence harness
The separate qa/ss1/qa.html entry point loads the byte-identical candidate copy and explicitly mounts M03's QA panel. Normal application startup does not mount it; createStyleStudioStorage without a service still rejects. Synthetic QA pattern/owner/Reguler tier and native localStorage are not production registry, account authority, visual approval or DB. SEC-02: exact dedicated HTTPS origin allowlist at loader, mount and adapter; both code paths allow only https://firmanbijak.github.io, the dedicated staging origin confirmed by Firman; no wildcard or other origin. SEC-03: adapter consumes one-use trusted checkbox consent bound to immutable canonical review snapshot before any write; no always-true review stub. Separate staging origin, one tab, unique run ID; exclude QA package from production. See qa/ss1/README.md for three required reload cases. Jessica's v5 browser evidence is historical; v7 real browser retest pending after Beaked. No merge/deploy.
