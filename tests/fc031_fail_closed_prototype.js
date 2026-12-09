// Isolated QA prototype; injected only in a disposable loopback response. Not production policy.
(()=>{
  const blocked=new Set(), sessions=new Set(), evidence=[];
  const message='Renderer diblokir oleh kebijakan keamanan. Perbaiki kode scene, lalu Render ulang.';
  const originalLoad=loadScene, originalCapture=captureSession;
  const stopPreview=()=>{
    pause(); destroyFrame(); sceneError=true; ready=false;
    $('previewTag').textContent='BLOCKED';
    placeholder('Renderer diblokir',message); status(message,true);
  };
  loadScene=function(i,t){
    const code=cleanCode(project.scenes[i].code);
    if(blocked.has(code)){stopPreview();return;}
    return originalLoad(i,t);
  };
  captureSession=function(code,width,height,signal){
    const key=cleanCode(code);
    if(blocked.has(key))throw Error(message);
    const s=originalCapture(code,width,height,signal);
    const record={key,close(reason){sessions.delete(record);s.close(reason);}};
    sessions.add(record);
    return {capture:s.capture,close:record.close};
  };
  document.addEventListener('securitypolicyviolation',event=>{
    if(!event.isTrusted||event.effectiveDirective!=='frame-src'||(!frame&&!sessions.size))return;
    // Conservative operation-wide quarantine: event attribution to a particular frame is not proven.
    evidence.push({directive:event.effectiveDirective,preview:!!frame,captures:sessions.size});
    if(frame){blocked.add(cleanCode(frameCode));stopPreview();}
    for(const record of [...sessions]){blocked.add(record.key);record.close(Error(message));}
  },true);
  window.qaContainment={evidence,count:()=>sessions.size,blocked:()=>blocked.size,message};
})();