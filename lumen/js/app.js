'use strict';
/* MiguelAngelus — painel do operador. Controla a prévia e a janela de projeção via postMessage. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const dividir = t => (t || '').replace(/\r/g, '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
// (1.9.24, MAT-0001) linha vazia dentro do mesmo slide (Shift+Enter): um espaço de largura zero, que o \s da divisão
// por linha em branco não pega — o slide não se divide, e no telão a linha aparece vazia
const LINHA_VAZIA = '​';
const ehLinhaVazia = l => l.replace(/[\s​]/g, '') === '' && l.includes(LINHA_VAZIA);
// (1.7.7, Thiago) "escravid ão": alguns PDFs separam o "ão"/"õe" do resto da palavra. Nenhuma palavra começa com ã/õ: junta.
const juntarTil = t => String(t).replace(/(\p{Ll}) ([ãõ])/gu, '$1$2').replace(/(\p{Lu}) ([ÃÕ])/gu, '$1$2');
const porTitulo = (a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR');
// Rodando dentro do aplicativo MiguelAngelus.exe (WebView2) em vez do Chrome
const NO_APP = !!(window.chrome && window.chrome.webview);
const semAcento = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

const MOMENTOS = ['Entrada', 'Ato Penitencial', 'Aspersão', 'Glória', 'Salmo', 'Sequência', 'Aclamação ao Evangelho', 'Ofertório', 'Santo',
  'Cordeiro', 'Comunhão', 'Ação de Graças', 'Final', 'Animação', 'Mariano', 'Ladainha', 'Adoração', 'Outros'];
// Momentos cujo "rezado" é uma oração cadastrada (Orações → Sequências / Ladainhas): o item guarda oracaoId e dá para trocar por um canto
const MOMENTOS_COM_ORACAO = { 'Sequência': 'Sequências', 'Ladainha': 'Ladainhas' };
const oracoesDoMomento = m => Oracoes.lista.filter(o => o.categoria === MOMENTOS_COM_ORACAO[m] || (m === 'Ladainha' && /^Ladainha/i.test(o.titulo)))
  .sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
// item de canto rezado a partir de uma oração (ex.: Ladainha de Nossa Senhora rezada; troque por um canto do momento para cantar)
const itemCantoDeOracao = (momento, o) => ({ id: uid(), tipo: 'canto', momento, cantoId: '', oracaoId: o?.id || '' });

const CONFIG_PADRAO = {
  pixCartao: 64, pixQrCamera: 36, pixFaixaCamera: 11,      // tamanhos do 💠 Pix no telão (% da altura da tela)
  pixOfertorio: true,                                       // (1.8.0) 💠 liga sozinho no canto do Ofertório (pix.js)
  fonte: '"Segoe UI", Arial, sans-serif', fonteMax: 9, corTexto: '#ffffff', corFundo: '#000000', fundoImagem: '',
  alinhamento: 'justify-center', sombra: true, maiusculas: false, rodape: true, versosPorSlide: 1, numerarVersos: true,
  quebraAuto: true, linhasPorSlide: 4, caracteresPorLinha: 40, quebraCantos: false,
  textoAltar: 'TODOS DIRIJAM SEU OLHAR PARA O ALTAR',
  temaApp: 'escuro',                                // aparência do próprio aplicativo: 'escuro' ou 'claro'
  atualizarAuto: true, versaoIgnorada: '',          // atualização automática (atualizacao.js)
  cardsTelao: true,                                 // (1.9.20) cards do painel central com as linhas do telão
  mostrarRotulos: true, corRotulo: '#ff5a4f',     // letra de quem fala (P., T., L.) colorida no telão
  espacoResposta: true,                          // espaço entre as falas: a resposta do povo fica separada
  corResposta: false, corRespostaCor: '#ffd166', // (1.9.16, ideia do Luciano) resposta do povo (T., —, R., refrão) em outra cor
  salmoCorrido: true,                            // salmo: versos de cada estrofe em texto corrido (não quebra a cada vírgula)
  salmoSalmista: false,                          // (1.9.24, MAT-0002) "S. refrão" antes do primeiro "T. refrão"
  salmoRefraoFim: false,                         // (1.9.24, MAT-0002) mais um "T. refrão" de conclusão no fim
  noArNoTopo: true,                              // (1.9.24, MAT-0003) slide e item no ar sobem para a 1ª linha da lista
  // ideias do Hermínio (1.6.5): 1º slide de cada parte do roteiro com o nome dela; área útil do slide (margens, % da tela)
  slideSecao: true, numerarSecoes: false, secaoSoNome: true, silencioComunhao: false, margemLados: 5, margemTopo: 5,
  contornarCantos: true,                         // (1.6.6) o texto contorna o quadrado de cada imagem dos cantos
  // ideias do Thiago (1.7.6): transição suave; o nome da parte junto do texto, colorido; o texto continua centralizado
  // ao desviar das imagens dos cantos
  transicao: 'suave', secaoJunto: false, corSecao: '#5aa9ff', centralizarCantos: true,
  cruz: true, corCruz: '#c8102e', versosFolheto: true,
  estiloCruz: 'latina',                          // (1.8.0) desenho da cruz no telão: 'latina' (✝ do folheto, padrão) ou 'missal' (✠)
  // transmissão (NDI): faixa de letras para o OBS
  ndiLigado: false, ndiNome: 'MiguelAngelus Letras', ndiTelao: false, faixaTamanho: 4.6, faixaOpacidade: 0.6,
  faixaCantos: true, faixaRespostas: true, faixaLeituras: true, faixaAvisos: true, faixaPix: true,
  bibliaAtiva: '', roteiroAtivo: '',
  fonteLeituras: 'paulus',                       // (1.8.10) Liturgia do dia: fonte principal das leituras ('paulus' ou 'api'); a outra é a reserva
};

const S = {
  config: { ...CONFIG_PADRAO },
  biblias: [], biblia: null,
  cantos: [], roteiros: [], roteiro: null,
  atual: null,                               // { item, slides, idx, rIdx }  (rIdx = -1 → item avulso)
  live: { slide: null, preto: false, item: null, idx: -1 },
  projWin: null, posAlvo: null,
};

function toast(msg) {
  const el = $('#toast');
  // com uma janela aberta (Agenda, editor…), o aviso vai para dentro dela: senão fica escondido atrás
  const casa = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
  if (el.parentNode !== casa) casa.appendChild(el);
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2800);
}

// =====================================================================
// Persistência
// =====================================================================

const salvarConfig = debounce(() => DB.salvar('config', { id: 'geral', valor: S.config }), 300);

function salvarRoteiroAgora() {
  if (typeof registrarHistorico === 'function') registrarHistorico(S.roteiro);     // Desfazer (historico.js)
  S.roteiro.atualizado = Date.now();
  if (!S.roteiros.includes(S.roteiro)) S.roteiros.push(S.roteiro);
  // (1.9.20) 📚 antífonas e orações do dia ficam guardadas para a celebração (biblioteca.js)
  try { if (typeof guardarNaBiblioteca === 'function') guardarNaBiblioteca(S.roteiro); } catch (e) { console.warn('biblioteca', e); }
  return DB.salvar('roteiros', S.roteiro);
}
const salvarRoteiro = debounce(salvarRoteiroAgora, 400);

function novoRoteiro(nome) {
  const hoje = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return { id: uid(), nome: nome || `Missa ${hoje}`, itens: [], atualizado: Date.now() };
}

// =====================================================================
// Comunicação com a projeção
// =====================================================================

// slide em edição mostrado na prévia (ligarEdicaoNaPrevia); -1 = a prévia espelha o telão
const Edicao = { i: -1 };
function alvos() {
  const a = [];
  const pv = $('#preview').contentWindow;
  if (pv && Edicao.i < 0) a.push(pv);     // editando um texto: a prévia mostra o slide em edição (volta ao sair da caixa)
  if (S.projWin && !S.projWin.closed) a.push(S.projWin);
  return a;
}

function enviar(msg, destinos) {
  if (!destinos) cameraAntesDoSlide(msg);   // slide sem "letra por cima": a câmera sai do telão
  const m = { app: 'lumen', ...msg };
  for (const w of destinos || alvos()) try { w.postMessage(m, '*'); } catch (_) { /* janela fechada */ }
  // o que vai para o telão também alimenta a faixa de letras da transmissão (NDI)
  if (!destinos && (msg.tipo === 'slide' || msg.tipo === 'preto' || msg.tipo === 'aviso')) atualizarFaixa();
  // … e quem acompanha pela internet (aovivo.js): também Mudo e troca de tema
  if (!destinos && ['slide', 'preto', 'aviso', 'mudo', 'config'].includes(msg.tipo) && typeof atualizarAoVivo === 'function') atualizarAoVivo();
}

// Miniaturas do telão (Ajustes → margens; editor de Apresentação): recebem o tema, as imagens dos cantos e um slide de
// exemplo (o que estiver no ar ou aberto; senão um texto longo) — e o telão calcula tudo como no de verdade
const Minis = new Map();     // janela → 'margens' | 'layout'
const AMOSTRA_MINI = { texto: 'P. O Senhor disse: “Quem dentre vós estiver sem pecado, atire a primeira pedra”. Reconheçamo-nos todos pecadores e perdoemo-nos mutuamente do fundo do coração.', rodape: 'Ato Penitencial' };
function slideAmostra() {
  const ok = s => s && s.texto && !s.secao && !s.avisos && !s.img;
  if (ok(S.live.slide)) return S.live.slide;
  const a = S.atual;
  if (a && ok(a.slides[a.idx])) return a.slides[a.idx];
  return a?.slides.find(ok) || AMOSTRA_MINI;
}
function atualizarMini(w) {
  const tipo = Minis.get(w);
  if (!tipo) return;
  if (tipo === 'medir') return atualizarMedir(w);       // (1.9.20) telão invisível dos cards
  const ed = tipo === 'layout' ? Apresentacao.alvo : null;
  const cfg = ed ? configTelao(temaDoEditorLayout().id) : configTelao();
  const cantos = ed ? layoutEfetivo(ed.localId || '') : layoutEfetivo(localDoRoteiro(S.roteiro));
  const slide = tipo === 'edicao' && PreviaDlg.slide ? PreviaDlg.slide : slideAmostra();     // janela de editar: o slide do cursor
  for (const msg of [{ tipo: 'config', config: cfg }, { tipo: 'layout', cantos }, { tipo: 'slide', slide }])
    try { w.postMessage({ app: 'lumen', ...msg }, '*'); } catch (_) {}
}
function atualizarMinis() {
  for (const w of [...Minis.keys()]) { if (w.closed === true) Minis.delete(w); else atualizarMini(w); }
  const med = document.querySelector('#previaMargens .pm-medidas');
  if (med) med.textContent = `margens: lados ${+(S.config.margemLados ?? 5)}% · em cima/embaixo ${+(S.config.margemTopo ?? 5)}%`;
}

function enviarEstado(w) {
  enviarConfigTelao([w]);
  enviar({ tipo: 'slide', slide: S.live.slide }, [w]);
  enviar({ tipo: 'preto', on: S.live.preto }, [w]);
  enviar({ tipo: 'mudo', on: !!S.mudo }, [w]);
  enviarLayout([w]);
  enviarEstadoMidia(w);
  enviarEstadoAviso(w);
  enviarEstadoCamera(w);
  if (typeof enviarEstadoPix === 'function') enviarEstadoPix(w);
  if (typeof AoVivo !== 'undefined' && AoVivo.qrNoTelao) enviar(msgQrAoVivo(), [w]);
}

window.addEventListener('message', e => {
  const m = e.data;
  if (!m || m.app !== 'lumen') return;
  if (m.tipo === 'ola') {
    if (m.mini) { Minis.set(e.source, m.mini); return atualizarMini(e.source); }
    // a prévia abriu (primeiro) ou voltou a aparecer; editando um texto, ela mostra o slide em edição e não muda
    if (m.preview) { if (m.primeiro || Edicao.i < 0) enviarEstado(e.source); return; }
    const nova = S.projWin !== e.source;
    S.projWin = e.source;
    if (nova || m.primeiro) {
      enviarEstado(e.source);
      if (S.posAlvo) enviar({ tipo: 'posicionar', ...S.posAlvo }, [e.source]);
      renderEstadoProj();
    }
  } else if (m.tipo === 'medidas') {
    receberMedidas(m);
  } else if (m.tipo === 'tecla') {
    tratarTecla(m.key);
  } else if (m.tipo === 'midiaStatus') {
    receberStatusMidia(m);
  }
});

async function abrirProjecao() {
  if (S.projWin && !S.projWin.closed) { S.projWin.focus(); return; }
  const w = window.open('projecao.html', 'lumen-projecao', 'popup,width=960,height=540');
  if (!w) { alert('O navegador bloqueou a janela de projeção. Permita pop-ups para esta página e tente de novo.'); return; }
  S.projWin = w;
  renderEstadoProj();
  if (NO_APP) return;   // no aplicativo, o próprio programa leva a janela para o telão em tela cheia
  // Se houver um segundo monitor e o navegador permitir, manda a janela para ele
  try {
    if ('getScreenDetails' in window) {
      const tela = await window.getScreenDetails();
      const ext = tela.screens.find(s => s !== tela.currentScreen && !s.isPrimary) || tela.screens.find(s => s !== tela.currentScreen);
      if (ext) {
        S.posAlvo = { x: ext.availLeft, y: ext.availTop, w: ext.availWidth, h: ext.availHeight };
        enviar({ tipo: 'posicionar', ...S.posAlvo }, [w]);
      }
    }
  } catch (_) { /* sem permissão: o usuário arrasta a janela */ }
}

// Fecha a janela do telão (o botão do alto vira "Fechar projeção" quando ela está aberta)
function fecharProjecao() {
  if (S.projWin && !S.projWin.closed) S.projWin.close();
  setTimeout(renderEstadoProj, 300);
}
function alternarProjecao() {
  if (S.projWin && !S.projWin.closed) fecharProjecao(); else abrirProjecao();
}

function renderEstadoProj() {
  const aberta = S.projWin && !S.projWin.closed;
  const el = $('#estadoProj');
  el.textContent = aberta ? '● projeção aberta' : 'projeção fechada';
  el.classList.toggle('aberta', !!aberta);
  const b = $('#btnProjecao');
  b.textContent = aberta ? '✕ Fechar projeção' : 'Abrir projeção';
  b.classList.toggle('primario', !aberta);
  b.classList.toggle('fechar-proj', !!aberta);
  const m = document.querySelector('[data-menu="projecao"]');
  if (m) m.textContent = aberta ? 'Fechar janela de projeção' : 'Abrir janela de projeção';
}

// =====================================================================
// Slides
// =====================================================================

function versosEmSlides(r) {
  const n = Math.max(1, +S.config.versosPorSlide || 1);
  const out = [];
  let g = [];
  const fechar = () => {
    if (!g.length) return;
    const a = g[0], b = g[g.length - 1];
    out.push({
      versos: g.map(v => ({ n: v.n, t: v.t })),
      texto: g.map(v => v.t).join(' '),
      rodape: `${r.livro.nome} ${a.c},${a.n}${b.n !== a.n ? '-' + b.n : ''}`,
    });
    g = [];
  };
  for (const v of r.versos) {
    if (g.length && (g.length >= n || g[0].c !== v.c)) fechar();
    g.push(v);
  }
  fechar();
  return out;
}

// ---------- Limite de linhas/caracteres por slide ----------

const sobrescrito = n => String(n).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);

// Texto longo (um parágrafo de leitura) em pedaços de até `cap` caracteres:
// 1) usa o MENOR número de slides possível; 2) corta de preferência no fim de uma frase, depois numa vírgula,
// e só em último caso no meio da frase; 3) reparte por igual. Referências entre parênteses "(cf. Jo 17,21)" nunca se partem.
const ABREVIACOES = /^(cf|Cf|S|Sto|Sta|Sr|Sra|Pe|Dom|Fr|Ir|Mons|Pr|n|nº|p|pp|v|vv|cap|ex|etc|séc)\.$/;
// aspasLeves (slides automáticos): dentro de aspas, o fim de frase vale como pausa (1) — uma parábola inteira entre aspas
// não pode ficar sem nenhum lugar bom para dividir
function unidadesTexto(texto, aspasLeves = false) {
  const tam = s => tirarMarcas(s).length;
  // palavras; o que está entre parênteses (até ~40 letras) vira uma palavra só
  const palavras = [];
  let grupo = null;
  for (const p of texto.split(/\s+/).filter(Boolean)) {
    if (grupo !== null) {
      grupo += ' ' + p;
      if (p.includes(')') || tam(grupo) > 40) { palavras.push(grupo); grupo = null; }
    } else if (p.includes('(') && !p.includes(')')) grupo = p;
    else palavras.push(p);
  }
  if (grupo !== null) palavras.push(grupo);
  // tipo do corte DEPOIS de cada palavra: 0 = fim de frase, 1 = vírgula/pausa, 2 = meio da frase (ou dentro de aspas)
  let aspas = 0;
  return palavras.map((p, k) => {
    const limpo = tirarMarcas(p);
    aspas += (limpo.match(/[“«]/g) || []).length - (limpo.match(/[”»]/g) || []).length;
    // número ou letra de quem fala no começo ("1.", "P.", "T.", "R.", "—") nunca fica sozinho num slide
    if (k === 0 && /^(\d+[.)]?|[PTLCDR]\.|—)$/.test(limpo)) return { t: p, n: tam(p), corte: 3 };
    const fim = /[.!?…;:]["”’»)]*$/.test(limpo) && !ABREVIACOES.test(limpo.replace(/^\(/, ''));
    return { t: p, n: tam(p), corte: aspas > 0 ? (aspasLeves && fim ? 1 : 2) : fim ? 0 : (/[,—–]["”’»)]*$/.test(limpo) ? 1 : 2) };
  });
}

// forte (slides automáticos, 1.7.0): cortar no meio da frase quase nunca — melhor um slide um pouco maior ou menor
function quebrarLongo(texto, cap, forte = false) {
  const u = unidadesTexto(texto, forte);
  if (!u.length) return [texto];
  const N = u.length;
  // comprimento do pedaço u[i..j-1]
  const pre = [0];
  u.forEach((x, k) => pre.push(pre[k] + x.n + (k ? 1 : 0)));
  const comp = (i, j) => pre[j] - pre[i] - (i ? 1 : 0);
  const MULTA = forte ? [0, 0.6, 5, 1e6] : [0, 0.15, 0.6, 1e6];      // preferências de corte (3 = proibido)
  // melhor[j] = { n: nº de slides, custo } para os primeiros j itens (menos slides primeiro, depois menor custo)
  const melhor = Array(N + 1).fill(null);
  melhor[0] = { n: 0, custo: 0, de: -1 };
  for (let j = 1; j <= N; j++) {
    for (let i = j - 1; i >= 0; i--) {
      const c = comp(i, j);
      if (c > cap && j - i > 1) break;
      if (!melhor[i]) continue;
      const folga = Math.max(0, cap - c) / cap;
      const custo = melhor[i].custo + folga * folga + (j < N ? MULTA[u[j - 1].corte] : 0);
      const cand = { n: melhor[i].n + 1, custo, de: i };
      const b = melhor[j];
      // forte: um slide a mais "custa" 1,5 — vale mais que cortar uma frase ao meio (5); senão, menos slides primeiro
      const melhorQue = forte ? cand.custo + cand.n * 1.5 < b?.custo + b?.n * 1.5 : cand.n < b?.n || (cand.n === b?.n && cand.custo < b.custo);
      if (!b || melhorQue) melhor[j] = cand;
    }
  }
  const out = [];
  for (let j = N; j > 0; j = melhor[j].de) out.unshift(u.slice(melhor[j].de, j).map(x => x.t).join(' '));
  return out;
}

// Quem fala, no começo da linha (vem do folheto): "P. …", "T. …" (povo), "L. …", "C. …", "D. …"
const RX_QUEM = /^\s*([PTLCD])\.\s+/;
// A linha é fala do povo? (T. ou "—"/"R."; P./L./C./D. encerram a fala do povo; sem marca, continua como estava)
function povoDaLinha(l, povo) {
  const m = RX_QUEM.exec(l);
  if (m) return m[1] === 'T';
  return /^\s*(—|R\.)/.test(l) ? true : povo;
}

// Partes fixas da Missa: a letra (P./T.) só vem onde a fala muda; o slide que continua a fala do povo, sem letra no
// começo, segue em negrito (sem repetir o "T.")
function continuarFalas(textos) {
  let povo = false;
  return textos.map(t => {
    let marcou = false;
    return t.split('\n').map(l => {
      if (RX_QUEM.test(l) || /^\s*(—|R\.)/.test(l)) { marcou = true; povo = povoDaLinha(l, povo); return l; }
      return !marcou && povo && l.trim() ? `<b>${l}</b>` : l;
    }).join('\n');
  });
}

// (1.7.2) Roteiros importados antes da 1.6.14: o folheto vinha sem as letras — a fala do povo com "—" e a do padre sem
// nada. Botão "P./T." no roteiro aberto: "—" vira "T."; a fala que começa um bloco (ou vem depois da do povo) ganha "P.";
// as linhas que continuam a mesma fala ficam sem letra (como na importação nova). Leitura: só a resposta ("T. Graças a Deus").
const CAMPOS_FALAS = ['texto', 'convite', 'conclusao'];
const falasSemLetra = t => !!t && /^\s*—/m.test(t) && !/^\s*([PTLCD]|R)\.\s/m.test(t);
function porLetrasNasFalas(t) {
  const leitura = /^\s*Leitura d/.test(t);
  let antes = 'vazio';
  return t.split('\n').map(l => {
    if (!l.trim()) { antes = 'vazio'; return l; }
    if (/^\s*—/.test(l)) { antes = 'T'; return l.replace(/^\s*—\s*/, 'T. '); }
    const r = !leitura && (antes === 'vazio' || antes === 'T') ? 'P. ' + l.trimStart() : l;
    antes = 'P';
    return r;
  }).join('\n');
}
// o convite da Oração dos Fiéis é sempre do padre: ganha "P." mesmo sem fala do povo
const precisaLetra = (it, c) => c === 'convite' && it.tipo === 'preces' ? !!it[c]?.trim() && !/^\s*([PTLCD]|R)\.\s/m.test(it[c]) : falasSemLetra(it[c]);
const itensSemLetras = r => (r?.itens || []).filter(it => !['canto', 'salmo'].includes(it.tipo) && CAMPOS_FALAS.some(c => precisaLetra(it, c)));
function porLetrasNoRoteiro() {
  const itens = itensSemLetras(S.roteiro);
  if (!itens.length) return toast('Este roteiro já tem as letras P. e T.');
  if (!confirm(`Pôr as letras P. (padre) e T. (todos) em ${itens.length} parte(s) deste roteiro?\n\n` +
    itens.slice(0, 8).map(it => '• ' + (it.titulo || it.tipo)).join('\n') + (itens.length > 8 ? '\n• …' : '') +
    '\n\nAs falas do povo ("—") viram "T." e as do padre ganham "P.", como nos folhetos importados agora.')) return;
  for (const it of itens) for (const c of CAMPOS_FALAS) if (precisaLetra(it, c)) it[c] = porLetrasNasFalas(it[c]);
  salvarRoteiro();
  if (S.atual && itens.includes(S.atual.item)) { atualizarSlides(); renderCabecalho(); }
  renderRoteiroLista();
  toast(`Letras P. e T. em ${itens.length} parte(s) do roteiro.`);
}

// (1.7.0) Slides automáticos: quanto cabe num slide (em linhas e letras por linha), para limitarSlide dividir os blocos longos.
// O que couber fica num slide só e o telão aumenta a letra até ocupar a área.
function capacidadeAuto() {
  const mx = Math.min(30, Math.max(0, +(S.config.margemLados ?? 5))) / 100, my = Math.min(30, Math.max(0, +(S.config.margemTopo ?? 5))) / 100;
  const larg = (1 - 2 * mx) * 16 / 9, alt = .93 - 2 * my;            // em alturas de tela (telão 16:9)
  // (1.7.0, pedido da paróquia) no máximo 6 linhas por slide — 7 só quando a 7ª ficaria sozinha no slide seguinte (a regra
  // "sobra de uma linha fica no slide de cima" de limitarSlide). A letra é a que faz 6 linhas encherem a altura da área.
  const L = 6, f = alt / (L * 1.25), letra = S.config.maiusculas ? .7 : .56;   // largura média de uma letra, em tamanhos de letra
  return { L, C: Math.max(16, Math.floor(larg / (f * letra))) };
}

// Um trecho formatado (refrão em <b>…</b>, cor, tamanho) dividido em vários slides: cada slide fecha no fim o que ficou
// aberto e o seguinte reabre — senão o 1º slide fica com a marca sem fechar e o 2º com a de fechar sobrando
const RX_MARCA = /<(\/?)(b|i|u|g|gg|pq|vermelho|dourado|azul|verde|roxo|branco|preto|todos)>/gi;
function equilibrarMarcas(textos) {
  let abertas = [];
  return textos.map(t => {
    const inicio = abertas.map(m => `<${m}>`).join('');
    for (const [, fecha, nome] of t.matchAll(RX_MARCA)) {
      const m = nome.toLowerCase();
      if (!fecha) abertas.push(m);
      else { const k = abertas.lastIndexOf(m); if (k >= 0) abertas.splice(k, 1); }
    }
    const quem = inicio ? /^\s*(—|R\.|[PTLCD]\.)\s*/.exec(t)?.[0] || '' : '';    // "T. " continua no começo (letra vermelha)
    return quem + inicio + t.slice(quem.length) + [...abertas].reverse().map(m => `</${m}>`).join('');
  });
}

function limitarSlide(s) {
  const auto = S.config.slideAuto ? capacidadeAuto() : null;
  const L = auto ? auto.L : Math.max(1, +S.config.linhasPorSlide || 4);
  const C = auto ? auto.C : Math.max(10, +S.config.caracteresPorLinha || 40);
  const texto = s.versos
    ? s.versos.map(v => (S.config.numerarVersos ? sobrescrito(v.n) + ' ' : '') + v.t).join(' ')
    : s.texto;
  // as marcas (negrito, cor…) não ocupam espaço; letra grande/título ocupa mais (conta 1,3× / 1,7×)
  const tam = l => tirarMarcas(l).length + Math.round(0.3 * (l.match(/<g>([^<]*)/g) || []).join('').length + 0.7 * (l.match(/<gg>([^<]*)/g) || []).join('').length);
  const visuaisDe = l => Math.max(1, Math.ceil(tam(l) / C));
  // Empacota as linhas em slides de no máximo `lim` linhas visuais. Com `n` (nº de slides desejado), reparte por igual:
  // cada slide recebe mais ou menos (linhas que faltam ÷ slides que faltam).
  const linhasTexto = texto.split('\n');
  const empacotar = (lim, n = 0) => {
    const pedacos = [];
    let atual = [], uso = 0, povo = false;
    let restante = linhasTexto.reduce((s, l) => s + visuaisDe(l), 0), alvo = lim;
    const fechar = () => { if (atual.length) pedacos.push(atual); atual = []; uso = 0; };
    // tamanho do slide que começa agora: o que falta dividido pelos slides que faltam (sem passar do limite)
    const medir = () => { alvo = n ? Math.min(lim, Math.ceil(restante / Math.max(1, n - pedacos.length))) : lim; };
    // quando a fala do povo continua no slide seguinte, repete o "—" para manter o negrito
    const marcar = l => povo && !/^\s*—/.test(l) && !RX_QUEM.test(l) ? '— ' + l : l;
    for (let linha of linhasTexto) {
      const marcada = RX_QUEM.test(linha) || /^\s*—/.test(linha);
      const visuais = visuaisDe(linha);
      if (visuais > lim) {
        fechar();
        if (marcada) povo = povoDaLinha(linha, povo);
        quebrarLongo(linha, lim * C, !!S.config.slideAuto).forEach((p, i) => pedacos.push([i > 0 ? marcar(p) : p]));
        restante -= visuais;
        continue;
      }
      if (marcada) povo = povoDaLinha(linha, povo);
      if (!atual.length) medir();
      else if (uso + visuais > alvo) { fechar(); linha = marcar(linha); medir(); }
      atual.push(linha);
      uso += visuais;
      restante -= visuais;
    }
    fechar();
    return pedacos;
  };
  // Sobra de UMA linha só: fica no slide de cima (ex.: estrofe de 5 linhas com limite 4 = um slide de 5; a letra diminui um
  // pouco). Sobra de mais de uma: equilibra, com o MESMO número de slides e o menor limite possível (4+2 vira 3+3).
  let pedacos = empacotar(L), limMax = L;
  if (pedacos.length > 1) {
    const total = texto.split('\n').reduce((s, l) => s + visuaisDe(l), 0);
    if (total <= (pedacos.length - 1) * L + 1) {
      const p = empacotar(L + 1);
      if (p.length === pedacos.length - 1) { pedacos = p; limMax = L + 1; }
    }
    // mesmo número de slides, repartido por igual (10 linhas: 4+3+3; 13 linhas com sobra de 1: 5+4+4)
    if (pedacos.length > 1) {
      const p = empacotar(limMax, pedacos.length);
      if (p.length === pedacos.length) pedacos = p;
    }
  }
  // resposta do povo curta sozinha num slide ("— Senhor, escutai a nossa prece.") gruda no texto a que responde
  const ehPovo = l => /^\s*(—|T\.\s)/.test(l);
  for (let k = pedacos.length - 1; k > 0; k--) {
    const p = pedacos[k];
    const soResposta = p.every(ehPovo) && p.join(' ').length <= C * 2;
    const anteriorTemPovo = pedacos[k - 1].some(ehPovo) && !pedacos[k - 1].every(ehPovo);
    if (soResposta && !anteriorTemPovo) { pedacos[k - 1].push(...p); pedacos.splice(k, 1); }
  }
  // linha vazia (Shift+Enter) que caiu na borda de um slide não deixa buraco no começo nem no fim
  pedacos = pedacos.map(p => { const q = [...p]; while (q.length > 1 && ehLinhaVazia(q[0])) q.shift(); while (q.length > 1 && ehLinhaVazia(q[q.length - 1])) q.pop(); return q; });
  if (pedacos.length <= 1) return [s];
  const img = s.img ? { img: s.img, layout: s.layout, escurecer: s.escurecer } : {};   // slide com imagem: repete a imagem
  return equilibrarMarcas(pedacos.map(p => p.join('\n'))).map((t, i) => ({ texto: t, rodape: s.rodape, refrao: s.refrao, ...(s.salmista ? { salmista: true } : {}), ...(s.numerado && i === 0 ? { numerado: true } : {}), ...img }));
}

// (1.7.0) Slides automáticos: dentro de um bloco, as quebras de linha viram espaço — o telão decide quantas linhas o slide
// tem. A linha só continua quebrando onde muda quem fala (P., T., "—", R.), no número da prece/estrofe e no começo/fim
// de um trecho em negrito (refrão). Linha em branco continua separando os slides.
function corridoAuto(t) {
  const out = [];
  for (const l of String(t || '').split('\n')) {
    const anterior = out[out.length - 1];
    const novo = anterior === undefined || !l.trim() || !anterior.trim() || ehLinhaVazia(l) || ehLinhaVazia(anterior) || /^\s*(—|R\.|[PTLCD]\.\s|\d+\.\s)/.test(l) ||
      /^\s*<b>/.test(l) || /<\/b>\s*$/.test(anterior);
    if (novo) out.push(l.trim()); else out[out.length - 1] = anterior + ' ' + l.trim();
  }
  return out.join('\n');
}

function gerarSlides(item) {
  let slides = gerarSlidesBase(item);
  // "o Papa N., o nosso Bispo N." com os nomes (Ajustes → 🙏 Papa e Bispo)
  if (typeof trocarNomesN === 'function') slides = slides.map(s => s.texto && !s.versos && /\bN\./.test(s.texto) ? { ...s, texto: trocarNomesN(s.texto) } : s);
  slides = slides.map(s => s.texto && / [ãõÃÕ]/.test(s.texto) ? { ...s, texto: juntarTil(s.texto) } : s);
  // (1.7.8) nº dos versículos guardado do folheto (<v>23</v>): pequeno em cima, como no folheto, ou escondido
  slides = slides.map(s => s.texto && s.texto.includes('<v>') ? { ...s, texto: versosDoFolheto(s.texto) } : s);
  slides = comCruzes(slides);
  if (S.config.slideAuto && !['homilia', 'avisos'].includes(item.tipo) && !(item.tipo === 'imagem' && item.layout === 'capa'))
    slides = slides.map(s => s.versos || s.secao || s.contas || s.linhas || s.semCorrido || !s.texto ? s : { ...s, texto: corridoAuto(s.texto) });     // linhas: título do terço; semCorrido: uma intenção por linha
  // a Homilia é sempre um slide só (a letra diminui para caber todas as leituras)
  // (e a "Capa do folheto" também: título, linha e edição juntos)
  // (automático: cada bloco separado por linha em branco é um slide; só divide o que não caberia com letra legível, cantos também)
  if ((S.config.slideAuto || S.config.quebraAuto) && !(item.tipo === 'homilia' || item.tipo === 'avisos' || (item.tipo === 'imagem' && item.layout === 'capa') ||
    (item.tipo === 'canto' && !S.config.quebraCantos && !S.config.slideAuto)))
    // Ave-Maria do terço (com as contas) fica inteira num slide: cada Próximo é uma conta
    slides = slides.flatMap(s => s.contas ? [s] : limitarSlide(s));
  // 1º slide da parte com o nome dela (ideia do Hermínio) — ou o nome em cima do texto, colorido (ideia do Thiago, 1.7.6)
  const secao = slides.length || item.tipo === 'momento' ? slideDaSecao(item) : null;
  if (secao && slides.length && S.config.secaoJunto && slides[0].texto && !slides[0].versos && !slides[0].img && !slides[0].linhas)
    slides = [{ ...slides[0], secaoTit: secao.secaoNome }, ...slides.slice(1)];
  else if (secao) slides = [secao, ...slides];
  // A+ / A− de cada slide (ideia do Hermínio): guardado no item do roteiro, pela posição do slide
  const tam = item.tamSlides || {};
  // fundo próprio do item (1.6.6): no lugar do fundo do tema, com a opção de usar ou não
  const fundo = item.usarFundo && item.fundoImg ? { fundo: item.fundoImg, fundoEscurecer: +(item.fundoEscurecer ?? 35) } : null;
  slides = slides.map((s, i) => (tam[i] || fundo) ? { ...s, ...(tam[i] ? { escala: tam[i] } : {}), ...(fundo || {}) } : s);
  // (1.9.23, ideia do Luciano) 🔇 M: slides marcados para entrar em Mudo sozinhos (ex.: a consagração). Guardado no item
  // do roteiro pelo texto do slide (não pela posição), então vale só para este roteiro e não se perde se outro slide sair
  const mudos = item.mudoSlides?.length ? new Set(item.mudoSlides) : null;
  return mudos ? slides.map(s => mudos.has(chaveMudo(s)) ? { ...s, mudoAuto: true } : s) : slides;
}
const chaveMudo = s => normEd(s.secao ? s.secaoNome : s.texto).slice(0, 120);

// (1.7.8, Thiago) Números dos versículos das leituras, como no folheto: a importação guarda <v>23</v> antes do versículo;
// no slide viram números sobrescritos (²³ — o telão os pinta), ou somem (Ajustes → Aparência do telão)
const SOBRE_LETRA = { a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ' };
const versosDoFolheto = t => t.replace(/<v>\s*(\d{1,3})([a-e]?)\s*<\/v>\s*/gi, (m, n, l) =>
  S.config.versosFolheto === false ? '' : sobrescrito(n) + (SOBRE_LETRA[l.toLowerCase()] || '') + ' ');

// (1.7.8, Thiago) A cruz ✠ do Missal, como no folheto: no "✠ Proclamação do Evangelho", na epiclese da Oração Eucarística
// ("…se tornem para nós o Corpo e ✠ o Sangue…", o "Santificai", logo antes da consagração — quando os coroinhas tocam o
// carrilhão) e na bênção ("Pai e Filho ✠ e Espírito Santo"). Vale em qualquer roteiro e Oração Eucarística, sem mudar o
// texto guardado (Ajustes → Aparência do telão → Cruz). A da epiclese só antes do "Tomai": o relato da Ceia não ganha.
const RX_TOMAI = /TOMAI,? TODOS|Tomai,? todos/;
function comCruzes(slides) {
  if (S.config.cruz === false) return slides;
  const temCeia = slides.some(s => RX_TOMAI.test(s.texto || ''));
  let depoisDoTomai = false, epiclese = false;
  return slides.map(s => {
    if (!s.texto || s.secao) return s;
    let t = s.texto;
    if (!t.includes('✠')) {
      t = t.replace(/^((?:[PD]\.\s*)?)(Proclama[çc][ãa]o do Evangelho)/m, '$1✠ $2')
        .replace(/(Pai,? e Filho)\s+(e Esp[íi]rito Santo)/g, '$1 ✠ $2');
      if (temCeia && !depoisDoTomai && !epiclese) {
        // (1.8.0) também "…se mudem no Corpo e ✠ no Sangue…" (Orações Eucarísticas que dizem "no Corpo e no Sangue")
        const ceia = t.search(RX_TOMAI), m = /(Corpo e)(\s+)((?:o |no )?Sangue)/.exec(t);
        if (m && (ceia < 0 || m.index < ceia)) { t = t.slice(0, m.index) + `${m[1]} ✠${m[2]}${m[3]}` + t.slice(m.index + m[0].length); epiclese = true; }
      }
    }
    if (RX_TOMAI.test(t)) depoisDoTomai = true;
    return t === s.texto ? s : { ...s, texto: t };
  });
}

// Linha "🖼 Fundo próprio" no cabeçalho dos itens do roteiro
function htmlFundoItem(it) {
  return `<div class="cab-linha fundo-item">
    <span class="sutil pequeno">🖼 Fundo próprio:</span>
    ${it.fundoImg ? `<img class="fundo-mini" src="${it.fundoImg}" alt="">
      <label class="check" title="Usar esta imagem de fundo nos slides deste item (desmarcado: o fundo do tema)"><input type="checkbox" data-campo="usarFundo" ${it.usarFundo ? 'checked' : ''}> Usar</label>
      <label class="check" title="Escurece a imagem para a letra aparecer bem">Escurecer <input type="range" min="0" max="85" step="5" data-campo="fundoEscurecer" value="${+(it.fundoEscurecer ?? 35)}" style="width:90px"></label>
      <button data-cmd="fundoEscolher" title="Trocar a imagem">Trocar…</button>
      <button data-cmd="fundoTirar" class="perigo" title="Remover a imagem de fundo deste item">✕</button>`
    : `<button data-cmd="fundoEscolher" title="Uma imagem de fundo só para os slides deste item (no lugar do fundo do tema)">Escolher imagem…</button>`}
  </div>`;
}

async function definirFundoDoItem(arquivo) {
  const a = S.atual;
  if (!a || a.rIdx < 0 || !arquivo) return;
  try { a.item.fundoImg = await reduzirImagem(arquivo, 1920, 0.85); } catch (e) { return toast(e.message); }
  a.item.usarFundo = true;
  aposMudarFundoItem();
}

function aposMudarFundoItem() {
  const it = S.atual?.item;
  salvarRoteiro();
  atualizarSlides();
  renderCabecalho();
  if (it && S.live.item === it && S.live.idx >= 0) projetar(S.live.idx);    // no ar: o telão muda na hora
}

// Nome da parte do roteiro para o 1º slide dela: "Entrada" (+ o canto), "Ato Penitencial", "Coleta", "Salmo Responsorial"…
// Leituras (já abrem com o título), Homilia, Avisos, imagens, vídeos e o Terço (tem os anúncios) não ganham.
function nomeDaSecao(it) {
  switch (it.tipo) {
    case 'canto': {
      const c = S.cantos.find(x => x.id === it.cantoId);
      const m = it.momento && it.momento !== 'Outros' ? it.momento : '';
      return m ? [m, c?.titulo || ''] : c ? [c.titulo, ''] : null;
    }
    case 'texto': case 'preces': return (it.titulo || '').trim() ? [it.titulo.trim(), ''] : null;
    case 'ordinario': { const p = Ordinario.parte(it.parte, it.parte === 'ato-penitencial' ? formulaDoItem(it) : undefined); return p ? [p.titulo, ''] : null; }
    case 'oracao': { const o = oracaoDe(it); return o ? [o.titulo, ''] : null; }
    case 'salmo': return it.rotulo === 'Canto' ? (it.titulo ? [it.titulo, ''] : null) : [it.titulo || 'Salmo Responsorial', it.ref || ''];
    case 'prefacio': return [nomeEuc(it.prefId), ''];
    case 'eucaristica': return [nomeEuc(it.oeId), ''];
    case 'angelus': return [resumoAngelus(it).tit.replace(/\s*\(.*$/, ''), ''];
    case 'momento': return (it.titulo || '').trim() ? [it.titulo.trim(), (it.sub || '').trim()] : null;
  }
  return null;
}

// (1.8.0) Slide só com o nome do momento ("Saudação", "Bênção Final"…), escolhido de uma lista ou digitado.
// O item logo depois dele não ganha outro slide de título (o momento já é o título dele).
const MOMENTOS_MISSA = [
  ['Ritos Iniciais', ['Acolhida', 'Comentário Inicial', 'Ritos Iniciais', 'Saudação', 'Ato Penitencial', 'Hino de Louvor', 'Oração do Dia']],
  ['Liturgia da Palavra', ['Liturgia da Palavra', 'Primeira Leitura', 'Salmo Responsorial', 'Segunda Leitura', 'Aclamação ao Evangelho',
    'Evangelho', 'Homilia', 'Profissão de Fé', 'Oração dos Fiéis']],
  ['Liturgia Eucarística', ['Liturgia Eucarística', 'Apresentação das Oferendas', 'Oração sobre as Oferendas', 'Oração Eucarística']],
  ['Rito da Comunhão', ['Rito da Comunhão', 'Pai-Nosso', 'Saudação da Paz', 'Cordeiro de Deus', 'Comunhão', 'Momento de silêncio para oração pessoal', 'Ação de Graças', 'Oração depois da Comunhão']],
  ['Ritos Finais', ['Avisos', 'Ritos Finais', 'Bênção Final', 'Despedida', 'Canto Final']],
];
const nomesMomentos = () => MOMENTOS_MISSA.flatMap(g => g[1]);

// (1.9.2) "Momento de silêncio para oração pessoal": um momento à parte — nunca leva número e não "engole" o título da
// parte seguinte (a Oração depois da Comunhão continua com o slide de título dela). Com a chave dos Ajustes
// (silencioComunhao), entra sozinho em cada roteiro aberto, logo depois do canto de comunhão (uma vez por roteiro:
// se a equipe tirar, não volta).
const MOMENTO_SILENCIO = 'Momento de silêncio para oração pessoal';
const ehSilencio = i => i?.tipo === 'momento' && semAcento((i.titulo || '').trim()).toLowerCase() === semAcento(MOMENTO_SILENCIO).toLowerCase();

function silencioNoRoteiro(r) {
  if (!S.config.silencioComunhao || !r?.itens || r.silencioFeito) return false;
  const itens = r.itens;
  if (itens.some(i => ehSilencio(i) || i.auto === 'silencio')) { r.silencioFeito = true; return true; }
  let pos = -1;
  itens.forEach((i, k) => { if (i.tipo === 'canto' && i.momento === 'Comunhão') pos = k; });
  if (pos < 0) return false;                         // ainda sem canto de comunhão: entra quando ele vier
  itens.splice(pos + 1, 0, { id: uid(), tipo: 'momento', titulo: MOMENTO_SILENCIO, sub: '', auto: 'silencio' });
  r.silencioFeito = true;
  if (r === S.roteiro && S.atual?.rIdx >= 0) S.atual.rIdx = itens.indexOf(S.atual.item);
  return true;
}

// desligou a chave: tira dos roteiros os que entraram sozinhos (e não foram mexidos); ligou: põe no roteiro aberto
function aposMudarSilencio() {
  if (S.config.silencioComunhao) { if (silencioNoRoteiro(S.roteiro)) { salvarRoteiro(); renderRoteiroLista(); } return; }
  for (const r of S.roteiros) {
    const antes = r.itens.length;
    r.itens = r.itens.filter(i => !(i.auto === 'silencio' && ehSilencio(i) && !(i.sub || '').trim()));
    if (r.itens.length === antes && !r.silencioFeito) continue;
    delete r.silencioFeito;
    if (r === S.roteiro) { if (S.atual?.rIdx >= 0) { const k = r.itens.indexOf(S.atual.item); if (k < 0) S.atual = null; else S.atual.rIdx = k; } salvarRoteiro(); }
    else { r.atualizado = Date.now(); DB.salvar('roteiros', r); }
  }
  renderRoteiroLista(); renderSlides();
}

// Item que continua o anterior não ganha slide de título: o marcado (semSecao) e o Pai-Nosso logo depois do
// "Rito da Comunhão" do folheto (que termina chamando o Pai-Nosso) e o "Eis o Cordeiro" logo depois do Cordeiro
function continuaAnterior(item, itens) {
  if (item.semSecao) return true;
  const ant = itens[itens.indexOf(item) - 1];
  if (ant?.tipo === 'momento' && item.tipo !== 'momento' && (ant.titulo || '').trim() && !ehSilencio(ant)) return true;     // o slide do momento já é o título (o de silêncio não)
  if (item.tipo !== 'ordinario') return false;
  if (!ant) return false;
  if (item.parte === 'pai-nosso') return (ant.tipo === 'texto' && /rito da comunhao/.test(semAcento(ant.titulo || ''))) || (ant.tipo === 'ordinario' && ant.parte === 'rito-comunhao');
  if (item.parte === 'eis-cordeiro') return (ant.tipo === 'canto' && ant.momento === 'Cordeiro') || (ant.tipo === 'ordinario' && ant.parte === 'cordeiro');   // emenda no Cordeiro
  return false;
}

// partes que o folheto não numera: comentários, antífonas e as intenções
const semNumero = i => i.intencoes || i.antifona || ehSilencio(i) || (i.tipo === 'texto' && /^(coment[aá]rio|ant[ií]fona)/i.test(i.titulo || ''));
function slideDaSecao(item) {
  const momento = item.tipo === 'momento';      // o Momento é o próprio slide de título: sai mesmo sem "slide com o nome da parte"
  const noRoteiro = !!S.roteiro?.itens.includes(item);
  if (!momento && (!S.config.slideSecao || !noRoteiro || continuaAnterior(item, S.roteiro.itens))) return null;
  const nome = nomeDaSecao(item);
  if (!nome || !nome[0]) return null;
  let titulo = tirarMarcas(nome[0]);
  if (S.config.numerarSecoes && noRoteiro && !ehSilencio(item)) {
    const itens = S.roteiro.itens;
    // o Momento leva o número que o folheto dá à parte que vem logo depois dele
    const prox = momento ? itens[itens.indexOf(item) + 1] : null;
    if (momento && prox?.numFolheto && itens.find(i => i.numFolheto === prox.numFolheto) === prox) titulo = `${prox.numFolheto}. ${titulo}`;
    else if (momento && itens.some(i => i.numFolheto)) { /* folheto sem número para a parte seguinte: sem número */ }
    else
    // (1.7.8, Thiago) roteiro do folheto: o número que a parte tem no folheto, só onde ele tem (comentários, antífonas e o
    // que foi acrescentado ficam sem); a parte que o programa dividiu em duas (Oração Eucarística, Rito da Comunhão) leva
    // o número só na primeira. Sem folheto (Missa de semana): conta as partes, sem comentários, antífonas e intenções.
    if (itens.some(i => i.numFolheto)) {
      if (item.numFolheto && itens.find(i => i.numFolheto === item.numFolheto) === item) titulo = `${item.numFolheto}. ${titulo}`;
    } else if (!semNumero(item)) {
      const n = itens.slice(0, itens.indexOf(item) + 1).filter(i => nomeDaSecao(i) && !continuaAnterior(i, itens) && !semNumero(i)).length;
      titulo = `${n}. ${titulo}`;
    }
  }
  // (1.9.1, Hermínio se confundiu com o nome do canto no Santo) "só o nome": sem a 2ª linha (canto, referência do Salmo);
  // a linha escrita à mão num item Momento continua
  const sub = nome[1] && (momento || S.config.secaoSoNome === false) ? `\n${tirarMarcas(nome[1])}` : '';
  return { texto: `<gg>${titulo}</gg>` + sub, rodape: '', secao: true, secaoNome: titulo };
}

// Refrão no início e depois de cada estrofe (sem refrão: só as estrofes).
// porEstrofe = o canto começa pela 1ª estrofe (marcação do canto): o refrão só vem depois dela.
function comRefrao(refrao, estrofes, rodape, porEstrofe = false) {
  const r = (refrao || '').trim();
  const out = r && !porEstrofe ? [{ texto: r, rodape, refrao: true }] : [];
  for (const e of dividir(estrofes)) {
    out.push({ texto: e, rodape });
    if (r) out.push({ texto: r, rodape, refrao: true });
  }
  return out;
}

// Referência do Evangelho do roteiro: item de leitura (Liturgia do dia/modelo) ou texto "Evangelho (Mt 21,33-43)" do folheto
function refEvangelho(itens) {
  const ev = itens.find(i => (i.tipo === 'leitura' && i.evangelho) || (i.tipo === 'texto' && /^evangelho/i.test(i.titulo || '')));
  if (!ev) return '';
  return ev.ref || (ev.titulo || '').match(/\(([^)]*\d[^)]*)\)/)?.[1] || '';
}

// Todas as leituras do roteiro, na ordem: "1ª Leitura: Is 5,1-7", "Salmo: Sl 79(80)", "2ª Leitura: Fl 4,6-9", "Evangelho: Mt 21,33-43"
function refsLeituras(itens) {
  const rotulo = t => /primeira|1ª/i.test(t) ? '1ª Leitura' : /segunda|2ª/i.test(t) ? '2ª Leitura' : /evangelho/i.test(t) ? 'Evangelho' : t;
  const saida = [];
  for (const i of itens) {
    let nome = '', ref = '';
    if (i.tipo === 'leitura' && i.ref) { nome = i.evangelho ? 'Evangelho' : rotulo(i.titulo || 'Leitura'); ref = i.ref; }
    else if (i.tipo === 'texto' && /leitura|^evangelho/i.test(i.titulo || '')) {
      ref = (i.titulo.match(/\(([^)]*\d[^)]*)\)/) || [])[1] || '';
      nome = rotulo(i.titulo.replace(/\s*\([^)]*\)/g, '').trim());
    } else if (i.tipo === 'salmo' && i.rotulo !== 'Canto' && i.ref) { nome = 'Salmo'; ref = i.ref; }
    if (ref) saida.push(`${nome}: ${ref.replace(/^Sl\s*/i, 'Sl ')}`);
  }
  return saida;
}

