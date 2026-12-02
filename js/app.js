import {
  estadoNovo, carregar, salvar, apagar, formatar, condicao,
  aplicarEscolha, opcoesVisiveis, perguntaChave1
} from './motor.js';
import { abrirLivro, virarFolha, sugar, alternarSom, somLigado } from './som.js';

const app = document.getElementById('app');
let ato = null;          // dados do ato carregado
let estado = carregar(); // leitura em andamento (ou null)
let relogioAtivo = null;

// ---------- utilidades ----------

const h = (tag, attrs = {}, ...filhos) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f != null) el.append(f.nodeType ? f : document.createTextNode(f));
  return el;
};

const SETA = '<svg width="20" height="12" viewBox="0 0 20 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M0 6 H18 M13 1 L18 6 L13 11"></path></svg>';
const ORNAMENTO = '<svg class="ornamento" width="72" height="12" viewBox="0 0 72 12" fill="none" stroke="#A88A5C" stroke-width="1.2" aria-hidden="true"><path d="M0 6 H28 M44 6 H72"></path><path d="M36 1 L41 6 L36 11 L31 6 Z"></path></svg>';

function trocarTela(...filhos) {
  pararRelogio();
  document.body.classList.remove('dourado');
  app.replaceChildren(...filhos);
  window.scrollTo(0, 0);
}

async function carregarAto() {
  if (!ato) {
    const r = await fetch('/data/ato1.json');
    ato = await r.json();
  }
  return ato;
}

function guardar() { if (estado) salvar(estado); }

// ---------- botão de som ----------

const botaoSom = document.getElementById('som');
function atualizarSom() {
  const on = somLigado();
  botaoSom.setAttribute('aria-pressed', on ? 'true' : 'false');
  botaoSom.setAttribute('aria-label', on ? 'Desligar o som das páginas' : 'Ligar o som das páginas');
}
botaoSom.addEventListener('click', () => { alternarSom(); atualizarSom(); });
atualizarSom();

// ---------- capa, abertura e resumo ----------

const CANTO = '<svg viewBox="0 0 40 40" fill="none" stroke="#C9A25A" stroke-width="1.6" aria-hidden="true"><path d="M2 38 V8 Q2 2 8 2 H38"></path><path d="M7 33 V12 Q7 7 12 7 H33" stroke-width="1"></path><circle cx="9" cy="9" r="2.2" fill="#C9A25A"></circle></svg>';

function telaCapa() {
  const face = (classe, ...filhos) => h('div', { class: 'face ' + classe }, ...filhos);
  const folhas = [0.75, 1.0, 1.25, 1.5].map((t) => h('div', { class: 'folha', style: `--atraso:${t}s` }, face('frente'), face('verso')));
  const capa = h('button', { class: 'capa', type: 'button', 'aria-label': 'Abrir o livro Jornada do Tesouro', onclick: abrir },
    face('capa-frente',
      h('div', { class: 'capa-lombada' }),
      h('div', { class: 'capa-moldura' }),
      ...['c1', 'c2', 'c3', 'c4'].map((c) => h('div', { class: 'canto ' + c, html: CANTO })),
      h('div', { class: 'capa-topo' },
        h('span', { class: 'capa-sobre' }, 'Um livro em cinco atos'),
        h('span', { class: 'capa-titulo', html: 'Jornada<br>do Tesouro' })),
      h('div', { class: 'capa-quadro' }, h('img', { src: '/img/capa.jpg', alt: '' })),
      h('div', { class: 'capa-sub' }, 'A sua casa diz quem você é')),
    face('capa-verso verso'));

  const livro = h('div', { class: 'livro' },
    h('div', { class: 'contracapa' }),
    h('div', { class: 'miolo', html: ORNAMENTO.replace('class="ornamento"', 'class="ornamento miolo-ornamento"') }),
    ...folhas.reverse(),
    capa);
  const cena = h('div', { class: 'cena' }, livro);

  const dica = h('div', { class: 'dica' },
    h('span', { class: 'dica-principal' }, 'Toque no livro para abrir'),
    h('span', { class: 'dica-menor' }, 'Leitura grátis · sem cadastro'));

  const canvas = h('canvas', { class: 'particulas', 'aria-hidden': 'true' });
  const palco = h('section', { class: 'palco' },
    h('div', { class: 'vortice', 'aria-hidden': 'true' }),
    h('div', { class: 'halo', 'aria-hidden': 'true' }),
    canvas, cena, dica);

  const particulas = iniciarParticulas(canvas, palco);
  let aberto = false;
  const timers = [];

  function abrir() {
    if (aberto) return;
    aberto = true;
    palco.classList.add('aberto');
    abrirLivro();
    dica.replaceChildren(h('button', { class: 'link-claro', type: 'button', onclick: irResumo }, 'Pular'));
    timers.push(setTimeout(() => { palco.classList.add('sugando'); particulas.acelerar(); }, 1900));
    timers.push(setTimeout(() => { palco.classList.add('mergulho'); sugar(); }, 2300));
    timers.push(setTimeout(irResumo, 3150));
  }
  function irResumo() { timers.forEach(clearTimeout); particulas.parar(); telaResumo(); }

  trocarTela(palco);
}

