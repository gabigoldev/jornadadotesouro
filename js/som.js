// Som das páginas, gerado na hora (sem arquivo de áudio).
// O navegador só deixa tocar som depois de um toque da pessoa.

let ctx = null;
let ligado = localStorage.getItem('jt_som') !== 'desligado';

export function somLigado() { return ligado; }

export function alternarSom() {
  ligado = !ligado;
  localStorage.setItem('jt_som', ligado ? 'ligado' : 'desligado');
  return ligado;
}

function contexto() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Um "virar de folha": um sopro curto de ruído, filtrado, que sobe e desce.
export function virarFolha(atraso = 0, intensidade = 1) {
  if (!ligado) return;
  const c = contexto();
  if (!c) return;
  const dur = 0.32;
  const buffer = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const dados = buffer.getChannelData(0);
  for (let i = 0; i < dados.length; i++) {
    const t = i / dados.length;
    const envelope = Math.sin(Math.PI * t) ** 2 * (1 - t * 0.6);
    dados[i] = (Math.random() * 2 - 1) * envelope;
  }
  const fonte = c.createBufferSource();
  fonte.buffer = buffer;
  const filtro = c.createBiquadFilter();
  filtro.type = 'bandpass';
  filtro.Q.value = 0.7;
  const inicio = c.currentTime + atraso;
  filtro.frequency.setValueAtTime(900, inicio);
  filtro.frequency.linearRampToValueAtTime(3200, inicio + dur * 0.6);
  const ganho = c.createGain();
  ganho.gain.value = 0.35 * intensidade;
  fonte.connect(filtro).connect(ganho).connect(c.destination);
  fonte.start(inicio);
}

export function abrirLivro() {
  virarFolha(0.05, 1.3);   // a capa
  virarFolha(0.8, 0.75);   // as folhas, uma depois da outra
  virarFolha(1.05, 0.75);
  virarFolha(1.3, 0.75);
  virarFolha(1.55, 0.75);
}

// O "sopro" de ser puxado para dentro do livro: ruído grave que sobe.
export function sugar() {
  if (!ligado) return;
  const c = contexto();
  if (!c) return;
  const dur = 0.9;
  const buffer = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    const t = i / d.length;
    d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * t) ** 1.5;
  }
  const fonte = c.createBufferSource();
  fonte.buffer = buffer;
  const filtro = c.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.setValueAtTime(200, c.currentTime);
  filtro.frequency.exponentialRampToValueAtTime(2400, c.currentTime + dur);
  const ganho = c.createGain();
  ganho.gain.value = 0.28;
  fonte.connect(filtro).connect(ganho).connect(c.destination);
  fonte.start();
}