// Põe o item "Homilia" logo depois do Evangelho (se ainda não houver um)
function comHomilia(itens) {
  if (itens.some(i => i.tipo === 'homilia')) return itens;
  // (1.9.11) Goiânia, Campanha: o folheto traz a parte "Homilia" só com a rubrica ("(Após a homilia, pausa para reflexão.)"):
  // vira o item de Homilia (com a capa), em vez de ficar um texto ao lado de outra Homilia
  const h = itens.findIndex(i => i.tipo === 'texto' && /^homilia$/i.test((i.titulo || '').trim()) && (i.texto || '').length < 200);
  if (h >= 0) {
    const novo = itens.slice();
    novo[h] = { tipo: 'homilia', titulo: 'Homilia', texto: '', usarCapa: true, mostrarRef: true, ...(itens[h].numFolheto ? { numFolheto: itens[h].numFolheto } : {}) };
    return novo;
  }
  const k = itens.findIndex(i => (i.tipo === 'leitura' && i.evangelho) || (i.tipo === 'texto' && /^evangelho/i.test(i.titulo || '')));
  if (k < 0) return itens;
  const novo = itens.slice();
  // (1.7.8) o folheto numera a Homilia ("10. Homilia"), mas sem texto ela não vira item: fica com o número que falta entre
  // o Evangelho e a parte numerada seguinte
  const antes = +itens[k].numFolheto, depois = +(itens.slice(k + 1).find(i => i.numFolheto)?.numFolheto || 0);
  novo.splice(k + 1, 0, { tipo: 'homilia', titulo: 'Homilia', texto: '', usarCapa: true, mostrarRef: true, ...(antes && depois === antes + 2 ? { numFolheto: String(antes + 1) } : {}) });
  return novo;
}

const TEXTO_OUTRAS_INTENCOES = 'Outras intenções da comunidade…';

// (1.9.12) 🕯 Intenções lançadas na Secretaria (só se a paróquia ligou a chave lá: Ajustes → Intenções no MiguelAngelus).
// Chegam pela nuvem (pasta "intencoes/", registro secn-<chave da celebração>) só com o tipo e o texto de cada intenção.
// Cada tipo vira um bloco: o título ("Pelos falecidos") e uma intenção por linha; linha em branco entre os tipos = outro slide.
async function trazerIntencoesSecretaria(it) {
  const chave = S.roteiro?.celebracao;
  if (!chave) return toast('Este roteiro não está ligado a uma celebração da Agenda: não dá para saber de qual Missa trazer.');
  const reg = await DB.obter('config', 'secn-' + String(chave).replace(/[^\w-]+/g, '_'));
  const grupos = reg?.item?.grupos || [];
  if (!grupos.length) return toast('🕯 A Secretaria ainda não lançou intenções para esta Missa (ou elas ainda não chegaram pela nuvem).');
  const texto = grupos.map(g => [g.titulo, ...g.nomes].join('\n')).join('\n\n');
  if ((it.texto || '').trim() && it.texto.trim() !== texto && !confirm('Trocar o texto deste item pelas intenções da Secretaria?')) return;
  it.texto = texto;
  const n = grupos.reduce((s, g) => s + g.nomes.length, 0);
  if (S.atual?.rIdx >= 0) { salvarRoteiro(); renderRoteiroLista(); }
  renderCabecalho(); atualizarSlides();
  toast(`🕯 ${n} intenç${n > 1 ? 'ões' : 'ão'} da Secretaria.`);
}

function gerarSlidesBase(item) {
  switch (item.tipo) {
    case 'canto': {
      if (kyrieJaDito(item)) return [];
      const c = S.cantos.find(c => c.id === item.cantoId);
      const fala = t => dividir(t || '').map(x => ({ texto: x, rodape: item.momento || '' }));
      // Ato Penitencial cantado: o convite e a absolvição do padre continuam em volta do canto
      // (MAT-0022) cantado como 3ª fórmula sem a absolvição no texto: ela entra no fim, como nas três fórmulas
      const depois = (item.textoDepois || '').trim() || (item.terceira && ehAtoPenitencialCantado(item) ? Ordinario.original('ato-penitencial')?.slides.at(-1) || '' : '');
      // (MAT-0025, Luciano) Aclamação com canto e versículo do dia: Aleluia cantado → versículo → Aleluia
      // (o refrão do canto; sem refrão marcado, o 1º bloco da letra). Desmarcando "no meio do canto", fica o canto inteiro.
      const verso = c && ehAclamacao(item) && item.versoNoCanto !== false ? (item.textoRezado || '').trim() : '';
      if (verso) {
        const aleluia = (c.refrao || '').trim() ? [{ texto: c.refrao.trim(), rodape: c.titulo, refrao: true }]
          : dividir(c.letra).slice(0, 1).map(t => ({ texto: t, rodape: c.titulo }));
        return [...fala(item.textoAntes), ...aleluia, ...dividir(verso).map(t => ({ texto: t, rodape: item.momento })),
          ...aleluia.map(s => ({ ...s })), ...fala(depois)];
      }
      if (c) return [...fala(item.textoAntes), ...comRefrao(c.refrao, c.letra, c.titulo, c.comecaPor === 'estrofe'), ...fala(depois)];
      // sem canto escolhido: o texto rezado do folheto (ex.: Santo tirado da Oração Eucarística);
      // a aclamação do folheto tem refrão ("Aleluia…") antes e depois do versículo
      if (item.refraoRezado) return comRefrao(item.refraoRezado, item.textoRezado, item.momento || '');
      const o = item.oracaoId && oracaoDe(item);          // Sequência/Ladainha rezada: o texto atual da oração
      if (o) return dividir(o.texto || '').map(x => ({ texto: x, rodape: o.titulo }));
      return fala(item.textoRezado);
    }
    case 'texto': {
      // (1.7.7, Thiago) Intenções da Missa: uma por linha, cada uma na sua linha do slide
      if (item.intencoes) return dividir(item.texto).map(t => ({ texto: t, rodape: item.titulo || '', semCorrido: true }));
      let ts = dividir(item.texto);           // falas: prévia do editor das partes fixas (continua o negrito do povo)
      if (item.mf && ehTextoDeOE(item)) ts = trocarMisterioFe(ts, item.mf);   // (1.9.20) Oração Eucarística vinda do folheto
      if (ehTextoDeCreio(item) && creioDoTexto(item) && Ordinario.parte(creioDoTexto(item)))      // (1.9.20) o outro Creio no lugar do texto do folheto (1.9.33: ou o padrão)
        return continuarFalas(gestoDoCreio(Ordinario.parte(creioDoTexto(item)).slides, creioDoTexto(item), item, S.roteiro)).map(t => ({ texto: t, rodape: item.titulo || '' }));
      return (item.falas ? continuarFalas(ts) : ts).map(t => ({ texto: t, rodape: item.titulo || '' }));
    }
    case 'avisos':
      return slidesAvisos(item);          // avisosparoquiais.js
    case 'evento':
      return slidesEvento(item);          // (1.9) eventos.js: cartaz + QR
    case 'eventos':
      return slidesShowEventos(item);     // (1.9) eventos.js: os eventos marcados, um slide cada, passando sozinhos
    case 'campanhas':
      return slidesCampanhas(item);       // (1.9.6) campanhas.js: arte + andamento + QR do Pix, passando sozinhos
    case 'imagem': {
      // Slide híbrido: a mesma imagem em todos os slides do item; linha em branco separa os textos
      // (MAT-0033) abertura sem imagem (Missa da semana): o dia e a data em linhas próprias, como foram escritos
      if (!item.imagem) return dividir(item.texto).map(t => ({ texto: t, rodape: item.titulo || '', ...(item.abertura ? { linhas: true } : {}) }));
      const base = { img: item.imagem, layout: item.layout || 'esquerda', escurecer: +(item.escurecer ?? 45), rodape: item.titulo || '' };
      const textos = item.layout === 'so' ? [] : dividir(item.texto);
      return textos.length ? textos.map(t => ({ ...base, texto: t })) : [{ ...base, texto: '' }];
    }
    case 'homilia': {
      // slide calmo para ficar no ar durante toda a homilia: "Homilia" + Evangelho do dia (+ ilustração da capa do folheto)
      const rot = S.roteiro?.itens.includes(item) ? S.roteiro.itens : [];
      const capa = rot.find(i => i.tipo === 'imagem' && i.abertura && i.imagem);
      const linhas = [item.titulo || 'Homilia'];
      if (item.mostrarRef !== false) linhas.push(...refsLeituras(rot));
      if ((item.texto || '').trim()) linhas.push(item.texto.trim());
      const base = { texto: linhas.join('\n'), rodape: '' };
      return item.usarCapa !== false && capa ? [{ ...base, img: capa.imagem, layout: item.layout || 'esquerda', escurecer: 55 }] : [base];
    }
    case 'midia': {
      const ap = apresDe(item);          // vídeo/áudio não têm slides (usam o player)
      return ap ? slidesDaApresentacao(ap) : [];
    }
    case 'ordinario': {
      if (kyrieJaDito(item)) return [];
      const p = Ordinario.parte(item.parte, formulaDoItem(item));
      return p ? continuarFalas(gestoDoCreio(p.slides, item.parte, item, S.roteiro)).map(t => ({ texto: t, rodape: p.titulo })) : [];
    }
    case 'oracao': {
      const o = oracaoDe(item);
      return o ? dividir(o.texto).map(t => ({ texto: t, rodape: o.titulo })) : [];
    }
    case 'terco': return slidesTerco(item);          // terco.js
    case 'angelus': return slidesAngelus(item);
    case 'momento': return [];                       // o slide vem de slideDaSecao (o nome, como o das partes)
    case 'preces': {
      // Oração dos Fiéis: a resposta do povo entra no fim do convite e de cada prece (como o refrão no salmo)
      const rodape = item.titulo || 'Oração dos Fiéis';
      const resp = (item.resposta || '').trim().replace(/^—\s*/, '');
      // como no folheto: número da prece em vermelho e "T." (povo) em vermelho na resposta
      const comResposta = t => resp ? `${t}\nT. ${resp}` : t;
      const out = [], preces = dividir(item.texto);
      // (1.7.7) folheto que trazia a 1ª prece também no fim do convite (Finados 2026): no convite ela não repete
      const semNumero = p => normEd(p.replace(/^\s*\d+\s*[.)–-]\s*/, ''));
      const convite = dividir(item.convite).filter(b => !preces.some(p => semNumero(p) === semNumero(b))).join('\n\n');
      if (convite) out.push({ texto: comResposta(convite), rodape });
      preces.forEach((p, i) => out.push({ texto: comResposta(`${i + 1}. ${p.replace(/^\s*\d+\s*[.)–-]\s*/, '')}`), rodape, numerado: true }));
      // (1.7.7, Thiago) "Outras intenções", com a resposta, antes da conclusão do padre (dá para desligar no item)
      if (item.outrasIntencoes !== false && preces.length && !preces.some(p => /outras inten/i.test(p)))
        out.push({ texto: comResposta(TEXTO_OUTRAS_INTENCOES), rodape });
      for (const c of dividir(item.conclusao)) out.push({ texto: c, rodape });
      return out;
    }
    case 'prefacio':
    case 'eucaristica': {
      const id = item.tipo === 'prefacio' ? item.prefId : item.oeId;
      const t = Euc.dados.textos[id]?.texto;
      const blocos = t ? dividir(t) : [];
      return (item.tipo === 'eucaristica' ? trocarMisterioFe(blocos, item.mf) : blocos).map(x => ({ texto: x, rodape: nomeEuc(id) }));
    }
    case 'salmo': {
      const rodape = [item.titulo, item.ref].filter(Boolean).join(' — ');
      if (item.rotulo === 'Canto') return comRefrao(item.refrao, item.texto, rodape);   // aclamação e cantos do folheto
      // Salmo responsorial, como no folheto: "T." no refrão e o número de cada estrofe em vermelho.
      // Texto corrido (padrão): os versos de cada estrofe viram um parágrafo só — no telão, verso que não cabe numa
      // linha quebrava duas vezes ("…sua cerca," sozinho); a divisão em slides continua no fim das frases/vírgulas.
      const corrido = S.config.salmoCorrido !== false;
      const juntar = t => corrido ? t.split('\n').map(l => l.trim()).filter(Boolean).join(' ') : t;
      const r = juntar((item.refrao || '').trim()).replace(/^(T\.|R\.|—)\s*/, '');
      const R = r ? { texto: 'T. ' + r, rodape, refrao: true } : null;
      // (1.9.24, MAT-0002 do Luciano) o salmista propõe o refrão e a assembleia repete; e, se a paróquia quiser, o refrão
      // mais uma vez no fim, como conclusão. As duas opções nascem desligadas (Ajustes › Tamanho dos slides).
      const out = R && S.config.salmoSalmista ? [{ texto: 'S. ' + r, rodape, salmista: true }] : [];   // (1.9.27, MAT-0012) sem refrao: o S. não é o povo
      if (R) out.push({ ...R });
      dividir(item.texto).forEach((e, i) => {
        out.push({ texto: `${i + 1}. ${juntar(e).replace(/^\s*\d+\s*[.)–-]\s*/, '')}`, rodape, numerado: true });
        if (R) out.push({ ...R });
      });
      if (R && S.config.salmoRefraoFim && out.length > 1) out.push({ ...R });
      return out;
    }
    case 'biblia':
    case 'leitura': {
      if (!S.biblia || !item.ref) return [];
      const r = Biblia.resolver(S.biblia, item.ref);
      if (r.erro) return [];
      const slides = versosEmSlides(r);
      if (item.tipo === 'leitura') {
        slides.unshift({ texto: `${item.titulo || 'Leitura'}\n${r.tituloLongo}`, rodape: '' });
        slides.push(item.evangelho
          ? { texto: 'Palavra da Salvação.\n— Glória a vós, Senhor.', rodape: '' }
          : { texto: 'Palavra do Senhor.\n— Graças a Deus.', rodape: '' });
      }
      return slides;
    }
  }
  return [];
}

function abrirItem(item, rIdx = -1, idx = -1) {
  if (S.modoCards) mostrarCards(false);     // saindo da tela de cards dos roteiros
  if (S.modoEuc) mostrarEucaristia(false);  // saindo do catálogo de orações eucarísticas
  if (item !== S.atual?.item) { Apres.editando = false; Apres.sel = -1; }   // abriu outro item (ou pelo roteiro): clique volta a projetar
  S.atual = { item, slides: gerarSlides(item), idx, rIdx };
  if (rIdx >= 0) S.ultimoDoRoteiro = item;      // o que vier da aba Orações/Cantos entra depois dele (adicionarAoRoteiro)
  renderCabecalho();
  renderSlides();
  renderRoteiroLista();
}

function atualizarSlides() {
  if (!S.atual) return;
  S.atual.slides = gerarSlides(S.atual.item);
  if (S.atual.idx >= S.atual.slides.length) S.atual.idx = -1;
  renderSlides();
}

function projetar(i) {
  const a = S.atual;
  if (!a || i < 0 || i >= a.slides.length) return;
  a.idx = i;
  // (1.8.0, Lucas) telão congelado: o operador navega e edita à vontade; o slide escolhido fica preparado e
  // só vai para o telão ao descongelar
  if (S.congelado) { S.congelado.preparado = { item: a.item, idx: i }; renderSlides(); renderRoteiroLista(); return renderControles(); }
  S.live = { slide: a.slides[i], preto: false, item: a.item, idx: i };
  // (1.9.23) slide marcado com M: o Mudo liga antes de o slide ir (para não aparecer nem um instante); no próximo slide
  // sem marca desliga, mas só se foi a marca que ligou (o Mudo ligado à mão continua com o operador)
  const mudoSo = !!S.live.slide.mudoAuto;
  if (mudoSo && !S.mudo) mudoAutomatico(true);
  enviar({ tipo: 'slide', slide: S.live.slide });
  if (!mudoSo && S.mudo && S.mudoPelaMarca) mudoAutomatico(false);
  if (a.rIdx >= 0 && typeof pixAutomatico === 'function') pixAutomatico(a.item);     // 💠 sozinho no ofertório (pix.js)
  if (Minis.size) atualizarMinis();       // a miniatura dos Ajustes mostra o slide no ar
  enviar({ tipo: 'preto', on: false });
  renderSlides();
  renderRoteiroLista();
  renderControles();
  if (typeof aoProjetarShow === 'function') aoProjetarShow();     // (1.9) "Apresentar eventos" passa sozinho (eventos.js)
}

