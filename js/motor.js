// O motor do livro: guarda o estado da leitura e resolve os blocos do ato.

const CHAVE = 'jt_estado_v1';

export function estadoNovo() {
  return {
    versao: 1,
    nome: '', tratamento: 'm', coracao: 'ambos',
    ato: 1, capitulo: 0, bloco: 0,
    vars: {}, casa: {}, relacoes: {}, medidas: {},
    respostas: {},        // respostas livres, Chave 1, nome da casa
    registro: [],         // cada decisão: id, opção, tempo em ms, se o tempo acabou
    livro: [],            // o que entra no Livro da Sua História
    inicio: new Date().toISOString(),
    fimDoAto: false
  };
}

export function carregar() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    return bruto ? JSON.parse(bruto) : null;
  } catch { return null; }
}

export function salvar(estado) {
  try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch { /* sem espaço: segue sem salvar */ }
}

export function apagar() {
  try { localStorage.removeItem(CHAVE); } catch { /* nada */ }
}

// ---------- texto ----------

const escapar = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// {masculino|feminino} conforme o tratamento; *itálico*; nome do leitor.
export function formatar(texto, estado) {
  let t = escapar(texto);
  t = t.replace(/\{([^{}|]+)\|([^{}|]+)\}/g, (_, m, f) => (estado.tratamento === 'f' ? f : m));
  t = t.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return t;
}

export function textoPuro(texto, estado) {
  return texto
    .replace(/\{([^{}|]+)\|([^{}|]+)\}/g, (_, m, f) => (estado.tratamento === 'f' ? f : m))
    .replace(/\*([^*]+)\*/g, '$1');
}

// ---------- condições ----------

function valor(estado, nome) {
  if (nome in estado.vars) return estado.vars[nome];
  return undefined;
}

export function condicao(cond, estado) {
  if (!cond) return true;
  if (cond.todos) return cond.todos.every((c) => condicao(c, estado));
  if (cond.algum) return cond.algum.some((c) => condicao(c, estado));
  if (cond.nao) return !condicao(cond.nao, estado);
  const v = valor(estado, cond.var);
  if (v === undefined) {
    // flag booleana nunca gravada conta como falsa
    return cond.em.includes(false) && cond.em.every((x) => typeof x === 'boolean');
  }
  return cond.em.includes(v);
}

// ---------- efeitos ----------

function somar(alvo, mapa) {
  for (const [k, n] of Object.entries(mapa || {})) alvo[k] = (alvo[k] || 0) + n;
}

function derivadas(estado, idDecisao) {
  const v = estado.vars;
  if (idDecisao === 'd07_correu_para') {
    v.folha_com_jogador = v.folha === 'escondeu' || v.correu_para === 'escritorio';
  }
  if (idDecisao === 'd13_ladra') {
    if (v.nell_no_grupo === undefined) v.nell_no_grupo = ['trabalho', 'porcao'].includes(v.ladra);
  }
}

export function aplicarEscolha(estado, decisao, opcao, ms, esgotou) {
  estado.vars[decisao.variavel] = opcao.id;
  const ef = opcao.efeitos || {};
  somar(estado.casa, ef.casa);
  somar(estado.relacoes, ef.relacoes);
  somar(estado.medidas, ef.medidas);
  for (const [k, val] of Object.entries(ef.flags || {})) estado.vars[k] = val;
  derivadas(estado, decisao.id);
  estado.registro.push({ id: decisao.id, opcao: opcao.id, ms, esgotou: !!esgotou });
  estado.livro.push({ tipo: 'escolha', frase: opcao.frase_livro, consequencia: opcao.consequencia || [] });
}

// Opções que aparecem para esta pessoa (algumas dependem de escolhas anteriores).
export function opcoesVisiveis(decisao, estado) {
  return decisao.opcoes.filter((o) => condicao(o.se, estado));
}

// A pergunta da Chave 1. Enquanto a IA não está ligada, o jogo escolhe uma pergunta
// pelo caminho da pessoa, no tom dos exemplos do roteiro.
export function perguntaChave1(estado) {
  const v = estado.vars;
  const monte = (estado.respostas.monte_texto || '').trim();
  if (v.resposta_pai === 'mentira') return 'Existe alguma verdade que você guarda porque acha que ninguém aguentaria ouvir? Ou porque você não aguentaria dizer?';
  if (v.folha === 'julius' || v.sabine_corredor === 'julius') return 'Quando foi a última vez que você tomou uma decisão sem perguntar a ninguém?';
  if (['misericordia', 'porcao'].includes(v.ladra)) return 'Você perdoaria quem matou seu pai, se ele pedisse perdão?';
  if (monte.length < 40) return 'O que você não disse a ele, lá no penhasco?';
  if (v.elin_despedida === 'mentira' || v.elin_convite === 'fugiu') return 'Por que é mais fácil você ir embora do que deixar alguém ficar?';
  return 'Do que você tem mais medo: de perder as pessoas, ou de que elas descubram quem você é?';
}