// Poeira de luz que espirala do cenário para dentro do livro.
function iniciarParticulas(canvas, palco) {
  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ctx = canvas.getContext('2d');
  let w = 0, hgt = 0, ativo = true, veloc = 1;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const N = window.innerWidth < 600 ? 45 : 80;
  const ps = [];
  function medir() {
    w = palco.clientWidth; hgt = palco.clientHeight;
    canvas.width = w * dpr; canvas.height = hgt * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function nova(p = {}) {
    const raioMax = Math.hypot(w, hgt) * 0.6;
    p.ang = Math.random() * Math.PI * 2;
    p.r = raioMax * (0.55 + Math.random() * 0.45);
    p.vel = 0.0025 + Math.random() * 0.004;
    p.tam = 0.8 + Math.random() * 1.8;
    p.cor = Math.random() < 0.7 ? '255,214,140' : '255,245,220';
    return p;
  }
  medir();
  for (let i = 0; i < N; i++) { const p = nova(); p.r *= Math.random(); ps.push(p); }
  window.addEventListener('resize', medir);
  function quadro() {
    if (!ativo || !canvas.isConnected) { window.removeEventListener('resize', medir); return; }
    ctx.clearRect(0, 0, w, hgt);
    const cx = w / 2, cy = hgt * 0.46;
    for (const p of ps) {
      p.ang -= p.vel * veloc * 1.6;
      p.r -= (0.25 + p.r * 0.0035) * veloc;
      if (p.r < 18) nova(p);
      const x = cx + Math.cos(p.ang) * p.r, y = cy + Math.sin(p.ang) * p.r * 0.82;
      const alfa = Math.min(1, p.r / 120) * 0.85;
      ctx.beginPath();
      ctx.fillStyle = `rgba(${p.cor},${alfa})`;
      ctx.arc(x, y, p.tam, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(quadro);
  }
  if (!reduzir) requestAnimationFrame(quadro);
  return {
    acelerar() { veloc = 6; },
    parar() { ativo = false; }
  };
}

// Uma folha que vira por cima da tela, enquanto a próxima tela aparece embaixo.
let virandoAgora = false;
function virarPagina(depois) {
  if (virandoAgora) return;
  virandoAgora = true;
  setTimeout(() => { virandoAgora = false; }, 800);
  virarFolha();
  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduzir) { virandoAgora = false; depois(); return; }
  const folha = h('div', { class: 'virando', 'aria-hidden': 'true' }, h('div', { class: 'lamina' }));
  document.body.append(folha);
  setTimeout(depois, 330);
  setTimeout(() => folha.remove(), 800);
}

function telaResumo() {
  const pagina = h('section', { class: 'pagina flutuante' },
    h('div', { class: 'centro' },
      h('span', { class: 'rotulo' }, 'Antes de começar'),
      h('h1', { class: 'titulo' }, 'Um livro que se escreve com as suas escolhas')),
    h('div', { class: 'texto-resumo', html:
      '<p><strong>Você lê.</strong> Um mistério em cinco atos, num reino dividido pela guerra e por uma praga, onde um homem que cura começa a ser chamado de salvador.</p>' +
      '<p><strong>Você escolhe.</strong> De tempos em tempos, a história para e espera por você. Nenhuma escolha tem resposta certa. Todas têm consequências.</p>' +
      '<p><strong>O livro conta quem você é.</strong> No fim, o último capítulo é escrito sobre você. E a sua história inteira vira um livro que ninguém mais terá.</p>' }),
    h('div', { class: 'caixa', html: 'Quase toda a história é grátis. Só a parte final é paga: o desfecho, a revelação sobre você e o seu livro completo, por <strong>R$ 14,90, uma vez só.</strong>' }),
    h('button', { class: 'virar', type: 'button', html: 'Próxima página ' + SETA, onclick: () => virarPagina(telaEntrar) }));
  trocarTela(h('section', { class: 'palco' }, pagina));
}

function telaEntrar() {
  const temLeitura = estado && estado.nome;
  const pagina = h('section', { class: 'pagina flutuante centro' },
    h('div', { html: ORNAMENTO }),
    h('h1', { class: 'titulo' }, temLeitura ? 'O seu marcador está guardado' : 'A primeira página está esperando'),
    h('p', { class: 'texto-resumo', style: 'margin:0' }, temLeitura
      ? `Este livro pertence a ${estado.nome}. Você pode continuar de onde parou.`
      : 'Comece agora, sem cadastro. O seu progresso fica guardado neste aparelho, como um marcador entre as páginas.'),
    temLeitura
      ? h('button', { class: 'btn', type: 'button', onclick: () => virarPagina(() => { location.hash = estado.fimDoAto ? '#/fim' : '#/livro'; }) }, 'Continuar de onde parei')
      : h('button', { class: 'btn', type: 'button', onclick: () => virarPagina(telaRosto) }, 'Começar a ler de graça'),
    temLeitura ? h('button', { class: 'link-claro', style: 'color:#7A2E22', type: 'button', onclick: recomecar }, 'Começar uma nova leitura') : null,
    h('p', { class: 'obs' }, 'Em breve: entrar com o seu e-mail para continuar em outro aparelho.'));

  function recomecar(e) {
    const b = e.currentTarget;
    if (b.dataset.confirmar) { apagar(); estado = null; telaRosto(); return; }
    b.dataset.confirmar = '1';
    b.textContent = 'Toque de novo para apagar a leitura atual';
  }
  trocarTela(h('section', { class: 'palco' }, pagina));
}

// ---------- folha de rosto e ex-libris ----------

function telaRosto() {
  trocarTela(h('section', { class: 'pagina' },
    h('div', { class: 'rosto' },
      h('div', { class: 'centro', style: 'display:flex;flex-direction:column;align-items:center;gap:14px' },
        h('span', { class: 'rotulo' }, 'Um livro em cinco atos'),
        h('h1', { class: 'titulo', style: 'font-size:46px;font-weight:700;line-height:.98', html: 'Jornada<br>do Tesouro' }),
        h('div', { html: ORNAMENTO }),
        h('p', { style: 'margin:0;font-family:var(--serifa-titulo);font-style:italic;font-size:20px;color:#5A4A38' }, 'A sua casa diz quem você é')),
      h('p', { class: 'dedicatoria' }, 'Para quem já correu para salvar a coisa errada de uma casa em chamas. E para quem ainda vai ter a chance de escolher.'),
      h('button', { class: 'virar meio', type: 'button', html: 'Virar a página ' + SETA, onclick: () => virarPagina(telaExLibris) }))));
}

function telaExLibris() {
  const escolha = { tratamento: null, coracao: null };
  const grupo = (chave, opcoes) => {
    const botoes = opcoes.map(([valor, rotulo]) => h('button', {
      class: 'pilula', type: 'button', 'aria-pressed': 'false',
      onclick: () => {
        escolha[chave] = valor;
        botoes.forEach((b) => b.setAttribute('aria-pressed', b === botoesMapa.get(valor) ? 'true' : 'false'));
      }
    }, rotulo));
    const botoesMapa = new Map(opcoes.map(([v], i) => [v, botoes[i]]));
    return botoes;
  };

  const nome = h('input', { class: 'campo-nome', type: 'text', name: 'nome', placeholder: 'seu nome', autocomplete: 'given-name', maxlength: '40', required: true, 'aria-label': 'Seu nome' });
  const aviso = h('p', { class: 'obs', role: 'status' });

  const form = h('form', { class: 'exlibris', onsubmit: (e) => {
    e.preventDefault();
    const n = nome.value.trim();
    if (!n) { aviso.textContent = 'Escreva o seu nome no livro.'; nome.focus(); return; }
    if (!escolha.tratamento) { aviso.textContent = 'Escolha como prefere ser tratado na história.'; return; }
    if (!escolha.coracao) { aviso.textContent = 'Escolha por quem o seu coração costuma se inclinar.'; return; }
    estado = estadoNovo();
    estado.nome = n; estado.tratamento = escolha.tratamento; estado.coracao = escolha.coracao;
    guardar();
    virarPagina(telaTintaSeca);
  } },
    h('div', { class: 'exlibris-dentro' },
      h('div', { class: 'centro', style: 'display:flex;flex-direction:column;align-items:center;gap:6px', html:
        '<svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="#7A2E22" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M8 19 L20 8 L32 19"></path><path d="M11 17 V32 H29 V17"></path><circle cx="20" cy="23" r="2.6"></circle><path d="M20 25.6 V29"></path></svg><span class="rotulo">Ex-libris</span>' }),
      h('label', { style: 'display:flex;flex-direction:column;gap:4px' },
        h('span', { style: 'font-family:var(--serifa-titulo);font-style:italic;font-size:22px;text-align:center' }, 'Este livro pertence a'),
        nome),
      h('fieldset', {}, h('legend', {}, 'Como prefere ser tratado na história?'),
        h('div', { class: 'pilulas' }, grupo('tratamento', [['m', 'Ele'], ['f', 'Ela']]))),
      h('fieldset', {}, h('legend', {}, 'Por quem seu coração costuma se inclinar?'),
        h('div', { class: 'pilulas' }, grupo('coracao', [['homens', 'Homens'], ['mulheres', 'Mulheres'], ['ambos', 'Ambos'], ['nenhum', 'Sem romance']]))),
      h('button', { class: 'btn', type: 'submit' }, 'Assinar e começar'),
      aviso));

  trocarTela(h('section', { class: 'pagina' },
    h('div', { class: 'exlibris-area' }, form,
      h('p', { class: 'obs', style: 'margin-top:14px' }, 'Isso fica só neste livro.'))));
}

function telaTintaSeca() {
  trocarTela(h('section', { class: 'pagina' },
    h('div', { class: 'rosto', style: 'justify-content:center;gap:22px' },
      h('p', { class: 'dedicatoria', style: 'font-size:22px', html: 'A tinta seca. Nenhuma voz agradece.<br>O livro já é seu.' }),
      h('button', { class: 'virar meio', type: 'button', html: 'Ir para o Prólogo ' + SETA, onclick: () => virarPagina(() => { location.hash = '#/livro'; }) }))));
}

// ---------- o leitor ----------

async function telaLivro() {
  if (!estado || !estado.nome) { location.hash = '#/'; return; }
  await carregarAto();
  if (estado.capitulo >= ato.capitulos.length) { estado.fimDoAto = true; guardar(); location.hash = '#/fim'; return; }

  const cap = ato.capitulos[estado.capitulo];
  const leitura = h('div', { class: 'leitura' });
  const topo = h('header', { class: 'topo-leitor' },
    h('span', { class: 'rotulo' }, `Parte I · ${ato.titulo}`),
    h('button', { class: 'link-claro', style: 'color:#7A2E22;padding:0;font-size:14px', type: 'button', onclick: () => { guardar(); location.hash = '#/'; } }, 'Marcar e fechar'));

  const cabeca = h('div', { class: 'cap-cabeca' },
    h('span', { class: 'rotulo' }, estado.capitulo === 0 ? 'Prólogo' : `Capítulo ${estado.capitulo}`),
    h('h1', { class: 'cap-titulo' }, cap.titulo.replace(/^(Prólogo|Capítulo \d+) — /, '')),
    h('div', { html: ORNAMENTO }));
  leitura.append(cabeca);
  if (estado.capitulo === 0) {
    leitura.append(h('blockquote', { class: 'epigrafe', html: `"${formatar(ato.epigrafe.texto, estado)}"<span>— ${ato.epigrafe.fonte}</span>` }));
  }

  const pagina = h('section', { class: 'pagina' }, topo, leitura,
    h('footer', { class: 'rodape-pagina' }, `${estado.capitulo + 1} de ${ato.capitulos.length}`));
  trocarTela(pagina);

  const ctx = { leitura, cap, primeiroTexto: true };
  // Reconstrói o que já foi lido neste capítulo, depois continua de onde parou.
  for (let i = 0; i < estado.bloco && i < cap.blocos.length; i++) desenhar(cap.blocos[i], ctx, true);
  seguir(ctx);
}

function paragrafo(texto, ctx) {
  const p = h('p', { class: 'par' + (ctx.primeiroTexto ? ' capitular' : ''), html: formatar(texto, estado) });
  ctx.primeiroTexto = false;
  return p;
}

// Desenha um bloco já resolvido (ou que não pede nada do leitor).
function desenhar(b, ctx, reconstruindo) {
  const L = ctx.leitura;
  if (b.se && !condicao(b.se, estado)) return;
  switch (b.tipo) {
    case 'texto':
      if (b.texto.startsWith('A música volta')) document.body.classList.remove('dourado');
      L.append(paragrafo(b.texto, ctx));
      break;
    case 'variantes': {
      const v = b.variantes.find((x) => condicao(x.se, estado));
      if (v) L.append(paragrafo(v.texto, ctx));
      break;
    }
    case 'pausa': L.append(h('div', { class: 'pausa', html: ORNAMENTO })); break;
    case 'citacao': L.append(h('blockquote', { class: 'citacao', html: formatar(b.texto, estado) })); break;
    case 'marca':
      if (b.marca === 'efeito') document.body.classList.add('dourado');
      if (b.marca === 'casa' && !reconstruindo) L.append(h('div', { class: 'aviso-casa', role: 'status' }, '◆ A sua casa mudou'));
      break;
    case 'decisao': {
      const valor = estado.vars[b.variavel];
      if (valor === undefined) return;
      const op = [...b.opcoes, b.ao_esgotar].filter(Boolean).find((o) => o.id === valor);
      if (op) desenharEscolha(op, ctx);
      break;
    }
    case 'resposta_livre':
    case 'chave':
    case 'nome_da_casa':
      desenharRespondido(b, ctx);
      break;
    default: break; // notas e outros: não aparecem
  }
}

function desenharEscolha(op, ctx) {
  const marco = h('p', { class: 'escolhida', html: formatar(op.frase_livro, estado) });
  ctx.leitura.append(marco);
  for (const c of op.consequencia || []) ctx.leitura.append(paragrafo(c, ctx));
  return marco;
}

// Depois de uma escolha, a leitura continua exatamente no texto que ela gerou.
function focarEm(el) {
  if (!el || !el.isConnected) return;
  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  requestAnimationFrame(() => el.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' }));
}

function desenharRespondido(b, ctx) {
  const L = ctx.leitura;
  const antes = L.children.length;
  if (b.tipo === 'resposta_livre') {
    const t = estado.respostas.monte_texto;
    if (t) L.append(h('p', { class: 'escolhida' }, `"${t}"`));
  } else if (b.tipo === 'chave') {
    const r = estado.respostas.chave1;
    if (r) {
      L.append(h('p', { class: 'nikola' }, `— ${r.pergunta}`));
      L.append(h('p', { class: 'escolhida' }, `"${r.resposta}"`));
      L.append(paragrafo('— Obrigado — ele diz. Nada mais.', ctx));
    }
  } else if (b.tipo === 'nome_da_casa') {
    const c = estado.respostas.casa;
    if (c) L.append(h('p', { class: 'escolhida' }, `A casa se chamará ${c.nome}.`));
  }
  return L.children[antes] || null;
}

// Avança pelos blocos até o próximo que pede algo do leitor.
function seguir(ctx) {
  const { cap } = ctx;
  while (estado.bloco < cap.blocos.length) {
    const b = cap.blocos[estado.bloco];
    const precisaResposta = ['decisao', 'resposta_livre', 'chave', 'nome_da_casa'].includes(b.tipo);
    const visivel = !b.se || condicao(b.se, estado);
    if (precisaResposta && visivel && !(b.tipo === 'decisao' && opcoesVisiveis(b, estado).length === 0)) {
      perguntar(b, ctx);
      guardar();
      return;
    }
    desenhar(b, ctx, false);
    estado.bloco++;
  }
  guardar();
  // fim do capítulo
  const ultimo = estado.capitulo === ato.capitulos.length - 1;
  ctx.leitura.append(h('button', {
    class: 'virar' + (ultimo ? ' meio' : ''), type: 'button',
    html: (ultimo ? 'Fim do Ato 1 ' : 'Virar a página ') + SETA,
    onclick: (e) => {
      if (e.currentTarget.disabled) return;
      e.currentTarget.disabled = true;
      estado.capitulo++; estado.bloco = 0;
      if (ultimo) estado.fimDoAto = true;
      guardar();
      virarPagina(() => { if (ultimo) location.hash = '#/fim'; else telaLivro(); });
    }
  }));
}

function perguntar(b, ctx) {
  const caixa = h('section', { class: 'decisao' });
  ctx.leitura.append(caixa);

  if (b.tipo === 'decisao') {
    const inicio = performance.now();
    caixa.append(h('h2', { class: 'decisao-pergunta' }, b.pergunta || 'E você...'));
    const escolher = (op, esgotou) => {
      pararRelogio();
      aplicarEscolha(estado, b, op, Math.round(performance.now() - inicio), esgotou);
      caixa.remove();
      const marco = desenharEscolha(op, ctx);
      estado.bloco++;
      guardar();
      seguir(ctx);
      focarEm(marco);
    };
    if (b.tempo_segundos) {
      const barra = h('span');
      caixa.append(h('div', { class: 'relogio', role: 'timer', 'aria-label': `${b.tempo_segundos} segundos para decidir` }, barra));
      const total = b.tempo_segundos * 1000;
      relogioAtivo = setInterval(() => {
        const resta = Math.max(0, total - (performance.now() - inicio));
        barra.style.width = `${(resta / total) * 100}%`;
        if (resta <= 0 && b.ao_esgotar) escolher(b.ao_esgotar, true);
      }, 100);
    }
    for (const op of opcoesVisiveis(b, estado)) {
      caixa.append(h('button', { class: 'opcao', type: 'button', html: formatar(op.texto, estado), onclick: () => escolher(op, false) }));
    }
    return;
  }

  if (b.tipo === 'resposta_livre') {
    const area = h('textarea', { class: 'area-texto', 'aria-label': b.pergunta, placeholder: 'Escreva com as suas palavras...' });
    caixa.append(
      h('h2', { class: 'decisao-pergunta' }, b.pergunta),
      area,
      h('button', { class: 'btn', type: 'button', onclick: () => {
        estado.respostas.monte_texto = area.value.trim();
        caixa.remove();
        const marco = desenharRespondido(b, ctx);
        estado.bloco++;
        guardar();
        seguir(ctx);
        focarEm(marco);
      } }, 'Dizer'));
    return;
  }

  if (b.tipo === 'chave') {
    const pergunta = perguntaChave1(estado);
    const area = h('textarea', { class: 'area-texto', 'aria-label': pergunta, placeholder: 'Responda a Nikola...' });
    caixa.append(
      h('p', { class: 'nikola' }, `— ${pergunta}`),
      area,
      h('button', { class: 'btn', type: 'button', onclick: () => {
        estado.respostas.chave1 = { pergunta, resposta: area.value.trim() };
        caixa.remove();
        const marco = desenharRespondido(b, ctx);
        estado.bloco++;
        guardar();
        seguir(ctx);
        focarEm(marco);
      } }, 'Responder'));
    return;
  }

  if (b.tipo === 'nome_da_casa') {
    const nome = h('input', { class: 'campo', type: 'text', maxlength: '40', placeholder: 'Casa...' });
    const cores = [['#7A2E22', 'vinho'], ['#1F3A5F', 'azul-noite'], ['#2F4A32', 'verde-musgo'], ['#C9963E', 'ouro velho']];
    let cor = null;
    const botoes = cores.map(([hex, rotulo]) => h('button', { class: 'cor', type: 'button', style: `background:${hex}`, 'aria-label': rotulo, 'aria-pressed': 'false',
      onclick: (e) => { cor = rotulo; botoes.forEach((x) => x.setAttribute('aria-pressed', x === e.currentTarget ? 'true' : 'false')); } }));
    const aviso = h('p', { class: 'obs', role: 'status' });
    caixa.append(
      h('h2', { class: 'decisao-pergunta' }, b.pergunta),
      h('label', { class: 'rotulo-campo' }, 'O nome da sua casa', nome),
      h('div', { class: 'rotulo-campo' }, 'As cores', h('div', { class: 'cores' }, botoes)),
      h('p', { class: 'obs' }, b.observacao),
      h('button', { class: 'btn', type: 'button', onclick: () => {
        if (!nome.value.trim() || !cor) { aviso.textContent = 'Dê um nome e escolha uma cor.'; return; }
        estado.respostas.casa = { nome: nome.value.trim(), cor };
        caixa.remove();
        const marco = desenharRespondido(b, ctx);
        estado.bloco++;
        guardar();
        seguir(ctx);
        focarEm(marco);
      } }, 'Pintar o nome na parede'),
      aviso);
  }
}

function pararRelogio() { if (relogioAtivo) { clearInterval(relogioAtivo); relogioAtivo = null; } }

// ---------- fim do Ato 1 ----------

async function telaFim() {
  if (!estado || !estado.nome) { location.hash = '#/'; return; }
  await carregarAto();
  const msg = h('p', { class: 'obs', role: 'status' });
  const email = h('input', { class: 'campo', type: 'email', name: 'email', required: true, placeholder: 'voce@email.com', autocomplete: 'email' });
  const form = h('form', { style: 'display:flex;flex-direction:column;gap:10px', onsubmit: async (e) => {
    e.preventDefault();
    const botao = form.querySelector('button');
    botao.disabled = true;
    try {
      const r = await fetch('/api/aviso', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.value.trim(), nome: estado.nome, casa: estado.respostas.casa?.nome || null })
      });
      if (!r.ok) throw new Error();
      estado.emailAviso = email.value.trim();
      guardar();
      form.replaceWith(h('div', { class: 'confirmacao' },
        h('span', { style: 'font-family:var(--serifa-titulo);font-style:italic;font-size:22px' }, 'Marcador guardado.'),
        h('span', { style: 'font-size:15px;line-height:1.45;color:#5A4A38' }, 'Quando o Ato 2 sair, você recebe o aviso e continua exatamente daqui.')));
    } catch {
      botao.disabled = false;
      msg.textContent = 'Não conseguimos guardar agora. Tente de novo em instantes.';
    }
  } },
    h('label', { class: 'rotulo-campo' }, 'Seu e-mail', email),
    h('button', { class: 'btn', type: 'submit' }, 'Me avise quando sair'));

  const casa = estado.respostas.casa?.nome;
  trocarTela(h('section', { class: 'pagina' },
    h('div', { class: 'fim-area' },
      h('div', { class: 'centro', style: 'display:flex;flex-direction:column;align-items:center;gap:10px' },
        h('div', { html: ORNAMENTO }),
        h('span', { class: 'rotulo' }, 'Fim do Ato 1')),
      h('p', { class: 'nikola' }, `— ${ato.depois_do_ato.fala_nikola}`),
      casa ? h('p', { class: 'obs', style: 'font-size:15px' }, `${/^casa\b/i.test(casa) ? casa : 'A casa ' + casa} ainda é ruína. O brasão continua em branco.`) : null,
      h('div', { class: 'centro', style: 'display:flex;flex-direction:column;gap:6px;margin-top:10px' },
        h('span', { class: 'rotulo' }, 'Ato 2 · As Alianças'),
        h('h1', { class: 'titulo' }, 'A jornada continua')),
      h('p', { style: 'margin:0;font-size:17px;line-height:1.5' }, 'Os próximos atos também são grátis e estão sendo escritos. Deixe o seu e-mail e avisamos assim que a próxima parte estiver pronta. O seu marcador e as suas escolhas ficam guardados.'),
      estado.emailAviso
        ? h('div', { class: 'confirmacao' }, h('span', {}, `Você será avisado em ${estado.emailAviso}.`))
        : form,
      msg,
      h('div', { class: 'caixa centro', html: 'Só a parte final é paga: o desfecho, a revelação sobre você e o seu livro inteiro, por <strong>R$ 14,90</strong>, uma vez só.' }),
      h('button', { class: 'link-claro', style: 'color:#7A2E22;align-self:center', type: 'button', onclick: () => { location.hash = '#/'; } }, 'Voltar à capa'))));
}

// ---------- rotas ----------

function rota() {
  estado = carregar();
  const r = location.hash.replace(/^#/, '') || '/';
  if (r === '/livro') telaLivro();
  else if (r === '/fim') telaFim();
  else telaCapa();
}
window.addEventListener('hashchange', rota);
rota();