// (1.7.0) Editando o texto de um item: a prévia da direita mostra, enquanto se digita, o slide onde está o cursor — só
// a prévia; o telão continua com o que está no ar. Ao sair da caixa de texto, a prévia volta a espelhar o telão.
const normEd = s => tirarMarcas(String(s || '')).replace(/^\s*(—|R\.|[PTLCD]\.)\s*/gm, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();
function slideDoCursor(campo, slides = S.atual.slides) {
  const v = campo.value, pos = campo.selectionStart ?? v.length;
  const textos = slides.map(s => ' ' + normEd(s.texto) + ' '), rods = slides.map(s => ' ' + normEd(s.rodape) + ' ');
  if (campo.tagName === 'INPUT') { const t = normEd(v); const k = t ? rods.findIndex(r => r.includes(' ' + t + ' ')) : -1; return k >= 0 ? k : textos.findIndex(x => t && x.includes(t)); }
  // as palavras antes do cursor (na mesma linha, ou as do fim da linha de cima) — e quantas vezes o trecho já
  // apareceu antes no campo (refrão repetido, mesma resposta…)
  const ini = v.lastIndexOf('\n', pos - 1) + 1, fim = (v.indexOf('\n', pos) + 1 || v.length + 1) - 1;
  const linha = normEd(v.slice(ini, fim));
  if (!linha) { const resto = normEd(v.slice(pos)); return resto ? slideComTrecho(textos, resto.split(' ').slice(0, 4).join(' '), 0) : -1; }
  const antes = normEd(v.slice(ini, pos)).split(' ').filter(Boolean), depois = normEd(v.slice(pos, fim)).split(' ').filter(Boolean);
  // cursor no meio da palavra ("Par|a"): a palavra inteira, senão "par" acha "para" em outra estrofe
  if (/[\p{L}\p{N}]/u.test(v[pos - 1] || '') && /[\p{L}\p{N}]/u.test(v[pos] || '') && antes.length && depois.length) antes.push(antes.pop() + depois.shift());
  for (const n of [6, 4, 3, 2, 1]) {
    const trecho = [...antes.slice(-Math.ceil(n / 2)), ...depois.slice(0, Math.floor(n / 2))].join(' ') || depois.slice(0, n).join(' ');
    if (!trecho) continue;
    const vezes = (' ' + normEd(v.slice(0, ini)) + ' ').split(' ' + linha + ' ').length - 1;
    const k = slideComTrecho(textos, trecho, vezes);
    if (k >= 0) return k;
  }
  return -1;
}
function slideComTrecho(textos, trecho, vezes) {
  // palavras inteiras primeiro; pedaço de palavra só se não achar (a última palavra pode estar sendo digitada)
  let achados = textos.map((x, k) => x.includes(' ' + trecho + ' ') ? k : -1).filter(k => k >= 0);
  if (!achados.length) achados = textos.map((x, k) => x.includes(' ' + trecho) ? k : -1).filter(k => k >= 0);
  return achados.length ? achados[Math.min(vezes, achados.length - 1)] : -1;
}
function mostrarEdicao(campo) {
  const a = S.atual, pv = $('#preview').contentWindow;
  if (!a || !pv || !a.slides.length || ehPlayer(a.item) || ehCamera(a.item)) return fimEdicao();
  let k = Edicao.doBotao ?? slideDoCursor(campo);     // ✎ no slide: aquele slide (o cursor fica no começo dele)
  Edicao.doBotao = undefined;
  if (k < 0) k = Edicao.i >= 0 && Edicao.i < a.slides.length ? Edicao.i : Math.max(0, a.slides.findIndex(s => !s.secao));
  const nova = Edicao.i < 0;
  Edicao.i = k;
  if (nova) { enviar({ tipo: 'preto', on: false }, [pv]); enviar({ tipo: 'mudo', on: false }, [pv]); }
  enviar({ tipo: 'slide', slide: a.slides[k], direto: true }, [pv]);     // sem a transição: muda a cada letra
  $('.rotulo-vivo').classList.add('editando');
  $('#rotuloVivo').textContent = `EDITANDO — slide ${k + 1} de ${a.slides.length} (o telão não muda)`;
  for (const s of document.querySelectorAll('#slides .slide.em-edicao')) s.classList.remove('em-edicao');
  const c = document.querySelector(`#slides .slide[data-i="${k}"]`);
  if (c) { c.classList.add('em-edicao'); c.scrollIntoView({ block: 'nearest' }); }
}
function fimEdicao() {
  if (Edicao.i < 0) return corrigirNoAr();
  Edicao.i = -1;
  $('.rotulo-vivo').classList.remove('editando');
  for (const s of document.querySelectorAll('#slides .slide.em-edicao')) s.classList.remove('em-edicao');
  corrigirNoAr();
  const pv = $('#preview').contentWindow;
  if (pv) enviarEstado(pv);
  renderControles();      // devolve o rótulo "AO VIVO"
}
// (1.7.7, Thiago) Editou o item que está no ar: ao sair da caixa de texto, o telão recebe a correção na hora, sem apagar
// (sem a transição). O slide novo é o mais parecido com o que estava no ar (a correção pode mudar onde os slides quebram);
// se nenhum se parece (o trecho foi apagado ou reescrito), o telão fica como está.
const palavrasDe = t => new Set(normEd(t).split(' ').filter(w => w.length > 2));
function corrigirNoAr() {
  const a = S.atual;
  if (S.congelado) return;                // congelado: a correção vai ao descongelar
  if (!a || S.live.item !== a.item || S.live.idx < 0 || S.live.preto || !S.live.slide) return;
  if (a.slides.some(s => JSON.stringify(s) === JSON.stringify(S.live.slide))) return;     // o slide no ar não mudou
  const velho = palavrasDe(S.live.slide.texto);
  let melhor = -1, nota = 0;
  a.slides.forEach((s, i) => {
    if (s.secao) return;
    const novo = palavrasDe(s.texto);
    let comuns = 0; for (const w of novo) if (velho.has(w)) comuns++;
    const n = comuns / Math.max(1, velho.size, novo.size);
    if (n > nota || (n === nota && Math.abs(i - S.live.idx) < Math.abs(melhor - S.live.idx))) { nota = n; melhor = i; }
  });
  if (melhor < 0 || nota < 0.5) return;
  S.live = { ...S.live, slide: a.slides[melhor], idx: melhor };
  a.idx = melhor;
  enviar({ tipo: 'slide', slide: S.live.slide, direto: true });
  if (Minis.size) atualizarMinis();
  renderSlides();
}

// (1.7.7, ideias do Thiago) ✎ e ✕ no canto de cada slide do roteiro. O trecho do texto do item que fez o slide é achado
// pelas letras e números, sem espaços, acentos e marcas — assim o número da prece, a resposta repetida, o "ão" separado
// e a quebra em vários slides não atrapalham.
function letrasCom(v) {
  const limpo = String(v || '').replace(/<[^>]*>/g, m => ' '.repeat(m.length));
  let s = ''; const pos = [];
  for (let i = 0; i < limpo.length; i++) {
    const c = semAcento(limpo[i]);
    if (/^[a-z0-9]$/.test(c)) { s += c; pos.push(i); }
  }
  return { s, pos };
}
function trechoDoSlide(valor, slide) {
  const R = letrasCom(valor), S1 = letrasCom(slide.texto || '').s;
  if (!S1 || !R.s) return null;
  for (const alvo of [S1, S1.replace(/^\d+/, '')]) {
    if (alvo.length < 3) continue;
    let ini = R.s.indexOf(alvo), fim = ini + alvo.length;
    if (ini < 0) {
      // o começo do slide; o fim: as últimas letras dele (ou o fim do bloco, se o slide tem algo que não está no texto)
      ini = R.s.indexOf(alvo.slice(0, 40));
      if (ini < 0) continue;
      const cauda = alvo.slice(-25), f = R.s.indexOf(cauda, ini);
      fim = f >= 0 && f - ini < alvo.length + 40 ? f + cauda.length : -1;
    }
    let a = R.pos[ini], b;
    if (fim > 0) b = R.pos[fim - 1] + 1;
    else { const k = valor.slice(a).search(/\n\s*\n/); b = k < 0 ? valor.length : a + k; }
    // o "P." / "T." / "1." do começo da linha e a pontuação em volta (aspas, colchete, ponto final) vão junto; um parágrafo
    // longo que o automático partiu em vários slides fica com o pedaço do slide
    const v = valor.replace(/<[^>]*>/g, m => ' '.repeat(m.length));     // as marcas (<b>…) não contam
    const iniLinha = v.lastIndexOf('\n', a - 1) + 1, fimLinha = (n => n < 0 ? v.length : n)(v.indexOf('\n', b));
    if (/^\s*(?:[PTLCD]\.|R\.|—|\d+\.)?\s*[“"‘'(\[«]*$/.test(v.slice(iniLinha, a))) a = iniLinha;
    else while (a > iniLinha && /[“"‘'(\[«]/.test(v[a - 1])) a--;
    if (/^[^\p{L}\p{N}]*$/u.test(v.slice(b, fimLinha))) b = fimLinha;
    else { b += v.slice(b).match(/^[^\p{L}\p{N}\s]*/u)[0].length; if (v[b] === ' ') b++; }
    return { ini: a, fim: b };
  }
  return null;
}
// as caixas de texto do item aberto, na ordem (convite, preces, conclusão…)
const caixasDoItem = () => [...document.querySelectorAll('#itemCab textarea[data-campo]')];
function editarSlide(i) {
  const a = S.atual, s = a?.slides[i];
  if (!s) return;
  for (const ta of caixasDoItem()) {
    const t = trechoDoSlide(ta.value, s);
    if (!t) continue;
    Edicao.doBotao = i;
    const d = ta.closest('details');
    if (d && !d.open) { d.open = true; RezadoAberto = a.item.id; }
    ta.focus();
    ta.setSelectionRange(t.ini, t.fim);
    ta.scrollTop = Math.max(0, ta.scrollHeight * t.ini / Math.max(1, ta.value.length) - ta.clientHeight / 3);
    ta.dispatchEvent(new KeyboardEvent('keyup', { key: 'End' }));     // a prévia mostra este slide
    return;
  }
  // texto que fica fora do roteiro (letra do canto, oração, parte fixa…): o editor dele
  const cmd = document.querySelector('#itemCab [data-cmd=editarCanto], #itemCab [data-cmd=editarOracao], #itemCab [data-cmd=editarOrdinario], #itemCab [data-cmd=editarEuc]');
  if (cmd) return cmd.click();
  toast('O texto deste slide não se edita por aqui.');
}
function excluirSlide(i) {
  const a = S.atual, s = a?.slides[i];
  if (!s || a.rIdx < 0) return;
  const it = a.item;
  if (it.tipo === 'preces' && (s.texto || '').includes(TEXTO_OUTRAS_INTENCOES)) return toast('Para tirar este slide, desmarque "Outras intenções" no alto do item.');
  if ((s.refrao || s.salmista) && it.tipo !== 'canto') return toast('O refrão se repete depois de cada estrofe: para mudar, edite o campo do refrão.');
  for (const ta of caixasDoItem()) {
    const campo = ta.dataset.campo, valor = String(it[campo] || '');
    const t = trechoDoSlide(valor, s);
    if (!t) continue;
    const trecho = tirarMarcas(valor.slice(t.ini, t.fim).trim());
    if (!confirm(`Excluir este slide do roteiro?\n\n${trecho.length > 300 ? trecho.slice(0, 300) + '…' : trecho}\n\n(Editar → Desfazer, ou Ctrl+Z, traz de volta.)`)) return;
    const antes = a.slides.length;
    it[campo] = (valor.slice(0, t.ini) + valor.slice(t.fim)).replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, '\n\n').trim();
    // A+ / A− guardados pela posição: os dos slides de depois acompanham
    a.slides = gerarSlides(it);
    const menos = antes - a.slides.length;
    if (menos > 0 && it.tamSlides) {
      const tam = {};
      for (const [k, v] of Object.entries(it.tamSlides)) if (+k < i) tam[k] = v; else if (+k >= i + menos) tam[+k - menos] = v;
      it.tamSlides = tam;
    }
    salvarRoteiro();
    atualizarSlides();
    renderCabecalho();
    renderRoteiroLista();
    return toast('Slide excluído. Ctrl+Z traz de volta.');
  }
  if (it.tipo === 'canto') return toast('A letra do canto é a mesma em todos os roteiros: para tirar uma estrofe, use ✎ (edita o canto).');
  toast('Este slide vem de um texto fora do roteiro (oração, parte fixa…): use ✎ para editar.');
}
function ligarEdicaoNaPrevia() {
  const cab = $('#itemCab');
  const campoTexto = el => el instanceof Element && el.matches('#itemCab textarea[data-campo], #itemCab input[data-campo]:not([type=checkbox]):not([type=range])');
  let pend = 0;
  const atualizar = () => { clearTimeout(pend); pend = setTimeout(() => { if (campoTexto(document.activeElement)) mostrarEdicao(document.activeElement); }, 30); };
  cab.addEventListener('focusin', e => { if (campoTexto(e.target)) atualizar(); });
  // depois do 'input' do cabeçalho (que já refaz os slides)
  cab.addEventListener('input', e => { if (campoTexto(e.target)) setTimeout(atualizar); });
  cab.addEventListener('keyup', e => { if (campoTexto(e.target) && /Arrow|Home|End|Page/.test(e.key)) atualizar(); });
  cab.addEventListener('click', e => { if (campoTexto(e.target)) atualizar(); });
  // sair da caixa (a barrinha de formatação não conta: o foco volta para a caixa)
  cab.addEventListener('focusout', () => setTimeout(() => { if (!campoTexto(document.activeElement) && !document.activeElement?.closest('#barraFormato')) fimEdicao(); }, 150));
}

// (1.7.2) A mesma prévia nas janelas de editar (canto, oração, parte fixa da Missa, texto da Eucaristia): a janela cobre a
// prévia da direita, então uma miniatura do telão aparece no lugar dela, por cima, com o slide onde está o cursor.
// Os slides são montados como no roteiro (gerarSlides), com o texto que está na janela — antes de salvar.
const PreviaDlg = { box: null, slide: null, pend: 0 };
const MONTAR_DLG = {
  dlgCanto: f => {
    const c = { id: '__edicao', titulo: f.titulo.value, refrao: f.refrao.value, letra: f.letra.value, comecaPor: f.comecaPor.value };
    S.cantos.push(c);
    try { return gerarSlides({ tipo: 'canto', cantoId: c.id, momento: f.momento.value }); }
    finally { S.cantos.splice(S.cantos.indexOf(c), 1); }
  },
  dlgOracao: f => gerarSlides({ tipo: 'texto', titulo: f.titulo.value, texto: f.texto.value }),
  dlgOrdinario: () => gerarSlides({ tipo: 'texto', titulo: $('#ordTitulo').textContent, texto: $('#ordTexto').value, falas: true }),
  dlgTextoEuc: f => gerarSlides({ tipo: 'texto', titulo: $('#eucTitulo').textContent, texto: f.texto.value }),
  // versão do terço: o texto da caixa do cursor, como no terço (largo); nas contas menores, o slide da conta
  dlgTercoVersao: (f, c) => c.tagName !== 'TEXTAREA' ? [] : c.name === 'contasMenores' && c.value.trim() ? [slideContaMenor(c.value, 1, 10, f.nome.value || 'Terço')]
    : gerarSlides({ tipo: 'texto', titulo: f.nome.value || 'Terço', texto: c.value }).map(largoTerco),
};
function caixaPreviaDlg() {
  if (PreviaDlg.box) return PreviaDlg.box;
  const b = document.createElement('div');
  b.className = 'previa-dlg'; b.hidden = true;
  b.innerHTML = '<div class="pd-rotulo">● PRÉVIA — <span></span> <small>(o telão não muda)</small></div><iframe src="projecao.html?preview&mini=edicao" title="Prévia do slide em edição" tabindex="-1"></iframe>';
  return PreviaDlg.box = b;
}
function mostrarPreviaDlg(dlg, campo) {
  let slides;
  try { slides = MONTAR_DLG[dlg.id](campo.form, campo); } catch (e) { return; }
  const b = caixaPreviaDlg();
  if (!slides?.length) { b.hidden = true; return; }
  let k = slideDoCursor(campo, slides);
  if (k < 0) k = Math.max(0, slides.findIndex(s => !s.secao));
  PreviaDlg.slide = slides[k];
  // no lugar da prévia da direita (se ela estiver escondida ou a janela for estreita: no canto de cima à direita)
  if (b.parentNode !== dlg) dlg.appendChild(b);       // dentro da janela: fica por cima do fundo escurecido
  const r = $('#preview').getBoundingClientRect(), w = r.width >= 160 ? r.width : 320;
  Object.assign(b.style, { left: (r.width >= 160 ? r.left : innerWidth - w - 12) + 'px', top: (r.width >= 160 ? r.top : 12) + 'px', width: w + 'px' });
  b.querySelector('span').textContent = `slide ${k + 1} de ${slides.length}`;
  b.hidden = false;
  // a miniatura, ao carregar, avisa "olá" e recebe o slide (PreviaDlg.slide); depois disso, manda direto
  const mini = b.querySelector('iframe').contentWindow;
  if (mini && Minis.has(mini)) atualizarMini(mini);
}
function ligarPreviaDlg() {
  for (const id of Object.keys(MONTAR_DLG)) {
    const dlg = $('#' + id);
    if (!dlg) continue;
    const campo = el => el instanceof Element && dlg.contains(el) && el.matches('textarea, input:not([type=checkbox]), select');
    const atualizar = () => { clearTimeout(PreviaDlg.pend); PreviaDlg.pend = setTimeout(() => { if (dlg.open && campo(document.activeElement)) mostrarPreviaDlg(dlg, document.activeElement); }, 120); };
    dlg.addEventListener('focusin', e => { if (campo(e.target)) atualizar(); });
    dlg.addEventListener('input', e => { if (campo(e.target)) atualizar(); });
    dlg.addEventListener('change', e => { if (campo(e.target)) atualizar(); });
    dlg.addEventListener('click', e => { if (campo(e.target)) atualizar(); });
    dlg.addEventListener('keyup', e => { if (campo(e.target) && /Arrow|Home|End|Page/.test(e.key)) atualizar(); });
    dlg.addEventListener('close', () => { if (PreviaDlg.box) PreviaDlg.box.hidden = true; PreviaDlg.slide = null; });
  }
}

// Passagem contínua entre as partes do roteiro (ideia do Hermínio): no último slide, Próximo já projeta o 1º slide da
// parte seguinte; no 1º slide, Anterior projeta o último slide da parte anterior. Parte sem slides (vídeo, áudio, câmera)
// só abre, como antes, para dar o play.
function proximo() {
  const a = S.atual;
  if (!a) return;
  if (a.idx < a.slides.length - 1) return projetar(a.idx + 1);
  if (a.rIdx >= 0 && a.rIdx < S.roteiro.itens.length - 1) {
    let i = a.rIdx + 1;
    while (i < S.roteiro.itens.length - 1 && kyrieJaDito(S.roteiro.itens[i])) i++;    // (1.9.23) Kyrie já dito na 3ª fórmula
    abrirItem(S.roteiro.itens[i], i);
    if (S.atual.slides.length) projetar(0);
  }
}

function anterior() {
  const a = S.atual;
  if (!a) return;
  if (a.idx > 0) return projetar(a.idx - 1);
  if (a.rIdx > 0) {
    let i = a.rIdx - 1;
    while (i > 0 && kyrieJaDito(S.roteiro.itens[i])) i--;
    abrirItem(S.roteiro.itens[i], i);
    if (S.atual.slides.length) projetar(S.atual.slides.length - 1);
  }
}

// A+ / A− num slide do roteiro (passa o mouse no slide): 10% por clique, de −6 a +6 passos
function mudarTamanhoSlide(i, passo) {
  const a = S.atual;
  if (!a || a.rIdx < 0) return;
  const it = a.item, tam = { ...(it.tamSlides || {}) };
  const v = Math.max(-6, Math.min(6, (tam[i] || 0) + passo));
  if (v) tam[i] = v; else delete tam[i];
  it.tamSlides = tam;
  salvarRoteiro();
  atualizarSlides();
  if (S.live.item === it && S.live.idx === i) projetar(i);     // no ar: o telão muda na hora
}

function alternarPreto() {
  S.live.preto = !S.live.preto;
  enviar({ tipo: 'preto', on: S.live.preto });
  renderControles();
}

// (1.8.0, Lucas) ❄ Congelar: o que está no telão fica parado enquanto o operador mexe em outros slides e itens.
// Ao descongelar, vai para o telão o slide que ele deixou escolhido (clicado ou com as setas); se não escolheu nenhum,
// o telão recebe só as correções feitas no texto que estava no ar.
function alternarCongelar() {
  if (!S.congelado) {
    S.congelado = { preparado: null };
    toast('❄ Telão congelado. Pode navegar e editar; C (ou o botão) solta.');
  } else {
    const p = S.congelado.preparado;
    S.congelado = null;
    if (p && S.atual?.item === p.item && p.idx < S.atual.slides.length) projetar(p.idx);
    else corrigirNoAr();
    toast('Telão descongelado.');
  }
  renderSlides(); renderRoteiroLista(); renderControles();
}
const avisoCongelado = () => { toast('❄ O telão está congelado. Aperte C (ou o botão Congelar) para soltar.'); return true; };

function limpar() {
  if (S.congelado) return avisoCongelado();
  S.live = { slide: null, preto: false, item: null, idx: -1 };
  enviar({ tipo: 'slide', slide: null });
  enviar({ tipo: 'preto', on: false });
  renderSlides();
  renderRoteiroLista();
  renderControles();
}

// Tamanho da tela do operador (zoom do programa inteiro; o telão não muda). Guardado neste computador.
// (1.9.18) de 50 % a 200 % e também com Ctrl + rodinha do mouse, para os painéis caberem em telas pequenas.
const PASSOS_ZOOM = [0.5, 0.6, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.4, 1.5, 1.75, 2];
function aplicarZoomApp() {
  const f = PASSOS_ZOOM.includes(+S.config.zoomApp) ? +S.config.zoomApp : 1;
  if (NO_APP) window.chrome.webview.postMessage({ tipo: 'zoom', fator: f });
  else document.documentElement.style.zoom = f;              // no navegador (testes): o mesmo efeito
  const v = $('#zoomAppValor'); if (v) v.textContent = Math.round(f * 100) + '%';
}
function mudarZoomApp(passo) {
  const atual = PASSOS_ZOOM.indexOf(PASSOS_ZOOM.includes(+S.config.zoomApp) ? +S.config.zoomApp : 1);
  const i = passo === 0 ? PASSOS_ZOOM.indexOf(1) : Math.max(0, Math.min(PASSOS_ZOOM.length - 1, atual + passo));
  S.config.zoomApp = PASSOS_ZOOM[i]; salvarConfig();
  aplicarZoomApp();
  toast(`Tamanho da tela: ${Math.round(PASSOS_ZOOM[i] * 100)}%`);
}
function ligarZoomApp() {
  aplicarZoomApp();
  document.addEventListener('click', e => { const b = e.target.closest('[data-zoomapp]'); if (b) mudarZoomApp(+b.dataset.zoomapp); });
  let ultimaRoda = 0;   // touchpad manda muitos eventos seguidos: um passo a cada 120 ms
  addEventListener('wheel', e => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const agora = Date.now(); if (agora - ultimaRoda < 120 || !e.deltaY) return;
    ultimaRoda = agora; mudarZoomApp(e.deltaY < 0 ? 1 : -1);
  }, { passive: false });
  addEventListener('keydown', e => {
    if (!e.ctrlKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') { e.preventDefault(); mudarZoomApp(1); }
    else if (e.key === '-') { e.preventDefault(); mudarZoomApp(-1); }
    else if (e.key === '0') { e.preventDefault(); mudarZoomApp(0); }
  });
}

// Divisória entre o centro e a coluna da direita (ao vivo + roteiro): arrastar alarga/estreita; dois cliques volta ao
// padrão. A largura fica guardada neste computador (cada um tem um monitor).
function ligarDivisoria() {
  const div = $('#divisorDireita'), layout = $('.layout');
  const aplicar = px => {
    if (!px) return layout.style.removeProperty('--dir-usuario');
    const max = Math.max(320, Math.min(900, innerWidth * .55));
    layout.style.setProperty('--dir-usuario', Math.round(Math.min(max, Math.max(280, px))) + 'px');
  };
  aplicar(+S.config.larguraDireita || 0);
  div.addEventListener('pointerdown', e => {
    e.preventDefault();
    div.setPointerCapture(e.pointerId); div.classList.add('arrastando');
    const mover = ev => aplicar(innerWidth - ev.clientX);
    const soltar = () => {
      div.classList.remove('arrastando');
      div.removeEventListener('pointermove', mover); div.removeEventListener('pointerup', soltar);
      S.config.larguraDireita = parseInt(layout.style.getPropertyValue('--dir-usuario')) || 0; salvarConfig();
    };
    div.addEventListener('pointermove', mover); div.addEventListener('pointerup', soltar);
  });
  div.addEventListener('dblclick', () => { S.config.larguraDireita = 0; salvarConfig(); aplicar(0); toast('Coluna da direita na largura padrão.'); });

  // Altura da prévia do telão (puxador embaixo dela), em % da altura da janela; também guardada neste computador
  const dh = $('#divisorPrevia'), prev = $('.preview');
  const altura = vh => {
    if (!vh) return layout.style.removeProperty('--previa');
    layout.style.setProperty('--previa', Math.min(45, Math.max(10, vh)).toFixed(1) + 'vh');
  };
  altura(+S.config.alturaPrevia || 0);
  dh.addEventListener('pointerdown', e => {
    e.preventDefault();
    dh.setPointerCapture(e.pointerId); dh.classList.add('arrastando');
    const topo = prev.getBoundingClientRect().top;
    const mover = ev => altura((ev.clientY - topo) / innerHeight * 100);
    const soltar = () => {
      dh.classList.remove('arrastando');
      dh.removeEventListener('pointermove', mover); dh.removeEventListener('pointerup', soltar);
      S.config.alturaPrevia = parseFloat(layout.style.getPropertyValue('--previa')) || 0; salvarConfig();
    };
    dh.addEventListener('pointermove', mover); dh.addEventListener('pointerup', soltar);
  });
  dh.addEventListener('dblclick', () => { S.config.alturaPrevia = 0; salvarConfig(); altura(0); toast('Prévia do telão no tamanho padrão.'); });
}

// Botão "Altar": slide "Todos dirijam seu olhar para o altar" (consagração), com a aparência atual do telão.
// Clicar de novo devolve ao telão o que estava no ar antes.
function alternarAltar() {
  if (S.congelado) return avisoCongelado();
  if (S.live.altar) {
    S.live = S.antesAltar || { slide: null, preto: false, item: null, idx: -1 };
    S.antesAltar = null;
  } else {
    S.antesAltar = { ...S.live };
    const texto = (S.config.textoAltar || CONFIG_PADRAO.textoAltar).trim();
    S.live = { slide: { texto, rodape: '', refrao: true }, preto: false, item: null, idx: -1, altar: true };
  }
  enviar({ tipo: 'slide', slide: S.live.slide });
  enviar({ tipo: 'preto', on: S.live.preto });
  renderSlides();
  renderRoteiroLista();
  renderControles();
}

// Texto do Altar mudou (Ajustes ou perfil) com o Altar no telão: troca na hora
function atualizarAltarNoAr() {
  if (!S.live.altar) return;
  S.live.slide = { ...S.live.slide, texto: (S.config.textoAltar || CONFIG_PADRAO.textoAltar).trim() };
  enviar({ tipo: 'slide', slide: S.live.slide });
  renderControles();
}

function projetarMensagem() {
  const t = $('#msgRapida').value.trim();
  if (!t) return;
  if (S.congelado) return avisoCongelado();
  S.live = { slide: { texto: t, rodape: '' }, preto: false, item: null, idx: -1 };
  enviar({ tipo: 'slide', slide: S.live.slide });
  enviar({ tipo: 'preto', on: false });
  renderSlides();
  renderControles();
}

function tratarTecla(key) {
  // Numa mídia, Espaço pausa/continua (as setas seguem navegando pelo roteiro)
  if (key === ' ' && ehPlayer(S.atual?.item)) { tocarPausar(midiaDe(S.atual.item), S.atual.item); return true; }
  switch (key) {
    case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': proximo(); return true;
    case 'ArrowLeft': case 'ArrowUp': case 'PageUp': anterior(); return true;
    case 'b': case 'B': alternarMudo(); return true;       // a Tela preta virou o 🔇 Mudo (1.6.5): B continua funcionando
    case 'a': case 'A': abrirAviso(); return true;
    case 'l': case 'L': alternarAltar(); return true;
    case 'p': case 'P': alternarPix(); return true;
    case 'm': case 'M': alternarMudo(); return true;
    case 'c': case 'C': alternarCongelar(); return true;
    case 'Escape': limpar(); return true;
  }
  return false;
}

// =====================================================================
// Renderização — centro
// =====================================================================

function htmlCartao(s) {
  if (s.avisos) {
    const fmt = t => marcasEmHtml(esc(t)).replace(/\n/g, ' ');
    return `<b style="color:${s.avisos.corTitulo}">${esc(s.avisos.icone)} ${esc(s.avisos.titulo)}</b>${s.avisos.pag ? ` <small>${s.avisos.pag}</small>` : ''}` +
      (s.avisos.itens.length ? s.avisos.itens.map(t => '<br>• ' + fmt(t)).join('') : '<br><i>(só o título)</i>');
  }
  if (s.versos) return s.versos.map(v => `<sup>${esc(v.n)}</sup>${esc(v.t)}`).join(' ');
  let povo = false;
  let html = esc(s.texto).split('\n').map((l, i) => {
    povo = povoDaLinha(l, povo);
    const m = RX_QUEM.exec(l) || (i === 0 && s.numerado ? /^\s*(\d+)\.\s+/.exec(l) : null) || (s.salmista ? /^\s*(S)\.\s+/.exec(l) : null);   // P./T./L., nº da prece/estrofe ou S. do salmista
    const quem = m ? `<b class="quem">${m[1]}.</b> ` : '';
    if (m) l = l.slice(m[0].length);
    return quem + (povo ? `<b>${l}</b>` : l);
  }).join('<br>');
  html = marcasEmHtml(html)     // negrito/itálico/sublinhado, cor e tamanho (barrinha de formatação)
    .replace(/\(([^()<>]{0,40}\d[^()<>]{0,40})\)/g, (_, r) => '(' + r.replace(/ /g, ' ').replace(/-/g, '‑') + ')');
  return s.refrao ? `<b>${html}</b>` : html;
}

function mensagemVazia(item) {
  switch (item.tipo) {
    case 'canto': return 'Escolha um canto acima (ou crie um novo).';
    case 'leitura': case 'biblia': return S.biblia ? 'Informe a referência acima — ex.: Is 55,1-11.' : 'Importe uma Bíblia na aba "Bíblia" para projetar leituras.';
    case 'salmo': return 'Preencha o refrão e as estrofes acima.';
    case 'texto': return 'Digite o texto acima. Deixe uma linha em branco para separar os slides; Shift+Enter deixa uma linha vazia dentro do mesmo slide.';
    case 'imagem': return 'Escolha uma imagem acima (ou cole com Ctrl+V, ou arraste para a janela) e, se quiser, escreva o texto.';
  }
  if (item.tipo === 'oracao') return 'Escolha uma oração acima (ou crie uma nova).';
  if (item.tipo === 'preces') return 'Escreva a resposta e as preces acima. Linha em branco separa uma prece da outra; a resposta entra sozinha no fim de cada uma.';
  if (item.tipo === 'prefacio' || item.tipo === 'eucaristica')
    return 'O texto ainda não está cadastrado. Clique em ✎ Texto acima para colar do Missal, ou importe um folheto que traga esta oração.';
  return 'Nada para mostrar.';
}

// ---------- (1.9.20) Cards como o telão (pedido do Luciano) ----------
// O operador lê pelo card do painel central; se o card quebra as linhas de outro jeito que o telão, ele perde o ponto
// onde o povo está e passa o slide antes da hora. Um telão invisível (projecao.html?mini=medir), do tamanho do telão de
// verdade e com o mesmo tema, desenha cada slide e devolve o texto com as quebras de linha dele; o card mostra as
// mesmas linhas (sem quebrar outras), com a letra diminuindo até a linha mais comprida caber. Desliga em Ajustes →
// Aparência do app. Só texto: slides com imagem, avisos, seções e a Bíblia em lista continuam como antes.
const CardsTelao = { frame: null, w: null, chave: '', cache: new Map(), pend: new Set(), pedido: 0, timer: 0 };
const cardsComoTelao = () => S.config.cardsTelao !== false;
const cardMedivel = (a, s) => !!s && !!s.texto && !s.img && !s.avisos && !s.secao && a?.item.tipo !== 'biblia';
const chaveCard = s => JSON.stringify([s.texto, s.refrao, s.numerado, s.escala, s.largo, s.secaoTit, s.contas]);
function tamTelao() {
  try { const w = S.projWin; if (w && !w.closed && w.innerWidth > 300 && w.innerHeight > 150) return [w.innerWidth, w.innerHeight]; } catch (_) {}
  return [1920, 1080];
}
function frameMedir() {
  let f = CardsTelao.frame;
  if (!f) {
    f = document.createElement('iframe');
    f.src = 'projecao.html?preview&mini=medir'; f.tabIndex = -1; f.title = ''; f.setAttribute('aria-hidden', 'true');
    Object.assign(f.style, { position: 'fixed', left: '-30000px', top: '0', border: '0', visibility: 'hidden', pointerEvents: 'none' });
    document.body.appendChild(f);
    CardsTelao.frame = f;
  }
  const [W, H] = tamTelao();
  if (f.style.width !== W + 'px' || f.style.height !== H + 'px') { f.style.width = W + 'px'; f.style.height = H + 'px'; CardsTelao.cache.clear(); }
  return f;
}
// o telão invisível recebe o mesmo tema e as mesmas imagens dos cantos do telão; se algo mudou, mede tudo de novo
function atualizarMedir(w) {
  CardsTelao.w = w;
  const cfg = configTelao(), cantos = layoutEfetivo(localDoRoteiro(S.roteiro)), [W, H] = tamTelao();
  const chave = JSON.stringify([cfg, cantos, W, H]);
  if (chave === CardsTelao.chave) return;
  CardsTelao.chave = chave; CardsTelao.cache.clear(); CardsTelao.pend.clear();
  for (const msg of [{ tipo: 'config', config: cfg }, { tipo: 'layout', cantos }])
    try { w.postMessage({ app: 'lumen', ...msg }, '*'); } catch (_) {}
  medirCards();
}
function medirCards() {
  clearTimeout(CardsTelao.timer);
  CardsTelao.timer = setTimeout(() => {
    const a = S.atual;
    if (!cardsComoTelao() || !a?.slides?.length) return;
    frameMedir();
    const w = CardsTelao.w; if (!w) return;          // ainda carregando: o "olá" dele chama de novo
    const [W, H] = tamTelao(); if (!CardsTelao.chave.endsWith(`,${W},${H}]`)) return atualizarMedir(w);
    const falta = [], chaves = [];
    for (const s of a.slides) {
      if (!cardMedivel(a, s)) continue;
      const k = chaveCard(s);
      if (CardsTelao.cache.has(k) || CardsTelao.pend.has(k) || chaves.includes(k)) continue;
      falta.push(s); chaves.push(k);
    }
    if (!falta.length) return;
    chaves.forEach(k => CardsTelao.pend.add(k));
    try { w.postMessage({ app: 'lumen', tipo: 'medir', pedido: ++CardsTelao.pedido, chaves, slides: falta }, '*'); } catch (_) {}
  }, 60);
}
function receberMedidas(m) {
  (m.chaves || []).forEach((k, i) => { CardsTelao.pend.delete(k); if (m.res?.[i]) CardsTelao.cache.set(k, m.res[i]); });
  aplicarCardsTelao();
}
// troca o texto dos cards já desenhados (sem redesenhar a grade) e encolhe a letra até a linha mais comprida caber
function aplicarCardsTelao() {
  const a = S.atual, el = $('#slides');
  if (!a || !el || !cardsComoTelao()) return;
  for (const card of el.querySelectorAll('.slide[data-i]')) {
    const s = a.slides[+card.dataset.i], corpo = card.querySelector(':scope > .corpo');
    if (!corpo || !cardMedivel(a, s)) continue;
    const r = CardsTelao.cache.get(chaveCard(s));
    if (!r) continue;
    if (corpo.dataset.tl !== r.html) { corpo.innerHTML = r.html; corpo.dataset.tl = r.html; corpo.classList.add('tl'); corpo.style.textAlign = r.alinhar || 'center'; }
    encaixarCard(corpo);
  }
}
function corpoCard(a, s) {
  const r = cardsComoTelao() && cardMedivel(a, s) ? CardsTelao.cache.get(chaveCard(s)) : null;
  return r ? `<div class="corpo tl" style="text-align:${r.alinhar || 'center'}">${r.html}</div>` : `<div class="corpo">${htmlCartao(s)}</div>`;
}
function encaixarCard(corpo) {
  corpo.style.fontSize = '';
  const larg = corpo.clientWidth; if (!larg) return;
  const base = parseFloat(getComputedStyle(corpo).fontSize) || 13.5;
  if (corpo.scrollWidth > larg + 1) corpo.style.fontSize = Math.max(8, Math.floor(base * larg / corpo.scrollWidth * 10) / 10) + 'px';
}
if (typeof ResizeObserver === 'function') new ResizeObserver(() => { if (cardsComoTelao()) for (const c of document.querySelectorAll('#slides .corpo.tl')) encaixarCard(c); })
  .observe(document.getElementById('slides') || document.documentElement);

function renderSlides() {
  const el = $('#slides'), a = S.atual;
  // Bíblia: texto corrido (um versículo por linha) em vez de cartões
  el.classList.toggle('leitura', a?.item.tipo === 'biblia');
  renderNavBiblia();
  el.classList.toggle('modo-player', ehPlayer(a?.item) || ehCamera(a?.item));
  if (!ehCamera(a?.item)) pararPrevia();
  if (!a) { el.innerHTML = ''; return; }
  if (ehPlayer(a.item)) { el.innerHTML = htmlPlayer(a.item); atualizarPlayerUI(); return; }
  if (ehCamera(a.item)) { el.innerHTML = htmlCamera(a.item); iniciarPrevia(cameraDe(a.item)); return; }
  const editAp = ehApresentacao(a.item) && Apres.editando;
  if (!a.slides.length) { el.innerHTML = `<p class="vazio">${esc(mensagemVazia(a.item))}</p>`; return; }
  const vivoAqui = S.live.item === a.item;
  // A+ / A− no canto do slide (aparece ao passar o mouse), só nos itens do roteiro
  const botoesTam = (s, i) => a.rIdx < 0 || editAp ? '' : `<span class="tam-slide" title="Tamanho da letra deste slide">
      ${s.escala ? `<span class="tam-n">${s.escala > 0 ? '+' : ''}${s.escala}</span>` : ''}
      <button type="button" data-mudo class="${s.mudoAuto ? 'ligado' : ''}" title="${s.mudoAuto ? 'Tirar a marca: este slide deixa de entrar em Mudo sozinho' : 'Mudo automático: quando este slide for ao ar, o telão fica só com o fundo (ex.: na consagração); no próximo slide sem M volta sozinho. Vale só para este roteiro'}">M</button><button type="button" data-tam="-1" title="Diminuir a letra deste slide">A−</button><button type="button" data-tam="1" title="Aumentar a letra deste slide">A+</button>${s.secao ? '' : `
      <button type="button" data-ed title="Editar o texto deste slide — não projeta: o telão continua com o que está no ar">✎</button><button type="button" data-del class="perigo" title="Excluir este slide do roteiro (Ctrl+Z desfaz)">✕</button>`}</span>`;
  el.innerHTML = a.slides.map((s, i) => `
    <div class="slide ${vivoAqui && S.live.idx === i ? 'vivo' : ''} ${a.idx === i ? 'foco' : ''} ${editAp && Apres.sel === i ? 'editando' : ''} ${s.img ? 'com-img lay-' + s.layout : ''} ${s.secao ? 'secao' : ''} ${s.escala ? 'com-tam' : ''} ${s.mudoAuto && a.rIdx >= 0 ? 'com-mudo' : ''}" data-i="${i}">
      <span class="num">${i + 1}</span>${s.mudoAuto && a.rIdx >= 0 ? '<span class="mudo-auto" title="Entra em Mudo sozinho: o telão fica só com o fundo">🔇 Mudo</span>' : ''}${botoesTam(s, i)}
      ${s.img ? `<div class="mini"><img src="${s.img}" alt="">${s.texto ? `<div class="corpo">${htmlCartao(s)}</div>` : ''}</div>` : corpoCard(a, s)}
      ${s.rodape ? `<div class="rod">${esc(s.rodape)}</div>` : ''}
    </div>`).join('')
    // (1.8.9) canto: depois do último slide, um cartão para recomeçar a música (projeta o 1º slide)
    + (a.item.tipo === 'canto' && a.slides.length > 1
      ? `<button type="button" class="slide-recomecar" data-recomecar title="Projeta de novo o começo da letra deste canto">↺ Recomeçar<small>volta ao começo da música</small></button>` : '');
  const f = el.querySelector('.foco');
  // (1.9.24, MAT-0003) o slide no ar sobe para a 1ª linha (vê-se quanto falta do item); nos cantos, que voltam estrofes, não
  const v = vivoAqui && a.item.tipo !== 'canto' ? el.querySelector('.slide.vivo') : null;
  if (v && v === f && noArNoTopo(el, v)) { /* já rolou */ }
  else { el.style.paddingBottom = ''; if (f) f.scrollIntoView({ block: 'nearest' }); }
  aplicarCardsTelao(); medirCards();       // (1.9.20) linhas do telão nos cards
}

// A aspersão da água substitui o Ato Penitencial nos domingos: no item do Ato Penitencial aparecem também os de Aspersão
const MOMENTOS_IRMAOS = { 'Ato Penitencial': ['Aspersão'] };
const doMomento = (c, momento) => [momento, ...(MOMENTOS_IRMAOS[momento] || [])].includes(c.momento || 'Outros');

// (1.7.4) 🔎 procurar canto no item do roteiro: título, autor e o começo da letra/refrão, sem acento; nos favoritos (de qualquer
// momento) ou no acervo completo, conforme o "⭐ só favoritos"
const BuscaCanto = { item: null, termo: '' };      // o que está digitado no 🔎 do item aberto (o cabeçalho é redesenhado)
const casaCanto = (c, termo) => {
  const t = semAcento(termo).trim();
  if (!t) return true;
  const alvo = semAcento(`${c.titulo} ${c.autor || ''} ${(c.refrao || '').slice(0, 160)} ${(c.letra || '').slice(0, 300)}`).replace(/<[^>]+>/g, ' ');
  return t.split(/\s+/).every(p => alvo.includes(p));
};
// relevância: 0 = a frase no título · 1 = todas as palavras no título · 2 = no autor · 3 = na letra/refrão (menor = melhor)
function notaCanto(c, termo) {
  const t = semAcento(termo).trim(), tit = semAcento(c.titulo), palavras = t.split(/\s+/);
  if (tit.includes(t)) return tit.startsWith(t) ? -1 : 0;
  if (palavras.every(p => tit.includes(p))) return 1;
  if (palavras.every(p => semAcento(c.titulo + ' ' + (c.autor || '')).includes(p))) return 2;
  return 3;
}
const porRelevancia = termo => (a, b) => notaCanto(a, termo) - notaCanto(b, termo) || porTitulo(a, b);
// o mais relevante (Enter na busca); empate: o do momento do item
function melhorCanto(momento, soFav, termo) {
  const l = S.cantos.filter(c => (!soFav || c.favorito) && casaCanto(c, termo));
  return l.sort((a, b) => notaCanto(a, termo) - notaCanto(b, termo) || ((a.momento || 'Outros') === momento ? -1 : 0) - ((b.momento || 'Outros') === momento ? -1 : 0) || porTitulo(a, b))[0] || null;
}
function opcoesCantosBusca(momento, sel, soFav, rezado, termo) {
  let h = rezado ? '<option value="">— rezado (texto do folheto) —</option>' : '<option value="">— escolher canto —</option>';
  const ficha = c => fichaCanto(c) ? ` — ${esc(fichaCanto(c))}` : '';
  const achados = S.cantos.filter(c => (!soFav || c.favorito) && casaCanto(c, termo));
  h = h.replace('</option>', ` (${achados.length ? achados.length + ' encontrado' + (achados.length > 1 ? 's' : '') : 'nenhum'} com “${esc(termo.trim())}”${soFav ? ' nos favoritos' : ''})</option>`);
  // no topo, os mais parecidos (a busca no título), de qualquer momento; depois, todos os achados por momento
  const op = c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${c.favorito ? '⭐ ' : ''}${esc(c.titulo)}${ficha(c)}${c.cifra ? ' 🎸' : ''}</option>`;
  const topo = achados.filter(c => notaCanto(c, termo) <= 1).sort(porRelevancia(termo)).slice(0, 5);
  if (topo.length && achados.length > topo.length) h += `<optgroup label="🎯 Mais parecidos">${topo.map(c => op(c).replace(' selected', '')).join('')}</optgroup>`;
  for (const m of [momento, ...momentosCantos().filter(x => x !== momento)]) {
    const lista = achados.filter(c => (c.momento || 'Outros') === m).sort(porRelevancia(termo));
    if (lista.length) h += `<optgroup label="${soFav ? '⭐ ' : ''}${esc(m)}">${lista.map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${c.favorito ? '⭐ ' : ''}${esc(c.titulo)}${ficha(c)}${c.cifra ? ' 🎸' : ''}</option>`).join('')}</optgroup>`;
  }
  const atual = S.cantos.find(c => c.id === sel);
  if (atual && !achados.includes(atual)) h += `<optgroup label="Escolhido"><option value="${atual.id}" selected>${esc(atual.titulo)}</option></optgroup>`;
  return h;
}

// (1.8.7) Ato Penitencial, Glória, Santo, Cordeiro e Aclamação "rezados": o texto do folheto se corrige numa caixa
// do próprio item (recolhida; o Editar e o ✎ do slide a abrem). Sequência/Ladainha rezada se edita em Orações.
const temTextoRezado = it => it.tipo === 'canto' && !it.oracaoId && ('textoRezado' in it || 'refraoRezado' in it);
let RezadoAberto = null;      // id do item com a caixa aberta (continua aberta quando o cabeçalho é refeito)
function htmlTextoRezado(it) {
  return `<details class="rezado-ed" ${RezadoAberto === it.id ? 'open' : ''}><summary>✎ Texto rezado (do folheto)</summary>
    ${it.refraoRezado ? `<label class="campo">Refrão (antes e depois)<textarea data-campo="refraoRezado" rows="2">${esc(it.refraoRezado)}</textarea></label>` : ''}
    <label class="campo">Texto (linha em branco = outro slide)<textarea data-campo="textoRezado" rows="6">${esc(it.textoRezado || '')}</textarea></label></details>`;
}
// (MAT-0025, Luciano) Aclamação ao Evangelho: o campo "Versículo do dia" fica sempre à vista (também no roteiro montado
// pela API, que não traz a aclamação, e com um canto escolhido). O versículo é o textoRezado; o refrão rezado, o refraoRezado.
const ehAclamacao = it => it?.tipo === 'canto' && it.momento === 'Aclamação ao Evangelho';
function htmlVersiculoAclamacao(it, c) {
  return `<div class="rezado-ed aclamacao-ed">
    ${!c ? `<label class="campo">Refrão rezado (antes e depois do versículo; vazio = só o versículo)<textarea data-campo="refraoRezado" rows="2" placeholder="Ex.: Aleluia, aleluia, aleluia.">${esc(it.refraoRezado || '')}</textarea></label>` : ''}
    <label class="campo">Versículo do dia <span class="sutil">(do Lecionário ou da Paulus; linha em branco = outro slide)</span><textarea data-campo="textoRezado" rows="3" placeholder="Escreva ou cole aqui o versículo da aclamação do dia">${esc(it.textoRezado || '')}</textarea></label>
    ${c ? `<label class="check" title="Aleluia cantado (o refrão do canto) → versículo do dia → Aleluia. Desmarcado: o canto inteiro, sem o versículo."><input type="checkbox" data-campo="versoNoCanto" ${it.versoNoCanto !== false ? 'checked' : ''}> Versículo do dia no meio do canto</label>` : ''}
  </div>`;
}

function opcoesCantos(momento, sel, soFav = false, rezado = false, termo = '') {
  if (String(termo).trim()) return opcoesCantosBusca(momento, sel, soFav, rezado, termo);
  let h = rezado ? '<option value="">— rezado (texto do folheto) —</option>' : '<option value="">— escolher canto —</option>';
  const ficha = c => fichaCanto(c) ? ` — ${esc(fichaCanto(c))}` : '';
  const opFav = c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>⭐ ${esc(c.titulo)}${ficha(c)}${c.cifra ? ' 🎸' : ''}</option>`;
  // "⭐ só favoritos": só os favoritos do momento deste item (Santo → só os Santos); o canto já escolhido continua na lista
  if (soFav) {
    const l = S.cantos.filter(c => c.favorito && doMomento(c, momento)).sort(porTitulo);
    h += l.length ? `<optgroup label="⭐ ${esc(momento)}">${l.map(opFav).join('')}</optgroup>`
      : `<option disabled>(nenhum favorito de ${esc(momento)} — desmarque “⭐ só favoritos” para ver o acervo)</option>`;
    const atual = S.cantos.find(c => c.id === sel);
    if (atual && !l.includes(atual)) h += `<optgroup label="Escolhido${atual.favorito ? ` (favorito de ${esc(atual.momento || 'Outros')})` : ' (não é favorito)'}"><option value="${atual.id}" selected>${esc(atual.titulo)}</option></optgroup>`;
    return h;
  }
  // ⭐ favoritos deste momento primeiro (o acervo inteiro continua logo abaixo)
  const fav = S.cantos.filter(c => c.favorito && doMomento(c, momento)).sort(porTitulo);
  if (fav.length) h += `<optgroup label="⭐ Favoritos — ${esc(momento)}">${fav.map(opFav).join('')}</optgroup>`;
  // os momentos conhecidos e também qualquer outro que venha de um canto importado (nenhum canto fica de fora da lista)
  for (const m of [momento, ...momentosCantos().filter(x => x !== momento)]) {
    const lista = S.cantos.filter(c => (c.momento || 'Outros') === m).sort(porTitulo);
    if (lista.length) h += `<optgroup label="${esc(m)}">${lista.map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.titulo)}${ficha(c)}</option>`).join('')}</optgroup>`;
  }
  return h;
}

// (1.9.20) Fórmula escolhida no item da Missa. A bênção final do roteiro é uma só: fica em r.fitilhos.bencao, a mesma
// escolha da 💡 Dica (fitilhos), para o telão e a página do Missal não ficarem diferentes.
function formulaDoItem(it) {
  if (it?.parte === 'bencao-final' && S.roteiro?.itens?.includes(it)) return S.roteiro.fitilhos?.bencao || '';
  return it?.formula || '';
}
function escolherFormula(it, f) {
  if (it.parte === 'bencao-final' && S.roteiro?.itens?.includes(it)) {
    const fi = { ...(S.roteiro.fitilhos || {}) };
    if (f) fi.bencao = f; else delete fi.bencao;
    if (Object.keys(fi).length) S.roteiro.fitilhos = fi; else delete S.roteiro.fitilhos;
    delete it.formula;
  } else if (f) it.formula = f; else delete it.formula;
}
function opcoesFormula(parte, sel, rotuloVazio) {
  // (1.9.23) fórmulas com grupo (as invocações do Ato Penitencial por tempo) vão em optgroup; o do tempo do roteiro, marcado
  let tempo = '';
  try { tempo = litCompleta(S.roteiro)?.tituloTempo || ''; } catch (_) {}
  let h = '', grupo = null;
  for (const f of Ordinario.formulas(parte) || []) {
    if ((f.grupo || null) !== grupo) {
      if (grupo) h += '</optgroup>';
      grupo = f.grupo || null;
      if (grupo) h += `<optgroup label="${esc(grupo)}${f.tempo && tempo && f.tempo.test(tempo) ? ' (deste tempo)' : ''}">`;
    }
    const pag = f.pag && typeof missalDe === 'function' ? missalDe(f.pag).pag : '';
    const semTexto = f.proprio && !f.livre && !Ordinario.textoProprio(parte, f.id);
    h += `<option value="${esc(f.id)}" ${f.id === (sel || '') ? 'selected' : ''}>${esc(!f.id && rotuloVazio ? rotuloVazio : f.nome)}${pag ? ' · p. ' + esc(pag) : ''}${semTexto ? ' (sem texto)' : ''}</option>`;
  }
  return h + (grupo ? '</optgroup>' : '');
}
// (1.9.23) Ato Penitencial na 3ª fórmula: o "Senhor, tende piedade" já foi dito nas invocações, então o item do Kyrie
// logo depois fica sem slides e o Próximo/Anterior passa direto por ele
// (MAT-0022, Luciano 02/12/2026) rubrica 7: em qualquer 3ª fórmula o Kyrie seguinte pula, mesmo com música escolhida
// (antes, com música, cantava-se); "Manter o Kyrie" no item desliga. O Ato Penitencial cantado (item de canto do momento
// Ato Penitencial, sem ser o Kyrie) também pode ser a 3ª fórmula: o canto são as invocações.
const ehAtoPenitencialCantado = x => x?.tipo === 'canto' && x.momento === 'Ato Penitencial' && !x.kyrie;
function atoNaTerceira(x) {
  if (x?.tipo === 'ordinario') return x.parte === 'ato-penitencial' && !!Ordinario.formulaDe('ato-penitencial', x.formula || '')?.kyrie;
  return ehAtoPenitencialCantado(x) && !!x.terceira;
}
function kyrieNaTerceira(it) {
  if (!ehKyrie(it)) return false;
  const itens = S.roteiro?.itens || [], i = itens.indexOf(it);
  if (i < 0) return false;
  const ant = itens.slice(0, i).reverse().find(x => x.tipo === 'ordinario' || ehAtoPenitencialCantado(x));
  return atoNaTerceira(ant);
}
const kyrieJaDito = it => !it?.manterKyrie && kyrieNaTerceira(it);
// aviso no cabeçalho do item do Kyrie quando o Ato Penitencial é a 3ª fórmula
const avisoKyrie = it => kyrieNaTerceira(it) ? `<div class="cab-linha"><span class="sutil pequeno">${it.manterKyrie ? '⚠ O Ato Penitencial está na 3ª fórmula, que já tem o "Senhor, tende piedade" (rubrica 7). Este Kyrie foi mantido.' : '⏭ O Kyrie já foi dito/cantado nas invocações da 3ª fórmula (rubrica 7): este item é pulado.'}</span>
  <label class="check" title="Para quem precisar cantar o Kyrie mesmo depois da 3ª fórmula"><input type="checkbox" data-campo="manterKyrie" ${it.manterKyrie ? 'checked' : ''}> Manter o Kyrie</label></div>` : '';
// (1.9.20) Mistério da Fé dentro da Oração Eucarística: troca a aclamação que veio no texto (do folheto ou colada) pela
// fórmula escolhida; se o texto trouxer as três, fica só a escolhida. A resposta do povo vai até a próxima fala do padre.
// (1.9.20, pedido do usuário) Creio: Niceno-Constantinopolitano ou Símbolo dos Apóstolos, no próprio item.
// Na Quaresma e no Tempo Pascal o Missal recomenda o Símbolo dos Apóstolos (a escolha continua livre).
const CREIOS = [['creio-niceno', 'Niceno-Constantinopolitano'], ['creio-apostolico', 'Símbolo dos Apóstolos']];
// (1.9.33, pedido de 23/12) 🙇 o gesto no Creio, como no Holyrics: uma linha de rubrica (vermelha, pequena) logo antes de
// "e se encarnou" (Niceno) ou de "que foi concebido" (Apóstolos). No Natal e na Anunciação, no Niceno, todos se ajoelham.
// Chavinha no item (it.gesto === false tira); vale também para o texto editado pela paróquia (procura a frase, não o slide).
const natalOuAnunciacao = r => /-(12-2[45]|03-25)$/.test(r?.data || '');
function rubricaDoCreio(id, r) {
  if (id === 'creio-apostolico') return [/^\s*(T\.\s*)?que foi concebido/i, '(todos se inclinam até as palavras «Virgem Maria»)'];
  if (id === 'creio-niceno') return [/^\s*(T\.\s*)?e se encarnou/i, natalOuAnunciacao(r)
    ? '(todos se ajoelham até as palavras «e se fez homem»)' : '(todos se inclinam até as palavras «e se fez homem»)'];
  return null;
}
function gestoDoCreio(slides, id, it, r) {
  const g = it?.gesto !== false && rubricaDoCreio(id, r);
  if (!g) return slides;
  let feito = false;
  return slides.map(s => {
    if (feito) return s;
    const ls = s.split('\n'), i = ls.findIndex(l => g[0].test(l));
    if (i < 0) return s;
    feito = true;
    ls.splice(i, 0, `<vermelho><i><pq>${g[1]}</pq></i></vermelho>`);
    return ls.join('\n');
  });
}
const chaveGesto = (it, id) => {
  const g = rubricaDoCreio(id, S.roteiro);
  return g ? `<label class="chave-forma" title="Ligado: o telão mostra, em vermelho, o gesto do povo: ${esc(g[1])}. Desligado: só o texto do Creio."><input type="checkbox" data-campo="gesto" ${it.gesto !== false ? 'checked' : ''}><span class="trilho"></span> 🙇 Gesto</label>` : '';
};
const ehTextoDeCreio = it => it?.tipo === 'texto' && /^\s*(profiss[ãa]o de f[ée]|creio|s[íi]mbolo)/i.test(it.titulo || '');
// (1.9.33, pedido de 23/11) 📌 Creio padrão da paróquia (S.config.creioPadrao): '' = como vier; 'niceno'; 'tempos' =
// Símbolo dos Apóstolos na Quaresma e no Tempo Pascal (o que o Missal recomenda) e Niceno no resto; 'apostolos' = sempre.
// Vale para os roteiros montados pela Liturgia do dia e para o Creio que vem no folheto, quando ninguém escolheu no item
// (no folheto, "Como está no texto" desliga o padrão só naquele item).
const PADROES_CREIO = [['', 'Sem padrão (como vier)'], ['niceno', 'Sempre o Niceno-Constantinopolitano'], ['tempos', 'Apóstolos na Quaresma e no Tempo Pascal (Niceno no resto)'], ['apostolos', 'Sempre o Símbolo dos Apóstolos']];
const tempoPede = tt => /quaresma|p[áa]scoa|pascal/i.test(tt || '');
function creioPadraoPara(tituloTempo) {
  const p = S.config?.creioPadrao || '';
  return p === 'apostolos' || (p === 'tempos' && tempoPede(tituloTempo)) ? 'creio-apostolico' : p === 'niceno' || p === 'tempos' ? 'creio-niceno' : '';
}
const creioPadraoDoRoteiro = r => { let tt = ''; try { tt = litCompleta(r)?.tituloTempo || ''; } catch (_) {} return creioPadraoPara(tt); };
// o Creio que vai no telão num item de texto do folheto: o escolhido, ou o padrão da paróquia; '' = o texto como veio
const creioDoTexto = it => it.creio === 'texto' ? '' : it.creio || creioPadraoDoRoteiro(S.roteiro);
function selCreio(campo, sel, comoVeio) {
  let rec = '';
  try { if (tempoPede(litCompleta(S.roteiro)?.tituloTempo)) rec = 'creio-apostolico'; } catch (_) {}
  const pad = comoVeio ? creioPadraoDoRoteiro(S.roteiro) : '';
  const nomePad = pad ? CREIOS.find(c => c[0] === pad)?.[1] : '';
  return `<label class="check" title="Qual Creio vai no telão${rec ? '. Neste tempo o Missal recomenda o Símbolo dos Apóstolos' : ''}">Creio <select data-campo="${campo}" class="estreito">
    ${comoVeio ? (pad ? `<option value="" ${!sel ? 'selected' : ''}>📌 Padrão: ${nomePad}</option><option value="texto" ${sel === 'texto' ? 'selected' : ''}>Como está no texto</option>`
      : `<option value="" ${!sel || sel === 'texto' ? 'selected' : ''}>Como está no texto</option>`) : ''}
    ${CREIOS.map(([id, nome]) => `<option value="${id}" ${id === sel ? 'selected' : ''}>${nome}${id === rec ? ' (recomendado neste tempo)' : ''}</option>`).join('')}</select></label>
    <label class="check" title="📌 Padrão da paróquia: vale para os roteiros montados pela Liturgia do dia e para o Creio do folheto quando ninguém escolheu no item">📌 <select data-creiopadrao class="estreito">
    ${PADROES_CREIO.map(([v, n]) => `<option value="${v}" ${v === (S.config?.creioPadrao || '') ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
}
document.addEventListener('change', e => {
  const s = e.target.closest?.('[data-creiopadrao]');
  if (!s) return;
  S.config.creioPadrao = s.value; salvarConfig();
  renderRoteiroLista(); atualizarSlides(); renderCabecalho();
  toast(s.value ? `📌 Creio padrão: ${PADROES_CREIO.find(p => p[0] === s.value)[1]}. Vale para o Creio do folheto (sem escolha no item) e para os roteiros que forem montados pela Liturgia do dia.` : '📌 Sem Creio padrão: o do folheto fica como veio.');
});
const RX_MF = /mist[ée]rio da f[ée]/i;
// item de texto com a Oração Eucarística (roteiros montados pelo folheto)
const ehTextoDeOE = it => it?.tipo === 'texto' && /ora[çc][ãa]o eucar[íi]stica/i.test(it.titulo || '') && RX_MF.test(it.texto || '');
// (1.9.33, Luciano 24/11) qual aclamação está no texto (folheto ou catálogo): só o começo de cada uma; '' = nenhuma ou as três
const SINAIS_MF = [['1', /anunciamos,? senhor,? a vossa morte/], ['2', /todas as vezes que comemos/], ['3', /salvador do mundo/]];
function misterioDoTexto(t) {
  // só o trecho da aclamação: da linha "Mistério da fé" até a próxima fala do padre (o resto da Oração não conta)
  const L = String(t || '').split('\n'), trecho = [];
  let dentro = false;
  for (const l of L) {
    if (RX_MF.test(l)) dentro = true;
    else if (dentro && /^\s*P\.\s/.test(l)) dentro = false;
    if (dentro) trecho.push(l);
  }
  const s = trecho.join(' ').toLowerCase().replace(/\s+/g, ' ');
  const a = SINAIS_MF.filter(([, rx]) => rx.test(s)).map(x => x[0]);
  return a.length === 1 ? a[0] : '';
}
const rotuloMf = t => { const k = misterioDoTexto(t); return 'Como está no texto' + (k ? ` (veio a ${k}ª)` : ''); };
// o Mistério da Fé do roteiro: o escolhido ou, se ninguém escolheu, o que veio no texto da Oração Eucarística
function misterioDoRoteiro(r) {
  for (const it of r?.itens || []) {
    if (ehTextoDeOE(it)) return it.mf || misterioDoTexto(it.texto);
    if (it.tipo === 'eucaristica') return it.mf || misterioDoTexto(Euc.dados.textos[it.oeId]?.texto);
    if (it.tipo === 'ordinario' && it.parte === 'misterio-fe') return it.formula || '';
  }
  return '';
}
function trocarMisterioFe(blocos, mf) {
  const nova = mf ? Ordinario.parte('misterio-fe', mf) : null;
  if (!nova?.formula) return blocos;
  const RX = /mist[ée]rio da f[ée]/i, PADRE = /^\s*P\.\s/;
  let feito = false, cortando = false;
  const out = [];
  for (const b of blocos) {
    let L = b.split('\n');
    if (cortando) {                       // a resposta ficou no slide seguinte ao do convite
      const k = L.findIndex(l => PADRE.test(l) || RX.test(l));
      L = k < 0 ? [] : L.slice(k);
      cortando = k < 0;
    }
    let i;
    while ((i = L.findIndex(l => RX.test(l))) >= 0) {
      let j = i + 1;
      while (j < L.length && !PADRE.test(L[j]) && !RX.test(L[j])) j++;
      const semResposta = !L.slice(i + 1, j).some(l => l.trim()) && j >= L.length;
      L = [...L.slice(0, i), ...(feito ? [] : ['\u0000']), ...L.slice(j)];
      feito = true;
      if (semResposta) cortando = true;
    }
    const txt = L.join('\n').replace('\u0000', nova.slides[0]).trim();
    if (txt) out.push(txt);
  }
  return feito ? out : blocos;
}

function opcoesOrdinario(sel) {
  return Ordinario.grupos.map(g => `<optgroup label="${esc(g.grupo)}">${g.partes.map(p =>
    `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.titulo)}</option>`).join('')}</optgroup>`).join('');
}

function renderCabecalho() {
  const el = $('#itemCab'), a = S.atual;
  $('.centro').classList.toggle('modo-biblia', a?.item.tipo === 'biblia' && !!S.biblia);
  if (!a) {
    el.innerHTML = `<div class="boas-vindas">
      <img src="img/logo.svg" alt="MiguelAngelus" class="logo-boas-vindas">
      <p>1. Na coluna da esquerda ficam os módulos: <b>Cantos</b>, <b>Bíblia</b>, <b>Orações</b>, <b>Vídeos</b>, <b>Áudios</b>, <b>Apresentações</b>, <b>Câmeras</b>, <b>Calendário</b> e <b>Eventos</b>.</p>
      <p>2. No <b>Roteiro da Missa</b> (à direita), clique em <b>Folheto PDF</b> ou escolha um modelo e preencha os cantos e as leituras.</p>
      <p>3. Clique em <b>Abrir projeção</b>, leve a janela para o telão e clique num slide para projetar.</p>
    </div>`;
    return;
  }
  const it = a.item, noRoteiro = a.rIdx >= 0;
  const btnAdd = noRoteiro ? '' : '<button data-cmd="addRoteiro" class="primario">+ Adicionar ao roteiro</button>';
  let h = '';
  switch (it.tipo) {
    case 'canto': {
      const c = S.cantos.find(c => c.id === it.cantoId);
      h = noRoteiro
        ? `<div class="cab-linha"><span class="tag t-canto">Canto</span>
             <select data-campo="momento" class="estreito">${momentosCantos().map(m => `<option ${m === it.momento ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
             <input type="search" data-buscacanto class="busca-canto" value="${esc(BuscaCanto.item === it ? BuscaCanto.termo : '')}" placeholder="🔎 procurar canto…" title="Procura pelo título, autor ou um pedaço da letra — nos favoritos (com “⭐ só favoritos”) ou no acervo completo. Enter escolhe o primeiro.">
             <select data-campo="cantoId" title="${it.textoRezado || MOMENTOS_COM_ORACAO[it.momento] ? 'Deixe “rezado” para usar o texto, ou escolha um canto' : ''}">${opcoesCantos(it.momento, it.cantoId, soFavoritosNoRoteiro(), !!(it.textoRezado || MOMENTOS_COM_ORACAO[it.momento]), BuscaCanto.item === it ? BuscaCanto.termo : '')}</select>
             ${MOMENTOS_COM_ORACAO[it.momento] && !c ? `<select data-campo="oracaoId" title="Texto rezado (Orações → ${MOMENTOS_COM_ORACAO[it.momento]})">
               <option value="">— qual ${it.momento === 'Ladainha' ? 'ladainha' : 'sequência'}? —</option>${oracoesDoMomento(it.momento).map(o => `<option value="${o.id}" ${o.id === it.oracaoId ? 'selected' : ''}>${esc(o.titulo)}</option>`).join('')}</select>` : ''}
             ${temFavoritos() ? `<label class="check" title="A lista mostra só os cantos favoritos, separados por momento"><input type="checkbox" data-sofav ${soFavoritosNoRoteiro() ? 'checked' : ''}> ⭐ só favoritos</label>` : ''}
             ${c ? `<button data-cmd="favoritarCanto" class="estrela-bt ${c.favorito ? 'on' : ''}" title="${c.favorito ? 'Tirar dos favoritos' : 'Marcar este canto como favorito'}">${c.favorito ? '★' : '☆'}</button>` : ''}
             ${c || !temTextoRezado(it) ? `<button data-cmd="editarCanto" ${c ? '' : 'disabled'}>Editar</button>`
               : `<button data-cmd="editarRezado" title="Corrigir o texto rezado (vem do folheto; vale só para este roteiro)">Editar</button>`}
             <button data-cmd="novoCanto">Novo canto</button></div>
           ${ehAtoPenitencialCantado(it) ? `<div class="cab-linha"><label class="check" title="Rubrica 6 do Missal (p. 435–436): invocações cantadas, ou outras semelhantes. O Kyrie logo depois é pulado."><input type="checkbox" data-campo="terceira" ${it.terceira ? 'checked' : ''}> 3ª fórmula (o canto são as invocações; o Kyrie seguinte pula)</label></div>` : ''}
           ${avisoKyrie(it)}
           ${ehAclamacao(it) ? htmlVersiculoAclamacao(it, c) : !c && temTextoRezado(it) ? htmlTextoRezado(it) : ''}
           ${htmlEscolhaCifra(it, c)}`
        : `<div class="cab-linha"><span class="tag t-canto">${esc(c?.momento || 'Canto')}</span>
             <h2>${esc(c?.titulo || '')}</h2><span class="sutil">${esc(c?.autor || '')}</span>
             <span class="espaco"></span><button data-cmd="editarCanto">Editar</button>${btnAdd}</div>`;
      break;
    }
    case 'leitura':
      h = `<div class="cab-linha"><span class="tag t-leitura">Leitura</span>
             <input data-campo="titulo" class="estreito" value="${esc(it.titulo)}" placeholder="1ª Leitura">
             <input data-campo="ref" value="${esc(it.ref)}" placeholder="Referência — ex.: Is 55,1-11">
             <label class="check"><input type="checkbox" data-campo="evangelho" ${it.evangelho ? 'checked' : ''}> Evangelho</label></div>
           <div id="refStatus" class="status"></div>`;
      break;
    case 'biblia': {
      const r = S.biblia ? Biblia.resolver(S.biblia, it.ref) : null;
      const capInteiro = r && !r.erro && !/[,:]/.test(it.ref) && r.versos.every(v => v.c === r.versos[0].c);
      const titulo = !r || r.erro ? it.ref : capInteiro ? `${r.livro.nome} — Capítulo ${r.versos[0].c}` : r.tituloLongo;
      h = `<div class="cab-linha"><h2 class="titulo-biblia">${esc(titulo)}</h2><span class="espaco"></span>${btnAdd}</div>`;
      break;
    }
    case 'salmo':
      h = `<div class="cab-linha"><span class="tag t-salmo">${esc(it.rotulo || 'Salmo')}</span>
             <input data-campo="titulo" class="estreito" value="${esc(it.titulo)}" placeholder="Salmo Responsorial">
             <input data-campo="ref" value="${esc(it.ref)}" placeholder="Referência — ex.: Sl 22(23)"></div>
           <div class="cab-grade">
             <label class="campo">Refrão<textarea data-campo="refrao" rows="4" placeholder="Digite o refrão — ele é repetido entre as estrofes">${esc(it.refrao)}</textarea></label>
             <label class="campo">Estrofes (linha em branco entre elas)<textarea data-campo="texto" rows="4">${esc(it.texto)}</textarea></label>
           </div>`;
      break;
    case 'texto':
      h = `<div class="cab-linha"><span class="tag t-texto">Texto</span>
             <input data-campo="titulo" value="${esc(it.titulo)}" placeholder="Título (aparece no rodapé)">
             ${it.formas ? `<label class="chave-forma" title="Esta leitura tem forma breve. Desligado: a completa (padrão). Ligado: a breve — título e texto trocam juntos."><input type="checkbox" data-campo="breve" ${it.breve ? 'checked' : ''}><span class="trilho"></span> Forma breve</label>` : ''}
             ${ehTextoDeCreio(it) ? selCreio('creio', it.creio, true) + (creioDoTexto(it) ? chaveGesto(it, creioDoTexto(it)) : '') : ''}
             ${ehTextoDeSaudacao(it) ? tagSaudacao(it.texto) : ''}
             ${ehTextoDeOE(it) ? `<label class="check" title="(1.9.20) Qual aclamação depois da consagração vai no telão">Mistério da Fé <select data-campo="mf" class="estreito">${opcoesFormula('misterio-fe', it.mf, rotuloMf(it.texto))}</select></label>` : ''}
             ${it.intencoes && Agenda.dados.paroquia?.intencoesTelao && !SECRETARIA ? `<button data-cmd="intencoesSec" title="Traz as intenções que a Secretaria lançou para a Missa deste roteiro (só o tipo e a intenção)">🕯 Trazer da Secretaria</button>` : ''}</div>
           <textarea data-campo="texto" rows="5" placeholder="${it.antifona ? 'Cole aqui a antífona do Missal (ou do folheto), com a referência no fim, ex.: (Sl 104,3s).'
             : it.intencoes ? 'Uma intenção por linha, ex.:&#10;Pelas almas de João da Silva e Maria de Souza&#10;Em ação de graças pelos 50 anos de casamento de José e Ana&#10;(linha em branco: começa outro slide)'
             : 'Digite o texto. Deixe uma linha em branco para separar os slides.'}">${esc(it.texto)}</textarea>`;
      break;
    case 'homilia': {
      const temCapa = (S.roteiro?.itens || []).some(i => i.tipo === 'imagem' && i.abertura && i.imagem);
      const ref = refsLeituras(S.roteiro?.itens || []).map(x => x.split(': ')[1]).join(' · ');
      h = `<div class="cab-linha"><span class="tag t-homilia">Homilia</span>
             <input data-campo="titulo" class="estreito" value="${esc(it.titulo)}" placeholder="Homilia">
             <input data-campo="texto" value="${esc(it.texto)}" placeholder="Linha extra (opcional) — ex.: Pe. Fulano">
             <label class="check"><input type="checkbox" data-campo="mostrarRef" ${it.mostrarRef !== false ? 'checked' : ''}> Leituras do dia${ref ? ` (${esc(ref)})` : ''}</label>
             <label class="check" ${temCapa ? '' : 'title="Este roteiro não tem a Abertura com a ilustração do folheto"'}><input type="checkbox" data-campo="usarCapa" ${it.usarCapa !== false ? 'checked' : ''} ${temCapa ? '' : 'disabled'}> Ilustração da capa</label>
             ${temCapa && it.usarCapa !== false ? `<select data-campo="layout" class="estreito">${LAYOUTS_IMG.filter(([v]) => v !== 'so').map(([v, n]) => `<option value="${v}" ${v === (it.layout || 'esquerda') ? 'selected' : ''}>${n}</option>`).join('')}</select>` : ''}</div>
           <p class="sutil pequeno" style="margin:0">Slide para deixar no telão durante a homilia. Ele fica parado, e você volta aos próximos itens com → quando acabar.</p>`;
      break;
    }
    case 'imagem': {
      const lay = it.layout || 'esquerda';
      h = `<div class="cab-linha"><span class="tag t-imagem">Imagem</span>
             <input data-campo="titulo" class="estreito" value="${esc(it.titulo)}" placeholder="Título (rodapé)">
             <select data-campo="layout" class="estreito">${LAYOUTS_IMG.map(([v, n]) => `<option value="${v}" ${v === lay ? 'selected' : ''}>${n}</option>`).join('')}</select>
             <button data-cmd="escolherImg">🖼 ${it.imagem ? 'Trocar imagem…' : 'Escolher imagem…'}</button>
             ${it.imagem ? '<button data-cmd="tirarImg" class="perigo">Remover imagem</button>' : ''}
             ${it.abertura && typeof ilustracoesPasta === 'function' && ilustracoesPasta() ? '<button data-cmd="ilustracaoStudio" title="(MAT-0056) Procura na pasta do Clara Studio a ilustração com a data deste roteiro">🎨 Ilustração do Studio</button>' : ''}
             ${lay === 'fundo' ? `<label class="check" title="Escurece a imagem para o texto aparecer bem">Escurecer <input type="range" data-campo="escurecer" min="0" max="85" value="${+(it.escurecer ?? 45)}" style="width:110px"></label>` : ''}</div>
           <div class="cab-img">
             <div class="cab-img-prev" data-cmd="escolherImg" title="Clique para escolher; também dá para colar (Ctrl+V) ou arrastar">
               ${it.imagem ? `<img src="${it.imagem}" alt="">` : '<span>Sem imagem.<br>Clique, cole (Ctrl+V)<br>ou arraste aqui.</span>'}</div>
             <textarea data-campo="texto" rows="5" ${lay === 'so' ? 'disabled placeholder="Só a imagem: sem texto."' : 'placeholder="Texto que aparece junto com a imagem. Linha em branco = outro slide (com a mesma imagem)."'}>${esc(it.texto)}</textarea>
           </div>`;
      break;
    }
    case 'ordinario': {
      const fSel = formulaDoItem(it), p = Ordinario.parte(it.parte, fSel);
      const btnEd = `<button data-cmd="editarOrdinario" title="${p?.formula?.proprio ? 'Escrever o texto desta fórmula (vale para todos os roteiros e fica só nos computadores da paróquia)' : 'Corrigir o texto desta parte (vale para todos os roteiros)'}">✎ Editar texto</button>`;
      // (1.9.20) fórmulas do Missal: saudação, Mistério da Fé e bênção final
      const selF = Ordinario.formulas(it.parte)
        ? `<select data-campo="formula" class="estreito" title="Qual fórmula do Missal vai no telão${it.parte === 'bencao-final' ? ' (é a mesma bênção dos fitilhos da 💡 Dica)' : ''}">${opcoesFormula(it.parte, fSel)}</select>`
        : CREIOS.some(([id]) => id === it.parte) ? selCreio('parte', it.parte) + chaveGesto(it, it.parte) : '';
      const aviso = p?.falta ? `<div class="cab-linha"><span class="sutil pequeno">⚠ O MiguelAngelus não traz o texto desta fórmula. Clique em <b>✎ Editar texto</b> e copie do Missal uma vez: fica guardado só nos computadores da paróquia. ${it.parte === 'ato-penitencial' ? 'Dá para trazer todas as fórmulas de uma vez de um arquivo .txt (📄 dentro do ✎ Editar texto). ' : ''}Até lá, o telão mostra ${it.parte === 'saudacao' ? 'só o sinal da cruz' : it.parte === 'ato-penitencial' ? 'o Confesso (1ª fórmula)' : 'a bênção simples'}.</span></div>` : '';
      // (MAT-0034) a fórmula da Saudação que as Missas da semana (sem folheto) já recebem ao serem montadas
      const pino = it.parte === 'saudacao' && fSel
        ? `<label class="check" title="As Missas da semana (montadas pela Agenda ou pela Liturgia do dia, sem folheto) já vêm com esta fórmula na Saudação"><input type="checkbox" data-saudsemana="${esc(fSel)}" ${S.config.saudacaoSemana === fSel ? 'checked' : ''}> 📌 Usar nas Missas da semana</label>`
        : it.parte === 'saudacao' && S.config.saudacaoSemana ? `<span class="sutil pequeno">📌 Missas da semana: ${esc((Ordinario.formulaDe('saudacao', S.config.saudacaoSemana)?.nome || '').replace(/:\s*".*$/, ''))}</span>` : '';
      h = noRoteiro
        ? `<div class="cab-linha"><span class="tag t-ordinario">Missa</span><select data-campo="parte">${opcoesOrdinario(it.parte)}</select>${selF}${btnEd}${pino}</div>${aviso}${avisoKyrie(it)}`
        : `<div class="cab-linha"><span class="tag t-ordinario">Missa</span><h2>${esc(p?.titulo)}</h2>${selF}<span class="espaco"></span>${btnEd}${btnAdd}</div>${aviso}`;
      break;
    }
    case 'oracao': {
      const o = oracaoDe(it);
      h = noRoteiro
        ? `<div class="cab-linha"><span class="tag t-oracao">Oração</span>
             <select data-campo="oracaoId">${opcoesOracoes(it.oracaoId)}</select>
             <button data-cmd="editarOracao" ${o ? '' : 'disabled'}>Editar</button>
             <button data-cmd="novaOracao">Nova oração</button></div>`
        : `<div class="cab-linha"><span class="tag t-oracao">${esc(o?.categoria || 'Oração')}</span><h2>${esc(o?.titulo || '')}</h2>
             <span class="espaco"></span><button data-cmd="editarOracao">Editar</button>${btnAdd}</div>`;
      break;
    }
    case 'terco':
      h = htmlCabTerco(it);
      break;
    case 'momento': {
      const nomes = nomesMomentos(), livre = it.livre || ((it.titulo || '').trim() && !nomes.includes(it.titulo.trim()));
      h = `<div class="cab-linha"><span class="tag t-momento">Momento</span>
             <select data-campo="titulo" title="Nome do momento que aparece no telão">
               <option value="" ${!it.titulo && !livre ? 'selected' : ''} disabled>— escolha o momento —</option>
               ${MOMENTOS_MISSA.map(([g, ns]) => `<optgroup label="${esc(g)}">${ns.map(n => `<option ${!livre && n === it.titulo ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('')}
               <option value="__outro" ${livre ? 'selected' : ''}>✎ Outro nome…</option></select>
             ${livre ? `<input data-campo="titulo" class="estreito" value="${esc(it.titulo)}" placeholder="Digite o nome do momento">` : ''}
             <input data-campo="sub" value="${esc(it.sub || '')}" placeholder="Linha de baixo (opcional)"></div>
           <p class="sutil pequeno" style="margin:0">Slide só com o nome do momento, no telão (não vai para a faixa da transmissão).
             A parte que vem logo depois dele não repete o título.</p>`;
      break;
    }
    case 'angelus': {
      const r = resumoAngelus(it);
      h = `<div class="cab-linha"><span class="tag t-oracao">Oração</span><h2>${esc(r.tit)}</h2></div>
           <p class="sutil pequeno" style="margin:0">No Tempo Pascal (da Páscoa a Pentecostes) entra sozinha a Regina Caeli, pela data do roteiro.
             Os textos estão em Orações ("Ângelus" e "Regina Caeli").</p>`;
      break;
    }
    case 'preces':
      h = `<div class="cab-linha"><span class="tag t-texto">Preces</span>
             <input data-campo="titulo" class="estreito" value="${esc(it.titulo)}" placeholder="Oração dos Fiéis">
             <input data-campo="resposta" value="${esc(it.resposta)}" placeholder="Resposta do povo — ex.: Senhor, escutai a nossa prece.">
             <label class="check" title="Depois da última prece, um slide &quot;${TEXTO_OUTRAS_INTENCOES}&quot; com a resposta do povo, para as intenções faladas na hora"><input type="checkbox" data-campo="outrasIntencoes" ${it.outrasIntencoes !== false ? 'checked' : ''}> Outras intenções</label></div>
           <div class="cab-grade cab-preces">
             <label class="campo">Convite (padre)<textarea data-campo="convite" rows="3" placeholder="Irmãos e irmãs, elevemos nossas preces, dizendo:">${esc(it.convite)}</textarea></label>
             <label class="campo">Preces (linha em branco entre elas — a resposta entra sozinha no fim)<textarea data-campo="texto" rows="3">${esc(it.texto)}</textarea></label>
             <label class="campo">Conclusão (padre)<textarea data-campo="conclusao" rows="3" placeholder="Ó Deus… Por Cristo, nosso Senhor.&#10;— Amém.">${esc(it.conclusao)}</textarea></label>
           </div>`;
      break;
    case 'avisos': {
      const { iso } = quandoDoItem(it);
      const n = it.programados === false ? 0 : AvPar.lista.filter(a => vigente(a, iso, quandoDoItem(it).localId)).length;
      h = `<div class="cab-linha"><span class="tag t-avisos">Avisos</span>
             <input data-campo="titulo" class="estreito" value="${esc(it.titulo)}" placeholder="${esc(estiloAvisos().titulo)}" title="Título da tela (vazio: o da paróquia)">
             <label class="check" title="Os avisos programados em Ferramentas → Avisos paroquiais, válidos em ${dataBR(iso)}"><input type="checkbox" data-campo="programados" ${it.programados !== false ? 'checked' : ''}> Avisos programados (${n} em ${dataBR(iso)})</label>
             <span class="espaco"></span><button data-cmd="avisosParoquiais">📢 Avisos paroquiais…</button>${btnAdd}</div>
           <textarea data-campo="extras" rows="3" placeholder="Avisos só desta Missa (opcional). Linha em branco separa um aviso do outro.">${esc(it.extras)}</textarea>`;
      break;
    }
    case 'evento':
      h = htmlCabEvento(it, noRoteiro, btnAdd);     // (1.9) eventos.js
      break;
    case 'eventos':
      h = htmlCabShowEventos(it);                   // (1.9) eventos.js
      break;
    case 'campanhas':
      h = htmlCabCampanhas(it);                     // (1.9.6) campanhas.js
      break;
    case 'prefacio':
    case 'eucaristica': {
      const pref = it.tipo === 'prefacio', id = pref ? it.prefId : it.oeId;
      const mi = missalDe(id), pagTag = mi.pag || mi.uso ? `<span class="tag euc-pag" title="${esc([mi.pag ? 'Página no ' + edicaoMissal() : '', mi.uso ? 'Quando usar: ' + mi.uso : ''].filter(Boolean).join('\n'))}">📖 ${mi.pag ? 'p. ' + esc(mi.pag) : 'uso'}</span>` : '';
      h = noRoteiro
        ? `<div class="cab-linha"><span class="tag t-oracao">${pref ? 'Prefácio' : 'Or. Eucarística'}</span>
             <select data-campo="${pref ? 'prefId' : 'oeId'}">${opcoesEuc(pref ? 'pref' : 'oe', id)}</select>${pagTag}
             ${!pref && /mist[ée]rio da f[ée]/i.test(Euc.dados.textos[id]?.texto || '') ? `<label class="check" title="(1.9.20) Qual aclamação depois da consagração vai no telão">Mistério da Fé <select data-campo="mf" class="estreito">${opcoesFormula('misterio-fe', it.mf, rotuloMf(Euc.dados.textos[id]?.texto))}</select></label>` : ''}
             <button data-cmd="editarEuc">✎ Texto</button><button data-cmd="catalogoEuc" title="Escolher a combinação no catálogo">Catálogo…</button><button data-cmd="dicaAssist" title="A cola do coroinha: prefácio e oração com a página do Missal">💡</button></div>`
        : `<div class="cab-linha"><span class="tag t-oracao">${pref ? 'Prefácio' : 'Or. Eucarística'}</span><h2>${esc(nomeEuc(id))}</h2>${pagTag}
             <span class="espaco"></span><button data-cmd="editarEuc">✎ Texto</button><button data-cmd="catalogoEuc">Voltar ao catálogo</button></div>`;
      break;
    }
    case 'midia': {
      if (apresDe(it)) { h = htmlCabApresentacao(it, noRoteiro, btnAdd); break; }
      if (cameraDe(it)) {
        h = `<div class="cab-linha"><span class="tag t-midia">Câmera</span>
          ${noRoteiro ? `<select data-campo="midiaId">${opcoesMidias(it.midiaId)}</select>` : `<h2>${esc(cameraDe(it).nome)}</h2><span class="espaco"></span>${btnAdd}`}</div>`;
        break;
      }
      const m = midiaDe(it);
      h = noRoteiro
        ? `<div class="cab-linha"><span class="tag t-midia">Mídia</span><select data-campo="midiaId">${opcoesMidias(it.midiaId)}</select></div>`
        : `<div class="cab-linha"><span class="tag t-midia">${m?.tipo === 'audio' ? 'Áudio' : 'Vídeo'}</span><h2>${esc(m?.nome || '')}</h2><span class="espaco"></span>${btnAdd}</div>`;
      break;
    }
  }
  if (noRoteiro && it.partituraId) h += htmlPartituraDoItem(it);
  if (noRoteiro && !['imagem', 'midia', 'avisos', 'evento', 'eventos', 'campanhas'].includes(it.tipo)) h += htmlFundoItem(it);
  el.innerHTML = h;
  atualizarStatusRef();
}

function atualizarStatusRef() {
  const st = $('#refStatus');
  if (!st || !S.atual) return;
  const ref = S.atual.item.ref;
  if (!S.biblia) { st.className = 'status erro'; st.textContent = 'Importe uma Bíblia na aba "Bíblia" para projetar as leituras.'; return; }
  if (!ref) { st.className = 'status'; st.textContent = ''; return; }
  const r = Biblia.resolver(S.biblia, ref);
  st.className = 'status ' + (r.erro ? 'erro' : 'ok');
  st.textContent = r.erro || `${r.tituloLongo} · ${r.versos.length} versículo(s)`;
}

// =====================================================================
// Roteiro
// =====================================================================

function resumoItem(it) {
  switch (it.tipo) {
    case 'canto': {
      const c = S.cantos.find(c => c.id === it.cantoId);
      const o = !c && it.oracaoId && oracaoDe(it);
      if (kyrieJaDito(it)) return { rot: it.momento, tit: 'Senhor, tende piedade · já no Ato Penitencial (pula)', vazio: false };
      if (it.kyrie && !c) return { rot: it.momento, tit: 'Senhor, tende piedade (rezado)', vazio: false };
      const t3 = it.terceira && ehAtoPenitencialCantado(it) ? ' · 3ª fórmula' : '';
      return { rot: it.momento || 'Canto', tit: (c ? c.titulo : o ? `${o.titulo} (rezada)` : it.textoRezado ? `${it.sequencia || it.momento || 'Canto'} (rezado)` : 'escolher canto…') + t3, vazio: !c && !o && !it.textoRezado };
    }
    case 'leitura': return { rot: it.titulo || 'Leitura', tit: it.ref || 'informar referência…', vazio: !it.ref };
    case 'salmo': {
      const tit = it.rotulo === 'Canto' ? it.titulo : it.ref || (it.refrao || '').split('\n')[0];
      return { rot: it.rotulo || 'Salmo', tit: tit || 'preencher salmo…', vazio: !it.refrao && !it.texto };
    }
    case 'texto': return { rot: 'Texto', tit: (it.titulo || (it.texto || '').split('\n')[0] || 'texto livre…') + (it.formas && it.breve ? ' · forma breve' : '')
      + (ehTextoDeCreio(it) && creioDoTexto(it) ? ' · ' + (CREIOS.find(c => c[0] === creioDoTexto(it))?.[1] || '') + (it.creio ? '' : ' 📌') : ''), vazio: !it.texto };
    case 'homilia': return { rot: 'Homilia', tit: [it.titulo || 'Homilia', refEvangelho(S.roteiro?.itens || [])].filter(Boolean).join(' · '), vazio: false };
    case 'imagem': return { rot: it.abertura ? 'Abertura' : 'Imagem', tit: it.titulo || (it.texto || '').split('\n')[0] || (it.imagem ? 'imagem' : 'escolher imagem…'), vazio: !it.imagem };
    case 'ordinario': {
      const p = Ordinario.parte(it.parte, formulaDoItem(it));
      if (kyrieJaDito(it)) return { rot: 'Missa', tit: `${p?.titulo || 'Senhor, tende piedade'} · já no Ato Penitencial (pula)`, vazio: false };
      const nf = p?.formula?.nome || '', fo = nf ? ' · ' + nf.replace(/:\s*".*$/, '').replace(/^Saudação /, '') : '';
      return { rot: 'Missa', tit: (p?.titulo || '?') + fo + (p?.falta ? ' (sem texto)' : ''), vazio: !!p?.falta };
    }
    case 'oracao': {
      const o = oracaoDe(it);
      return { rot: 'Oração', tit: o ? o.titulo : 'escolher oração…', vazio: !o };
    }
    case 'preces': return { rot: 'Preces', tit: it.titulo || 'Oração dos Fiéis', vazio: !(it.texto || '').trim() };
    case 'terco': return resumoTerco(it);
    case 'angelus': return resumoAngelus(it);
    case 'momento': return { rot: 'Momento', tit: it.titulo || 'escolher momento…', vazio: !(it.titulo || '').trim() };
    case 'avisos': {
      const n = avisosDoItem(it).length;
      return { rot: 'Avisos', tit: `${it.titulo || estiloAvisos().titulo} · ${n ? n + ' aviso(s)' : 'só o título'}`, vazio: false };
    }
    case 'evento': return resumoEvento(it);      // (1.9) eventos.js
    case 'eventos': return resumoShowEventos(it);
    case 'campanhas': return resumoCampanhas(it);   // (1.9.6) campanhas.js
    case 'prefacio': return { rot: 'Prefácio', tit: nomeEuc(it.prefId), vazio: !temTexto(it.prefId) };
    case 'eucaristica': return { rot: 'Or. Eucarística', tit: nomeEuc(it.oeId), vazio: !temTexto(it.oeId) };
    case 'midia': {
      const m = midiaDe(it);
      if (m?.tipo === 'apresentacao') return { rot: 'Apresentação', tit: m.nome + (m.auto ? ` · ▶ ${segundosShow(it)} s${m.repetir ? ' · ↻' : ''}` : ''), vazio: !m.slides.length };
      if (m?.tipo === 'camera') return { rot: 'Câmera', tit: m.nome, vazio: false };
      if (it.boasVindas) return { rot: 'Boas-vindas', tit: m ? m.nome : 'vídeo de boas-vindas (não encontrado)', vazio: !m };   // (1.9.6)
      return { rot: m?.tipo === 'audio' ? 'Áudio' : m ? 'Vídeo' : 'Mídia', tit: m ? m.nome : 'escolher vídeo ou áudio…', vazio: !m };
    }
  }
  return { rot: it.tipo, tit: '', vazio: true };
}

// (1.9.24, MAT-0003 do Luciano) rola a lista para o que está no ar ficar na 1ª linha (com `contexto` — o item anterior —
// ainda à vista). Não rola com texto em edição nem logo depois de o operador rolar a lista com o mouse (8 s).
// Sobra embaixo um espaço para os últimos também chegarem ao topo. Ajustes: S.config.noArNoTopo (de fábrica: ligado).
const RolouEm = new WeakMap();
addEventListener('wheel', e => { for (let n = e.target; n && n !== document.body; n = n.parentElement) RolouEm.set(n, Date.now()); }, { passive: true, capture: true });
function caixaQueRola(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && n.clientHeight > 0) return n;
  }
  return null;
}
function noArNoTopo(lista, alvo, contexto) {
  if (S.config.noArNoTopo === false || !alvo) return false;
  if (lista.querySelector('.em-edicao') || (document.activeElement?.tagName === 'TEXTAREA' && lista.contains(document.activeElement))) return false;
  const caixa = caixaQueRola(lista);
  if (!caixa) return false;
  if (Date.now() - (RolouEm.get(caixa) || 0) < 8000) return false;
  const topo = (contexto || alvo).getBoundingClientRect().top - caixa.getBoundingClientRect().top + caixa.scrollTop;
  // espaço embaixo: o suficiente para o alvo chegar ao topo mesmo sendo o último
  const falta = topo + caixa.clientHeight - caixa.scrollHeight + (parseFloat(lista.style.paddingBottom) || 0);
  lista.style.paddingBottom = falta > 0 ? Math.ceil(falta) + 'px' : '';
  caixa.scrollTop = Math.max(0, topo - 4);
  return true;
}

function renderRoteiroCab() {
  renderPreparacao();
  renderCardsRoteiros();
}

function renderRoteiroLista() {
  const el = $('#roteiroItens');
  if (silencioNoRoteiro(S.roteiro)) salvarRoteiro();   // (1.9.2) momento de silêncio depois do canto de comunhão, se ligado
  const itens = S.roteiro.itens;
  const bl = $('#btnLetrasRoteiro'); if (bl) bl.hidden = !itensSemLetras(S.roteiro).length;    // roteiro antigo, sem P./T.
  if (!itens.length) {
    el.innerHTML = '<p class="vazio">Roteiro vazio. Use <b>Folheto PDF</b>, <b>Aplicar modelo</b> ou adicione itens abaixo.</p>';
    return;
  }
  const grupos = typeof marcasGrupoLoop === 'function' ? marcasGrupoLoop(itens) : [];   // (1.9) 🔁 itens seguidos que repetem juntos
  el.innerHTML = itens.map((it, i) => {
    const r = resumoItem(it);
    const sel = S.atual && S.atual.rIdx === i;
    const [pos, off] = (grupos[i] || '').split(' ');
    const fora = !pos && it.foraDoConjunto && typeof podeRepetir === 'function' && podeRepetir(it);   // (1.9.10) Ctrl+clique
    const g = pos ? ` loop-g loop-${pos}${off ? ' loop-off' : ''}` : fora ? ' loop-fora' : '';
    const dica = !pos ? (fora ? '⛔ Fora do conjunto: repete sozinho (Ctrl+clique para pôr de volta). ' : '')
      : (off ? '✋ Conjunto desligado: a passagem para o item seguinte é manual. ' : '🔁 Repete em grupo com os itens marcados ao lado. ') + 'Ctrl+clique tira o item do conjunto. ';
    // (1.9.10) chavinha do conjunto: aparece ao passar o mouse; liga/desliga a passagem automática de todos os itens dele
    const chave = pos ? `<button data-acao="conjunto" class="loop-chave${off ? '' : ' on'}" title="${off
      ? 'Conjunto desligado (passagem manual). Clique para ligar: os itens passam sozinhos, um depois do outro'
      : 'Conjunto ligado (passa sozinho). Clique para desligar: a passagem de um item para o outro fica manual'}"><i></i></button>` : '';
    return `<div class="it ${sel ? 'sel' : ''} ${r.vazio ? 'pendente' : ''}${g}" data-i="${i}" draggable="true" title="${dica}Arraste para mudar a ordem">
      ${pos === 'ini' ? `<span class="loop-ic" title="${off ? 'Conjunto desligado' : 'Repete em grupo'}">${off ? '✋' : '🔁'}</span>` : ''}
      ${fora ? '<span class="loop-ic" title="Fora do conjunto (Ctrl+clique para pôr de volta)">⛔</span>' : ''}
      <span class="tag t-${it.tipo}">${esc(r.rot)}</span>
      <span class="tit">${esc(tirarMarcas(r.tit || ''))}</span>
      ${S.live.item === it ? '<span class="pt-vivo" title="No ar"></span>' : ''}
      <span class="acoes">
        ${chave}
        <button data-acao="subir" title="Subir">↑</button>
        <button data-acao="descer" title="Descer">↓</button>
        <button data-acao="remover" title="Remover">✕</button>
      </span></div>`;
  }).join('');
  const s = el.querySelector('.sel');
  // (1.9.24, MAT-0003) item no ar no topo do roteiro, com o anterior ainda à vista (achar rápido o seguinte se o padre pular)
  const noAr = s && S.live.item && S.atual?.item === S.live.item ? s : null;
  if (!(noAr && noArNoTopo(el, noAr, noAr.previousElementSibling))) { el.style.paddingBottom = ''; if (s) s.scrollIntoView({ block: 'nearest' }); }
  if (S.modoCards) renderCardsRoteiros();   // mantém "a preencher" dos cards em dia
}

function trocarRoteiro(r) {
  S.roteiro = r;
  S.config.roteiroAtivo = r.id;
  salvarConfig();
  if (S.atual && S.atual.rIdx >= 0) S.atual = null;
  renderRoteiroCab(); renderRoteiroLista(); renderCabecalho(); renderSlides();
  renderLocalRoteiro();
  if (typeof baseHistorico === 'function') baseHistorico(r);
  aoTrocarCapela();   // tema escolhido na hora vale só para o roteiro em que foi escolhido
  enviarLayout();     // a apresentação do telão segue o local do roteiro
}

function adicionarAoRoteiro(item) {
  const itens = S.roteiro.itens;
  // depois do item aberto no roteiro; aberto pela aba Orações/Cantos: depois do último item do roteiro que estava aberto
  const ult = itens.indexOf(S.ultimoDoRoteiro);
  const pos = S.atual && S.atual.rIdx >= 0 ? S.atual.rIdx + 1 : ult >= 0 ? ult + 1 : itens.length;
  itens.splice(pos, 0, item);
  salvarRoteiro();
  return pos;
}

const LAYOUTS_IMG = [
  ['esquerda', 'Imagem à esquerda'],
  ['direita', 'Imagem à direita'],
  ['acima', 'Imagem em cima'],
  ['fundo', 'Imagem de fundo'],
  ['so', 'Só a imagem'],
  ['capa', 'Capa do folheto'],     // fundo branco; 1ª linha = título (vermelho), as outras em azul; linha com "Ano A – nº…" ou data = em cima, pequena
];

// Coloca a imagem no item "Imagem + texto" aberto (escolhida, colada ou arrastada)
async function definirImagemDoItem(arquivo) {
  const it = S.atual?.item;
  if (!it || it.tipo !== 'imagem' || !arquivo) return;
  try {
    it.imagem = await reduzirImagem(arquivo, 1920, 0.88);
  } catch (e) { return toast(e.message); }
  if (S.atual.rIdx >= 0) { salvarRoteiro(); renderRoteiroLista(); }
  atualizarSlides();
  renderCabecalho();
}

function novoItem(tipo) {
  const base = { id: uid(), tipo };
  switch (tipo) {
    case 'canto': return { ...base, momento: 'Outros', cantoId: '' };
    case 'leitura': return { ...base, titulo: 'Leitura', ref: '', evangelho: false };
    case 'salmo': return { ...base, titulo: 'Salmo Responsorial', ref: '', refrao: '', texto: '' };
    case 'texto': return { ...base, titulo: '', texto: '' };
    // (1.7.6, ideia do Thiago) Antífona do Missal: de Entrada ou da Comunhão, pelo lugar onde entra no roteiro
    case 'antifona': return { ...base, tipo: 'texto', antifona: true, titulo: tipoAntifona() === 'comunhao' ? 'Antífona da Comunhão' : 'Antífona de Entrada', texto: '' };
    // (1.7.7, ideia do Thiago) Intenções da Missa (nomes dos falecidos, ação de graças…), lidas no começo
    case 'intencoes': return { ...base, tipo: 'texto', intencoes: true, titulo: 'Intenções da Missa', texto: '' };
    // (1.8.10, pedido do Luciano) item avulso: começa em "Só a imagem" (banner/flyer antes da Missa); a Abertura do folheto define o próprio layout
    case 'imagem': return { ...base, titulo: '', imagem: '', layout: 'so', escurecer: 45, texto: '' };
    case 'homilia': return { ...base, titulo: 'Homilia', texto: '', usarCapa: true, mostrarRef: true };
    case 'ordinario': return { ...base, parte: 'saudacao' };
    case 'midia': return { ...base, midiaId: '', loop: false };
    case 'oracao': return { ...base, oracaoId: '' };
    case 'angelus': return base;
    case 'momento': return { ...base, titulo: '', sub: '' };
    case 'ladainha': return itemCantoDeOracao('Ladainha', oracoesDoMomento('Ladainha').find(o => /Nossa Senhora/.test(o.titulo)) || oracoesDoMomento('Ladainha')[0]);
    case 'preces': return { ...base, titulo: 'Oração dos Fiéis', resposta: 'Senhor, escutai a nossa prece.', convite: '', texto: '', conclusao: '' };
    case 'avisos': return { ...base, titulo: '', extras: '', programados: true };
    // (1.9) evento da aba 🎉 Eventos: já vem com o próximo (dá para trocar no cabeçalho)
    case 'evento': return { ...base, eventoId: eventosPorVir()[0]?.id || '' };
    // (1.9) "Apresentar eventos": os eventos por vir já marcados; 10 s cada; recomeça do início ao terminar
    // (1.9.5) o item novo vem com a última configuração usada (segundos, recomeçar, som, todos por vir)
    case 'eventos': { const p = S.config.showEventosPadrao || {};
      return { ...base, titulo: 'Apresentar eventos', eventoIds: eventosPorVir().map(e => e.id), segundos: p.segundos ?? 10, repetir: p.repetir ?? true,
        ...(p.audioId ? { audioId: p.audioId } : {}), ...(p.todosPorVir ? { todosPorVir: true } : {}) }; }
    // (1.9.6) 💝 Campanhas: todas as abertas (atualiza sozinho), 12 s cada, recomeça do início
    case 'campanhas': return { ...base, titulo: 'Campanhas', todasAtivas: true, campanhaIds: [], segundos: 12, repetir: true };
  }
}

// Onde a antífona vai entrar (depois do item aberto): da Liturgia Eucarística em diante é a da Comunhão
function tipoAntifona() {
  const itens = S.roteiro?.itens || [];
  const ate = S.atual && S.atual.rIdx >= 0 ? S.atual.rIdx : itens.length - 1;
  const eucaristica = i => ['eucaristica', 'prefacio'].includes(i.tipo) || ['Ofertório', 'Santo', 'Cordeiro', 'Comunhão'].includes(i.momento) ||
    (i.tipo === 'ordinario' && /pai-nosso|cordeiro|rito-comunhao|eis-cordeiro/.test(i.parte || ''));
  return itens.slice(0, ate + 1).some(eucaristica) ? 'comunhao' : 'entrada';
}

// Item avulso (aberto pelas abas) → item de roteiro
function itemParaRoteiro(it) {
  switch (it.tipo) {
    case 'biblia': return { id: uid(), tipo: 'leitura', titulo: 'Leitura', ref: it.ref, evangelho: false };
    case 'canto': {
      const c = S.cantos.find(c => c.id === it.cantoId);
      return { id: uid(), tipo: 'canto', momento: c?.momento || 'Outros', cantoId: it.cantoId };
    }
    case 'oracao': {        // Ladainha/Sequência vai como item rezado-ou-cantado (como o Glória)
      const o = oracaoDe(it), m = o && Object.keys(MOMENTOS_COM_ORACAO).find(k => oracoesDoMomento(k).includes(o));
      if (m) return itemCantoDeOracao(m, o);
      return { ...structuredClone(it), id: uid() };
    }
    default: return { ...structuredClone(it), id: uid() };
  }
}

// =====================================================================
// Cantos
// =====================================================================

function renderCantos() {
  if (typeof preencherMomentos === 'function') preencherMomentos();
  const termo = semAcento($('#buscaCanto').value.trim());
  const mom = $('#filtroMomento').value;
  // Visão: ⭐ Favoritos (os que a paróquia usa) ou Acervo completo (fonte de consulta) — cifras.js
  const visao = visaoCantos(), nFav = S.cantos.filter(c => c.favorito).length;
  $('#visaoCantos').innerHTML = nFav ? `<button data-visao="favoritos" class="${visao === 'favoritos' ? 'sel' : ''}">⭐ Favoritos <span class="n">${nFav}</span></button>` +
    `<button data-visao="acervo" class="${visao === 'acervo' ? 'sel' : ''}">📚 Acervo completo <span class="n">${S.cantos.length}</span></button>`
    : '<span class="sutil pequeno">Dica: marque ☆ nos cantos com cifra que a paróquia usa — eles ficam em "Favoritos", fáceis de achar.</span>';
  const soFav = visao === 'favoritos';
  const semCifra = soFav ? favoritosSemCifra().length : 0;
  if (!semCifra) S.soFavSemCifra = false;
  if (semCifra) $('#visaoCantos').innerHTML += `<button data-semcifra class="aviso-semcifra ${S.soFavSemCifra ? 'sel' : ''}"
    title="Favoritos sem cifra: cole a cifra ou tire dos favoritos (só se favorita canto com cifra)">⚠ ${semCifra} sem cifra</button>`;
  const lista = S.cantos
    .filter(c => !soFav || c.favorito)
    .filter(c => !S.soFavSemCifra || !temCifra(c))
    .filter(c => !mom || (c.momento || 'Outros') === mom)
    .filter(c => !termo || (/^\d+[a-z]?$/.test(termo.replace(/^n[ºo°]?\s*/, '').replace('-', ''))
      ? String(c.numero || '').replace('-', '').toLowerCase() === termo.replace(/^n[ºo°]?\s*/, '').replace('-', '')   // "150" ou "nº 150" = número do cancioneiro
      : semAcento(`${c.titulo} ${c.autor} ${c.cd || ''} ${c.refrao || ''} ${c.letra}`).includes(termo)))
    .sort(porTitulo);
  const el = $('#listaCantos');
  const bruto = $('#buscaCanto').value.trim();
  // Com algo digitado: oferece buscar na internet e cadastrar
  const web = bruto ? `<div class="busca-web">
      <p>${lista.length ? 'Não é esse?' : `Nenhum canto "${esc(bruto)}" no seu banco.`}</p>
      <button data-cmd="buscarLC" title="Pesquisa só no site Letras Católicas (letrascatolicas.com.br)">🔎 Buscar no Letras Católicas</button>
      <button data-cmd="buscarWeb">🌐 Buscar na internet</button>
      <button data-cmd="cadastrar" class="primario">Cadastrar "${esc(bruto.length > 30 ? bruto.slice(0, 30) + '…' : bruto)}"</button>
    </div>` : '';
  if (!S.cantos.length && !bruto) { el.innerHTML = '<p class="vazio">Nenhum canto ainda. Digite o nome de um canto acima, clique em <b>Novo</b> ou importe um folheto.</p>'; return; }
  const selId = S.atual && S.atual.rIdx < 0 && S.atual.item.tipo === 'canto' ? S.atual.item.cantoId : null;
  const linha = (c, tag = true) => `<div class="it ${c.id === selId ? 'sel' : ''}" data-id="${c.id}" title="Duplo clique para editar">
      <button class="estrela ${c.favorito ? 'on' : ''} ${temCifra(c) ? '' : 'sem-cifra'}" data-fav="${c.id}" title="${c.favorito ? 'Tirar dos favoritos' + (temCifra(c) ? '' : ' (este favorito está sem cifra)') : temCifra(c) ? 'Marcar como favorito' : 'Sem cifra: cadastre a cifra para favoritar'}">${c.favorito ? '★' : '☆'}</button>
      ${tag ? `<span class="tag t-canto">${esc(c.momento || 'Outros')}</span>` : ''}<span class="tit">${esc(c.titulo)}${fichaCanto(c) ? `<small class="ficha">${esc(fichaCanto(c))}</small>` : ''}</span>${c.cifra ? '<span class="sutil pequeno" title="Tem cifra para os músicos">🎸</span>' : ''}${c.numero ? `<span class="sutil pequeno" title="${esc(c.fonte || '')}">nº ${esc(c.numero)}</span>` : ''}</div>`;
  // Nos favoritos, a busca mostra também o que há no acervo (abaixo)
  const doAcervo = soFav && termo ? S.cantos.filter(c => !c.favorito && (!mom || (c.momento || 'Outros') === mom) &&
    semAcento(`${c.titulo} ${c.autor} ${c.cd || ''} ${c.refrao || ''} ${c.letra}`).includes(termo)).sort(porTitulo) : [];
  if (termo || mom) {
    el.innerHTML = lista.map(c => linha(c)).join('') +
      (doAcervo.length ? `<div class="sep-acervo">📚 No acervo completo (${doAcervo.length})</div>` + doAcervo.slice(0, 80).map(c => linha(c)).join('') : '') +
      (soFav && !lista.length && !doAcervo.length && !bruto ? '<p class="vazio">Nenhum favorito neste momento da Missa.</p>' : '') + web;
    return;
  }
  // Sem busca nem filtro: uma pasta por momento da Missa (começam fechadas; clique abre/fecha)
  el.innerHTML = momentosCantos().map(m => {
    const l = lista.filter(c => (c.momento || 'Outros') === m);
    if (!l.length) return '';
    const chave = (soFav ? 'fav:' : 'canto:') + m;        // nos favoritos, as pastas começam abertas
    const f = Recolher.fechado(chave, !soFav);
    return `<button class="pasta" data-pasta="${esc(m)}" data-chave="${esc(chave)}"><span class="seta">${f ? '▸' : '▾'}</span>📁 ${esc(m)}<span class="n">${l.length}</span></button>
      ${f ? '' : `<div class="pasta-itens">${l.map(c => linha(c, false)).join('')}</div>`}`;
  }).join('');
}

// Organiza uma letra colada da internet ou do Holyrics: tira cifras, acha refrão e autor
function organizarColado(bruto) {
  const norm = s => semAcento(s).replace(/[^a-z0-9]+/g, ' ').trim();
  const acorde = /^[A-G][#b]?(?:m|M|maj|min|sus|dim|aug|add|°|º)?\d*(?:\([^)]*\))?(?:\/[A-G][#b]?)?$/;
  // (1.9.3) a mesma regra do "Montar a letra a partir da cifra" (cifras.js), que conhece mais formatos de acorde
  const ehCifra = t => typeof ehLinhaDeAcordes === 'function' ? ehLinhaDeAcordes(t)
    : t.split(/\s+/).every(x => acorde.test(x) || /^[|\-–.x:]+$/i.test(x));
  let autor = '';
  const linhas = [];
  for (const l of (bruto || '').replace(/\r/g, '').split('\n')) {
    const t = l.trim();
    const m = t.match(/^(?:composi[cç][aã]o|compositor(?:es)?|autor(?:es|a)?|letra e m[uú]sica|letra)\s*(?:de|:|-)\s*(.+)$/i);
    if (m) { autor = autor || m[1].trim(); continue; }
    if (t && ehCifra(t)) continue;
    // marcações de cifra: "Intro: G D", "[Solo]", "Tom: G", "Ponte"
    if (/^\[?(intro|introdu[cç][aã]o|solo|ponte|tom|riff|dedilhado)\]?\s*([:\-].*)?$/i.test(t)) continue;
    linhas.push(l.replace(/\s+$/, ''));
  }
  const marca = /^\s*(?:\[?refr[aã]o\]?|r\s*[.:]|coro)\s*[:.\-–]?\s*/i;
  let refrao = '';
  const estrofes = [];
  for (const b of linhas.join('\n').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean)) {
    if (marca.test(b)) {
      const t = b.replace(marca, '').trim();
      if (t && !refrao) refrao = t;
      else if (t && norm(t) !== norm(refrao)) estrofes.push(t);
      continue;   // marcação sozinha ("Refrão") = repetir o refrão, que já é automático
    }
    estrofes.push(b);
  }
  if (!refrao) {                       // sem marcação: o bloco que se repete é o refrão
    const cont = new Map();
    for (const b of estrofes) cont.set(norm(b), (cont.get(norm(b)) || 0) + 1);
    refrao = estrofes.find(b => cont.get(norm(b)) > 1) || '';
  }
  const kR = refrao ? norm(refrao) : null;
  const vistas = new Set();
  const letra = estrofes
    .filter(b => norm(b) !== kR && !vistas.has(norm(b)) && vistas.add(norm(b)))
    .map(b => b.replace(/^\d+[.)]\s*/, ''));
  // Primeiro bloco com uma linha curta costuma ser o título
  let titulo = '';
  if (letra.length > 1 && !letra[0].includes('\n') && letra[0].length <= 60) titulo = letra.shift();
  // o canto começa pelo refrão ou pela 1ª estrofe? (o primeiro bloco depois do título)
  let comecaPor = '';
  if (refrao) {
    const blocos = linhas.join('\n').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean)
      .filter(b => !(titulo && norm(b) === norm(titulo)));
    const p = blocos[0] || '';
    comecaPor = marca.test(p) || norm(p) === kR ? 'refrao' : 'estrofe';
  }
  return { titulo, autor, refrao, letra: letra.join('\n\n'), comecaPor };
}

let aoSalvarCanto = null;

function abrirEditorCanto(canto, momento, aoSalvar) {
  const f = $('#formCanto');
  const c = canto || { id: '', titulo: '', autor: '', momento: momento || 'Outros', refrao: '', letra: '' };
  f.dataset.id = c.id;
  f.titulo.value = c.titulo;
  f.autor.value = c.autor || '';
  f.momento.value = c.momento || 'Outros';
  f.refrao.value = c.refrao || '';
  f.letra.value = c.letra || '';
  f.comecaPor.value = c.comecaPor === 'estrofe' ? 'estrofe' : 'refrao';
  f.favorito.checked = !!c.favorito;
  f.cd.value = c.cd || '';
  f.tom.value = c.tom || '';
  f.cifra.value = c.cifra || '';
  travarFavoritoSemCifra();
  $('#cxCifra').open = !!c.cifra;
  abrirPartituraNoEditor(c);            // partituras.js
  $('#btnExcluirCanto').hidden = !c.id;
  aoSalvarCanto = aoSalvar || null;
  const dlg = $('#dlgCanto');
  dlg.returnValue = '';
  dlg.showModal();
  f.titulo.focus();
}

// ⭐ no editor: só com cifra. Um favorito antigo sem cifra continua marcado (dá para desmarcar), mas não se marca de novo.
function travarFavoritoSemCifra() {
  const f = $('#formCanto'), sem = !f.cifra.value.trim();
  if (sem && !f.favorito.checked) f.favorito.disabled = true;
  else f.favorito.disabled = false;
  f.favorito.closest('label').title = sem ? 'Cole a cifra (em "🎸 Cifra para os músicos") para poder favoritar'
    : 'Os favoritos aparecem primeiro na aba Cantos e na escolha do canto do roteiro';
}

async function salvarCantoDoEditor() {
  const f = $('#formCanto');
  const antigo = S.cantos.find(x => x.id === f.dataset.id) || {};
  if (f.favorito.checked && !f.cifra.value.trim() && !antigo.favorito) f.favorito.checked = false;
  const c = {
    ...antigo,                      // mantém o que o editor não mostra (nº e fonte do cancioneiro, origem…)
    id: f.dataset.id || uid(),
    titulo: f.titulo.value.trim(),
    autor: f.autor.value.trim(),
    momento: f.momento.value,
    refrao: f.refrao.value.replace(/\r/g, '').trim(),
    letra: f.letra.value.replace(/\r/g, '').trim(),
    comecaPor: f.comecaPor.value === 'estrofe' ? 'estrofe' : '',      // '' = começa pelo refrão (o padrão)
    favorito: f.favorito.checked,
    cd: f.cd.value.trim(),
    tom: f.tom.value.trim(),
    cifra: f.cifra.value.replace(/\r/g, '').replace(/\s+$/, ''),
  };
  await DB.salvar('cantos', c);
  await salvarPartituraDoCanto(c);      // partituras.js: só se mexeu na partitura
  const i = S.cantos.findIndex(x => x.id === c.id);
  if (i < 0) S.cantos.push(c); else S.cantos[i] = c;
  if (aoSalvarCanto) aoSalvarCanto(c);
  aposMudarCantos();
  toast('Canto salvo.');
}

function aposMudarCantos() {
  renderCantos();
  renderRoteiroLista();
  if (S.atual) { atualizarSlides(); renderCabecalho(); }
}

// (MAT-0023) Só cai para windows-1252 quando o arquivo NÃO é UTF-8 válido — antes bastava um '�'
// legítimo guardado num texto para o arquivo inteiro ser relido errado (acentos trocados).
async function lerTexto(arquivo) {
  const buf = await arquivo.arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch { return new TextDecoder('windows-1252').decode(buf); }
}
// (MAT-0023) .json do programa (backup, textos ✝) é sempre gravado em UTF-8: lê sempre assim.
async function lerJson(arquivo) {
  return JSON.parse(new TextDecoder('utf-8').decode(await arquivo.arrayBuffer()));
}

async function importarTxt(arquivos) {
  let n = 0;
  for (const a of arquivos) {
    const letra = (await lerTexto(a)).replace(/\r/g, '').trim();
    if (!letra) continue;
    const c = { id: uid(), titulo: a.name.replace(/\.[^.]+$/, ''), autor: '', momento: 'Outros', letra };
    await DB.salvar('cantos', c);
    S.cantos.push(c);
    n++;
  }
  aposMudarCantos();
  toast(`${n} canto(s) importado(s). Ajuste o momento da Missa de cada um.`);
}

// =====================================================================
// Bíblia
// =====================================================================

function renderBiblia() {
  const tem = !!S.biblia;
  $('#bibliaVazia').hidden = tem;
  $('#bibliaConteudo').hidden = !tem;
  if (!tem) return;
  $('#selBiblia').innerHTML = S.biblias.map(b =>
    `<option value="${b.id}" ${b === S.biblia ? 'selected' : ''}>${esc(b.nome)} (${b.livros.length} livros)</option>`).join('');
  $('#resBusca').innerHTML = '';
}

const refLivro = l => l.sigla || l.nome;

// Posição atual do navegador da Bíblia (livro e capítulo)
S.nav = { li: 0, c: 1 };

// Abre um capítulo inteiro; `verso` (opcional) deixa esse versículo selecionado
function abrirCapitulo(li, c, verso) {
  const l = S.biblia?.livros[li];
  if (!l) return;
  if (!l.caps.some(x => x.n === c)) c = l.caps[0]?.n || 1;
  S.nav = { li, c };
  abrirItem({ tipo: 'biblia', ref: `${refLivro(l)} ${c}`, li, c });
  if (verso != null) {
    S.atual.idx = S.atual.slides.findIndex(s => s.versos && s.versos.some(v => v.n === verso));
    renderSlides();
  }
}

function irReferencia() {
  const txt = $('#refBiblia').value.trim();
  if (!txt || !S.biblia) return;
  const r = Biblia.resolver(S.biblia, txt);
  $('#refErro').textContent = r.erro || '';
  if (r.erro) return;
  S.nav = { li: S.biblia.livros.indexOf(r.livro), c: r.versos[0].c };
  abrirItem({ tipo: 'biblia', ref: txt, ...S.nav });
}

// ---------- Navegador (livros / capítulos / versículos) ----------

const SIGLAS_NT = new Set(Biblia.CATALOGO.slice(Biblia.CATALOGO.findIndex(c => c.abrev === 'Mt')).map(c => c.abrev));

function renderNavBiblia() {
  const el = $('#navBiblia');
  const it = S.atual?.item;
  if (!S.biblia || it?.tipo !== 'biblia') { el.innerHTML = ''; return; }
  const livros = S.biblia.livros;
  const li = it.li ?? S.nav.li, c = it.c ?? S.nav.c;
  const l = livros[li];
  const cap = l?.caps.find(x => x.n === c);
  const inicioNT = livros.findIndex(x => SIGLAS_NT.has(x.sigla));
  const vivos = S.live.item === it && S.live.slide?.versos ? new Set(S.live.slide.versos.map(v => v.n)) : new Set();
  const foco = S.atual.slides[S.atual.idx]?.versos?.map(v => v.n) || [];

  el.innerHTML = `
    <section class="nav-sec">
      <div class="nav-tit">Livros (${livros.length})</div>
      <div class="livros">${livros.map((x, i) => `
        <button class="livro ${inicioNT >= 0 && i >= inicioNT ? 'nt' : ''} ${i === li ? 'sel' : ''}" data-li="${i}" title="${esc(x.nome)}">
          <span class="nm">${esc(x.nome.replace(/\s*\(.*\)\s*$/, ''))}</span><small>${x.caps.length} cap.</small>
        </button>`).join('')}</div>
    </section>
    <section class="nav-sec">
      <div class="nav-tit">Capítulo</div>
      <div class="nav-sub"><b>${esc(l?.nome)}</b> — ${l?.caps.length || 0} capítulo(s)</div>
      <div class="chips">${(l?.caps || []).map(x => `<button class="chip ${x.n === c ? 'sel' : ''}" data-c="${x.n}">${x.n}</button>`).join('')}</div>
    </section>
    <section class="nav-sec">
      <div class="nav-tit">Versículo</div>
      <div class="nav-sub"><b>${esc(l?.nome)} ${c}</b> — ${cap?.vs.length || 0} versículo(s) · clique no texto para projetar</div>
      <div class="chips">${(cap?.vs || []).map(v => `<button class="chip ${vivos.has(v.n) ? 'vivo' : ''} ${foco.includes(v.n) ? 'sel' : ''}" data-v="${v.n}">${v.n}</button>`).join('')}</div>
    </section>`;
}

function cliqueNavBiblia(e) {
  const b = e.target.closest('button');
  if (!b || !S.biblia) return;
  const it = S.atual?.item;
  const li = it?.li ?? S.nav.li, c = it?.c ?? S.nav.c;
  if (b.dataset.li != null) abrirCapitulo(+b.dataset.li, 1);
  else if (b.dataset.c != null) abrirCapitulo(li, +b.dataset.c);
  else if (b.dataset.v != null) {
    const v = +b.dataset.v;
    // se o trecho aberto não tem esse versículo, abre o capítulo inteiro
    const i = S.atual.slides.findIndex(s => s.versos && s.versos.some(x => x.n === v));
    if (i < 0) return abrirCapitulo(li, c, v);
    S.atual.idx = i;
    renderSlides();
  }
}

function buscarNaBiblia() {
  const termo = $('#buscaBiblia').value.trim();
  const el = $('#resBusca');
  if (!termo || !S.biblia) { el.innerHTML = ''; return; }
  const res = Biblia.buscar(S.biblia, termo, 200);
  if (!res.length) { el.innerHTML = '<p class="vazio">Nada encontrado.</p>'; return; }
  el.innerHTML = (res.length === 200 ? '<p class="sutil pequeno">Mostrando os 200 primeiros resultados.</p>' : '') +
    res.map(r => {
      const l = S.biblia.livros[r.li];
      const t = r.t.length > 150 ? r.t.slice(0, 150) + '…' : r.t;
      return `<div class="it" data-li="${r.li}" data-c="${r.c}" data-n="${r.n}"><span class="tag t-leitura">${esc(refLivro(l))} ${r.c},${r.n}</span><span class="tit">${esc(t)}</span></div>`;
    }).join('');
}

// A Bíblia do Pe. Antônio Pereira de Figueiredo (domínio público) vem junto com o programa (dados/biblia-figueiredo.xml).
// Entra sozinha quando o computador não tem nenhuma Bíblia. Fica só neste computador (não sobe para a nuvem: todos já a têm)
// e com data zero, para perder para qualquer Bíblia que venha da nuvem; se a nuvem trouxer a mesma Bíblia, esta sai.
const ID_BIBLIA_JUNTO = 'figueiredo-1866';
async function bibliaQueVemJunto() {
  try {
    const todas = await DB.todos('biblias');
    const junto = todas.find(b => b.id === ID_BIBLIA_JUNTO);
    if (junto && todas.some(b => b.id !== ID_BIBLIA_JUNTO && b.nome === junto.nome)) {
      await DB.remover('biblias', ID_BIBLIA_JUNTO, { daNuvem: true });
      if (S.config.bibliaAtiva === ID_BIBLIA_JUNTO) { delete S.config.bibliaAtiva; salvarConfig(); }
      return;
    }
    if (todas.length) return;
    statusAbertura('Preparando a Bíblia…');
    const r = await fetch('dados/biblia-figueiredo.xml');
    if (!r.ok) return;
    const b = Biblia.parseZefania(await r.text(), 'Bíblia Sagrada');
    b.id = ID_BIBLIA_JUNTO;
    b.atualizado = 0;
    b.junto = true;
    await DB.salvar('biblias', b, { daNuvem: true });
  } catch (e) { console.warn('Bíblia que vem junto:', e); }
}

async function importarBiblia(arquivo) {
  try {
    toast('Lendo a Bíblia…');
    const b = await Biblia.importarArquivo(arquivo);
    await DB.salvar('biblias', b);
    Biblia.indexar(b);
    S.biblias.push(b);
    S.biblia = b;
    S.config.bibliaAtiva = b.id;
    salvarConfig();
    renderBiblia();
    if (S.atual) { atualizarSlides(); renderCabecalho(); }
    const versos = b.livros.reduce((s, l) => s + l.caps.reduce((t, c) => t + c.vs.length, 0), 0);
    toast(`"${b.nome}" importada: ${b.livros.length} livros, ${versos.toLocaleString('pt-BR')} versículos.`);
  } catch (err) {
    alert('Não foi possível importar a Bíblia:\n' + err.message);
  }
}

// =====================================================================
// Folheto (PDF) e arrastar-e-soltar
// =====================================================================

function momentoDoTitulo(titulo) {
  const n = semAcento(titulo);
  const mapa = [[/entrada|abertura/, 'Entrada'], [/oferta|ofertorio|oferendas/, 'Ofertório'], [/comunhao/, 'Comunhão'], [/acao de gracas/, 'Ação de Graças'],
    [/final/, 'Final'], [/gloria/, 'Glória'], [/santo/, 'Santo'], [/cordeiro/, 'Cordeiro'], [/aspersao/, 'Aspersão'], [/penitencial|piedade/, 'Ato Penitencial'],
    [/maria|mariano/, 'Mariano'], [/adoracao/, 'Adoração']];
  return (mapa.find(([re]) => re.test(n)) || [0, 'Outros'])[1];
}

// Título de um canto sem nome: a primeira linha do refrão (ou da 1ª estrofe)
function tituloDoCanto(refrao, letra) {
  let t = ((refrao || dividir(letra)[0] || '').split('\n')[0] || 'Canto').replace(/[.,;:!?…]+$/, '').trim();
  if (t.length > 60) t = t.slice(0, 60).replace(/\s+\S*$/, '') + '…';
  return t;
}

const chaveDoCanto = (refrao, letra) => semAcento((refrao || '') + ' ' + (letra || '')).replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 120);

