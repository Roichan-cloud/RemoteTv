const I={dots:'M12 5v.1M12 12v.1M12 19v.1',play:'M8 5l11 7-11 7z',pause:'M8 5v14M16 5v14',prev:'M18 5L8 12l10 7zM6 5v14',next:'M6 5l10 7-10 7zM18 5v14',back:'M9 7L4 12l5 5M4 12h11a5 5 0 010 10',skip:'M4 5l8 7-8 7zM13 5l8 7-8 7z',heart:'M12 20s-8-5-8-11a4.5 4.5 0 018-3 4.5 4.5 0 018 3c0 6-8 11-8 11z',up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',tv:'M3 6h18v12H3zM8 22h8',search:'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5',list:'M4 6h16M4 12h16M4 18h10',plus:'M12 5v14M5 12h14',x:'M6 6l12 12M18 6L6 18',mic:'M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v4',drag:'M5 9h14M5 15h14',mix:'M4 6h4l8 12h4M4 18h4l8-12h4',gear:'M4 7h16M4 17h16M9 4v6M15 14v6'};
const ic=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const $=id=>document.getElementById(id);
const COLORS={Merah:'#e10600',Ungu:'#6750a4',Biru:'#1565c0',Hijau:'#2e7d32'};
let db={tvs:[],cur:0,name:'YouTV',queue:[],lists:[],fav:[],hist:[],searches:[],color:'Merah',pad:false,guide:false,auto:true};
try{Object.assign(db,JSON.parse(localStorage.db||'{}'))}catch{}
const save=()=>localStorage.db=JSON.stringify(db);
const theme=()=>document.documentElement.style.setProperty('--p',COLORS[db.color]);
let page='Remote',results=[],query='',sub='queue',acts=[],busy=false,step=0,sent='';
const N=window.Capacitor?.Plugins?.YtNative;
L.name=db.name;L.canAuto=()=>db.auto;let nearby=[];if(db.tvs[db.cur])L.use(db.tvs[db.cur]);
const toast=s=>{$('t').textContent=s;clearTimeout(toast.i);toast.i=setTimeout(()=>$('t').textContent='',3000)};
const run=async f=>{try{await f();save()}catch(e){toast(e.message||'Terjadi kesalahan')}};
const B=(html,fn,label,cls='')=>`<button class="${cls}" data-a="${acts.push(fn)-1}" ${label?`aria-label="${label}"`:''}>${html}</button>`;
const cmd=(c,a)=>()=>L.send(c,a);
const dpad=k=>L.send('dpadCommand',{key:k});
const pos=()=>{const s=L.state,p=+(s.currentTime||0)+(s.state=='1'?(Date.now()-s.at)/1000:0);return Math.min(p,+s.duration||p)};
const fmt=x=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0');
const arrow=k=>Object.assign(()=>dpad(k),{rep:true});
const buzz=()=>navigator.vibrate?.(15);
const up=()=>!!L.sid&&L.online!==false;
let hold=0,holdTimer,chain=Promise.resolve(),tap={at:0},shown=false;
const stopHold=()=>{hold++;clearTimeout(holdTimer)};
function startHold(fn){const id=hold;const step=async()=>{if(id!==hold)return;skipClick=true;buzz();
  try{await fn()}catch(e){toast(e.message);return}if(id===hold)holdTimer=setTimeout(step,180)};holdTimer=setTimeout(step,450)}
const seek=x=>{const newTime=Math.max(0,x);Object.assign(L.state,{currentTime:newTime,at:Date.now()});tick();media();return L.send('seekTo',{newTime})};
const known=id=>[...results,...db.hist,...db.fav,...db.queue].find(v=>v.id===id)||{id,title:'Video '+id,sub:''};
const current=()=>L.state.videoId?known(L.state.videoId):null;
async function play(v,list){
 await L.send('setPlaylist',{videoId:v.id,...(list&&{videoIds:list.map(x=>x.id).join(',')})});
 db.hist=[v,...db.hist.filter(x=>x.id!==v.id)].slice(0,50);toast('Diputar di TV');
}
const enqueue=v=>{db.queue.push(v);save();toast('Masuk antrean')};
const toggle=v=>{db.fav=db.fav.some(x=>x.id===v.id)?db.fav.filter(x=>x.id!==v.id):[v,...db.fav];toast('Favorit diperbarui');render()};
let cards=[];
const vid=(v,extra='',drag)=>`<div class="c" data-v="${cards.push(v)-1}" ${drag!=null?`data-q="${drag}"`:''}>${drag!=null?`<span class="h" data-h="${drag}" aria-label="Seret untuk mengurutkan">${ic('drag')}</span>`:''}<img src="https://i.ytimg.com/vi/${esc(v.id)}/mqdefault.jpg" alt=""><div class="g1"><b>${esc(v.title)}</b><small>${esc(v.sub)}</small></div>${B(ic('play'),()=>play(v),'Putar','p')}${extra}</div>`;
const found=v=>vid(v,B(ic('plus'),()=>enqueue(v),'Tambah ke antrean'));
const close=()=>{cancelVoice();$('o').innerHTML='';$('o').className=''};
const dots=()=>{$('o').className='top';$('o').innerHTML=`<div class="drop">${B('Tentang',()=>{close();go('Tentang')})}</div>`};
const sheet=h=>$('o').innerHTML=`<div class="sheet">${h}</div>`;
function menu(v){sheet(`<b>${esc(v.title)}</b>`+B('Putar sekarang',()=>{close();return play(v)})+B('Tambah ke antrean',()=>{close();enqueue(v);render()})+B('Favorit / batal favorit',()=>{close();toggle(v)})+B('Tutup',close))}
const GUIDE=[['M3 5h18v12H3zM8 21h8M10 8l6 3-6 3z','Buka YouTube di TV','Pastikan TV tersambung ke internet.'],
 ['M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2','Buka Setelan di TV','Pilih Tautkan dengan kode TV.'],
 ['M7 2h10v20H7zM10 6h4M10 11h1M13 11h1M10 14h1M13 14h1','Masukkan kode','Di YouTV, buka menu Atur lalu ketik kodenya.']];
function guide(){const [d,a,b]=GUIDE[step];
 sheet(`<svg class="art" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><h2>${a}</h2><p>${b}</p><small>Langkah ${step+1} dari 3</small>`+B(step<2?'Lanjut':'Mulai',()=>{if(step<2){step++;guide()}else{db.guide=true;close();go('Atur')}},'','p')+B('Lewati',()=>{db.guide=true;close()}))}
async function voice(){
 sheet(`<h2>Cari dengan suara</h2><div id="mic" class="mic">${ic('mic')}</div><p id="vs" role="status"></p>`+B('Selesai',()=>{if(recorder?.state==='recording')recorder.stop()},'','p')+B('Batal',close));
 const status=x=>{const e=$('vs');if(e)e.textContent=x};
 try{const text=await listen(status,on=>$('mic')?.classList.toggle('rec',on));
  if(text){close();await doSearch(text)}else status('Tidak terdengar. Tutup lalu coba lagi')}catch(e){status(e.message)}
}
async function doSearch(q){query=q.trim();if(!query)return;
 const id=query.match(/(?:v=|youtu\.be\/|shorts\/|live\/)([\w-]{11})/)?.[1];toast('Mencari…');
 results=id?[{id,title:'Video dari link',sub:''}]:await search(query);
 if(!id)db.searches=[query,...db.searches.filter(x=>x!==query)].slice(0,8);
 if(page=='Cari')render()}
const chips=a=>`<div class="r" style="flex-wrap:wrap;justify-content:start">${a.map(s=>B(esc(s),()=>doSearch(s))).join('')}</div>`;
const setMode=x=>{db.mode=x;render()};
const modes=()=>`<div class="r g">${[['dpad','D-pad'],['pad','Touchpad'],['tv','TV Klasik']].map(([k,t])=>B(t,()=>setMode(k),'',(db.mode||'dpad')==k?'p':'')).join('')}</div>`;
const volume=d=>async()=>{const v=Math.max(0,Math.min(100,(L.volume??30)+d));await L.send('setVolume',{volume:v});L.volume=v;toast('Volume '+v)};
const K=(t,fn,cls='')=>B(t,fn,'',cls);
function classic(){return `${modes()}<div class="casing">
 <div class="tag2"><span class="dot ${up()?'on':''}"></span>${esc(L.tv?.name||'Belum ada TV')} (${up()?'terhubung':'terputus'})</div>
 <div class="r g">${K('Kembali',()=>dpad('BACK'))}${K('Lewati iklan',cmd('skipAd'))}</div>
 <div class="d"><i></i>${B(ic('up'),arrow('UP'),'Atas')}<i></i>${B(ic('left'),arrow('LEFT'),'Kiri')}${K('OK',()=>dpad('ENTER'),'p')}${B(ic('right'),arrow('RIGHT'),'Kanan')}<i></i>${B(ic('down'),arrow('DOWN'),'Bawah')}<i></i></div>
 <div class="r g">${K(ic('play')+'Putar',cmd('play'))}${K(ic('pause')+'Jeda',cmd('pause'))}</div>
 <div class="r g">${K('Mundur 10d',()=>seek(pos()-10))}${K('Maju 10d',()=>seek(pos()+10))}</div>
 <div class="r g">${K('Sebelumnya',cmd('previous'))}${K('Berikutnya',cmd('next'))}</div>
 <div class="r g">${K('Volume −',volume(-10))}${K('Volume +',volume(10))}</div>
 ${L.sid?'':K('Sambungkan',async()=>{if(!L.tv)return go('Atur');await L.connect();render()},'p')}</div>`}
// touchpad layar penuh: dibuat sekali agar tidak hilang saat tampilan diperbarui
function full(){const f=$('full');if(page!='Remote'||db.mode!='pad'){f.innerHTML='';return}
 if(f.innerHTML)return;
 f.innerHTML=`<div id="pad"><p>Geser: arah<br>Ketuk: OK<br>Ketuk dua jari: jeda / putar<br>Tahan: kembali</p><i id="knob"></i></div><button id="exit">Tutup touchpad</button>`}
let p=null;const fingers=new Set();
const send=k=>{buzz();chain=chain.then(()=>dpad(k)).catch(e=>toast(e.message))};
const way=(x,y)=>Math.abs(x)>Math.abs(y)?(x>0?'RIGHT':'LEFT'):(y>0?'DOWN':'UP');
const dot=(e,on)=>{const k=$('knob');if(!k)return;k.style.left=e.clientX+'px';k.style.top=e.clientY+'px';k.className=on?'on':''};
document.addEventListener('pointerdown',e=>{if(e.target.id!='pad')return;fingers.add(e.pointerId);
 if(fingers.size>1){if(p){p.multi=true;clearTimeout(p.timer)}return}
 p={id:e.pointerId,x:e.clientX,y:e.clientY,ax:e.clientX,ay:e.clientY};dot(e,true);
 p.timer=setTimeout(()=>{p.done=true;send('BACK');toast('Kembali')},550)});
document.addEventListener('pointermove',e=>{if(!p||e.pointerId!=p.id)return;dot(e,true);
 if(Math.hypot(e.clientX-p.x,e.clientY-p.y)>14){p.moved=true;clearTimeout(p.timer)}
 const x=e.clientX-p.ax,y=e.clientY-p.ay;
 if(!p.multi&&!p.done&&Math.hypot(x,y)>=55){p.ax=e.clientX;p.ay=e.clientY;p.stepped=true;send(way(x,y))}});
function lift(e){if(!fingers.delete(e.pointerId)||!p)return;
 if(e.pointerId==p.id)p.end={x:e.clientX-p.x,y:e.clientY-p.y};
 if(fingers.size)return;const a=p;p=null;clearTimeout(a.timer);dot(e,false);
 if(e.type=='pointercancel'||a.done||a.stepped)return;
 if(a.multi){if(!a.moved){buzz();run(()=>L.send(L.state.state=='1'?'pause':'play'))}return}
 const d=a.end||{x:0,y:0};send(Math.hypot(d.x,d.y)<30?'ENTER':way(d.x,d.y))}
document.addEventListener('pointerup',lift);document.addEventListener('pointercancel',lift);
const views={
 Remote(){if(db.mode=='tv')return classic();const v=current();return `
  <div class="r"><span class="dot ${up()?'on':''}"></span><b class="g1"><small>${up()?'Terhubung':'Terputus'}</small>${esc(L.tv?.name||'Belum ada TV')}</b>${L.sid?B('Ganti',()=>go('Atur')):B('Sambungkan',async()=>{if(!L.tv)return go('Atur');await L.connect();toast('TV terhubung');render()},'','p')}</div>
  <div class="c screen"><div class="g1"><b>${v?esc(v.title):'Belum ada info video'}</b><small id="time"></small><input id="bar" type="range" max="1000" value="0" aria-label="Posisi video"></div>${v?B(ic('heart'),()=>toggle(v),'Favorit'):''}</div>
  ${modes()}
  <div class="d"><i></i>${B(ic('up'),arrow('UP'),'Atas','k')}<i></i>${B(ic('left'),arrow('LEFT'),'Kiri','k')}${B('OK',()=>dpad('ENTER'),'','p')}${B(ic('right'),arrow('RIGHT'),'Kanan','k')}<i></i>${B(ic('down'),arrow('DOWN'),'Bawah','k')}<i></i></div>
  <div class="r g">${B(ic('back')+'Kembali',()=>dpad('BACK'))}${B(ic('skip')+'Lewati iklan',cmd('skipAd'))}</div>
  <div class="r">${B('−10d',()=>seek(pos()-10))}${B(ic('prev'),cmd('previous'),'Sebelumnya')}${B(ic('play'),cmd('play'),'Putar','p')}${B(ic('pause'),cmd('pause'),'Jeda','p')}${B(ic('next'),cmd('next'),'Berikutnya')}${B('+10d',()=>seek(pos()+10))}</div>
  <label>Volume<input type="range" max="100" value="30" data-cmd="setVolume" data-key="volume"></label>
  <label>Subtitle<select id="cc"><option value="-">Pilih…</option><option value="">Mati</option><option value="id">Indonesia</option><option value="en">Inggris</option></select></label>
  <div class="r g">${B('Autoplay nyala',cmd('setAutoplayMode',{autoplayMode:'ENABLED'}))}${B('Autoplay mati',cmd('setAutoplayMode',{autoplayMode:'DISABLED'}))}</div>
  <label>Kecepatan<select data-cmd="setPlaybackSpeed" data-key="playbackSpeed"><option>0.5</option><option value="1" selected>Normal</option><option>1.25</option><option>1.5</option><option>2</option></select></label>`},
 Tentang(){const sec=(a,b)=>`<div class="card"><h2>${a}</h2>${b}</div>`;return `<small>YouTV versi ${VERSION}</small>
  ${sec('Tentang aplikasi','YouTV mengubah HP jadi remote untuk YouTube di TV. Masukkan kode TV, lalu kendalikan pemutaran, cari video, dan susun antrean.')}
  ${sec('Fitur utama','D-pad dan touchpad, cari dengan suara, antrean dan playlist, favorit, kontrol dari layar kunci.')}
  <div class="studio">DIBUAT OLEH<br><img src="isl.png" alt="Logo IAN STUDIO LOCALIZE"><br><b>IAN STUDIO LOCALIZE</b></div>
  ${sec('Privasi','Daftar TV, favorit, dan riwayat disimpan di HP. Suara diproses di HP. Kata pencarian dan perintah dikirim ke YouTube.')}
  ${sec('Catatan','Aplikasi tidak resmi, tidak berafiliasi dengan YouTube atau Google. YouTube adalah merek dagang Google LLC.')}
  ${sec('Kredit teknologi','Capacitor, Whisper, Transformers.js, dan acuan protokol pyytlounge.')}
  ${B('Panduan pairing',()=>{step=0;guide()})}<small>© 2026 IAN STUDIO LOCALIZE</small>`},
 Cari(){return `<div class="r"><input id="q" type="search" enterkeyhint="search" placeholder="Cari atau tempel link" value="${esc(query)}">${B(ic('mic'),voice,'Cari dengan suara','p')}</div>
  <div id="sg"></div>${results.length?results.map(found).join(''):chips(db.searches)}${db.searches.length?B('Hapus riwayat pencarian',()=>{db.searches=[];render()}):''}`},
 Antrean(){const tabs=`<div class="r g">${B('Antrean',()=>{sub='queue';render()},'',sub=='queue'?'p':'')}${B('Playlist',()=>{sub='lists';render()},'',sub=='lists'?'p':'')}</div>`;
  if(sub=='lists')return tabs+(db.lists.map((l,i)=>`<div class="c"><div class="g1"><b>${esc(l.name)}</b><small>${l.items.length} video</small></div>${B('Muat',()=>{db.queue=[...l.items];sub='queue';render()})}${B(ic('x'),()=>{db.lists.splice(i,1);render()},'Hapus')}</div>`).join('')||'<p>Belum ada playlist.</p>');
  if(!db.queue.length)return tabs+'<p>Antrean kosong. Geser video di menu Cari ke kanan.</p>';
  return tabs+db.queue.map((v,i)=>vid(v,B(ic('x'),()=>{db.queue.splice(i,1);render()},'Hapus'),i)).join('')+
  `<div class="r g">${B(ic('mix')+'Acak',()=>{const q=db.queue;for(let i=q.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[q[i],q[j]]=[q[j],q[i]]}render()})}${B(ic('play')+'Putar semua',()=>play(db.queue[0],db.queue),'','p')}</div><input id="ln" placeholder="Nama playlist">`+B('Simpan sebagai playlist',()=>{db.lists.push({name:$('ln').value.trim()||'Playlist '+(db.lists.length+1),items:[...db.queue]});toast('Tersimpan')})},
 Atur(){return db.tvs.map((x,i)=>`<div class="c">${ic('tv')}<b class="g1">${esc(x.name)}</b>${B(i==db.cur?'Aktif':'Pakai',async()=>{db.cur=i;L.use(x);await L.connect();render()},'',i==db.cur?'p':'')}${B(ic('x'),()=>{db.tvs.splice(i,1);db.cur=0;L.use(db.tvs[0]);render()},'Hapus TV')}</div>`).join('')+
  B('Cari TV di Wi-Fi',async()=>{if(!N)throw Error('Hanya di aplikasi Android');toast('Mencari TV…');nearby=(await N.discover()).tvs;render();toast(nearby.length?'Ketuk TV untuk menyambungkan':'TV tidak ditemukan. Buka YouTube di TV atau pakai kode')},'','p')+
  nearby.map(x=>B(ic('tv')+esc(x.name),async()=>{const old=L.tv;try{const tv=await L.fromScreen(x.id,x.name);db.tvs=db.tvs.filter(y=>y.id!==tv.id);db.cur=db.tvs.push(tv)-1;L.use(tv);await L.connect()}catch(e){L.use(db.tvs[db.cur]||old);throw e}nearby=[];toast('TV terhubung');render()})).join('')+
  `<input id="code" inputmode="numeric" placeholder="Kode TV">`+B('Tambah TV',async()=>{const x=await L.pair($('code').value.replace(/\D/g,''));db.tvs=db.tvs.filter(y=>y.id!==x.id);db.cur=db.tvs.push(x)-1;L.use(x);save();render();await L.connect();toast('TV terhubung')},'','p')+
  B('Lihat panduan pairing',()=>{step=0;guide()})+
  B('Sambung otomatis: '+(db.auto?'nyala':'mati'),()=>{db.auto=!db.auto;render()})+
  `<label>Nama HP di notifikasi TV<input id="nm" value="${esc(db.name)}"></label>`+B('Simpan nama',()=>{db.name=L.name=$('nm').value.trim()||'YouTV';L.sid=null;toast('Nama disimpan')})+
  `<b>Warna tema</b><div class="r g">${Object.keys(COLORS).map(c=>B(c,()=>{db.color=c;theme();render()},'',db.color==c?'p':'')).join('')}</div>`+
  `<small>YouTV versi ${VERSION}</small><h3>Favorit</h3>${db.fav.map(found).join('')}<h3>Riwayat</h3>${db.hist.map(found).join('')}`}
};
function mini(){const v=current();$('mini').innerHTML=page=='Remote'||!v?'':`<div class="g1">${B(esc(v.title),()=>go('Remote'),'','k')}</div>${B(ic(L.state.state=='1'?'pause':'play'),cmd(L.state.state=='1'?'pause':'play'),'Putar atau jeda','p')}${B(ic('next'),cmd('next'),'Berikutnya')}`}
function render(){acts=[];cards=[];$('m').innerHTML=`<header>${page=='Tentang'?B(ic('left'),()=>go('Remote'),'Kembali','k'):''}<h1>${page}</h1>${page=='Tentang'?'':B(ic('dots'),dots,'Menu','k')}</header>`+views[page]();mini();full();
 $('n').innerHTML=[['Remote','tv'],['Cari','search'],['Antrean','list'],['Atur','gear']].map(([p,i])=>B(ic(i)+p,()=>go(p),'',p==page?'on':'')).join('');tick()}
const go=p=>{page=p;scrollTo(0,0);render()};
function tick(){const b=$('bar');if(!b||busy)return;const d=+L.state.duration||0;b.value=d?pos()/d*1000:0;$('time').textContent=d?fmt(pos())+' / '+fmt(d):''}
function media(){const v=current();if(!N||!v)return;const s=L.state;
 const key=[v.id,s.state,s.duration,Math.round(pos()/10)].join();if(key===sent)return;
 N.update({title:v.title,playing:s.state=='1',position:pos(),duration:+s.duration||0}).then(()=>sent=key).catch(()=>{})}
N?.addListener('media',e=>run(()=>e.action=='seek'?seek(e.position):L.send(e.action)));
L.onstate=()=>{media();if(!busy&&!$('o').innerHTML&&!document.activeElement?.matches('input,select')){if(page=='Remote')render();else mini()}};
// klik, geser kanan, tahan, seret urutan, touchpad
let g=null,skipClick=false;
document.addEventListener('click',e=>{if(e.target.id=='exit'){setMode('dpad');return}if(skipClick){skipClick=false;return}const b=e.target.closest('[data-a]');const scr=!b&&!e.target.matches('input')&&e.target.closest('.screen');
 if(scr){const r=scr.getBoundingClientRect(),side=e.clientX<r.left+r.width/2?-10:10,now=Date.now();
  if(now-tap.at<350&&tap.side===side){tap={at:0};buzz();run(async()=>{await seek(pos()+side);toast(side>0?'Maju 10 detik':'Mundur 10 detik')})}else tap={at:now,side}}
 if(b){buzz();run(acts[b.dataset.a])}else if(e.target.id=='o')close()});
document.addEventListener('pointerdown',e=>{if(e.target.id=='pad')return;skipClick=false;const t=e.target,card=t.closest('[data-v]'),h=t.closest('[data-h]');
 busy=t.type=='range'||!!h||t.id=='pad'||!!card;
 g={x:e.clientX,y:e.clientY,h:h?+h.dataset.h:null,pad:t.id=='pad',card:!h&&!t.closest('button')?card:null,moved:false};
 stopHold();const btn=t.closest('[data-a]');if(btn&&acts[btn.dataset.a].rep){busy=true;startHold(acts[btn.dataset.a])}
 if(g.pad){g.sx=e.clientX;g.sy=e.clientY;const r=t.getBoundingClientRect();g.ox=e.clientX-r.left;g.oy=e.clientY-r.top;g.w=r.width;g.h2=r.height;knob(g,0,0,true)}
 if(g.card)g.timer=setTimeout(()=>{skipClick=true;menu(cards[g.card.dataset.v]);g.card=null},550)});
document.addEventListener('pointermove',e=>{if(!g)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;
 if(Math.hypot(dx,dy)>10){g.moved=true;clearTimeout(g.timer)}
 if(g.pad){knob(g,dx,dy,true);const x=e.clientX-g.sx,y=e.clientY-g.sy;
  if(Math.hypot(x,y)>=55){const k=Math.abs(x)>Math.abs(y)?(x>0?'RIGHT':'LEFT'):(y>0?'DOWN':'UP');g.sx=e.clientX;g.sy=e.clientY;g.stepped=true;buzz();chain=chain.then(()=>dpad(k)).catch(err=>toast(err.message))}}
 else if(g.moved)stopHold();
 if(g.card)g.card.style.transform=`translateX(${Math.max(0,Math.min(dx,120))}px)`});
function end(e){stopHold();if(!g)return;const a=g,dx=e.clientX-a.x,dy=e.clientY-a.y;g=null;busy=false;clearTimeout(a.timer);
 if(a.pad)knob(a,dx,dy,false);
 if(e.type=='pointercancel'){if(a.card)a.card.style.transform='';return}
 if(a.pad){if(!a.stepped){buzz();run(()=>dpad(Math.hypot(dx,dy)<30?'ENTER':Math.abs(dx)>Math.abs(dy)?(dx>0?'RIGHT':'LEFT'):(dy>0?'DOWN':'UP')))}}
 else if(a.h!=null){const to=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-q]');if(to){db.queue.splice(+to.dataset.q,0,...db.queue.splice(a.h,1));save();render()}}
 else if(a.card){a.card.style.transform='';if(dx>80&&Math.abs(dy)<50){skipClick=true;enqueue(cards[a.card.dataset.v])}}}
document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('change',e=>{const t=e.target;busy=false;
 if(t.id=='bar')run(()=>seek(t.value/1000*(+L.state.duration||0)));
 else if(t.id=='cc'&&t.value!='-')run(()=>{if(!L.state.videoId)throw Error('Belum ada video');return L.send('setSubtitlesTrack',{languageCode:t.value,videoId:L.state.videoId})});
 else if(t.dataset.cmd)run(()=>L.send(t.dataset.cmd,{[t.dataset.key]:t.value}))});
let wait;
document.addEventListener('input',e=>{if(e.target.id!='q')return;clearTimeout(wait);const q=e.target.value;
 wait=setTimeout(async()=>{try{const a=q.trim()?await suggest(q):[];const box=$('sg');if(box&&$('q').value===q)box.innerHTML=chips(a)}catch{}},350)});
document.addEventListener('keydown',e=>{if(e.target.id=='q'&&e.key=='Enter'){clearTimeout(wait);e.target.blur();run(()=>doSearch(e.target.value))}});
setInterval(()=>{tick();media()},1000);
(async()=>{let wait=2000;for(;;){
 try{if(!L.sid&&db.auto&&L.tv&&db.guide&&!document.hidden){await L.connect()}await L.poll();wait=2000}
 catch(e){if(!/time.?d? ?out/i.test(e.message)){L.sid=null;wait=Math.min(wait*2,30000)}}
 await new Promise(r=>setTimeout(r,wait))}})();
setInterval(()=>{if(up()!==shown&&page=='Remote'&&!busy&&!$('o').innerHTML&&!document.activeElement?.matches('input,select')){shown=up();render()}},1000);
theme();render();if(!db.guide)guide();else if(db.auto&&L.tv)run(()=>L.connect());
