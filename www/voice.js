// Pengenal suara sendiri: Whisper berjalan di HP, rekaman tidak dikirim ke mana pun
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5';
let engine, recorder, job = 0;
function loadEngine(status) {
  engine ??= import(LIB).then(({pipeline}) => pipeline('automatic-speech-recognition', 'Xenova/whisper-base', {
    dtype: 'q8', device: 'wasm',
    progress_callback: p => p.status === 'progress' && status(`Mengunduh model suara: ${Math.round(p.progress)}%`)
  })).catch(e => { engine = null; throw Error('Model suara gagal dimuat. Cek internet'); });
  return engine;
}
function cancelVoice() { job++; if (recorder?.state === 'recording') recorder.stop(); }
async function listen(status, recording) {
  const id = ++job;
  status('Menyiapkan pengenal suara…');
  const asr = await loadEngine(status);
  if (id !== job) return '';
  const stream = await navigator.mediaDevices.getUserMedia({audio: true})
    .catch(() => { throw Error('Izinkan akses mikrofon untuk YouTV'); });
  if (id !== job) { stream.getTracks().forEach(t => t.stop()); return ''; }
  const parts = [];
  recorder = new MediaRecorder(stream);
  recorder.ondataavailable = e => parts.push(e.data);
  const done = new Promise(ok => recorder.onstop = ok);
  recorder.start();
  status('Silakan bicara, lalu ketuk Selesai'); recording(true);
  const limit = setTimeout(() => recorder.state === 'recording' && recorder.stop(), 8000);
  await done;
  clearTimeout(limit); stream.getTracks().forEach(t => t.stop());
  if (id !== job) return '';
  recording(false); status('Memproses suara…');
  const ctx = new AudioContext({sampleRate: 16000});
  const audio = await ctx.decodeAudioData(await new Blob(parts).arrayBuffer());
  ctx.close();
  const out = await asr(audio.getChannelData(0), {language: 'indonesian', task: 'transcribe'});
  return id === job ? out.text.replace(/[.!?]+$/, '').trim() : '';
}