// Salva no banco os cantos que vieram no folheto e faz o roteiro apontar para eles
const primeiraLinha = c => ((c.refrao || dividir(c.letra)[0] || '').split('\n')[0] || '').replace(/[.,;:!?…]+$/, '').trim();

function procurarNomeNaWeb(c) {
  window.open('https://www.google.com/search?q=' + encodeURIComponent(`"${primeiraLinha(c)}" canto letra`), '_blank');
}

function abrirNomeacao(cantos) {
  $('#listaNomes').innerHTML = cantos.map(c => `
    <div class="nome-canto" data-id="${c.id}">
      <span class="tag t-canto">${esc(c.momento)}</span>
      <input value="${esc(c.titulo)}" aria-label="Nome do canto">
      <button type="button" data-procurar title="Pesquisar pela primeira linha da letra">Procurar</button>
      <span class="trecho">“${esc(primeiraLinha(c))}…”${c.autor ? ' — ' + esc(c.autor) : ''}</span>
    </div>`).join('');
  const dlg = $('#dlgNomes');
  dlg.returnValue = '';
  dlg.showModal();
  $('#listaNomes input')?.select();
}

async function salvarNomes() {
  for (const row of $$('#listaNomes .nome-canto')) {
    const c = S.cantos.find(x => x.id === row.dataset.id);
    const nome = row.querySelector('input').value.trim();
    if (!c || !nome || nome === c.titulo) continue;
    c.titulo = nome;
    await DB.salvar('cantos', c);
  }
  aposMudarCantos();
  toast('Nomes salvos.');
}

