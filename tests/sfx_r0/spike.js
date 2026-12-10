const u8=(...v)=>Uint8Array.from(v), ascii=s=>u8(...Array.from(s,c=>c.charCodeAt(0))), U16=n=>u8(n>>>8,n), U32=n=>u8(n>>>24,n>>>16,n>>>8,n), zeros=n=>new Uint8Array(n);
function joinBytes(...parts){let len=parts.reduce((n,p)=>n+p.byteLength,0),b=new Uint8Array(len),o=0;for(let p of parts){b.set(p,o);o+=p.byteLength;}return b;}
function box4(type,...parts){let n=8+parts.reduce((a,b)=>a+b.byteLength,0);return joinBytes(U32(n),ascii(type),...parts);}
function full4(type,flags,...parts){return box4(type,U32(flags),...parts);}
const matrix4=()=>joinBytes(U32(65536),zeros(12),U32(65536),zeros(12),U32(0x40000000));
function ebInt(n){let v=[];do{v.unshift(n%256);n=Math.floor(n/256);}while(n>0);return u8(...v);}
function ebSize(n){for(let k=1;k<=8;k++){if(n<2**(7*k)-1){let b=new Uint8Array(k);for(let i=k-1;i>=0;i--){b[i]=n%256;n=Math.floor(n/256);}b[0]|=1<<(8-k);return b;}}throw Error('EBML size too large');}
function ebId(id){return u8(...id.match(/../g).map(x=>parseInt(x,16)));}
function eb(id,...parts){let len=parts.reduce((n,p)=>n+p.length,0);return joinBytes(ebId(id),ebSize(len),...parts);}
const ebN=(id,n)=>eb(id,ebInt(n)), ebS=(id,s)=>eb(id,ascii(s));

