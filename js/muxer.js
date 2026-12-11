const u8=(...v)=>Uint8Array.from(v), ascii=s=>u8(...Array.from(s,c=>c.charCodeAt(0))), U16=n=>u8(n>>>8,n), U32=n=>u8(n>>>24,n>>>16,n>>>8,n), zeros=n=>new Uint8Array(n);
function joinBytes(...parts){let len=parts.reduce((n,p)=>n+p.byteLength,0),b=new Uint8Array(len),o=0;for(let p of parts){b.set(p,o);o+=p.byteLength;}return b;}
function box4(type,...parts){let n=8+parts.reduce((a,b)=>a+b.byteLength,0);return joinBytes(U32(n),ascii(type),...parts);}
function full4(type,flags,...parts){return box4(type,U32(flags),...parts);}
const matrix4=()=>joinBytes(U32(65536),zeros(12),U32(65536),zeros(12),U32(0x40000000));
function muxMP4(samples,config,w,h){if(!config?.length)throw Error('Encoder H.264 tidak mengirim AVC configuration.');const ftyp=box4('ftyp',ascii('isom'),U32(512),ascii('isomiso2avc1mp41')),total=samples.reduce((n,s)=>n+s.duration,0),bytes=samples.reduce((n,s)=>n+s.data.length,0),scale=1000000;
 const mvhd=full4('mvhd',0,zeros(8),U32(scale),U32(total),U32(65536),U16(256),zeros(10),matrix4(),zeros(24),U32(2));
 const tkhd=full4('tkhd',7,zeros(8),U32(1),zeros(4),U32(total),zeros(8),zeros(8),matrix4(),U32(w*65536),U32(h*65536));
 const mdhd=full4('mdhd',0,zeros(8),U32(scale),U32(total),U16(0x55c4),U16(0));
 const hdlr=full4('hdlr',0,zeros(4),ascii('vide'),zeros(12),ascii('VideoHandler\0'));
 const avc1=box4('avc1',zeros(6),U16(1),zeros(16),U16(w),U16(h),U32(0x00480000),U32(0x00480000),zeros(4),U16(1),zeros(32),U16(24),U16(65535),box4('avcC',config));
 let runs=[];for(let s of samples){let last=runs.at(-1);if(last&&last[1]===s.duration)last[0]++;else runs.push([1,s.duration]);}
 const stsd=full4('stsd',0,U32(1),avc1),stts=full4('stts',0,U32(runs.length),joinBytes(...runs.map(r=>joinBytes(U32(r[0]),U32(r[1]))))),stsc=full4('stsc',0,U32(1),U32(1),U32(samples.length),U32(1)),stsz=full4('stsz',0,U32(0),U32(samples.length),joinBytes(...samples.map(s=>U32(s.data.length)))),stco=full4('stco',0,U32(1),U32(ftyp.length+8));let keys=samples.map((s,i)=>s.key?i+1:0).filter(Boolean);const stss=full4('stss',0,U32(keys.length),joinBytes(...keys.map(U32)));
 const stbl=box4('stbl',stsd,stts,stsc,stsz,stco,stss),dinf=box4('dinf',full4('dref',0,U32(1),full4('url ',1))),minf=box4('minf',full4('vmhd',1,zeros(8)),dinf,stbl),moov=box4('moov',mvhd,box4('trak',tkhd,box4('mdia',mdhd,hdlr,minf)));
 return new Blob([ftyp,U32(bytes+8),ascii('mdat'),...samples.map(s=>s.data),moov],{type:'video/mp4'});}
function ebInt(n){let v=[];do{v.unshift(n%256);n=Math.floor(n/256);}while(n>0);return u8(...v);}
function ebSize(n){for(let k=1;k<=8;k++){if(n<2**(7*k)-1){let b=new Uint8Array(k);for(let i=k-1;i>=0;i--){b[i]=n%256;n=Math.floor(n/256);}b[0]|=1<<(8-k);return b;}}throw Error('EBML size too large');}
function ebId(id){return u8(...id.match(/../g).map(x=>parseInt(x,16)));}
function eb(id,...parts){let len=parts.reduce((n,p)=>n+p.length,0);return joinBytes(ebId(id),ebSize(len),...parts);}
const ebN=(id,n)=>eb(id,ebInt(n)), ebS=(id,s)=>eb(id,ascii(s));
function muxWebM(samples,w,h,fps,codec){let header=eb('1a45dfa3',ebN('4286',1),ebN('42f7',1),ebN('42f2',4),ebN('42f3',8),ebS('4282','webm'),ebN('4287',4),ebN('4285',2));let dur=new Uint8Array(8);new DataView(dur.buffer).setFloat64(0,(samples.at(-1).timestamp+samples.at(-1).duration)/1000);let info=eb('1549a966',ebN('2ad7b1',1000000),eb('4489',dur),ebS('4d80','Framecraft'),ebS('5741','Framecraft'));let tracks=eb('1654ae6b',eb('ae',ebN('d7',1),ebN('73c5',1),ebN('83',1),ebN('9c',0),ebS('86',codec.startsWith('vp09')?'V_VP9':'V_VP8'),ebN('23e383',Math.round(1e9/fps)),eb('e0',ebN('b0',w),ebN('ba',h))));let clusters=[],blocks=[],base=0;function finish(){if(blocks.length){clusters.push(eb('1f43b675',ebN('e7',base),...blocks));blocks=[];}}for(let s of samples){let t=Math.round(s.timestamp/1000);if(!blocks.length)base=t;else if(t-base>=10000||(s.key&&t-base>=1000)){finish();base=t;}blocks.push(eb('a3',u8(0x81,(t-base)>>8,t-base,s.key?0x80:0),s.data));}finish();let size=info.length+tracks.length+clusters.reduce((n,c)=>n+c.length,0);return new Blob([header,ebId('18538067'),ebSize(size),info,tracks,...clusters],{type:'video/webm'});}