async function salvarCantosDoFolheto(itens, creditos) {
  let novos = 0, existentes = 0;
  const cantosNovos = [];
  const saida = [];
  for (const it of itens) {
    if (!(it.tipo === 'salmo' && it.rotulo === 'Canto' && /canto/i.test(it.titulo))) { saida.push(it); continue; }
    const chave = chaveDoCanto(it.refrao, it.texto);
    let c = S.cantos.find(x => chaveDoCanto(x.refrao, x.letra) === chave);
    const momento = momentoDoTitulo(it.titulo);
    if (c) existentes++;
    else {
      c = { id: uid(), titulo: tituloDoCanto(it.refrao, it.texto), autor: creditos[momento] || '', momento, refrao: it.refrao, letra: it.texto, origem: 'folheto' };
      await DB.salvar('cantos', c);
      S.cantos.push(c);
      cantosNovos.push(c);
      novos++;
    }
    saida.push({ tipo: 'canto', momento, cantoId: c.id, ...(it.numFolheto ? { numFolheto: it.numFolheto } : {}) });
  }
  return { itens: separarCantaveis(saida) || saida, novos, existentes, cantosNovos };
}

// O folheto traz o Santo no meio do texto da Oração Eucarística ("…a uma só voz:\nT. Santo, Santo, Santo, …").
// Ele vira um item próprio, de canto: fica "rezado" (o texto do folheto) até alguém escolher um canto para ele.
// A Oração Eucarística fica em duas partes: Diálogo e Prefácio | Santo | a oração.
const RX_SANTO = /^\s*(?:T\.\s*|—\s*)?Santo,?\s+Santo\b/i;
function separarSanto(itens) {
  if (itens.some(i => (i.tipo === 'canto' && i.momento === 'Santo') || (i.tipo === 'ordinario' && i.parte === 'santo'))) return null;
  const k = itens.findIndex(i => i.tipo === 'texto' && /eucar/i.test(i.titulo || '') && (i.texto || '').split('\n').some(l => RX_SANTO.test(l)));
  if (k < 0) return null;
  const it = itens[k], linhas = it.texto.split('\n');
  const a = linhas.findIndex(l => RX_SANTO.test(l));
  let b = a;
  while (b + 1 < linhas.length && linhas[b + 1].trim()) b++;           // o Santo vai até a linha em branco
  const antes = linhas.slice(0, a).join('\n').trim();
  const santo = desfazerHifens(linhas.slice(a, b + 1).join('\n').trim());
  const depois = linhas.slice(b + 1).join('\n').trim();
  const novos = [];
  if (antes) novos.push({ ...it, id: uid(), titulo: 'Diálogo e Prefácio', texto: antes });
  novos.push({ id: uid(), tipo: 'canto', momento: 'Santo', cantoId: '', textoRezado: santo });
  if (depois) novos.push({ ...it, texto: depois });
  return [...itens.slice(0, k), ...novos, ...itens.slice(k + 1)];
}

