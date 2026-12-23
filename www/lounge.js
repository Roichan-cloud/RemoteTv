// Protokol YouTube Lounge (tidak resmi), mengikuti pustaka pyytlounge
const API = 'https://www.youtube.com/api/lounge';
async function http(url, {method='GET', body, json, timeout=20000}={}) {
  const H = window.Capacitor?.Plugins?.CapacitorHttp;
  if (!H) throw Error('Hanya berjalan di aplikasi Android');
  const o = {url, method, responseType:'text', connectTimeout:15000, readTimeout:timeout, headers:{}};
  if (body) { o.headers['Content-Type']='application/x-www-form-urlencoded'; o.data=new URLSearchParams(body).toString(); }
  if (json) { o.headers['Content-Type']='application/json'; o.data=json; }
  return H.request(o);
}
const asJson = d => typeof d === 'string' ? JSON.parse(d) : d;
const L = {
  tv:null, name:'Remote Saya', sid:null, gs:null, aid:null, ofs:0, state:{}, onstate(){},
  async pair(code) {
    const r = await http(API+'/pairing/get_screen', {method:'POST', body:{pairing_code:code}});
    if (r.status !== 200) throw Error('Kode salah atau kedaluwarsa');
    const s = asJson(r.data).screen;
    return {id:s.screenId, token:s.loungeToken, name:s.name, device:crypto.randomUUID()};
  },
  async fromScreen(id, name) {
    this.tv = {id, name, device:crypto.randomUUID()};
    await this.refresh();
    return this.tv;
  },
  canAuto: () => true,
  use(tv) { this.tv=tv; this.sid=this.gs=this.aid=null; this.state={}; },
  async refresh() {
    const r = await http(API+'/pairing/get_lounge_token_batch', {method:'POST', body:{screen_ids:this.tv.id}});
    if (r.status !== 200) throw Error('Gagal memperbarui sesi, hubungkan ulang TV');
    this.tv.token = asJson(r.data).screens[0].loungeToken;
  },
  read(text) {
    for (const part of String(text).split(/(?:^|\n)\d+\n/)) {
      if (!part.trim()) continue;
      for (const [id, [type, ...a]] of JSON.parse(part)) {
        this.aid = id;
        if (type === 'loungeStatus') this.online = JSON.parse(a[0].devices).some(d => d.type === 'LOUNGE_SCREEN');
        else if (type === 'loungeScreenConnected' || type === 'nowPlaying') this.online = true;
        if (type === 'loungeScreenDisconnected') this.online = false;
        if (type === 'onVolumeChanged') this.volume = +a[0].volume;
        if (type === 'c') this.sid = a[0];
        else if (type === 'S') this.gs = a[0];
        else if (type === 'nowPlaying' || type === 'onStateChange') {
          Object.assign(this.state, a[0], {at:Date.now()}); this.onstate();
        } else if (type === 'loungeScreenDisconnected') this.sid = null;
      }
    }
  },
  async connect(retry=true) {
    if (!this.tv) throw Error('Tambahkan TV dulu di menu Perangkat');
    const r = await http(API+'/bc/bind?RID=1&VER=8&CVER=1&auth_failure_option=send_error', {method:'POST', body:{
      app:'web', 'mdx-version':'3', name:this.name, id:this.tv.device, device:'REMOTE_CONTROL',
      capabilities:'que,dsdtr,atp,vsp', magnaKey:'cloudPairedDevice', ui:'false', theme:'cl', loungeIdToken:this.tv.token}});
    if (r.status === 401 && retry) { await this.refresh(); return this.connect(false); }
    if (r.status !== 200) throw Error('TV tidak merespons. Buka YouTube di TV');
    this.ofs = 0; this.online = true; this.read(r.data);
    if (!this.sid) throw Error('Gagal tersambung ke TV');
  },
  params(extra) {
    return new URLSearchParams({name:this.name, loungeIdToken:this.tv.token, SID:this.sid, AID:this.aid, gsessionid:this.gs,
      device:'REMOTE_CONTROL', app:'youtube-desktop', VER:'8', v:'2', ...extra});
  },
  async send(cmd, args={}, retry=true) {
    if (!this.sid) {
      if (!this.tv || !this.canAuto()) throw Error('Harus Tersambung Ke TV');
      await this.connect();
    }
    const body = {count:1, ofs:this.ofs, req0__sc:cmd};
    for (const k in args) body['req0_'+k] = args[k];
    this.ofs++;
    const r = await http(API+'/bc/bind?'+this.params({RID:this.ofs+1}), {method:'POST', body});
    if ([400,401,410].includes(r.status) && retry) {
      this.sid = null; if (r.status === 401) await this.refresh();
      await this.connect();
      return this.send(cmd, args, false);
    }
    if (r.status !== 200) throw Error('TV menolak perintah');
  },
  async poll() {
    if (!this.sid) return;
    const sid = this.sid;
    const r = await http(API+'/bc/bind?'+this.params({RID:'rpc', CI:'1', TYPE:'xmlhttp'}), {timeout:30000});
    if (sid !== this.sid) return;
    if (r.status === 200) this.read(r.data); else this.sid = null;
  }
};
async function search(q) {
  const r = await http('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {method:'POST',
    json:{context:{client:{clientName:'WEB', clientVersion:'2.20250101.00.00', hl:'id', gl:'ID'}}, query:q}});
  if (r.status !== 200) throw Error('Pencarian gagal. Tempel link video saja');
  const out = [];
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    const v = o.videoRenderer;
    if (v) out.push({id:v.videoId, title:v.title?.runs?.[0]?.text || 'Video',
      sub:[v.ownerText?.runs?.[0]?.text, v.lengthText?.simpleText].filter(Boolean).join(', ')});
    else Object.values(o).forEach(walk);
  })(asJson(r.data));
  return out;
}
async function suggest(q) {
  const r = await http('https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=id&q=' + encodeURIComponent(q));
  return asJson(r.data)[1].slice(0, 6);
}
