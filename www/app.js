const I={play:'M8 5l11 7-11 7z',pause:'M8 5v14M16 5v14',prev:'M18 5L8 12l10 7zM6 5v14',next:'M6 5l10 7-10 7zM18 5v14',back:'M9 7L4 12l5 5M4 12h11a5 5 0 010 10',skip:'M4 5l8 7-8 7zM13 5l8 7-8 7z',heart:'M12 20s-8-5-8-11a4.5 4.5 0 018-3 4.5 4.5 0 018 3c0 6-8 11-8 11z',up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',tv:'M3 6h18v12H3zM8 22h8',search:'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5',list:'M4 6h16M4 12h16M4 18h10',plus:'M12 5v14M5 12h14',x:'M6 6l12 12M18 6L6 18'};
const ic=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let db={tvs:[],cur:0,name:'Remote Saya',queue:[],lists:[],fav:[],hist:[]};
try{Object.assign(db,JSON.parse(localStorage.db||'{}'))}catch{}
const save=()=>localStorage.db=JSON.stringify(db);
let page='Remote',results=[],query='',sub='queue',acts=[];
L.name=db.name; if(db.tvs[db.cur])L.use(db.tvs[db.cur]);
const toast=s=>{t.textContent=s;clearTimeout(toast.i);toast.i=setTimeout(()=>t.textContent='',3000)};
const run=async f=>{try{await f();save()}catch(e){toast(e.message||'Terjadi kesalahan')}};
// tombol: aksi disimpan di daftar lalu dipanggil lewat satu listener
const B=(html,fn,label,cls='')=>`<button class="${cls}" data-a="${acts.push(fn)-1}" ${label?`aria-label="${label}"`:''}>${html}</button>`;
document.onclick=e=>{const b=e.target.closest('[data-a]');if(b)run(acts[b.dataset.a])};
const cmd=(c,a)=>()=>L.send(c,a);
const dpad=k=>cmd('dpadCommand',{key:k});
const pos=()=>{const s=L.state;return +(s.currentTime||0)+(s.state=='1'?(Date.now()-s.at)/1000:0)};
const fmt=x=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0');
const seek=d=>()=>L.send('seekTo',{newTime:Math.max(0,pos()+d)});
const known=id=>[...results,...db.hist,...db.fav,...db.queue].find(v=>v.id===id)||{id,title:'Video '+id,sub:''};
async function play(v,list){
  await L.send('setPlaylist',{videoId:v.id,...(list&&{videoIds:list.map(x=>x.id).join(',')})});
  db.hist=[v,...db.hist.filter(x=>x.id!==v.id)].slice(0,50);toast('Diputar di TV');
}
const toggle=v=>{db.fav=db.fav.some(x=>x.id===v.id)?db.fav.filter(x=>x.id!==v.id):[v,...db.fav];toast('Favorit diperbarui');render()};
const vid=(v,extra)=>`<div class="c"><img src="https://i.ytimg.com/vi/${esc(v.id)}/mqdefault.jpg" alt=""><div class="g1"><b>${esc(v.title)}</b><small>${esc(v.sub)}</small></div>${B(ic('play'),()=>play(v),'Putar','p')}${extra}</div>`;
const found=v=>vid(v,B(ic('plus'),()=>{db.queue.push(v);toast('Masuk antrean')},'Tambah ke antrean')+B(ic('heart'),()=>toggle(v),'Favorit'));
const views={
 Remote(){const s=L.state,v=s.videoId&&known(s.videoId);return `
  <div class="r">${ic('tv')}<b class="g1">${esc(L.tv?.name||'Belum ada TV')}</b>${B('Ganti',()=>go('Perangkat'))}</div>
  <div class="c now"><div class="g1"><b>${v?esc(v.title):'Belum ada info video'}</b><small id="time"></small><progress id="bar" max="1" value="0" aria-label="Progres"></progress></div>${v?B(ic('heart'),()=>toggle(v),'Favorit'):''}</div>
  <div class="d"><i></i>${B(ic('up'),dpad('UP'),'Atas','k')}<i></i>${B(ic('left'),dpad('LEFT'),'Kiri','k')}${B('OK',dpad('ENTER'),'','p')}${B(ic('right'),dpad('RIGHT'),'Kanan','k')}<i></i>${B(ic('down'),dpad('DOWN'),'Bawah','k')}<i></i></div>
  <div class="r g">${B(ic('back')+'Kembali',dpad('BACK'))}${B(ic('skip')+'Lewati iklan',cmd('skipAd'))}</div>
  <div class="r">${B('−10d',seek(-10))}${B(ic('prev'),cmd('previous'),'Sebelumnya')}${B(ic('play'),cmd('play'),'Putar','p')}${B(ic('pause'),cmd('pause'),'Jeda','p')}${B(ic('next'),cmd('next'),'Berikutnya')}${B('+10d',seek(10))}</div>
  <label>Volume<input type="range" max="100" value="30" data-cmd="setVolume" data-key="volume"></label>
  <label>Kecepatan<select data-cmd="setPlaybackSpeed" data-key="playbackSpeed"><option>0.5</option><option value="1" selected>Normal</option><option>1.25</option><option>1.5</option><option>2</option></select></label>`},
 Cari(){return `<input id="q" type="search" enterkeyhint="search" placeholder="Cari atau tempel link YouTube" value="${esc(query)}">${results.map(found).join('')}`},
 Antrean(){const tabs=`<div class="r g">${B('Antrean',()=>{sub='queue';render()},'',sub=='queue'?'p':'')}${B('Playlist',()=>{sub='lists';render()},'',sub=='lists'?'p':'')}</div>`;
  if(sub=='lists')return tabs+(db.lists.map((l,i)=>`<div class="c"><div class="g1"><b>${esc(l.name)}</b><small>${l.items.length} video</small></div>${B('Muat',()=>{db.queue=[...l.items];sub='queue';render()})}${B(ic('x'),()=>{db.lists.splice(i,1);render()},'Hapus')}</div>`).join('')||'<p>Belum ada playlist.</p>');
  return tabs+(db.queue.map((v,i)=>vid(v,(i?B(ic('up'),()=>{db.queue.splice(i-1,0,...db.queue.splice(i,1));render()},'Naikkan'):'')+B(ic('x'),()=>{db.queue.splice(i,1);render()},'Hapus'))).join('')||'<p>Antrean kosong. Tambah video dari menu Cari.</p>')+
  (db.queue.length?B('Putar semua di TV',()=>play(db.queue[0],db.queue),'','p')+`<input id="ln" placeholder="Nama playlist">`+B('Simpan sebagai playlist',()=>{db.lists.push({name:ln.value.trim()||'Playlist '+(db.lists.length+1),items:[...db.queue]});toast('Tersimpan')}):'')},
 Perangkat(){return db.tvs.map((x,i)=>`<div class="c">${ic('tv')}<b class="g1">${esc(x.name)}</b>${B(i==db.cur?'Aktif':'Pakai',async()=>{db.cur=i;L.use(x);await L.connect();render()},'',i==db.cur?'p':'')}${B(ic('x'),()=>{db.tvs.splice(i,1);db.cur=0;L.use(db.tvs[0]);render()},'Hapus TV')}</div>`).join('')+
  `<input id="code" inputmode="numeric" placeholder="Kode TV">`+B(ic('plus')+'Tambah TV',async()=>{const x=await L.pair(code.value.replace(/\D/g,''));db.tvs=db.tvs.filter(y=>y.id!==x.id);db.cur=db.tvs.push(x)-1;L.use(x);save();render();await L.connect();toast('TV terhubung')},'','p')+
  `<label>Nama HP ini di notifikasi TV<input id="nm" value="${esc(db.name)}"></label>`+B('Simpan nama',()=>{db.name=L.name=nm.value.trim()||'Remote Saya';L.sid=null;toast('Nama disimpan')})+
  `<h3>Favorit</h3>${db.fav.map(found).join('')}<h3>Riwayat</h3>${db.hist.map(found).join('')}`}
};
function render(){acts=[];m.innerHTML=`<h1>${page}</h1>`+views[page]();
 n.innerHTML=[['Remote','tv'],['Cari','search'],['Antrean','list'],['Perangkat','plus']].map(([p,i])=>B(ic(i)+p,()=>go(p),'',p==page?'on':'')).join('');tick()}
const go=p=>{page=p;scrollTo(0,0);render()};
function tick(){const b=document.getElementById('bar');if(!b)return;const d=+L.state.duration||0,p=Math.min(pos(),d);b.value=d?p/d:0;time.textContent=d?fmt(p)+' / '+fmt(d):''}
document.onchange=e=>{const d=e.target.dataset;if(d.cmd)run(()=>L.send(d.cmd,{[d.key]:e.target.value}))};
document.onkeydown=e=>{if(e.target.id!=='q'||e.key!=='Enter')return;query=e.target.value.trim();e.target.blur();
 run(async()=>{const id=query.match(/(?:v=|youtu\.be\/|shorts\/|live\/)([\w-]{11})/)?.[1];toast('Mencari…');results=id?[{id,title:'Video dari link',sub:''}]:await search(query);if(page=='Cari')render()})};
L.onstate=()=>{if(page=='Remote'&&!document.activeElement?.matches('input,select'))render()};
setInterval(tick,1000);
(async()=>{for(;;){try{if(!document.hidden)await L.poll()}catch{}await new Promise(r=>setTimeout(r,2000))}})();
render();