// Sílaba partida que sobrou do PDF com espaço depois do hífen ("Hosa- na", "peregri- nação", "Apósto- los") → junta.
// Pronome de verbo ("Ensinai- nos", "amá- lo") fica como está.
function desfazerHifens(t) {
  return (t || '').replace(/(\p{L}{2,})- (\p{Ll}{2,})/gu, (m, a, b) =>
    /^(nos|vos|lhes?|se|me|te)$/.test(b) || (/^(lo|la|los|las|no|na)$/.test(b) && /[áâéêíóôú]$/i.test(a)) ? m : a + b);
}

// Ato Penitencial, Glória e Cordeiro também podem ser cantados ou rezados: como o Santo, viram item de canto
// "rezado" (o texto do folheto) até alguém escolher um canto.
const temMomento = (itens, momento, parte) => itens.some(i => (i.tipo === 'canto' && i.momento === momento) || (i.tipo === 'ordinario' && i.parte === parte));
const itemRezado = (it, momento, texto, extra = {}) => ({ id: it?.id || uid(), tipo: 'canto', momento, cantoId: '', textoRezado: desfazerHifens(texto.trim()),
  ...(it?.numFolheto ? { numFolheto: it.numFolheto } : {}), ...extra });

// (1.9.25, MAT-0007) O "Senhor, tende piedade" das partes fixas vira item de canto "rezado" (como o Glória): fica o texto
// rezado até alguém escolher uma música do momento Ato Penitencial. kyrie: true = é o Kyrie (a 3ª fórmula o pula, se rezado).
const ehKyrie = i => (i?.tipo === 'ordinario' && i.parte === 'kyrie') || (i?.tipo === 'canto' && !!i.kyrie);
function kyrieCantavel(itens) {
  const k = itens.findIndex(i => i.tipo === 'ordinario' && i.parte === 'kyrie');
  const p = k >= 0 && Ordinario.parte('kyrie');
  if (!p) return null;
  return [...itens.slice(0, k), itemRezado(itens[k], 'Ato Penitencial', p.slides.join('\n\n'), { kyrie: true }), ...itens.slice(k + 1)];
}

function separarGloria(itens) {
  if (temMomento(itens, 'Glória', 'gloria')) return null;
  const k = itens.findIndex(i => i.tipo === 'texto' && /hino de louvor|^gloria/.test(semAcento(i.titulo || '')) && /gl[oó]ria a deus nas alturas/i.test(i.texto || ''));
  if (k < 0) return null;
  return [...itens.slice(0, k), itemRezado(itens[k], 'Glória', itens[k].texto), ...itens.slice(k + 1)];
}

// Cantado, o canto entra no lugar das invocações ("…tende piedade de nós"); o convite antes e a absolvição depois ficam
function separarPenitencial(itens) {
  if (temMomento(itens, 'Ato Penitencial', 'kyrie')) return null;
  const k = itens.findIndex(i => i.tipo === 'texto' && /penitencial/.test(semAcento(i.titulo || '')) && /piedade/i.test(i.texto || ''));
  if (k < 0) return null;
  const texto = itens[k].texto.trim(), blocos = texto.split(/\n\s*\n/);
  const pied = blocos.map((b, j) => /piedade/i.test(b) ? j : -1).filter(j => j >= 0);
  const extra = { textoAntes: blocos.slice(0, pied[0]).join('\n\n'), textoDepois: blocos.slice(pied[pied.length - 1] + 1).join('\n\n') };
  return [...itens.slice(0, k), itemRezado(itens[k], 'Ato Penitencial', texto, extra), ...itens.slice(k + 1)];
}

// O Cordeiro: se vier dentro de um texto do folheto, sai dele; se o folheto nem o traz, entra o do Ordinário,
// depois do Rito da Comunhão (ou antes do canto de Comunhão)
const RX_CORDEIRO = /^\s*(?:T\.\s*|—\s*)?Cordeiro de Deus,? que tirais/i;
function separarCordeiro(itens) {
  if (temMomento(itens, 'Cordeiro', 'cordeiro')) return null;
  const k = itens.findIndex(i => i.tipo === 'texto' && (i.texto || '').split('\n').some(l => RX_CORDEIRO.test(l)));
  if (k >= 0) {
    const it = itens[k], linhas = it.texto.split('\n');
    const a = linhas.findIndex(l => RX_CORDEIRO.test(l));
    let b = linhas.findIndex((l, j) => j >= a && /dai-nos a paz/i.test(l));
    if (b < 0) { b = a; while (b + 1 < linhas.length && linhas[b + 1].trim()) b++; }
    const antes = linhas.slice(0, a).join('\n').trim(), depois = linhas.slice(b + 1).join('\n').trim();
    const novos = [];
    if (antes) novos.push({ ...it, id: uid(), texto: antes });
    novos.push(itemRezado(null, 'Cordeiro', linhas.slice(a, b + 1).join('\n')));
    if (depois) novos.push({ ...it, texto: depois });
    return [...itens.slice(0, k), ...novos, ...itens.slice(k + 1)];
  }
  let p = itens.findIndex(i => i.tipo === 'texto' && /rito da comunhao/.test(semAcento(i.titulo || '')));
  if (p >= 0) { p++; while (itens[p]?.tipo === 'ordinario' && itens[p].parte === 'pai-nosso') p++; }   // depois do Pai-Nosso e Rito da Paz
  else p = itens.findIndex(i => i.tipo === 'canto' && i.momento === 'Comunhão');
  if (p < 0) return null;
  const novo = itemRezado(null, 'Cordeiro', Ordinario.parte('cordeiro').slides.map(s => RX_QUEM.test(s) ? s : 'T. ' + s).join('\n\n'));
  return [...itens.slice(0, p), novo, ...itens.slice(p)];
}

// O folheto da Arquidiocese termina o Rito da Comunhão com "T. Pai nosso..." (às vezes "(O Presidente continua...)"):
// sai essa linha e entra, logo depois, o "Pai-Nosso e Rito da Paz" das partes fixas — sem o slide de título, porque é a
// continuação do rito (1.6.14). Folheto que traz o Pai-Nosso inteiro fica como está.
const RX_PAI_NOSSO_CURTO = /^\s*(?:T\.\s*|—\s*)?Pai[- ]nosso\s*[.…]*\s*(?:\([^)]*\)\s*[.…]*)?\s*$/i;
function separarPaiNosso(itens) {
  if (itens.some(i => i.tipo === 'ordinario' && i.parte === 'pai-nosso')) return null;
  const k = itens.findIndex(i => i.tipo === 'texto' && /rito da comunhao/.test(semAcento(i.titulo || '')) && (i.texto || '').split('\n').some(l => RX_PAI_NOSSO_CURTO.test(l)));
  if (k < 0) return null;
  const it = itens[k], linhas = it.texto.split('\n');
  const a = linhas.findIndex(l => RX_PAI_NOSSO_CURTO.test(l));
  const antes = linhas.slice(0, a).join('\n').trim(), depois = linhas.slice(a + 1).join('\n').trim();
  const novos = [];
  if (antes) novos.push({ ...it, texto: antes });
  novos.push({ id: uid(), tipo: 'ordinario', parte: 'pai-nosso', semSecao: true });
  if (depois) novos.push({ ...it, id: uid(), texto: depois });
  return [...itens.slice(0, k), ...novos, ...itens.slice(k + 1)];
}

// Depois do Cordeiro: o "Eis o Cordeiro de Deus" (Provai e vede… / não sou digno… / Que o Corpo e o Sangue…) das partes
// fixas, sem slide de título (1.6.14). Só quando o folheto ainda não traz o "não sou digno".
function separarEisCordeiro(itens) {
  if (itens.some(i => i.tipo === 'ordinario' && i.parte === 'eis-cordeiro')) return null;
  if (itens.some(i => /n[aã]o sou digno/i.test([i.texto, i.textoRezado, i.textoDepois].join(' ')))) return null;
  const k = itens.findIndex(i => i.tipo === 'canto' && i.momento === 'Cordeiro');
  if (k < 0) return null;
  return [...itens.slice(0, k + 1), { id: uid(), tipo: 'ordinario', parte: 'eis-cordeiro', semSecao: true }, ...itens.slice(k + 1)];
}
// (1.7.7, Thiago) Folheto que já traz o "não sou digno" mas não o "Que o Corpo e o Sangue de Cristo nos guarde para a vida
// eterna" (Finados 2026): a fala do padre entra no fim do mesmo item, como o último slide das partes fixas
function completarEisCordeiro(itens) {
  if (itens.some(i => i.tipo === 'ordinario' && i.parte === 'eis-cordeiro')) return null;
  if (itens.some(i => /nos guarde para a vida eterna/i.test([i.texto, i.textoRezado, i.textoDepois].join(' ')))) return null;
  const k = itens.findIndex(i => i.tipo === 'texto' && /n[aã]o sou digno/i.test(i.texto || ''));
  if (k < 0) return null;
  let fim = 'P. Que o Corpo e o Sangue de Cristo\nnos guarde para a vida eterna.\nT. Amém.';
  try { const p = Ordinario.parte('eis-cordeiro'); if (p && /nos guarde/i.test(p.slides.at(-1))) fim = p.slides.at(-1); } catch (_) {}
  return [...itens.slice(0, k), { ...itens[k], texto: itens[k].texto.trimEnd() + '\n\n' + fim }, ...itens.slice(k + 1)];
}
// A aclamação do folheto (refrão + versículo) vira item de canto "rezado" com o mesmo refrão e versículo:
// assim dá para trocar por um canto de aclamação, como no Santo
// ---------- (1.9.11, aviso do Luciano) Aplicar modelo sem perder o que já está no roteiro ----------
// Antes, "Aplicar modelo" trocava tudo: num roteiro montado com a liturgia do dia (API/Paulus), as leituras sumiam.
// Agora cada lugar do modelo recebe a parte que já existe (1ª leitura, salmo, Evangelho, cantos, Coleta…) e o que não
// tem lugar no modelo (antífonas, orações do dia, boas-vindas, avisos…) fica perto de onde estava.
function chaveNoModelo(i) {
  const t = semAcento(i.titulo || '').toLowerCase().replace(/^\d+\.\s*/, '');
  const MESMA = { santo: 'santo', cordeiro: 'cordeiro', gloria: 'gloria' };
  if (ehKyrie(i)) return 'kyrie';
  if (i.tipo === 'canto') return { 'Santo': 'santo', 'Cordeiro': 'cordeiro', 'Glória': 'gloria' }[i.momento] || 'canto:' + i.momento;
  if (i.tipo === 'ordinario') return MESMA[i.parte] || 'ord:' + i.parte;
  if (i.tipo === 'leitura' || i.tipo === 'texto') {
    if (i.evangelho || /^evangelho/.test(t)) return 'ev';
    if (/^(1ª|1a|primeira)\s*leitura/.test(t)) return 'l1';
    if (/^(2ª|2a|segunda)\s*leitura/.test(t)) return 'l2';
    if (/^oracao da coleta/.test(t)) return 'ord:coleta';
  }
  if (i.tipo === 'salmo' && !/aclama/.test(t)) return 'salmo';
  if (i.tipo === 'homilia' || i.tipo === 'preces') return i.tipo;
  return null;
}
function temConteudoNoModelo(i) {
  if (i.tipo === 'ordinario') return false;
  if (i.tipo === 'canto') return !!(i.cantoId || i.textoRezado || i.refraoRezado || i.midiaId);
  if (i.tipo === 'leitura') return !!(i.ref || '').trim();
  if (i.tipo === 'salmo') return !!((i.ref || '') + (i.refrao || '') + (i.texto || '')).trim();
  if (i.tipo === 'homilia') return !!(i.texto || '').trim();
  if (i.tipo === 'preces') return !!((i.texto || '') + (i.convite || '')).trim();
  return true;
}
function mesclarComModelo(atuais, modelo) {
  const usados = new Set();
  const res = modelo.map(x => {
    const k = chaveNoModelo(x);
    const achado = k && atuais.find(a => !usados.has(a) && chaveNoModelo(a) === k);
    if (achado) {
      usados.add(achado);
      // mesmo tipo (ou parte já preenchida): fica a do roteiro; senão (ex.: Santo rezado → cantado), a do modelo
      if (achado.tipo === x.tipo || temConteudoNoModelo(achado)) return achado;
    }
    return { id: uid(), ...structuredClone(x) };
  });
  const noRes = new Set(res);
  atuais.forEach((a, p) => {
    if (usados.has(a) || !temConteudoNoModelo(a)) return;           // partes fixas e espaços vazios do modelo antigo saem
    const ant = atuais.slice(0, p).reverse().find(x => noRes.has(x));
    const prox = atuais.slice(p + 1).find(x => usados.has(x) && noRes.has(x));
    // orações (Coleta, sobre as Oferendas, depois da Comunhão) vão antes da parte seguinte; o resto, logo depois da anterior
    const antesDaProxima = /^oracao/.test(semAcento(a.titulo || '').toLowerCase()) && prox;
    const pos = antesDaProxima ? res.indexOf(prox) : ant ? res.indexOf(ant) + 1 : 0;
    res.splice(pos, 0, a);
    noRes.add(a);
  });
  return res;
}