// Isolated QA experiment, no app import, no third-party media. 48k mono PCM / 24fps.
// Only these two codecs and fixed-frame packets; NOT a production/general muxer.
const SR=48000,FPS=24,W=480,H=854;
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const us=n=>Math.round(n*1e6/SR),vtime=n=>Math.round(n*1e6/FPS);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const f64=n=>{let b=new Uint8Array(8);new DataView(b.buffer).setFloat64(0,n);return b;};
const hex=b=>Array.from(b||[],x=>x.toString(16).padStart(2,'0')).join('');
const bytes=x=>x?new Uint8Array(x instanceof ArrayBuffer?x:x.buffer,x.byteOffset||0,x.byteLength).slice():null;
const avcConfig={codec:'avc1.420028',width:W,height:H,bitrate:900000,framerate:FPS,latencyMode:'realtime',avc:{format:'avc'}};
const vpConfig={codec:'vp8',width:W,height:H,bitrate:900000,framerate:FPS,latencyMode:'realtime'};
const acfg=f=>({codec:f==='mp4'?'mp4a.40.2':'opus',sampleRate:SR,numberOfChannels:1,bitrate:96000,...(f==='mp4'?{aac:{format:'aac'}}:{opus:{format:'opus',frameDuration:20000}})});
const fmt=f=>f==='mp4'?'video/mp4':'video/webm';
async function support(ctor,cfg){try{return {supported:(await ctor.isConfigSupported(cfg)).supported,config:cfg}}catch(e){return {supported:false,error:String(e),config:cfg}}}
async function capabilities(){const r={ua:navigator.userAgent,secure:isSecureContext,quick:{},formats:{}};for(const f of ['mp4','webm']){const vc=f==='mp4'?avcConfig:vpConfig,ac=acfg(f);r.formats[f]={video:await support(VideoEncoder,vc),audio:await support(AudioEncoder,ac),videoDecode:await support(VideoDecoder,{codec:vc.codec,codedWidth:W,codedHeight:H}),audioDecode:await support(AudioDecoder,{codec:ac.codec,sampleRate:SR,numberOfChannels:1})};let m=f==='mp4'?'video/mp4;codecs=avc1.420028,mp4a.40.2':'video/webm;codecs=vp8,opus';if(f==='webm')r.formats[f].oggMetadataProbe=await support(AudioEncoder,{...ac,opus:{format:'ogg',frameDuration:20000}});r.quick[f]={mime:m,supported:typeof MediaRecorder!=='undefined'&&MediaRecorder.isTypeSupported(m),status:'RESEARCH_ONLY_NO_RECORD'};}return r;}
function events(sec){return [...new Set([3,Math.round(sec*FPS/3),Math.round(sec*FPS/2),Math.round(sec*FPS*2/3),sec*FPS-4])].sort((a,b)=>a-b);}
function pcm(start,n,sec,mixed,frames){let a=new Float32Array(n);for(let j=0;j<n;j++){let k=start+j;if(k>=sec*SR)continue;let value=mixed?.018*Math.sin(2*Math.PI*180*k/SR):0;for(let frame of frames){let z=k-frame*2000;if(z>=0&&z<1200)value+=.65*Math.sin(2*Math.PI*(500*z/SR+25000*(z/SR)**2))*Math.min(1,z/48,(1200-z)/96);}a[j]=value;}return a;}
function visual(ctx,frame,frames){let flash=frames.includes(frame);ctx.fillStyle=flash?'#fff':'#101018';ctx.fillRect(0,0,W,H);if(!flash){ctx.fillStyle='#304060';ctx.fillRect((frame*7)%(W-32),H/2,32,32);}}
const state={active:false,closed:0,buffer:null,peakOwned:0,progress:0};
let last=null;
async function encode(f,sec,mixed=false,cancelAt=-1){
 check(!state.active,'single flight');Object.assign(state,{active:true,closed:0,buffer:null,peakOwned:0,progress:0});last=null;
 let v=[],a=[],vd=null,ad=null,ve,ae,error=null,owned=0,maxQueue=0;
 let frames=events(sec),canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;let ctx=canvas.getContext('2d');
 const vc=f==='mp4'?avcConfig:vpConfig,ac=acfg(f);let t0=performance.now();
 const update=(target,c,m,isV)=>{try{let x=new Uint8Array(c.byteLength);c.copyTo(x);owned+=x.length;state.peakOwned=Math.max(state.peakOwned,owned);check(owned<=64*1024*1024,'encoded cap');let d=bytes(m?.decoderConfig?.description);if(d){let old=isV?vd:ad;check(!old||hex(old)===hex(d),'config changed');if(isV)vd=d;else ad=d;}target.push({data:x,timestamp:c.timestamp,duration:c.duration,key:c.type==='key'});}catch(e){error=e;}};
 const abort=()=>{if(error)throw error;if(state.progress===cancelAt)throw new DOMException('QA cancel','AbortError');};
 async function drain(enc){let t=performance.now();while(enc.encodeQueueSize>4){abort();check(performance.now()-t<10000,'queue timeout');await wait(2);}maxQueue=Math.max(maxQueue,enc.encodeQueueSize);}
 try{
  check((await support(VideoEncoder,vc)).supported&&(await support(AudioEncoder,ac)).supported,'unsupported native codec');
  ve=new VideoEncoder({output:(c,m)=>update(v,c,m,true),error:e=>error=e});ae=new AudioEncoder({output:(c,m)=>update(a,c,m,false),error:e=>error=e});
  ve.configure(vc);ae.configure(ac);
  // Integer sample clock, two packets of explicit tail silence. Trim in container, not PCM truncation.
  const packet=f==='mp4'?1024:960,limit=Math.ceil((sec*SR+2*packet)/packet)*packet;
  let sample=0;
  for(let i=0;i<sec*FPS;i++){abort();await drain(ve);visual(ctx,i,frames);let fr=new VideoFrame(canvas,{timestamp:vtime(i),duration:vtime(i+1)-vtime(i)});try{ve.encode(fr,{keyFrame:i%FPS===0})}finally{fr.close();}
   while(sample<Math.min(limit,(i+1)*2000)){await drain(ae);let data=new AudioData({format:'f32',sampleRate:SR,numberOfFrames:packet,numberOfChannels:1,timestamp:us(sample),data:pcm(sample,packet,sec,mixed,frames)});try{ae.encode(data)}finally{data.close()}sample+=packet;}
   state.progress=i+1;abort();
  }
  while(sample<limit){await drain(ae);let data=new AudioData({format:'f32',sampleRate:SR,numberOfFrames:packet,numberOfChannels:1,timestamp:us(sample),data:pcm(sample,packet,sec,mixed,frames)});try{ae.encode(data)}finally{data.close()}sample+=packet;}
  await Promise.all([ve.flush(),ae.flush()]);abort();
  check(v.length===sec*FPS&&a.length>0,'missing encoded track');
  v.forEach((x,i)=>check(x.timestamp===vtime(i),'video PTS mismatch'));
  a.forEach((x,i)=>{check(Number.isFinite(x.timestamp)&&(!i||x.timestamp>a[i-1].timestamp),'audio PTS nonmonotonic');if(i)check(Math.abs(x.timestamp-a[0].timestamp-us(i*packet))<=2,'audio timestamp cadence');});
  check(v[0].key,'missing first video keyframe');if(f==='mp4'){check(ad?.length,'missing AAC AudioSpecificConfig');check(vd?.length,'missing avcC');}
  last={f,sec,mixed,v,a,vd,ad,frames,packet,submitted:sample,elapsedMs:performance.now()-t0,maxQueue,encodedBytes:owned};
  return {status:'ENCODED',videoFrames:v.length,audioPackets:a.length,audioFirst:a[0].timestamp,audioLast:a.at(-1).timestamp,audioChunkDuration:a[0].duration,videoConfig:hex(vd),audioConfig:hex(ad),frames,submitted:sample,encodedBytes:owned,elapsedMs:last.elapsedMs,maxQueue,ownedEncodedPeak:state.peakOwned,jsHeap:performance.memory?.usedJSHeapSize??null};
 }catch(e){last=null;return {status:e.name==='AbortError'?'CANCELLED':'FAIL',error:String(e),progress:state.progress};}
 finally{for(const enc of [ve,ae])if(enc&&enc.state!=='closed'){enc.close();state.closed++;}state.active=false;}
}
// QA MP4: one chunk per track, explicit audio edit list. Audio priming calibration is
// independently measured in Python on a separate untrimmed file; not a production rule.
function mp4Mux(o,priming,trim){
 const {v,a,vd,ad,sec}=o;check(v.length&&a.length&&vd?.length&&ad?.length,'missing track/config');
 const audio=a.slice(0,trim?Math.ceil((sec*SR+priming)/1024):a.length);check(audio.length*1024>=sec*SR+priming,'audio tail missing');
 const ftyp=box4('ftyp',ascii('isom'),U32(512),ascii('isomiso2avc1mp41'));
 const vb=v.reduce((n,x)=>n+x.data.length,0),ab=audio.reduce((n,x)=>n+x.data.length,0),total=sec*1000000;
 const auDur=trim?total:Math.round(audio.length*1024*1e6/SR);
 const mvhd=full4('mvhd',0,zeros(8),U32(1000000),U32(Math.max(total,auDur)),U32(65536),U16(256),zeros(10),matrix4(),zeros(24),U32(3));
 const avc=box4('avc1',zeros(6),U16(1),zeros(16),U16(W),U16(H),U32(0x00480000),U32(0x00480000),zeros(4),U16(1),zeros(32),U16(24),U16(65535),box4('avcC',vd));
 const desc=(tag,payload)=>{check(payload.length<128,'descriptor limit');return joinBytes(u8(tag,payload.length),payload);};
 const esds=full4('esds',0,desc(3,joinBytes(U16(2),u8(0),desc(4,joinBytes(u8(0x40,0x15,0,0,0),U32(96000),U32(96000),desc(5,ad))),desc(6,u8(2)))));
 const mp4a=box4('mp4a',zeros(6),U16(1),zeros(8),U16(1),U16(16),zeros(4),U32(SR*65536),esds);
 function track(items,isV,offset){
  const id=isV?1:2,scale=isV?1000000:SR,mediaDur=isV?total:items.length*1024,trackDur=isV?total:auDur;
  const tkhd=full4('tkhd',7,zeros(8),U32(id),zeros(4),U32(trackDur),zeros(8),U16(0),U16(0),U16(isV?0:256),U16(0),matrix4(),U32(isV?W*65536:0),U32(isV?H*65536:0));
  const mdhd=full4('mdhd',0,zeros(8),U32(scale),U32(mediaDur),U16(0x55c4),U16(0));
  const hdlr=full4('hdlr',0,zeros(4),ascii(isV?'vide':'soun'),zeros(12),ascii(isV?'VideoHandler\0':'SoundHandler\0'));
  let runs=[];items.forEach((x,i)=>{let d=isV?vtime(i+1)-vtime(i):1024,z=runs.at(-1);if(z&&z[1]===d)z[0]++;else runs.push([1,d]);});
  const stsd=full4('stsd',0,U32(1),isV?avc:mp4a),stts=full4('stts',0,U32(runs.length),joinBytes(...runs.map(x=>joinBytes(U32(x[0]),U32(x[1])))));
  const stsc=full4('stsc',0,U32(1),U32(1),U32(items.length),U32(1)),stsz=full4('stsz',0,U32(0),U32(items.length),joinBytes(...items.map(x=>U32(x.data.length)))),stco=full4('stco',0,U32(1),U32(offset));
  const keys=items.map((x,i)=>x.key?i+1:0).filter(Boolean),stss=isV?[full4('stss',0,U32(keys.length),joinBytes(...keys.map(U32)))]:[];
  const stbl=box4('stbl',stsd,stts,stsc,stsz,stco,...stss),dinf=box4('dinf',full4('dref',0,U32(1),full4('url ',1))),minf=box4('minf',isV?full4('vmhd',1,zeros(8)):full4('smhd',0,zeros(4)),dinf,stbl);
  const edits=!isV&&trim?[box4('edts',full4('elst',0,U32(1),U32(total),U32(priming),U16(1),U16(0)))]:[];
  return box4('trak',tkhd,...edits,box4('mdia',mdhd,hdlr,minf));
 }
 const moov=box4('moov',mvhd,track(v,true,ftyp.length+8),track(audio,false,ftyp.length+8+vb));
 return {blob:new Blob([ftyp,U32(vb+ab+8),ascii('mdat'),...v.map(x=>x.data),...audio.map(x=>x.data),moov],{type:'video/mp4'}),primingSamples:priming,paddingSamples:audio.length*1024-priming-sec*SR,audioPackets:audio.length,editList:trim,extraPacketsDropped:a.length-audio.length};
}
function webmMux(o,priming,trim){
 const {v,a,ad,sec}=o;check(v.length&&a.length,'missing Opus track');
 // Raw Opus packets do not carry pre-skip metadata. For the calibration only,
 // write a zero-delay header; subsequently use the independently measured offset.
 const skip=trim?priming:0;check(Number.isInteger(skip)&&skip>=0&&skip<960,'invalid measured pre-skip');
 const head=new Uint8Array(19);head.set(ascii('OpusHead'));head[8]=1;head[9]=1;
 const dv=new DataView(head.buffer);dv.setUint16(10,skip,true);dv.setUint32(12,SR,true);
 const packets=trim?a.slice(0,Math.ceil((sec*SR+skip)/960)):a;
 const padding=trim?packets.length*960-skip-sec*SR:0;check(padding>=0&&padding<960,'bad padding');
 const presentationMs=trim?sec*1000:packets.length*20;
 const header=eb('1a45dfa3',ebN('4286',1),ebN('42f7',1),ebN('42f2',4),ebN('42f3',8),ebS('4282','webm'),ebN('4287',4),ebN('4285',2));
 const info=eb('1549a966',ebN('2ad7b1',1000000),eb('4489',f64(presentationMs)),ebS('4d80','Framecraft R0 QA'),ebS('5741','Framecraft R0 QA'));
 const tracks=eb('1654ae6b',eb('ae',ebN('d7',1),ebN('73c5',1),ebN('83',1),ebN('9c',0),ebS('86','V_VP8'),ebN('23e383',Math.round(1e9/FPS)),eb('e0',ebN('b0',W),ebN('ba',H))),
 eb('ae',ebN('d7',2),ebN('73c5',2),ebN('83',2),ebN('9c',0),ebS('86','A_OPUS'),eb('63a2',head),ebN('56aa',Math.round(skip*1e9/SR)),ebN('56bb',80000000),eb('e1',eb('b5',f64(SR)),ebN('9f',1))));
 const all=[...v.map((x,i)=>({x,t:Math.round(vtime(i)/1000),track:1})),...packets.map((x,i)=>({x,t:i*20,track:2,last:i===packets.length-1}))].sort((a,b)=>a.t-b.t||a.track-b.track);
 let clusters=[],blocks=[],base=0;
 function finish(){if(blocks.length){clusters.push(eb('1f43b675',ebN('e7',base),...blocks));blocks=[];}}
 for(const {x,t,track,last} of all){if(!blocks.length)base=t;else if(track===1&&x.key&&t-base>=1000){finish();base=t;}let diff=t-base;check(diff>=0&&diff<32768,'cluster range');let h=u8(0x80|track,diff>>8,diff,track===2||x.key?0x80:0);
  if(track===2&&last&&padding){h[3]=0;let ns=Math.round(padding*1e9/SR);let pad=U32(ns);blocks.push(eb('a0',eb('a1',h,x.data),eb('75a2',pad)));}else blocks.push(eb('a3',h,x.data));
 }finish();
 const size=info.length+tracks.length+clusters.reduce((n,x)=>n+x.length,0);
 return {blob:new Blob([header,ebId('18538067'),ebSize(size),info,tracks,...clusters],{type:'video/webm'}),primingSamples:skip,paddingSamples:padding,audioPackets:packets.length,extraPacketsDropped:a.length-packets.length,codecDelayNs:Math.round(skip*1e9/SR),seekPreRollNs:80000000,calibrated:trim,rawEncoderConfigHex:hex(ad),opusHeadHex:hex(head)};
}
async function mux(priming=0,trim=true){check(last,'no complete encode');let r=last.f==='mp4'?mp4Mux(last,priming,trim):webmMux(last,priming,trim);state.buffer=r.blob;let {blob,...meta}=r;return {...meta,bytes:blob.size,mime:blob.type};}
async function saveBlob(){check(state.buffer,'no blob');let a=document.createElement('a'),url=URL.createObjectURL(state.buffer);a.href=url;a.download='r0.'+(state.buffer.type.endsWith('mp4')?'mp4':'webm');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function playback(sec){let v=document.createElement('video'),url=URL.createObjectURL(state.buffer);document.body.append(v);v.muted=true;v.playsInline=true;v.preload='auto';let deadline=(p)=>Promise.race([p,wait(15000).then(()=>{throw Error('media deadline')})]);try{
 let loaded=new Promise((res,rej)=>{v.onloadeddata=res;v.onerror=()=>rej(Error('browser decode error '+v.error?.code));});v.src=url;await deadline(loaded);
 await deadline(v.play());await wait(350);let advanced=v.currentTime;v.pause();check(advanced>0,'playback not advancing');
 let seek=[];for(let x of [.1,sec*.5,sec-.12]){let p=new Promise((res,rej)=>{v.onseeked=res;v.onerror=()=>rej(Error('seek error'));});v.currentTime=x;await deadline(p);let c=document.createElement('canvas');c.width=c.height=1;c.getContext('2d').drawImage(v,0,0,1,1);seek.push({target:x,actual:v.currentTime,pixel:Array.from(c.getContext('2d').getImageData(0,0,1,1).data)});}
 return {duration:v.duration,width:v.videoWidth,height:v.videoHeight,advanced,seek};
 }finally{v.pause();v.onloadeddata=v.onseeked=v.onerror=null;v.removeAttribute('src');v.load();v.remove();URL.revokeObjectURL(url);}}
function clear(){last=null;state.buffer=null;}