function aclamacaoRezada(it) {
  const refrao = (it.refrao || '').trim(), texto = (it.texto || '').trim();
  return { id: it.id || uid(), tipo: 'canto', momento: 'Aclamação ao Evangelho', cantoId: '',
    refraoRezado: texto ? refrao : '', textoRezado: texto || refrao, ...(it.numFolheto ? { numFolheto: it.numFolheto } : {}) };
}
function separarAclamacao(itens) {
  if (itens.some(i => i.tipo === 'canto' && i.momento === 'Aclamação ao Evangelho')) return null;
  const k = itens.findIndex(i => i.tipo === 'salmo' && /aclama/.test(semAcento(i.titulo || '')) && ((i.refrao || '').trim() || (i.texto || '').trim()));
  if (k < 0) return null;
  return [...itens.slice(0, k), aclamacaoRezada(itens[k]), ...itens.slice(k + 1)];
}

function separarCantaveis(itens) {
  let r = itens, mudou = false;
  for (const f of [separarPenitencial, separarGloria, separarAclamacao, separarSanto, separarPaiNosso, separarCordeiro, separarEisCordeiro, completarEisCordeiro]) {
    const n = f(r);
    if (n) { r = n; mudou = true; }
  }
  return mudou ? r : null;
}

// Nos roteiros que já existem (e nos que chegam da nuvem de um computador com versão antiga). Não muda o que já está separado.
async function separarCantaveisNosRoteiros() {
  let n = 0;
  const hoje = isoData(new Date());
  for (const r of S.roteiros) {
    let novos = separarCantaveis(r.itens || []);
    // (1.9.25) nos roteiros de hoje em diante, o Kyrie das partes fixas passa a poder ser cantado
    if ((r.data || '') >= hoje) novos = kyrieCantavel(novos || r.itens || []) || novos;
    if (!novos) continue;
    r.itens = novos;
    await DB.salvar('roteiros', r);
    n++;
  }
  if (n) console.info(`Ato Penitencial/Glória/Santo/Cordeiro separados em ${n} roteiro(s).`);
}

// (uma vez) As aberturas que já existiam (ilustração à esquerda) passam para o jeito da capa do folheto,
// nos roteiros de hoje em diante. Quem escolheu outro layout fica como está.
async function aberturasNoJeitoDaCapa() {
  if (S.config.aberturaCapa) return;
  const hoje = new Date().toISOString().slice(0, 10);
  for (const r of S.roteiros) {
    if ((r.data || '') < hoje) continue;
    const ab = (r.itens || []).find(i => i.tipo === 'imagem' && i.abertura && i.imagem && (i.layout || 'esquerda') === 'esquerda');
    if (!ab) continue;
    ab.layout = 'capa';
    await DB.salvar('roteiros', r);
  }
  S.config.aberturaCapa = true;
  salvarConfig();
}

// (MAT-0034) 📌 fórmula da Saudação das Missas da semana: vale para as que forem montadas e para as já montadas de hoje em diante
// (só onde a Saudação ainda está sem fórmula, ou com a fórmula que estava marcada antes)
document.addEventListener('change', async e => {
  const cb = e.target.closest?.('[data-saudsemana]');
  if (!cb) return;
  const antes = S.config.saudacaoSemana || '', f = cb.checked ? cb.dataset.saudsemana : '';
  S.config.saudacaoSemana = f; salvarConfig();
  const hoje = isoData(new Date());
  let n = 0;
  for (const r of S.roteiros) {
    if ((r.data || '') < hoje || !ehMissaSemFolheto(r) || deIso(r.data).getDay() === 0) continue;
    let mudou = false;
    for (const it of r.itens) if (it.tipo === 'ordinario' && it.parte === 'saudacao' && (it.formula || '') === antes && (it.formula || '') !== f) {
      if (f) it.formula = f; else delete it.formula;
      mudou = true;
    }
    if (mudou) { r.atualizado = Date.now(); await DB.salvar('roteiros', r); n++; }
  }
  renderRoteiroLista(); atualizarSlides(); renderCabecalho();
  toast(f ? `📌 As Missas da semana vão usar esta saudação${n ? ` (${n} roteiro(s) de hoje em diante já mudaram)` : ''}.` : '📌 As Missas da semana voltam a ter só o sinal da cruz na Saudação.');
});

// (MAT-0033, uma vez) As Missas da semana já montadas, de hoje em diante, ganham a abertura e o Comentário inicial
async function missasDaSemanaComAbertura() {
  if (S.config.missaSemanaAbertura || typeof prepararMissaDaSemana !== 'function') return;
  const hoje = isoData(new Date());
  for (const r of S.roteiros) {
    if ((r.data || '') < hoje || !ehMissaSemFolheto(r) || deIso(r.data).getDay() === 0) continue;
    if (r.itens.some(i => i.abertura)) continue;
    prepararMissaDaSemana(r);
    r.atualizado = Date.now();
    await DB.salvar('roteiros', r);
  }
  S.config.missaSemanaAbertura = true;
  salvarConfig();
}

// Slide de abertura (ideia do Miguel): a ilustração da capa do folheto + o nome da Missa e a data,
// para ficar no telão antes de a Missa começar. Vira o primeiro item do roteiro.
function itemAbertura(r) {
  // com os textos da capa: no jeito da capa do folheto (fundo branco, título vermelho, linha azul, ilustração ao lado)
  const c = r.capaTextos;
  if (r.capa && c) return [{ tipo: 'imagem', abertura: true, titulo: '', imagem: r.capa, layout: 'capa', escurecer: 45,
    texto: [c.titulo, c.sub, c.edicao].filter(Boolean).join('\n') }];
  const titulo = (r.tituloLiturgico || '').replace(/\s+—\s+/g, '\n');
  const data = (r.nome || '').match(/\d{1,2} de [a-zç]+ de \d{4}/i)?.[0] || '';
  const texto = [titulo, data].filter(Boolean).join('\n\n').trim();
  if (!r.capa && !texto) return [];
  // só uma linha em branco separa slides: título e data ficam no mesmo slide
  return [{ tipo: 'imagem', abertura: true, titulo: '', imagem: r.capa || '', layout: 'esquerda', escurecer: 45,
    texto: texto.replace(/\n\n/g, '\n') }];
}

// (1.9.11) Folheto que não montou bem: o MiguelAngelus confere as partes principais e oferece mandar o link (ou o nome do
// arquivo) para a equipe avaliar. Abre o e-mail da própria pessoa com a mensagem pronta — ela confere e envia; nada sai sozinho.
const PARTES_ESSENCIAIS = [['1ª Leitura', /primeira leitura|^1ª leitura|^leitura\b|leituras b[ií]blicas/i], ['Evangelho', /^evangelho|proclama[cç][aã]o do evangelho/i],
  ['Oração Eucarística', /ora[cç][aã]o eucar|pref[aá]cio/i], ['Comunhão', /comunh/i]];
function partesQueFaltam(itens) {
  const tit = itens.map(i => i.titulo || '');
  return PARTES_ESSENCIAIS.filter(([, rx]) => !tit.some(t => rx.test(t))).map(([n]) => n);
}
function oferecerAvaliacaoFolheto(arquivo, dica, problema) {
  const link = dica.url || '';
  if (!confirm(`${problema}\n\nQuer mandar ${link ? 'o link deste folheto' : 'o nome deste folheto'} para a equipe do MiguelAngelus avaliar?\n\n` +
    'Abre o seu e-mail com a mensagem pronta; você confere e envia. Vão só o link (ou o nome do arquivo), a (arqui)diocese e a versão do programa.')) return;
  const p = Agenda.dados.paroquia || {};
  const corpo = [
    'Olá! Este folheto não montou bem no MiguelAngelus:', '',
    link ? `Link: ${link}` : `Arquivo: ${arquivo.name} (se puder, anexe o PDF a este e-mail)`,
    `(Arqui)diocese: ${p.diocese || '—'}`, `Página dos folhetos: ${p.siteFolhetos || '—'}`,
    `O que aconteceu: ${problema}`, `MiguelAngelus — ${(document.querySelector('[data-versao]')?.textContent || '').trim()}`,
  ].join('\n');
  abrirEndereco('mailto:contato.miguelangelus@gmail.com?subject=' + encodeURIComponent('Folheto para avaliar — ' + (p.diocese || arquivo.name)) +
    '&body=' + encodeURIComponent(corpo));
}

// dica: {nome, data, url} de quem baixou o folheto (🌐 site da diocese), para quando o PDF não traz a data no título
async function importarFolheto(arquivo, dica = {}) {
  try {
    toast('Lendo o folheto…');
    const r = await Folheto.importar(arquivo);
    if (!r.itens.length) throw new Error('Não encontrei as partes da Missa neste PDF. Use a versão "Celular" do folheto.');
    const cantos = await salvarCantosDoFolheto(r.itens, r.creditos || {});
    renderCantos();
    const dataPdf = dataDoTexto(r.nome);
    const pacote = {
      nome: (!dataPdf && dica.nome) || r.nome || arquivo.name.replace(/\.(pdf|docx|txt)$/i, ''),
      data: dataPdf || dica.data || '',          // "… — 27 de setembro de 2026" → "2026-09-27"
      itens: comHomilia([...itemAbertura(r), ...cantos.itens]), aviso: r.aviso, cantos,
      tituloLiturgico: r.tituloLiturgico,            // ex.: "Assunção da Bem-aventurada Virgem Maria — Solenidade"
      msgEuc: capturarEucaristia(r.eucaristia, r.tituloLiturgico),   // guarda a oração eucarística e o prefácio do dia no catálogo
    };
    // (1.9.17) páginas do Missal que o folheto de SP traz (só onde a paróquia ainda não tem página)
    try { pacote.msgEuc += guardarPaginasDoFolheto(r.missal, pacote.data, r.tituloLiturgico); } catch (err) { console.warn('páginas do Missal do folheto', err); }
    // (1.9.11) faltando 2 ou mais partes principais, ao terminar (concluirFolheto) oferece mandar para avaliação
    const faltam = partesQueFaltam(r.itens);
    if (faltam.length >= 2) pacote.avaliar = { arquivo, dica, problema: `O roteiro foi montado, mas faltaram partes importantes: ${faltam.join(', ')}. ` +
      'Pode ser que o folheto não traga essas partes, ou que o MiguelAngelus não tenha entendido o jeito dele.' };
    // avisa já (mesmo que a janela de distribuição seja cancelada, a oração eucarística fica guardada)
    if (pacote.msgEuc) toast(pacote.msgEuc.trim());
    const candidatas = pacote.data ? celebracoesDoFolheto(pacote.data) : [];
    // Com celebrações na Agenda: um roteiro para cada uma. Sem Agenda: um roteiro só, como antes.
    if (candidatas.length || Agenda.dados.regras.length) abrirDistribuicao(pacote, candidatas);
    else { const rot = await criarRoteiroUnicoDoFolheto(pacote); trocarRoteiro(rot); concluirFolheto(pacote, `Folheto importado: ${rot.itens.length} partes.`); }
  } catch (err) {
    console.error(err);
    alert('Não foi possível importar o folheto:\n' + err.message);
    // PDF só de imagem não tem o que avaliar; o resto (não achou as partes, deu erro na leitura) vale mandar
    if (!/s[oó] imagem/i.test(err.message) && /\.pdf$/i.test(arquivo.name || '')) oferecerAvaliacaoFolheto(arquivo, dica, 'Não foi possível montar o roteiro: ' + err.message);
  }
}

// Folhetos antigos em lote: guarda só os cantos (no banco) e a oração eucarística/prefácio (no catálogo ✝)
async function lerFolhetosEmLote(arquivos) {
  const novos = [], orações = [], falhas = [];
  let existentes = 0;
  for (let i = 0; i < arquivos.length; i++) {
    toast(`Lendo folheto ${i + 1} de ${arquivos.length}…`);
    try {
      const r = await Folheto.importar(arquivos[i]);
      const c = await salvarCantosDoFolheto(r.itens, r.creditos || {});
      novos.push(...c.cantosNovos);
      existentes += c.existentes;
      const antes = new Set(Object.keys(Euc.dados.textos));
      capturarEucaristia(r.eucaristia, r.tituloLiturgico);
      orações.push(...Object.keys(Euc.dados.textos).filter(id => !antes.has(id)).map(nomeEuc));
    } catch (err) {
      falhas.push(`${arquivos[i].name} (${err.message})`);
    }
  }
  renderCantos(); renderRoteiroLista(); renderEucaristia();
  alert(`${arquivos.length} folheto(s) lido(s).\n\n` +
    `🎵 Cantos: ${novos.length} novo(s) no banco${existentes ? `, ${existentes} já existia(m)` : ''}.\n` +
    `✝ Orações eucarísticas e prefácios novos: ${orações.length ? '\n   • ' + orações.join('\n   • ') : 'nenhum (já estavam no catálogo)'}` +
    (falhas.length ? `\n\nNão consegui ler:\n   • ${falhas.join('\n   • ')}` : '') +
    (novos.length ? '\n\nEm seguida: dê nome aos cantos novos.' : ''));
  if (novos.length) abrirNomeacao(novos);
}

async function criarRoteiroUnicoDoFolheto(pacote) {
  const rot = novoRoteiro(pacote.nome);
  rot.data = pacote.dataAlvo || pacote.data;   // data escolhida na janela (reaproveitando um folheto) ou a do folheto
  marcarCelebracaoDoFolheto(rot, pacote);
  rot.itens = comAvisos(pacote.itens.map(i => ({ ...structuredClone(i), id: uid() })));
  S.roteiros.push(rot);
  await DB.salvar('roteiros', rot);
  return rot;
}

// O nome da celebração do folheto só vale na data do próprio folheto (reaproveitado em outra data, fica o do calendário)
function marcarCelebracaoDoFolheto(rot, pacote) {
  if (!pacote.tituloLiturgico || (pacote.dataAlvo && pacote.dataAlvo !== pacote.data)) return;
  rot.tituloLiturgico = pacote.tituloLiturgico;
  rot.liturgiaDe = rot.data || infoRoteiro(rot).iso;   // na vigília de sábado, a data do sábado
  rot.cor = '';                                   // o folheto não traz a cor: vale a do calendário (ou a escolhida à mão)
}

function concluirFolheto(pacote, msg) {
  const c = pacote.cantos;
  const msgCantos = c.novos || c.existentes ? ` Cantos: ${c.novos} novo(s) no banco${c.existentes ? `, ${c.existentes} já existia(m)` : ''}.` : '';
  toast(msg + msgCantos + (pacote.msgEuc || ''));
  if (typeof atualizarEtiquetaFolheto === 'function') atualizarEtiquetaFolheto();     // o "novo" do botão Baixar folheto some
  // (o aviso "use a versão Celular" é do folheto do Rio; Goiânia, Erechim… não têm versão celular)
  if (pacote.aviso && (typeof ehSiteRio !== 'function' || ehSiteRio())) alert(pacote.aviso);
  if (pacote.avaliar) oferecerAvaliacaoFolheto(pacote.avaliar.arquivo, pacote.avaliar.dica, pacote.avaliar.problema);
  if (c.cantosNovos.length) abrirNomeacao(c.cantosNovos);
  // (1.9.18) palavras partidas com hífen no fim da linha do PDF ("mor-te"): mostra a lista para conferir (hifens.js)
  if (typeof conferirHifens === 'function') setTimeout(() => { try { conferirHifens({ auto: true }); } catch (err) { console.warn('conferir hífens', err); } }, 400);
}

// Celebrações que usam o folheto de um dia: as do próprio dia e, se for domingo, as de sábado (a Missa de sábado à
// tarde/noite vale pelo domingo e usa a liturgia dele). (1.9.16, pedido do Luciano) Antes só entravam as de sábado a
// partir das 16h; agora entram todas as do sábado: de 14h em diante vêm marcadas (vigília), as de antes aparecem
// desmarcadas, para quem quiser usar o folheto do domingo nelas.
const HORA_VIGILIA = '14:00';
function celebracoesDoFolheto(iso) {
  const d = deIso(iso);
  const lista = ocorrencias(d).filter(o => !o.cancelada).map(o => ({ ...o, vigilia: false }));
  if (d.getDay() === 0) {
    const sab = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    lista.unshift(...ocorrencias(sab).filter(o => !o.cancelada)
      .map(o => ({ ...o, vigilia: o.hora >= HORA_VIGILIA, sabadoCedo: o.hora < HORA_VIGILIA })));
  }
  return lista;
}

let distribuicao = null;

function abrirDistribuicao(pacote, candidatas) {
  distribuicao = { pacote, candidatas };
  $('#distTitulo').textContent = pacote.nome;
  $('#distData').value = pacote.data || isoData(new Date());
  renderDistribuicao();
  const dlg = $('#dlgDistribuir');
  dlg.returnValue = '';
  dlg.showModal();
}

// Lista das celebrações da data escolhida (por padrão a do folheto; pode ser outra, ex.: reaproveitar a Assunção)
function renderDistribuicao() {
  const { pacote } = distribuicao;
  const alvo = pacote.dataAlvo = $('#distData').value || pacote.data;
  const candidatas = distribuicao.candidatas = celebracoesDoFolheto(alvo);
  const passado = pacote.data < isoData(new Date()) && alvo === pacote.data;
  $('#distAviso').textContent = passado ? 'Este folheto é de uma data que já passou. Se for reaproveitá-lo, escolha a data da Missa acima.' : '';
  $('#distLista').innerHTML = !candidatas.length ? '<p class="sutil">Nenhuma celebração na Agenda nesta data. Use "Só um roteiro".</p>' : candidatas.map((o, i) => {
    const existente = roteiroDaCelebracao(o);
    const marcado = ehMissa(o.tipo) && !existente && !o.sabadoCedo;
    const loc = localDe(o.localId);
    const dia = deIso(o.iso);
    return `<label class="dist-item">
      <input type="checkbox" data-i="${i}" ${marcado ? 'checked' : ''}>
      <span class="dist-quando">${DIAS_CURTOS[dia.getDay()]} ${o.hora}</span>
      ${loc ? `<span class="card-ponto" style="background:${loc.cor}"></span>` : ''}
      <span class="dist-txt">${esc(o.texto)}</span>
      ${o.vigilia ? '<span class="tag" title="Missa de sábado à tarde/noite: vale pelo domingo e usa a liturgia dele">vigília (vale pelo domingo)</span>' : ''}
      ${o.sabadoCedo ? '<span class="tag" title="Missa de sábado antes das 14h: em geral é do sábado, não do domingo. Marque se ela usa este folheto.">sábado, mais cedo</span>' : ''}
      ${o.tipo !== 'Missa' ? `<span class="tag">${esc(o.tipo)}</span>` : ''}
      ${existente ? '<span class="dist-existe">já tem roteiro — não será criado de novo; marque só se quiser substituir os itens</span>' : ''}
    </label>`;
  }).join('');
  atualizarBotaoDistribuir();
}

function atualizarBotaoDistribuir() {
  const n = $$('#distLista input:checked').length;
  $('#btnDistCriar').textContent = n ? `Criar ${n} roteiro(s)` : 'Nenhuma marcada';
  $('#btnDistCriar').disabled = !n;
}

async function distribuirFolheto(modo) {
  const { pacote, candidatas } = distribuicao;
  if (modo === 'um') {
    const rot = await criarRoteiroUnicoDoFolheto(pacote);
    trocarRoteiro(rot);
    return concluirFolheto(pacote, `Folheto importado em um roteiro só: ${rot.itens.length} partes.`);
  }
  const marcadas = $$('#distLista input:checked').map(el => candidatas[+el.dataset.i]);
  let criados = 0, substituidos = 0, primeiro = null;
  for (const o of marcadas) {
    let r = roteiroDaCelebracao(o);
    if (r) {
      r.itens = manterBoasVindas(r.itens, comAvisos(pacote.itens.map(i => ({ ...structuredClone(i), id: uid() }))));   // (1.9.6) o vídeo de boas-vindas fica
      r.atualizado = Date.now();
      substituidos++;
    } else {
      r = await criarRoteiroDaCelebracao(o, pacote.itens);
      criados++;
    }
    if (o.vigilia) r.vigilia = true; else delete r.vigilia;   // (1.9.16) sábado à tarde/noite: regras e Dica pela liturgia do domingo
    marcarCelebracaoDoFolheto(r, pacote);
    await DB.salvar('roteiros', r);
    primeiro ||= r;
  }
  if (primeiro) trocarRoteiro(primeiro);
  mostrarAba('roteiros');
  concluirFolheto(pacote, `Folheto distribuído: ${criados} roteiro(s) criado(s)${substituidos ? `, ${substituidos} substituído(s)` : ''}.`);
}

async function importarArquivoSolto(arquivos) {
  const porExt = ext => arquivos.filter(a => a.name.toLowerCase().endsWith(ext));
  // .txt pode ser folheto (tem "Canto de Entrada", "Primeira Leitura"…) ou uma lista de cantos
  const txtFolheto = [];
  for (const a of porExt('.txt')) if (Folheto.pareceFolheto(await a.text())) txtFolheto.push(a);
  const pdfs = [...porExt('.pdf'), ...porExt('.docx'), ...porExt('.doc'), ...txtFolheto];
  // vários PDFs de uma vez = folhetos antigos: só colhe cantos e orações (não cria roteiros)
  if (pdfs.length > 1) {
    if (confirm(`Ler ${pdfs.length} folhetos para guardar os CANTOS e as ORAÇÕES EUCARÍSTICAS?\n(Não cria roteiros.)`)) lerFolhetosEmLote(pdfs);
  } else for (const a of pdfs) importarFolheto(a);
  for (const a of porExt('.xml')) importarBiblia(a);
  const txts = porExt('.txt').filter(a => !txtFolheto.includes(a));
  if (txts.length) importarTxt(txts);
  for (const a of porExt('.json')) importarBackup(a);
  const midias = arquivos.filter(a => EXT_MIDIA.test(a.name) || /^(video|audio)\//.test(a.type));
  if (midias.length) adicionarMidias(midias);
}

// =====================================================================
// Missa (calendário + ordinário)
// =====================================================================

function renderLiturgia() {
  const l = Liturgia.info(new Date());
  const data = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const santo = l.santo ? ` <span class="lit-grau">(${esc(l.santo.toLowerCase())})</span>` : '';
  const facult = l.facultativa ? `<span>·</span><span class="sutil" title="Memória facultativa (opcional)">${esc(l.facultativa)}</span>` : '';
  $('#liturgia').innerHTML = `<span class="cor-lit" style="background:${l.corHex}" title="Cor litúrgica do dia: ${l.cor}"></span>
    <span>${esc(data)}</span><span>·</span><strong>${esc(l.titulo)}</strong>${santo}
    ${l.santo ? `<span>·</span><span>${esc(l.tituloTempo)}</span>` : ''}${facult}<span>·</span>
    <span>Ano ${l.ciclo} · ${l.ferial === 'I' ? 'Ano ímpar (I)' : 'Ano par (II)'}</span>`;
  $('#liturgia').title = 'Calendário litúrgico calculado automaticamente: tempos, solenidades, festas e memórias dos santos (próprio do Brasil). Clique para abrir o calendário.';
}

function renderOrdinario() {
  $('#listaOrdinario').innerHTML = Ordinario.grupos.map(g => `<div class="grupo-ord">${esc(g.grupo)}</div>
    <div class="lista">${g.partes.map(p => `<div class="it" data-parte="${p.id}" title="Duplo clique para editar o texto"><span class="tag t-ordinario">Missa</span><span class="tit">${esc(p.titulo)}${Ordinario.parte(p.id).editado ? ' <span class="sutil pequeno">✎ editado</span>' : ''}</span></div>`).join('')}</div>`).join('');
}

// =====================================================================
// Ajustes e backup
// =====================================================================

// Tema do aplicativo (escuro/claro). Também fica no localStorage para a janela já abrir na cor certa.
function aplicarTemaApp() {
  const t = S.config.temaApp === 'claro' ? 'claro' : 'escuro';
  document.documentElement.dataset.temaApp = t;
  try { localStorage.setItem('lumen.temaApp', t); } catch {}
}

// Desenho do telão em Ajustes: a área útil (margens) tracejada, com a cor, a fonte e o fundo do telão — mesma conta do
// projecao.html (areaUtil). A letra do desenho segue o "tamanho máximo do texto", até caber na área.
// Miniatura do telão em Ajustes (e no editor de Apresentação): ver atualizarMini
function desenharPreviaMargens() {
  const el = $('#previaMargens');
  if (el) el.querySelector('.pm-medidas').textContent = `margens: lados ${+(S.config.margemLados ?? 5)}% · em cima/embaixo ${+(S.config.margemTopo ?? 5)}%`;
  atualizarMinis();
}

function ligarAjustes() {
  // miniaturas do telão: registradas pelo elemento (o "olá" delas pode chegar antes do programa estar pronto)
  for (const [sel, tipo] of [['#previaMargens iframe', 'margens'], ['#layPrevia iframe', 'layout']]) {
    const f = $(sel);
    if (!f) continue;
    Minis.set(f.contentWindow, tipo);
    f.addEventListener('load', () => { Minis.set(f.contentWindow, tipo); atualizarMini(f.contentWindow); });
  }
  desenharPreviaMargens();
  for (const el of $$('[data-cfg]')) {
    const k = el.dataset.cfg;
    if (el.type === 'checkbox') el.checked = !!S.config[k]; else el.value = S.config[k];
    el.addEventListener('input', () => {
      S.config[k] = el.type === 'checkbox' ? el.checked : (el.type === 'range' || el.type === 'number') ? +el.value : el.value;
      salvarConfig();
      if (k === 'temaApp') return aplicarTemaApp();     // só o aplicativo; o telão não muda
      if (k === 'cardsTelao') return renderSlides();     // (1.9.20) só a tela do operador
      if (k === 'textoAltar') return atualizarAltarNoAr();
      if (k === 'silencioComunhao') return aposMudarSilencio();
      enviarConfigTelao(); renderTemasRapidos(); desenharPreviaMargens();
      if (['versosPorSlide', 'numerarVersos', 'quebraAuto', 'linhasPorSlide', 'caracteresPorLinha', 'quebraCantos', 'salmoCorrido', 'salmoSalmista', 'salmoRefraoFim', 'slideSecao', 'numerarSecoes', 'secaoSoNome',
        'secaoJunto', 'cruz', 'versosFolheto', 'slideAuto', 'margemLados', 'margemTopo', 'maiusculas'].includes(k)) atualizarSlides();
    });
  }
  // slides automáticos ligados: os ajustes manuais (tamanho máximo, alinhamento, linhas/caracteres) ficam apagados
  const marcarAuto = () => $('#dlgAjustes').classList.toggle('auto-slides', !!S.config.slideAuto);
  marcarAuto();
  $('[data-cfg="slideAuto"]')?.addEventListener('input', marcarAuto);
}

function baixar(nome, texto) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function exportarBackup() {
  const dados = { app: 'lumen', versao: 1, exportado: new Date().toISOString(), config: S.config, cantos: S.cantos, roteiros: S.roteiros, oracoes: Oracoes.lista, agenda: Agenda.dados, eucaristia: Euc.dados,
    apresentacoes: Midia.lista.filter(m => m.tipo === 'apresentacao'), partituras: [...Partituras.lista.values()] };
  baixar(`miguelangelus-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(dados, null, 1));
}

async function importarBackup(arquivo) {
  try {
    const d = await lerJson(arquivo);
    if (d.tipo === 'eucaristia') return importarTextosEuc(d);     // (1.8.10) arquivo arrastado do ✝ Exportar textos
    if (d.app !== 'lumen') throw new Error('Este arquivo não é um backup do MiguelAngelus.');
    const nc = (d.cantos || []).length, nr = (d.roteiros || []).length, no = (d.oracoes || []).length;
    if (!confirm(`Importar ${nc} canto(s), ${no} oração(ões) e ${nr} roteiro(s)?\nItens iguais já existentes serão substituídos.`)) return;
    for (const o of d.oracoes || []) await DB.salvar('oracoes', o);
    if (d.agenda) await DB.salvar('config', { id: 'agenda', valor: d.agenda });
    if (d.eucaristia) await DB.salvar('config', { id: 'eucaristia', valor: d.eucaristia });
    for (const c of d.cantos || []) {
      if (!c.momento) c.momento = 'Outros';           // classificação nova (de outra paróquia) entra como veio
      await DB.salvar('cantos', c);
    }
    for (const r of d.roteiros || []) await DB.salvar('roteiros', r);
    for (const a of d.apresentacoes || []) if (a.tipo === 'apresentacao') await DB.salvar('midias', a);
    for (const p of d.partituras || []) if (p?.id && p.paginas?.length) await DB.salvar('partituras', p);   // (1.8.6)
    if (d.config) { Object.assign(S.config, d.config); await DB.salvar('config', { id: 'geral', valor: S.config }); }
    location.reload();
  } catch (err) {
    alert('Não foi possível importar o backup:\n' + err.message);
  }
}

// =====================================================================
// Eventos
// =====================================================================

function ligarEventos() {
  // (a troca de módulos fica em menus.js)

  // Topo e controles
  $('#btnProjecao').addEventListener('click', alternarProjecao);
  $('#btnProx').addEventListener('click', proximo);
  $('#btnAnt').addEventListener('click', anterior);
  // (a Tela preta virou o 🔇 Mudo na 1.6.5: botão no painel, menu Projeção e teclas M / B)
  $('#btnLimpar').addEventListener('click', limpar);
  $('#btnMudo').addEventListener('click', alternarMudo);
  $('#btnTirarCamera').addEventListener('click', () => { pararCamera(); renderControles(); });
  $('#arqFundoItem').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) definirFundoDoItem(f); });
  $('#btnAltar').addEventListener('click', alternarAltar);
  $('#btnCongelar').addEventListener('click', alternarCongelar);
  $('#btnMsg').addEventListener('click', projetarMensagem);
  setInterval(renderEstadoProj, 1500);

  // Teclado (fora de campos de texto)
  document.addEventListener('keydown', e => {
    // Com qualquer janela aberta (Ajustes, Agenda, editores…) as teclas são dela; Esc só fecha a janela
    if (document.querySelector('dialog[open]')) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    // Um select com foco não pode "roubar" as setas durante a Missa
    if (e.target.tagName === 'SELECT' && ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(e.key)) {
      e.preventDefault();
      e.target.blur();
      tratarTecla(e.key);
      return;
    }
    if (e.target instanceof Element && e.target.matches('input, textarea, select')) {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    if (tratarTecla(e.key)) e.preventDefault();
  });
  // Depois de escolher algo num select, devolve as setas para o controle dos slides
  document.addEventListener('change', e => { if (e.target.tagName === 'SELECT') e.target.blur(); });
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.blur(); });

  // Slides
  $('#slides').addEventListener('click', e => {
    // ↺ Recomeçar: o 1º slide com letra (pula o de título "Entrada / nome do canto")
    if (e.target.closest('[data-recomecar]')) return projetar(Math.max(0, (S.atual?.slides || []).findIndex(s => !s.secao)));
    const s = e.target.closest('.slide');
    if (!s) return;
    const bt = e.target.closest('[data-tam]');
    if (bt) return mudarTamanhoSlide(+s.dataset.i, +bt.dataset.tam);
    if (e.target.closest('[data-mudo]')) return marcarMudoSlide(+s.dataset.i);
    if (e.target.closest('[data-ed]')) return editarSlide(+s.dataset.i);
    if (e.target.closest('[data-del]')) return excluirSlide(+s.dataset.i);
    // apresentação em edição: o clique escolhe o slide para editar (não projeta)
    if (ehApresentacao(S.atual?.item) && Apres.editando) { Apres.sel = +s.dataset.i; renderCabecalho(); renderSlides(); return; }
    projetar(+s.dataset.i);
  });

  // Cabeçalho do item (edição)
  // 🔎 procurar canto (item de canto do roteiro): refaz só a lista, sem redesenhar o cabeçalho (o cursor fica na busca)
  $('#itemCab').addEventListener('input', e => {
    if (!e.target.matches('[data-buscacanto]') || !S.atual) return;
    const it = S.atual.item;
    BuscaCanto.item = it; BuscaCanto.termo = e.target.value;
    const s = $('#itemCab [data-campo=cantoId]');
    if (s) s.innerHTML = opcoesCantos(it.momento, it.cantoId, soFavoritosNoRoteiro(), !!(it.textoRezado || MOMENTOS_COM_ORACAO[it.momento]), e.target.value);
  });
  // Enter na busca: escolhe o primeiro canto encontrado
  $('#itemCab').addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target.matches('[data-buscacanto]')) return;
    e.preventDefault();
    const it = S.atual?.item, s = $('#itemCab [data-campo=cantoId]'), melhor = it && melhorCanto(it.momento, soFavoritosNoRoteiro(), e.target.value);
    if (!s || !melhor) return;
    BuscaCanto.item = null; BuscaCanto.termo = '';
    s.value = melhor.id; s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  $('#itemCab').addEventListener('input', e => {
    const campo = e.target.dataset.campo;
    if (!campo || !S.atual) return;
    const it = S.atual.item;
    // Momento: "✎ Outro nome…" abre a caixa para digitar; um nome da lista fecha
    if (it.tipo === 'momento' && campo === 'titulo' && e.target.tagName === 'SELECT') {
      it.livre = e.target.value === '__outro';
      if (it.livre) { it.titulo = ''; if (S.atual.rIdx >= 0) { salvarRoteiro(); renderRoteiroLista(); } atualizarSlides(); renderCabecalho();
        return $('#itemCab input[data-campo=titulo]')?.focus(); }
    }
    // (1.8.5) leitura com forma breve: guarda o que foi editado na forma de agora e traz a outra (título e texto)
    if (campo === 'breve' && it.formas) {
      const de = it.breve ? 'breve' : 'completa', para = e.target.checked ? 'breve' : 'completa';
      it.formas[de] = { titulo: it.titulo, texto: it.texto };
      Object.assign(it, it.formas[para]); it.breve = e.target.checked;
      if (S.atual.rIdx >= 0) { salvarRoteiro(); renderRoteiroLista(); }
      atualizarSlides(); return renderCabecalho();
    }
    // (1.9.13) prefácio / oração eucarística: confere com as regras do dia e com o outro item (eucaristia.js)
    if ((campo === 'prefId' || campo === 'oeId') && typeof validarTrocaEuc === 'function' && !validarTrocaEuc(it, campo, e.target.value)) {
      e.target.value = it[campo] || '';
      return;
    }
    if (campo === 'formula' && it.tipo === 'ordinario') {           // (1.9.20) fórmulas do Missal
      escolherFormula(it, e.target.value);
      if (S.atual.rIdx >= 0) { salvarRoteiro(); renderRoteiroLista(); }
      atualizarSlides(); return renderCabecalho();
    }
    if (campo === 'creio' && !e.target.value) { delete it.creio; if (S.atual.rIdx >= 0) { salvarRoteiro(); renderRoteiroLista(); } atualizarSlides(); return renderCabecalho(); }
    if (campo === 'mf' && !e.target.value) { delete it.mf; if (S.atual.rIdx >= 0) { salvarRoteiro(); renderRoteiroLista(); } atualizarSlides(); return renderCabecalho(); }
    if (campo === 'idiomaMarca' && it.tipo === 'terco') {          // (MAT-0024) terço com idiomas: marcar uma a uma
      marcarIdiomaTerco(it, +e.target.dataset.n, e.target.checked);
      if (S.atual.rIdx >= 0) { salvarRoteiro(); renderRoteiroLista(); }
      atualizarSlides(); return renderCabecalho();
    }
    it[campo] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (it.abertura && it.auto && ['texto', 'imagem', 'layout'].includes(campo)) delete it.auto;     // (MAT-0033) mexeu: deixa de ser automática
    if (campo === 'cantoId' || campo === 'momento') { BuscaCanto.item = null; BuscaCanto.termo = ''; }      // escolheu: a busca limpa
    if (it.tipo === 'terco') aoMudarTerco(it, campo);
    if (campo === 'usarFundo' || campo === 'fundoEscurecer') { if (campo === 'fundoEscurecer') it[campo] = +it[campo]; return aposMudarFundoItem(); }
    // (1.9.5) "Apresentar eventos": lembra a configuração para o próximo item; "todos por vir" redesenha as caixinhas
    if (it.tipo === 'eventos' && ['segundos', 'repetir', 'audioId', 'todosPorVir'].includes(campo)) {
      S.config.showEventosPadrao = { segundos: segundosShow(it), repetir: !!it.repetir, audioId: it.audioId || '', todosPorVir: !!it.todosPorVir };
      salvarConfig();
      if (campo === 'todosPorVir') { if (!it.todosPorVir) it.eventoIds = eventosPorVir().map(x => x.id); if (S.atual.rIdx >= 0) { salvarRoteiro(); renderRoteiroLista(); } atualizarSlides(); return renderCabecalho(); }
    }
    // (1.9.6) 💝 Campanhas: ao desligar "todas as abertas", ficam marcadas as que estavam aparecendo
    if (it.tipo === 'campanhas' && campo === 'todasAtivas' && !it.todasAtivas) it.campanhaIds = Camp.lista.filter(campanhaNoTelao).map(c => c.id);
    if (S.atual.rIdx >= 0) { salvarRoteiro(); renderRoteiroLista(); }
    if ((it.tipo === 'terco' && e.target.type === 'checkbox') || campo === 'terceira' || campo === 'manterKyrie' || campo === 'versoNoCanto') { atualizarSlides(); return renderCabecalho(); }
    atualizarSlides();
    if (e.target.tagName === 'SELECT' || (ehShow(it) && ['repetir', 'todasAtivas'].includes(campo))) renderCabecalho();   // (1.9) a nota 🔁 do grupo muda
    else if (campo === 'ref') atualizarStatusRef();
  });
  $('#itemCab').addEventListener('click', e => {
    const sm = e.target.closest('details.rezado-ed > summary');
    if (sm) setTimeout(() => { RezadoAberto = sm.parentElement.open ? S.atual?.item.id : null; });
    const cmd = e.target.closest('[data-cmd]')?.dataset.cmd;
    if (!cmd || !S.atual) return;
    const it = S.atual.item;
    if (cmd.startsWith('ap')) return comandoApresentacao(cmd);
    if (cmd.startsWith('evento')) return comandoEvento(cmd, it);      // (1.9) eventos.js
    if (cmd === 'editarOrdinario') {
      const f = formulaDoItem(it), fo = f ? Ordinario.formulaDe(it.parte, f) : null;
      return abrirEditorOrdinario(it.parte, fo?.proprio ? f : undefined);
    }
    if (cmd === 'fundoEscolher') return $('#arqFundoItem').click();
    if (cmd === 'fundoTirar') { delete it.fundoImg; it.usarFundo = false; return aposMudarFundoItem(); }
    if (cmd === 'partituraTirar') return tirarPartituraDoItem(it);
    if (cmd === 'intencoesSec') return trazerIntencoesSecretaria(it);
    if (cmd === 'editarRezado') {
      const d = $('#itemCab details.rezado-ed');
      if (!d) return $('#itemCab textarea[data-campo=textoRezado]')?.focus();     // (MAT-0025) aclamação: campo já à vista
      d.open = !d.open; RezadoAberto = d.open ? it.id : null;
      if (d.open) d.querySelector('textarea[data-campo=textoRezado]')?.focus();
      return;
    }
    if (cmd === 'editarCanto') {
      const c = S.cantos.find(c => c.id === it.cantoId);
      if (c) abrirEditorCanto(c);
    } else if (cmd === 'avisosParoquiais') {
      abrirAvisosPar();
    } else if (cmd === 'favoritarCanto') {
      alternarFavorito(it.cantoId);
    } else if (cmd === 'novoCanto') {
      abrirEditorCanto(null, it.momento, c => { it.cantoId = c.id; if (S.atual.rIdx >= 0) salvarRoteiro(); });
    } else if (cmd === 'editarEuc') {
      abrirEditorEuc(it.tipo === 'prefacio' ? it.prefId : it.oeId);
    } else if (cmd === 'dicaAssist') {
      abrirDica();
    } else if (cmd === 'catalogoEuc') {
      mostrarAba('missa');
      mostrarEucaristia(true);
    } else if (cmd === 'editarOracao') {
      const o = oracaoDe(it);
      if (o) abrirEditorOracao(o);
    } else if (cmd === 'novaOracao') {
      abrirEditorOracao(null, o => { it.oracaoId = o.id; if (S.atual.rIdx >= 0) salvarRoteiro(); });
    } else if (cmd === 'escolherImg') {
      $('#arqImgSlide').click();
    } else if (cmd === 'ilustracaoStudio') {
      usarIlustracaoStudioNoItem().catch(e => toast(e.message));
    } else if (cmd === 'tirarImg') {
      it.imagem = ''; delete it.imagemStudio;
      if (S.atual.rIdx >= 0) { salvarRoteiro(); renderRoteiroLista(); }
      atualizarSlides();
      renderCabecalho();
    } else if (cmd === 'addRoteiro') {
      const pos = adicionarAoRoteiro(itemParaRoteiro(it));
      renderRoteiroLista();
      toast(`Adicionado ao roteiro (posição ${pos + 1}).`);
    }
  });

  // Roteiro
  $('#nomeRoteiro').addEventListener('input', e => {
    S.roteiro.nome = e.target.value;
    $('#roteiroAtualNome').textContent = e.target.value;
    salvarRoteiro();
    renderCardsRoteiros();
  });
  $('#btnNovoRoteiro').addEventListener('click', () => {
    const r = novoRoteiro();
    r.data = isoData(new Date());
    S.roteiros.push(r);
    DB.salvar('roteiros', r);
    trocarRoteiro(r);
    mostrarAba('roteiros');
    $('#nomeRoteiro').select();
  });
  $('#btnLetrasRoteiro').addEventListener('click', porLetrasNoRoteiro);
  $('#btnDuplicarRoteiro').addEventListener('click', () => {
    const r = { ...structuredClone(S.roteiro), id: uid(), nome: S.roteiro.nome + ' (cópia)', atualizado: Date.now() };
    delete r.celebracao;       // (1.9.27, MAT-0011) a cópia é avulsa: não conta como roteiro repetido da celebração
    r.itens.forEach(i => { i.id = uid(); });
    S.roteiros.push(r);
    DB.salvar('roteiros', r);
    trocarRoteiro(r);
  });
  $('#btnExcluirRoteiro').addEventListener('click', async () => {
    if (!confirm(`Excluir o roteiro "${S.roteiro.nome}"?`)) return;
    await DB.remover('roteiros', S.roteiro.id);
    S.roteiros = S.roteiros.filter(r => r !== S.roteiro);
    if (!S.roteiros.length) { const r = novoRoteiro(); S.roteiros.push(r); DB.salvar('roteiros', r); }
    trocarRoteiro([...S.roteiros].sort((a, b) => b.atualizado - a.atualizado)[0]);
  });
  $('#selModelo').addEventListener('change', e => {
    const m = Ordinario.modelos[e.target.value];
    e.target.value = '';
    if (!m) return;
    const temAlgo = S.roteiro.itens.some(i => temConteudoNoModelo(i));
    if (temAlgo && !confirm('Aplicar o modelo neste roteiro?\n\nA ordem das partes passa a ser a do modelo. As leituras, o salmo, os cantos escolhidos, as orações e as antífonas que já estão nele continuam.')) return;
    S.roteiro.itens = mesclarComModelo(S.roteiro.itens, m);
    S.roteiro.itens = kyrieCantavel(S.roteiro.itens) || S.roteiro.itens;
    salvarRoteiro();
    S.atual = null;
    renderRoteiroLista(); renderCabecalho(); renderSlides();
  });
  // Folheto → roteiros das celebrações do dia
  $('#distLista').addEventListener('change', atualizarBotaoDistribuir);
  $('#distData').addEventListener('change', renderDistribuicao);
  $('#dlgDistribuir form').addEventListener('submit', e => {
    const v = e.submitter?.value;
    if (v === 'criar' || v === 'um') distribuirFolheto(v);
    else if (distribuicao?.pacote.cantos.cantosNovos.length) setTimeout(() => abrirNomeacao(distribuicao.pacote.cantos.cantosNovos), 0);
  });
  $('#btnFolheto').addEventListener('click', () => $('#arqFolheto').click());
  $('#arqFolheto').addEventListener('change', e => { if (e.target.files[0]) importarFolheto(e.target.files[0]); e.target.value = ''; });
  // Arrastar arquivos para a janela: PDF = folheto, XML = Bíblia, TXT = cantos, JSON = backup
  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop', e => {
    e.preventDefault();
    const arqs = [...(e.dataTransfer?.files || [])];
    // com um item "Imagem + texto" aberto, a imagem arrastada vai para ele
    const img = arqs.find(a => a.type.startsWith('image/'));
    if (img && S.atual?.item.tipo === 'imagem') return definirImagemDoItem(img);
    // com uma apresentação em edição: imagens viram slides e um PDF vira páginas
    if (ehApresentacao(S.atual?.item) && Apres.editando) {
      const pdf = arqs.find(a => /\.pdf$/i.test(a.name));
      if (pdf) return pdfParaApresentacao(pdf);
      if (img) return imagensParaApresentacao(arqs);
    }
    if (arqs.length) importarArquivoSolto(arqs);
  });
  $('#arqImgSlide').addEventListener('change', e => { definirImagemDoItem(e.target.files[0]); e.target.value = ''; });
  // Ctrl+V com uma imagem copiada (print, figura do navegador…) no item "Imagem + texto"
  document.addEventListener('paste', e => {
    if (document.querySelector('dialog[open]')) return;
    const imgs = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
    if (!imgs.length) return;
    if (S.atual?.item.tipo === 'imagem') { e.preventDefault(); definirImagemDoItem(imgs[0]); }
    else if (ehApresentacao(S.atual?.item) && Apres.editando) { e.preventDefault(); imagensParaApresentacao(imgs); }
  });
  $('#roteiroItens').addEventListener('click', e => {
    const row = e.target.closest('.it');
    if (!row) return;
    const i = +row.dataset.i, itens = S.roteiro.itens;
    const acao = e.target.closest('button')?.dataset.acao;
    if (!acao && (e.ctrlKey || e.metaKey) && typeof alternarForaDoConjunto === 'function') {   // (1.9.10) Ctrl+clique: entra/sai do conjunto
      if (alternarForaDoConjunto(itens[i])) { salvarRoteiro(); renderRoteiroLista(); renderCabecalho(); }
      return;
    }
    if (acao) {
      if (acao === 'conjunto') {               // (1.9.10) liga/desliga a passagem automática do conjunto
        alternarConjunto(itens[i]);
        salvarRoteiro(); renderRoteiroLista(); renderCabecalho();
        return;
      }
      if (acao === 'remover') {
        if (!confirm('Remover este item do roteiro?')) return;
        const [rem] = itens.splice(i, 1);
        if (S.atual?.item === rem) S.atual = null;
      } else {
        const j = acao === 'subir' ? i - 1 : i + 1;
        if (j < 0 || j >= itens.length) return;
        [itens[i], itens[j]] = [itens[j], itens[i]];
      }
      if (S.atual && S.atual.rIdx >= 0) S.atual.rIdx = itens.indexOf(S.atual.item);
      salvarRoteiro();
      renderRoteiroLista();
      if (!S.atual) { renderCabecalho(); renderSlides(); }
      return;
    }
    if (S.atual?.item === itens[i]) return;
    abrirItem(itens[i], i);
  });
  // (1.8.0) Segurar um item do roteiro e arrastar para outro lugar da lista (além das setas ↑ ↓)
  const Arrasto = { de: -1 };
  const limparMarcaArrasto = () => $$('#roteiroItens .drop-antes, #roteiroItens .drop-depois').forEach(x => x.classList.remove('drop-antes', 'drop-depois'));
  const alvoArrasto = e => {
    const row = e.target.closest('#roteiroItens .it');
    if (!row) return null;
    const r = row.getBoundingClientRect();
    return { row, i: +row.dataset.i, depois: e.clientY > r.top + r.height / 2 };
  };
  $('#roteiroItens').addEventListener('dragstart', e => {
    const row = e.target.closest?.('.it');
    if (!row) return;
    Arrasto.de = +row.dataset.i;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/x-miguelangelus-roteiro', String(Arrasto.de));
    row.classList.add('arrastando');
  });
  $('#roteiroItens').addEventListener('dragover', e => {
    if (Arrasto.de < 0) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const a = alvoArrasto(e);
    limparMarcaArrasto();
    if (a && a.i !== Arrasto.de) a.row.classList.add(a.depois ? 'drop-depois' : 'drop-antes');
    // perto das bordas da lista: rola sozinha
    const el = $('#roteiroItens'), r = el.getBoundingClientRect();
    if (e.clientY < r.top + 30) el.scrollTop -= 12; else if (e.clientY > r.bottom - 30) el.scrollTop += 12;
  });
  $('#roteiroItens').addEventListener('drop', e => {
    if (Arrasto.de < 0) return;
    e.preventDefault(); e.stopPropagation();
    const a = alvoArrasto(e), de = Arrasto.de;
    limparMarcaArrasto();
    if (!a) return;
    const itens = S.roteiro.itens;
    let para = a.i + (a.depois ? 1 : 0);
    if (para > de) para--;              // tirar o item de cima desloca os de baixo
    if (para === de) return;
    const [it] = itens.splice(de, 1);
    itens.splice(para, 0, it);
    if (S.atual && S.atual.rIdx >= 0) S.atual.rIdx = itens.indexOf(S.atual.item);
    salvarRoteiro();
    renderRoteiroLista();
    atualizarSlides();                  // os números das partes podem mudar com a ordem
  });
  $('#roteiroItens').addEventListener('dragend', () => {
    Arrasto.de = -1;
    limparMarcaArrasto();
    $$('#roteiroItens .arrastando').forEach(x => x.classList.remove('arrastando'));
  });
  for (const b of $$('[data-add]')) b.addEventListener('click', () => {
    if (b.dataset.add === 'terco') return adicionarTercoAoRoteiro();
    if (b.dataset.add === 'apresentacao') return adicionarApresentacaoAoRoteiro();   // (1.9.28) apresentacoes.js
    const it = novoItem(b.dataset.add);
    // (1.9.6) 💝 Campanhas entra logo depois dos Avisos (se o roteiro tiver)
    const kAv = it.tipo === 'campanhas' ? S.roteiro.itens.findIndex(x => x.tipo === 'avisos') : -1;
    const pos = kAv >= 0 ? (S.roteiro.itens.splice(kAv + 1, 0, it), salvarRoteiro(), kAv + 1) : adicionarAoRoteiro(it);
    abrirItem(it, pos);
    $(it.intencoes || it.antifona ? '#itemCab textarea' : '#itemCab input:not([type=checkbox]), #itemCab select, #itemCab textarea')?.focus();
  });

  // Cantos
  $('#buscaCanto').addEventListener('input', renderCantos);
  $('#filtroMomento').addEventListener('change', renderCantos);
  $('#btnNovoCanto').addEventListener('click', () => abrirEditorCanto(null, $('#filtroMomento').value || 'Outros', c => abrirItem({ tipo: 'canto', cantoId: c.id })));
  $('#listaCantos').addEventListener('click', e => {
    const pasta = e.target.closest('[data-pasta]');
    if (pasta) { const k = pasta.dataset.chave || 'canto:' + pasta.dataset.pasta; Recolher.alternar(k, k.startsWith('canto:')); return renderCantos(); }
    const cmd = e.target.closest('[data-cmd]')?.dataset.cmd;
    const termo = $('#buscaCanto').value.trim();
    if (cmd === 'buscarWeb') {
      window.open('https://www.google.com/search?q=' + encodeURIComponent(`${termo} letra canto católico`), '_blank');
      return;
    }
    if (cmd === 'buscarLC') {
      // abre no navegador a pesquisa filtrada no portal Letras Católicas (o MiguelAngelus não acessa o site)
      window.open('https://www.google.com/search?q=' + encodeURIComponent(`site:letrascatolicas.com.br ${termo}`), '_blank');
      return;
    }
    if (cmd === 'cadastrar') {
      abrirEditorCanto({ id: '', titulo: termo, autor: '', momento: $('#filtroMomento').value || 'Outros', refrao: '', letra: '' },
        null, c => { $('#buscaCanto').value = ''; abrirItem({ tipo: 'canto', cantoId: c.id }); });
      $('#formCanto').letra.focus();
      return;
    }
    const row = e.target.closest('.it');
    if (row) { abrirItem({ tipo: 'canto', cantoId: row.dataset.id }); renderCantos(); }
  });
  $('#listaCantos').addEventListener('dblclick', e => {
    const row = e.target.closest('.it');
    if (row) abrirEditorCanto(S.cantos.find(c => c.id === row.dataset.id));
  });
  $('#btnImportarTxt').addEventListener('click', () => $('#arqTxt').click());
  $('#btnFolhetosLote').addEventListener('click', () => $('#arqFolhetosLote').click());
  $('#arqFolhetosLote').addEventListener('change', e => { const a = [...e.target.files]; e.target.value = ''; if (a.length) lerFolhetosEmLote(a); });
  $('#arqTxt').addEventListener('change', e => { if (e.target.files.length) importarTxt([...e.target.files]); e.target.value = ''; });

  // Enter num campo de diálogo não pode acionar "Cancelar" (o primeiro botão do formulário)
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement) || !e.target.closest('dialog')) return;
    e.preventDefault();
    const campos = $$('#listaNomes input');
    const i = campos.indexOf(e.target);
    if (i >= 0) (campos[i + 1] || $('#dlgNomes button[value=salvar]')).focus();
  });
  $('#listaNomes').addEventListener('click', e => {
    const b = e.target.closest('[data-procurar]');
    if (!b) return;
    const c = S.cantos.find(x => x.id === b.closest('.nome-canto').dataset.id);
    if (c) procurarNomeNaWeb(c);
  });
  // Salvar no envio do formulário (o evento "close" do diálogo nem sempre dispara)
  $('#dlgNomes form').addEventListener('submit', e => { if (e.submitter?.value === 'salvar') salvarNomes(); });
  $('#btnProcurarNome').addEventListener('click', () => {
    const f = $('#formCanto');
    const c = { refrao: f.refrao.value, letra: f.letra.value };
    if (!primeiraLinha(c)) { toast('Preencha a letra primeiro.'); return; }
    procurarNomeNaWeb(c);
  });
  $('#btnOrganizar').addEventListener('click', () => {
    const f = $('#formCanto');
    const colado = [f.refrao.value, f.letra.value].filter(s => s.trim()).join('\n\n');
    if (!colado.trim()) { toast('Cole a letra no campo Estrofes primeiro.'); f.letra.focus(); return; }
    const r = organizarColado(colado);
    f.refrao.value = r.refrao;
    f.letra.value = r.letra;
    if (r.comecaPor) f.comecaPor.value = r.comecaPor;
    if (r.autor && !f.autor.value.trim()) f.autor.value = r.autor;
    if (r.titulo && !f.titulo.value.trim()) f.titulo.value = r.titulo;
    toast(`Organizado: ${dividir(r.letra).length} estrofe(s)${r.refrao ? ' + refrão' : ''}${r.autor ? ' · autor encontrado' : ''}. Confira antes de salvar.`);
  });
  $('#formCanto').addEventListener('submit', e => {
    if (e.submitter?.value !== 'salvar') return;
    const f = $('#formCanto');
    // canto NOVO com a letra parecida com um que já existe: oferece abrir o existente em vez de criar outro (cifras.js)
    if (!f.dataset.id) {
      const p = cantoParecido({ id: '', momento: f.momento.value, refrao: f.refrao.value, letra: f.letra.value });
      if (p && confirm(`Já existe um canto com a letra parecida:\n\n"${p.titulo}"${fichaCanto(p) ? '\n' + fichaCanto(p) : ''}\n` +
        `(${p.momento || 'Outros'}${p.favorito ? ' · favorito' : ''}${p.cifra ? ' · com cifra' : ''})\n\n` +
        'OK = abrir esse canto (não cria outro)\nCancelar = salvar este como um canto novo')) {
        e.preventDefault();
        const digitado = { cifra: f.cifra.value.trim(), tom: f.tom.value.trim(), autor: f.autor.value.trim(), cd: f.cd.value.trim(), favorito: f.favorito.checked };
        const partNova = Partituras.mudou && Partituras.editando?.length ? Partituras.editando : null;
        const depois = aoSalvarCanto;
        $('#dlgCanto').close();
        abrirEditorCanto(p, null, depois);
        // a partitura carregada no novo vai para o existente, se ele não tiver
        if (partNova && !Partituras.editando.length) { Partituras.editando = partNova; Partituras.mudou = true; $('#cxPartitura').open = true; renderPartituraEditor(); }
        // o que foi digitado no novo (cifra, tom, ficha, favorito) vai para os campos vazios do existente
        let levou = false;
        for (const k of ['cifra', 'tom', 'autor', 'cd']) if (digitado[k] && !f[k].value.trim()) { f[k].value = digitado[k]; levou = true; }
        if (digitado.favorito && !f.favorito.checked) { f.favorito.checked = true; levou = true; }
        if (f.cifra.value) $('#cxCifra').open = true;
        if (levou) toast('O que você digitou (cifra, tom, ficha) foi levado para este canto. Confira e salve.');
        return;
      }
    }
    salvarCantoDoEditor();
  });
  $('#btnExcluirCanto').addEventListener('click', async () => {
    const id = $('#formCanto').dataset.id;
    if (!id || !confirm('Excluir este canto? Os roteiros que o usam ficarão com o espaço vazio.')) return;
    await DB.remover('cantos', id);
    await apagarPartituraDoCanto(id);
    S.cantos = S.cantos.filter(c => c.id !== id);
    $('#dlgCanto').close('');
    if (S.atual?.rIdx < 0 && S.atual.item.cantoId === id) S.atual = null;
    aposMudarCantos();
    if (!S.atual) { renderCabecalho(); renderSlides(); }
    toast('Canto excluído.');
  });

  // Bíblia
  for (const b of $$('[data-importar-biblia]')) b.addEventListener('click', () => $('#arqBiblia').click());
  $('#arqBiblia').addEventListener('change', e => { if (e.target.files[0]) importarBiblia(e.target.files[0]); e.target.value = ''; });
  $('#selBiblia').addEventListener('change', e => {
    S.biblia = S.biblias.find(b => b.id === e.target.value);
    S.config.bibliaAtiva = S.biblia.id;
    salvarConfig();
    renderBiblia();
    if (S.atual) { atualizarSlides(); renderCabecalho(); }
  });
  $('#navBiblia').addEventListener('click', cliqueNavBiblia);
  $('#btnIrRef').addEventListener('click', irReferencia);
  $('#refBiblia').addEventListener('keydown', e => { if (e.key === 'Enter') irReferencia(); });
  $('#btnBuscaBiblia').addEventListener('click', buscarNaBiblia);
  $('#buscaBiblia').addEventListener('keydown', e => { if (e.key === 'Enter') buscarNaBiblia(); });
  $('#resBusca').addEventListener('click', e => {
    const row = e.target.closest('.it');
    if (!row) return;
    abrirCapitulo(+row.dataset.li, +row.dataset.c, +row.dataset.n);
  });
  $('#btnRemoverBiblia').addEventListener('click', async () => {
    if (!confirm(`Remover a Bíblia "${S.biblia.nome}" do MiguelAngelus?`)) return;
    await DB.remover('biblias', S.biblia.id);
    S.biblias = S.biblias.filter(b => b !== S.biblia);
    S.biblia = S.biblias[0] || null;
    S.config.bibliaAtiva = S.biblia?.id || '';
    salvarConfig();
    renderBiblia();
    if (S.atual) { atualizarSlides(); renderCabecalho(); }
  });

  // Missa
  $('#listaOrdinario').addEventListener('click', e => {
    const row = e.target.closest('[data-parte]');
    if (row) abrirItem({ tipo: 'ordinario', parte: row.dataset.parte });
  });

  // Ajustes
  $('#btnFundo').addEventListener('click', () => $('#arqFundo').click());
  $('#arqFundo').addEventListener('change', e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const leitor = new FileReader();
    leitor.onload = () => { S.config.fundoImagem = leitor.result; salvarConfig(); enviarConfigTelao(); renderTemasRapidos(); };
    leitor.readAsDataURL(f);
  });
  $('#btnSemFundo').addEventListener('click', () => { S.config.fundoImagem = ''; salvarConfig(); enviarConfigTelao(); renderTemasRapidos(); });
  $('#btnExportar').addEventListener('click', exportarBackup);
  $('#btnImportar').addEventListener('click', () => $('#arqBackup').click());
  $('#arqBackup').addEventListener('change', e => { if (e.target.files[0]) importarBackup(e.target.files[0]); e.target.value = ''; });
}

// =====================================================================
// Início
// =====================================================================

// 🔇 Mudo (ideia do Hermínio): o telão fica só com o fundo do tema enquanto se navega pelos slides (procurar a parte certa,
// o padre mudou a ordem…); os slides continuam indo, escondidos. Ao tirar o mudo, aparece o slide que estiver no ar.
function mudoAutomatico(on) {
  S.mudo = on;
  S.mudoPelaMarca = on;
  enviar({ tipo: 'mudo', on });
  atualizarFaixa();
  if (typeof agendarEstadoCelular === 'function') agendarEstadoCelular();
}
// (1.9.23) M no slide: marca/desmarca para entrar em Mudo sozinho (só neste roteiro)
function marcarMudoSlide(i) {
  const a = S.atual;
  if (!a || a.rIdx < 0 || !a.slides[i]) return;
  const it = a.item, k = chaveMudo(a.slides[i]), lista = new Set(it.mudoSlides || []);
  const marcar = !lista.has(k);
  if (marcar) lista.add(k); else lista.delete(k);
  if (lista.size) it.mudoSlides = [...lista]; else delete it.mudoSlides;
  salvarRoteiro();
  atualizarSlides();
  toast(marcar ? '🔇 Este slide vai entrar em Mudo sozinho (o telão fica só com o fundo). No próximo slide sem M, o Mudo sai sozinho.' : 'Marca de Mudo tirada deste slide.');
}

function alternarMudo() {
  S.mudo = !S.mudo;
  S.mudoPelaMarca = false;
  enviar({ tipo: 'mudo', on: S.mudo });
  atualizarFaixa();
  renderControles();
  if (typeof agendarEstadoCelular === 'function') agendarEstadoCelular();     // o botão do celular acende/apaga
}

function renderControles() {
  // sem o botão, o aviso de tela preta fica no rótulo em cima da prévia
  if (Edicao.i < 0) $('#rotuloVivo').textContent = S.congelado ? `❄ CONGELADO — o telão não muda${S.congelado.preparado ? ' · ao soltar vai o slide escolhido' : ''} (C para soltar)`
    : S.live.preto ? 'TELA PRETA (B para voltar)' : S.mudo ? 'MUDO — só o fundo (M para voltar)' : 'AO VIVO';
  $('.rotulo-vivo').classList.toggle('preto', !!S.live.preto || !!S.mudo);
  $('.rotulo-vivo').classList.toggle('congelado', !!S.congelado);
  $('#btnCongelar').classList.toggle('ligado', !!S.congelado);
  $('#btnMudo').classList.toggle('ligado', !!S.mudo);
  const camNoAr = typeof Camera !== 'undefined' && !!Camera.ativa;
  $('#btnTirarCamera').disabled = !camNoAr;
  $('#btnTirarCamera').classList.toggle('ligado', camNoAr);
  $('#btnAltar').classList.toggle('ligado', !!S.live.altar);
  $('#btnPix').classList.toggle('ligado', !!S.pixNoAr);
}

async function iniciar() {
  const cfg = await DB.obter('config', 'geral');
  if (cfg) Object.assign(S.config, cfg.valor);
  // (uma vez) o padrão do telão passou a ser "justificado e centralizado": quem estava no centralizado antigo muda junto
  if (!S.config.alinhamentoNovo) {
    if (S.config.alinhamento === 'center') S.config.alinhamento = 'justify-center';
    S.config.alinhamentoNovo = true;
    salvarConfig();
  }
  aplicarTemaApp();
  statusAbertura(ligadaSync() ? 'Sincronizando com a nuvem…' : 'Carregando…');

  // nuvem: traz o que os outros computadores mudaram ANTES de carregar os dados
  await sincronizarAoAbrir();

  statusAbertura('Carregando cantos e roteiros…');
  S.cantos = await DB.todos('cantos');
  await carregarPartituras();           // partituras.js (1.8.6)
  S.roteiros = await DB.todos('roteiros');
  // (1.9.4) roteiros da Liturgia do dia guardados com o santo em minúsculas ("São leão magno, papa…"): conserta uma vez
  for (const r of S.roteiros) {
    const t = r.tituloLiturgico, novo = t && typeof nomeLiturgico === 'function' ? nomeLiturgico(t) : t;
    if (!t || novo === t) continue;
    r.tituloLiturgico = novo;
    if (r.nome && r.nome.endsWith('— ' + t)) r.nome = r.nome.slice(0, -t.length) + novo;
    try { await DB.salvar('roteiros', r); } catch (e) { console.warn('nome litúrgico', e); }
  }
  Midia.lista = await DB.todos('midias');
  statusAbertura('Carregando orações, Agenda e Bíblia…');
  await carregarOracoes();
  await semearOracoesTerco();           // terco.js: Pai-Nosso, Ângelus, Regina Caeli, Jaculatória de Fátima, Ladainha
  await semearOracoesIdiomas();         // (MAT-0024) terco.js: Pai-Nosso e Ave-Maria em outros idiomas
  await semearSequencias();             // terco.js: Sequências e Ladainhas (1.6.6)
  await ladainhaNSParaLadainhas();      // terco.js: Ladainha de Nossa Senhora em Ladainhas (1.6.7)
  await carregarAgenda();
  await carregarEucaristia();
  await carregarOrdinarioEditado();     // ordinario.js: textos das partes fixas corrigidos pela paróquia
  await bibliaQueVemJunto();
  S.biblias = (await DB.todos('biblias')).map(Biblia.indexar);
  S.biblia = S.biblias.find(b => b.id === S.config.bibliaAtiva) || S.biblias[0] || null;

  S.roteiro = S.roteiros.find(r => r.id === S.config.roteiroAtivo)
    || [...S.roteiros].sort((a, b) => b.atualizado - a.atualizado)[0];
  if (!S.roteiro) { S.roteiro = novoRoteiro(); S.roteiros.push(S.roteiro); DB.salvar('roteiros', S.roteiro); }
  await separarCantaveisNosRoteiros();  // Ato Penitencial, Glória, Santo e Cordeiro viram itens "cantado ou rezado"
  await aberturasNoJeitoDaCapa();
  await missasDaSemanaComAbertura();

  await carregarTercoVersoes();          // 📿 versões do terço (terco.js)
  await carregarClassificacoes();         // 🏷 classificações dos cantos (ordem e as criadas aqui): preenche o filtro e o editor
  ligarClassificacoes();

  ligarAjustes();
  ligarEventos();
  ligarMidia();
  ligarApresentacoes();
  renderMidias();
  if (!SECRETARIA) await iniciarEventosMA();     // (1.9) aba 🎉 Eventos (eventos.js)
  if (!SECRETARIA) ligarBoasVindas();            // (1.9.6) vídeo de boas-vindas e "pôr nos outros roteiros" (boasvindas.js)
  ligarOracoes();
  ligarEditorOrdinario();
  renderOracoes();
  ligarMenus();
  ligarAvisos();
  ligarAvisosPar();
  ligarImpressao();
  ligarPerfis();
  ligarHistorico();
  ligarLocalizar();
  ligarInserir();
  ligarAgenda();
  ligarApresentacao();
  renderLocalRoteiro();
  ligarRoteiros();
  renderPreparacao();
  ligarEucaristia();
  ligarAssistente();
  ligarLiturgiaDoDia();
  ligarCalendarioLit();
  ligarTransmissao();
  ligarCamera();
  ligarPtz();
  ligarTemas();
  ligarFolhetosOnline();
  ligarSincronia();
  ligarAtualizacao();
  ligarFormatacao();
  ligarCowabunga();
  ligarCifras();
  ligarPartituras();
  ligarCelular();
  ligarLinks();                          // links.js: botões de links no celular (mesa de som…)
  ligarJoystick();                       // joystick.js: até 2 joysticks (câmeras PTZ e telão), Ajustes → 🎮 Joysticks
  ligarAoVivo();                         // aovivo.js: 🌐 acompanhar pela internet (Ajustes → Transmissão)
  ligarPix();
  ligarDivisoria();
  ligarEdicaoNaPrevia();
  ligarPreviaDlg();
  ligarVersoesTerco();
  ligarZoomApp();
  lerPastaMidia('video'); lerPastaMidia('audio');     // pastas deste computador (os roteiros apontam para os arquivos delas)
  mostrarAba('roteiros', false);    // sempre abre nos Roteiros, com os cards das celebrações
  renderLiturgia();
  renderOrdinario();
  renderRoteiroCab();
  renderRoteiroLista();
  renderCantos();
  renderBiblia();
  renderCabecalho();
  renderEstadoProj();
  // a versão vem da entrada mais nova das Novidades (atualizada a cada versão), para o Sobre nunca ficar para trás
  const versaoApp = (typeof NOVIDADES !== 'undefined' && NOVIDADES[0]?.versao) || '1.8.7';
  $('#versaoApp').textContent = `Versão ${versaoApp} · ` + (NO_APP ? 'aplicativo para Windows' : 'no navegador');
  document.querySelectorAll('[data-versao]').forEach(e => e.textContent = 'Versão ' + versaoApp);
  // (1.9.15) versão na barra da janela e ao lado do nome, como no Cast (a Secretaria tem a marca e o título dela)
  if (!SECRETARIA) {
    document.title = `MiguelAngelus ${versaoApp} — Projeção para a Missa`;
    $('.marca')?.insertAdjacentHTML('beforeend', ` <span class="marca-versao">versão ${esc(versaoApp)}</span>`);
  }
  // pede armazenamento permanente (o navegador não apaga os dados para liberar espaço)
  try { navigator.storage?.persist?.(); } catch (_) {}
  enviarConfigTelao(); renderTemasRapidos();
  enviarLayout();
  if (SECRETARIA) return iniciarSecretaria();      // secretaria.js: só Agenda e Avisos
  mostrarNovidadesSeAtualizou();
  // roteiros repetidos (mesma celebração): pergunta depois da tela de abertura e das novidades
  setTimeout(() => {
    const nov = $('#dlgNovidades');
    if (nov.open) nov.addEventListener('close', () => oferecerJuntarRoteiros(), { once: true });
    else oferecerJuntarRoteiros();
  }, 2500);
}

// Tela de abertura (enquanto abre o banco e sincroniza com a nuvem)
function statusAbertura(txt) {
  const el = document.getElementById('splashStatus');
  if (el && !document.getElementById('splash').hidden) el.textContent = txt;
}
function fecharAbertura() {
  const s = document.getElementById('splash');
  if (!s || s.hidden) return;
  s.classList.add('saindo');
  setTimeout(() => { s.hidden = true; }, 350);
}

const inicioAbertura = Date.now();
iniciar().then(() => {
  try { sessionStorage.removeItem('tentouDeNovo'); } catch (_) {}
  setTimeout(fecharAbertura, Math.max(0, 900 - (Date.now() - inicioAbertura)));   // aparece pelo menos ~1 s
}).catch(err => {
  console.error(err);
  fecharAbertura();
  // Banco sem responder: recarrega uma vez sozinho (os dados continuam guardados; só não foram lidos ainda)
  let jaTentou = false;
  try { jaTentou = sessionStorage.getItem('tentouDeNovo') === '1'; sessionStorage.setItem('tentouDeNovo', '1'); } catch (_) {}
  if (err.codigo === 'banco-lento' && !jaTentou) { location.reload(); return; }
  alert('Erro ao iniciar o MiguelAngelus: ' + err.message +
    '\n\nSeus dados não foram apagados. Feche o programa e abra de novo; se continuar, reinicie o computador.');
});
