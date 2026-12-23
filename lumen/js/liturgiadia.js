'use strict';
/*
 * Liturgia do dia: o operador abre a Liturgia Diária da Paulus, copia a página (Ctrl+A, Ctrl+C) e cola aqui.
 * O MiguelAngelus reconhece o dia, a antífona, as leituras, o salmo e a aclamação e monta o(s) roteiro(s)
 * das celebrações daquele dia (Agenda), com o modelo de Missa e, na semana, a Oração Eucarística II.
 * (O navegador não deixa o app ler o site sozinho; por isso o "copiar e colar".)
 */

const URL_PAULUS = 'https://www.paulus.com.br/portal/liturgia-diaria/';
const DIAS_PAGINA = ['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO'];

// Tira os números de versículo grudados nas palavras ("6Um dia", "“Vós") e os colchetes da forma breve
const semVersiculos = t => t
  .replace(/(^|[\s“"‘'(\[—–-])\d{1,3}(?=[A-ZÀ-Úa-zà-ú“"‘'\[])/g, '$1')
  .replace(/[\[\]]/g, '')
  .replace(/\s+/g, ' ').trim();

// Estrofes do salmo/aclamação: "/" e "†" viram quebra de verso; tira "– R." e a referência final
const estrofeLiturgia = t => t.replace(/^\d+\.\s*/, '').replace(/\s*[–-]\s*R\.\s*$/, '').replace(/\s*\([^)]*\d[^)]*\)(?=\.?\s*$)/, '')
  .replace(/\s*[\/†]\s*/g, '\n').trim();

// (1.8.5) Forma breve: a Paulus avisa "[A forma breve está entre colchetes.]" e põe entre colchetes os trechos que
// formam a breve. A completa é o texto todo (sem os colchetes); a breve, só os trechos entre colchetes.
const FIM_LEITURA = /\s*[–-]\s*Palavra (do Senhor|da Salva[çc][ãa]o)\.?\]?\s*$/i;
function textoBreve(bruto) {
  const trechos = [...bruto.matchAll(/\[([^\]]*)(?:\]|$)/g)].map(m => m[1].trim()).filter(Boolean);
  return trechos.length ? semVersiculos(trechos.join(' ').replace(FIM_LEITURA, '')) : '';
}
// "Mateus 25,14-30 ou 14-15.19-21" → completa "Mateus 25,14-30", breve "Mateus 25,14-15.19-21"
function refsDasFormas(ref) {
  const m = ref.match(/^(.*?)\s+ou\s+(.+)$/i);
  if (!m) return { completa: ref, breve: ref };
  const completa = m[1].trim(), b = m[2].trim();
  const breve = /^\D/.test(b) ? b : /,/.test(b) ? completa.replace(/\s*\d+,.*$/, '') + ' ' + b : completa.replace(/,.*$/, ',') + b;
  return { completa, breve };
}
function leituraComFormas(nome, ref, intro, bruto, temBreve, extra = {}) {
  const texto = semVersiculos(bruto.replace(FIM_LEITURA, ''));
  const refs = refsDasFormas(ref.trim());
  const tb = temBreve ? textoBreve(bruto) : '';
  return { nome, ref: tb ? refs.completa : ref.trim(), intro: intro.trim(), texto, ...extra,
    breve: tb && tb !== texto ? { ref: refs.breve, texto: tb } : null };
}

function lerLiturgiaColada(texto) {
  const linhas = texto.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);
  const r = { dia: null, diaSemana: null, titulo: '', cor: '', gloria: false, creio: false, antifona: '', leituras: [], salmo: null, aclamacao: null };
  // "28 – SEGUNDA-FEIRA" ou, nos domingos, "Dia 4 DOMINGO" (sem o travessão)
  let i = linhas.findIndex(l => /^(Dia\s+)?\d{1,2}\s*[–-]?\s*(DOMINGO|SEGUNDA|TER[ÇC]A|QUARTA|QUINTA|SEXTA|S[ÁA]BADO)/i.test(l));
  if (i < 0) throw new Error('Não encontrei o dia (ex.: "28 – SEGUNDA-FEIRA"). Copie a página inteira da Liturgia Diária (Ctrl+A, Ctrl+C).');
  const m = linhas[i].match(/(\d{1,2})\s*[–-]?\s*([A-Za-zÀ-ú]\S*)/);
  r.dia = +m[1];
  r.diaSemana = DIAS_PAGINA.findIndex(d => semAcento(m[2]).toUpperCase().startsWith(semAcento(d).toUpperCase()));
  r.titulo = linhas[i + 1] || '';
  let j = i + 2;
  if (/^\(.*\)$/.test(linhas[j] || '')) {
    const info = semAcento(linhas[j]);
    r.cor = (linhas[j].match(/\((\w+)/) || [])[1] || '';
    r.gloria = /gloria/.test(info); r.creio = /creio/.test(info);
    j++;
  }
  // antífona de entrada = primeiro parágrafo depois do cabeçalho (termina com a referência entre parênteses)
  if (linhas[j] && !/^(Primeira|Segunda) Leitura:|^Evangelho:|^Salmo/i.test(linhas[j])) r.antifona = linhas[j];

  const fim = l => /^(Reflex[ãa]o:|\(Dia a dia|Liturgia Di[áa]ria$|Dia \d+ [–-]|\d{1,2} [–-] (DOMINGO|SEGUNDA|TER|QUARTA|QUINTA|SEXTA|S[ÁA]BADO))/i.test(l);
  for (let k = j; k < linhas.length; k++) {
    const l = linhas[k];
    if (fim(l) && k > j + 2) break;
    let mm;
    if ((mm = l.match(/^(Primeira|Segunda) Leitura:\s*(.+)$/i))) {
      let corpo = linhas[k + 1] || '', temBreve = false;
      if (/^\[A forma breve/i.test(corpo)) { corpo = linhas[k + 2] || ''; temBreve = true; }
      const [intro, ...resto] = corpo.split(/\s+[–-]\s+/);
      r.leituras.push(leituraComFormas(/primeira/i.test(mm[1]) ? 'Primeira Leitura' : 'Segunda Leitura', mm[2], intro, resto.join(' – '), temBreve));
    } else if ((mm = l.match(/^Salmo Responsorial:\s*(.+)$/i))) {
      const refrao = linhas[k + 1] || '';
      const estrofes = [];
      for (let q = k + 2; q < linhas.length && /^\d+\./.test(linhas[q]); q++) estrofes.push(estrofeLiturgia(linhas[q]));
      r.salmo = { ref: 'Sl ' + mm[1].trim(), refrao: refrao.replace(/\s*[\/†]\s*/g, '\n'), estrofes };
    } else if ((mm = l.match(/^Evangelho:\s*(.+)$/i))) {
      let q = k + 1, temBreve = false;
      if (/^\[A forma breve/i.test(linhas[q] || '')) { temBreve = true; q++; }     // não é o refrão da aclamação
      if (/^aleluia/i.test(linhas[q] || '') || !/Proclama[çc][ãa]o/i.test(linhas[q] || '')) {
        const refrao = linhas[q] || '';
        const verso = linhas[q + 1] && !/Proclama[çc][ãa]o/i.test(linhas[q + 1]) ? linhas[q + 1] : '';
        r.aclamacao = { refrao, verso: estrofeLiturgia(verso) };
        q += verso ? 2 : 1;
      }
      const corpo = linhas.slice(q).find(x => /Proclama[çc][ãa]o do Evangelho/i.test(x)) || '';
      const [intro, ...resto] = corpo.split(/\s+[–-]\s+/);
      r.leituras.push(leituraComFormas('Evangelho', mm[1], intro, resto.join(' – '), temBreve, { evangelho: true }));
    }
  }
  if (!r.leituras.length) throw new Error('Não encontrei as leituras na página colada.');
  return r;
}

// Data a partir de "28 – SEGUNDA-FEIRA": o dia 28 mais perto de hoje que cai numa segunda
function dataDaLiturgia(r) {
  const hoje = new Date();
  const candidatas = [-1, 0, 1].map(k => new Date(hoje.getFullYear(), hoje.getMonth() + k, r.dia))
    .filter(d => d.getDate() === r.dia && (r.diaSemana < 0 || d.getDay() === r.diaSemana));
  candidatas.sort((a, b) => Math.abs(a - hoje) - Math.abs(b - hoje));
  return candidatas[0] || new Date(hoje.getFullYear(), hoje.getMonth(), r.dia);
}

// ---------- (1.8.10, ideia do Luciano) Orações do dia de uma API pública ----------
// As leituras continuam vindo da Paulus; desta API vêm a Coleta, a Oração sobre as Oferendas, a Oração depois da
// Comunhão e as antífonas (a de entrada só se a Paulus não trouxer). Buscado na hora, nada fica guardado no programa.
// Crédito (na tela da Liturgia do dia, nas Novidades e no README): API Liturgia Diária, de Dancrf —
// https://github.com/Dancrf/liturgia-diaria (endereço da API: liturgia.up.railway.app/v2/).
const URL_LIT_API = 'https://liturgia.up.railway.app/v2/';
const NOME_FONTE = { paulus: 'Paulus', api: 'API Liturgia Diária (Dancrf)' };
const tLimpo = s => String(s || '').replace(/\s+/g, ' ').trim();

// O dia inteiro da API (uma busca por data; fica guardado enquanto o programa está aberto)
function buscarApiDia(d) {
  const iso = isoData(d);
  LitDia.api ||= {};
  return LitDia.api[iso] ||= (async () => {
    const url = `${URL_LIT_API}?dia=${d.getDate()}&mes=${d.getMonth() + 1}&ano=${d.getFullYear()}`;
    let txt;
    try { txt = NO_APP ? (await httpApp(url)).texto : await (await fetch(url)).text(); }
    catch (e) { throw new Error(/404/.test(e.message) ? 'a API não tem a liturgia desse dia' : e.message); }
    let j;
    try { j = JSON.parse(txt); } catch { throw new Error('resposta em formato inesperado'); }
    if (j.erro) throw new Error(j.erro);
    if (deDataBR(j.data) !== iso) throw new Error('veio a liturgia de outro dia');
    return j;
  })().catch(e => { delete LitDia.api[iso]; throw e; });
}

// (1.8.10) Leituras pela API, no mesmo formato da leitura da Paulus (lerLiturgiaColada). A API não traz a aclamação
// ao Evangelho nem as marcas de Glória/Creio: Glória nas festas, nas solenidades e nos domingos fora do Advento e da
// Quaresma (cor roxa); Creio aos domingos e nas solenidades.
function lerLiturgiaApi(j, d) {
  const L = j.leituras || {}, nome = tLimpo(j.liturgia), cor = tLimpo(j.cor).toLowerCase(), dom = d.getDay() === 0;
  const r = { dia: d.getDate(), diaSemana: d.getDay(), titulo: nome, cor, fonte: 'api',
    gloria: /\b(festa|solenidade)\b/i.test(nome) || (dom && !/roxo|rosa/.test(cor) && !/advento|quaresma/i.test(nome)),
    creio: dom || /\bsolenidade\b/i.test(nome),
    antifona: tLimpo(j.antifonas?.entrada), leituras: [], salmo: null, aclamacao: null };
  const ler = (lista, nomeL, extra) => {
    const x = (lista || [])[0];
    if (!x?.texto) return;
    const bruto = tLimpo(x.texto);
    r.leituras.push(leituraComFormas(nomeL, tLimpo(x.referencia), tLimpo(x.titulo), bruto, bruto.includes('['), extra));
  };
  ler(L.primeiraLeitura, 'Primeira Leitura');
  ler(L.segundaLeitura, 'Segunda Leitura');
  ler(L.evangelho, 'Evangelho', { evangelho: true });
  const s = (L.salmo || [])[0];
  if (s?.texto) r.salmo = { ref: tLimpo(s.referencia).replace(/^Sl\s*/, 'Sl '), refrao: tLimpo(s.refrao),
    estrofes: String(s.texto).split(/\n+/).map(e => e.replace(/^\s*[–-]\s*/, '').trim()).filter(Boolean) };
  if (!r.leituras.length) throw new Error('a API não trouxe as leituras desse dia');
  return r;
}

async function buscarOracoesDoDia(d) {
  const j = await buscarApiDia(d);
  const o = j.oracoes || {}, a = j.antifonas || {}, t = tLimpo;
  const r = { coleta: t(o.coleta), oferendas: t(o.oferendas), depois: t(o.comunhao), antEntrada: t(a.entrada), antComunhao: t(a.comunhao) };
  if (!r.coleta && !r.oferendas && !r.depois) throw new Error('não há orações para esse dia');
  return r;
}

// ---------- (MAT-0027) Memória facultativa: escolher a celebração na hora de buscar as orações ----------
// A v2 da API traz uma celebração por dia (na memória facultativa, o dia de semana). A v3 (ainda em teste no projeto do
// Dancrf) traz todas: { data, celebracoes: [{ id, liturgia, cor, principal, oracoes, antifonas, leituras }] }, a principal
// com principal: true e a memória facultativa como opção. Usamos a v3 só para isto; se ela falhar, fica a v2 como antes.
const URL_LIT_API3 = 'https://liturgia.up.railway.app/v3/';
function buscarCelebracoesDoDia(d) {
  const iso = isoData(d);
  LitDia.v3 ||= {};
  return LitDia.v3[iso] ||= (async () => {
    const url = `${URL_LIT_API3}?dia=${d.getDate()}&mes=${d.getMonth() + 1}&ano=${d.getFullYear()}`;
    const txt = NO_APP ? (await httpApp(url)).texto : await (await fetch(url)).text();
    const j = JSON.parse(txt);
    if (j.erro) throw new Error(j.erro);
    if (deDataBR(j.data) !== iso) throw new Error('veio a liturgia de outro dia');
    const lista = (Array.isArray(j.celebracoes) ? j.celebracoes : []).filter(c => c && tLimpo(c.liturgia) && c.oracoes);
    if (!lista.length) throw new Error('resposta em formato inesperado');
    return lista.map(c => ({ id: tLimpo(c.id) || tLimpo(c.liturgia), liturgia: tLimpo(c.liturgia), cor: tLimpo(c.cor), principal: !!c.principal,
      oracoes: c.oracoes, antifonas: c.antifonas || {} }));
  })().catch(e => { delete LitDia.v3[iso]; throw e; });
}
// nunca falha: { lista } (só quando há mais de uma celebração) ou { erro }
async function opcoesCelebracaoDoDia(d) {
  try { const l = await buscarCelebracoesDoDia(d); return { lista: l.length > 1 ? l : [] }; }
  catch (e) { return { lista: [], erro: e.message || String(e) }; }
}
const oracoesDaCelebracao = c => {
  const o = c.oracoes || {}, a = c.antifonas || {}, t = tLimpo;
  return { coleta: t(o.coleta), oferendas: t(o.oferendas), depois: t(o.comunhao), antEntrada: t(a.entrada), antComunhao: t(a.comunhao) };
};
// "São João Damasceno, presbítero e doutor da Igreja. Memória Facultativa" → "sao joao damasceno"
const nomeSantoApi = s => semAcento(String(s || '')).toLowerCase().split(/[,.;(]/)[0].replace(/\s+/g, ' ').trim();

// Janela: "Hoje há duas opções de Missa". Devolve a celebração escolhida (Cancelar = a principal).
function perguntarCelebracao(lista, d) {
  return new Promise(ok => {
    const dlg = document.createElement('dialog');
    dlg.className = 'dlg-celebracao';
    const pri = lista.find(c => c.principal) || lista[0];
    dlg.innerHTML = `<form method="dialog" class="form">
      <h2>Hoje há ${lista.length === 2 ? 'duas' : lista.length} opções de Missa</h2>
      <p class="sutil pequeno">${esc(dataCurta(d))}: a memória facultativa é opcional — escolha a que vai ser celebrada. As orações e as antífonas vêm da celebração escolhida (API Liturgia Diária, de Dancrf); as leituras são as mesmas.</p>
      ${lista.map((c, i) => `<label style="display:flex;gap:8px;align-items:flex-start;text-align:left;margin:8px 0;cursor:pointer">
        <input type="radio" name="cel" value="${i}" ${c === pri ? 'checked' : ''} style="flex:none;width:auto;margin:3px 0 0">
        <span>${esc(c.liturgia)} <span class="sutil">(${esc(c.cor.toLowerCase())}${c.principal ? ', a do dia' : ''})</span></span></label>`).join('')}
      <div class="linha"><span class="espaco"></span><button value="ok" class="primario">Usar esta</button></div></form>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('close', () => {
      const i = +(dlg.querySelector('input[name=cel]:checked')?.value ?? -1);
      dlg.remove();
      ok(dlg.returnValue === 'ok' && lista[i] ? lista[i] : pri);
    });
    dlg.showModal();
  });
}

// A celebração escolhida para um roteiro: a já gravada nele, a da 💡 Dica ("Missa de") ou pergunta. null = só uma no dia
// (ou a v3 fora do ar: aí `aviso` diz que não deu para ver).
async function celebracaoParaRoteiro(r, d, { perguntar = true } = {}) {
  const { lista, erro } = await opcoesCelebracaoDoDia(d);
  if (!lista.length) return { cel: null, aviso: erro ? 'não deu para ver se hoje há memória facultativa' : '' };
  const gravada = r?.celebracaoApi && lista.find(c => c.id === r.celebracaoApi.id);
  if (gravada) return { cel: gravada };
  const dica = r && opcaoDaDica(r);
  if (dica) {
    const achou = dica === 'semana' ? lista.find(c => c.principal) : lista.find(c => !c.principal && dica.includes(nomeSantoApi(c.liturgia)));
    if (achou) return { cel: achou };
  }
  return perguntar ? { cel: await perguntarCelebracao(lista, d) } : { cel: null };
}
// o que a equipe escolheu em "Missa de" na 💡 Dica: 'semana', o nome (sem acento) da memória, ou '' (não escolheu)
function opcaoDaDica(r) {
  try {
    if (!r?.fitilhos?.missa) return '';
    const ops = opcoesMissaDia(litCompleta(r)), op = ops.find(o => o.v === r.fitilhos.missa);
    if (!op || op === ops[0]) return op === ops[0] ? 'semana' : '';
    return / \(memória facultativa\)$/.test(op.nome) ? semAcento(op.nome).toLowerCase() : '';
  } catch { return ''; }
}
// grava a escolha no roteiro: celebracaoApi + o "Missa de" da 💡 Dica (fitilhos e 📚 Textos da paróquia seguem) + a cor
function gravarCelebracao(r, cel) {
  if (!r || !cel) return;
  r.celebracaoApi = { id: cel.id, liturgia: cel.liturgia, principal: cel.principal };
  const f = { ...(r.fitilhos || {}) }, antes = f.missa || '';
  delete f.missa;
  if (!cel.principal) {
    try {
      const nome = nomeSantoApi(cel.liturgia);
      const op = opcoesMissaDia(litCompleta(r)).find(o => / \(memória facultativa\)$/.test(o.nome) && semAcento(o.nome).toLowerCase().includes(nome));
      if (op) f.missa = op.v;
    } catch (e) { console.warn('memória na Dica', e); }
  }
  if ((f.missa || '') !== antes) delete f.dia;            // a página anotada era da outra Missa
  if (Object.keys(f).length) r.fitilhos = f; else delete r.fitilhos;
  const cor = semAcento(cel.cor || '').toLowerCase();
  if (Liturgia.CORES?.[cor]) r.cor = cor;
}

// "… vosso serviço. Por nosso Senhor Jesus Cristo…" → "P. … vosso serviço.\nPor nosso Senhor Jesus Cristo…\nT. Amém."
function oracaoPresidencial(t) {
  const fins = [...t.matchAll(/\s(Por nosso Senhor|Por Cristo|Vós que viveis|Que vive|Ele que vive|Que viveis)\b/g)];
  const k = fins.length ? fins[fins.length - 1].index : -1;
  const corpo = k > 0 ? t.slice(0, k).trim() : t, fim = k > 0 ? t.slice(k).trim() : '';
  return `P. ${corpo}${fim ? '\n' + fim : ''}\nT. Amém.`;
}
// a referência do fim da antífona vai para o título, como nas antífonas do folheto
function itemAntifona(titulo, t) {
  const m = t.match(/\s*\(([^()]*\d[^()]*)\)\s*\.?\s*$/);
  return { id: uid(), tipo: 'texto', antifona: true, titulo: m ? `${titulo} (${m[1].trim()})` : titulo, texto: m ? t.slice(0, m.index).trim() : t };
}
const itemOracao = (titulo, t) => ({ id: uid(), tipo: 'texto', titulo, texto: oracaoPresidencial(t) });

function comOracoesDoDia(itens, ora, temAntEntrada) {
  if (!ora) return itens;
  const achar = f => itens.findIndex(f);
  if (!temAntEntrada && ora.antEntrada) {
    const e = achar(i => i.momento === 'Entrada');
    itens.splice(e + 1, 0, itemAntifona('Antífona de Entrada', ora.antEntrada));
  }
  if (ora.coleta) {
    const c = achar(i => i.tipo === 'ordinario' && i.parte === 'coleta');
    const item = itemOracao('Oração da Coleta', ora.coleta);
    if (c >= 0) itens[c] = item;
    else {
      const g = achar(i => i.momento === 'Glória'), k = achar(ehKyrie);
      itens.splice((g >= 0 ? g : k) + 1, 0, item);
    }
  }
  if (ora.oferendas) {
    const o = achar(i => i.parte === 'orai-irmaos'), p = achar(i => i.parte === 'prefacio');
    itens.splice(o >= 0 ? o + 1 : p >= 0 ? p : itens.length, 0, itemOracao('Oração sobre as Oferendas', ora.oferendas));
  }
  if (ora.antComunhao) {
    const c = achar(i => i.momento === 'Comunhão');
    if (c >= 0) itens.splice(c + 1, 0, itemAntifona('Antífona da Comunhão', ora.antComunhao));
  }
  if (ora.depois) {
    const b = achar(i => i.parte === 'bencao-final');
    itens.splice(b >= 0 ? b : itens.length, 0, itemOracao('Oração depois da Comunhão', ora.depois));
  }
  return itens;
}

// (1.9.11, aviso do Luciano) Solenidade num dia de semana (ex.: Imaculada Conceição, 8/12): Creio ou 2ª leitura →
// o roteiro sai com o modelo dominical/solenidade (Glória, 2ª leitura, Creio), como num domingo.
const liturgiaSolene = (r, d) => d.getDay() === 0 || !!r.creio || r.leituras.some(l => l.nome === 'Segunda Leitura');

// Itens do roteiro montados com os textos da liturgia ("domingo" = modelo dominical/solenidade)
function itensDaLiturgia(r, domingo, comOE2, ora, d = new Date()) {
  const itens = Ordinario.modelos[domingo ? 'dominical' : 'semanal'].map(x => ({ id: uid(), ...structuredClone(x) }));
  const achar = f => itens.findIndex(f);
  // Glória e Creio conforme a página (ex.: festas na semana)
  // (1.9.25, MAT-0006) nas festas da semana o Glória vem rezado (o texto das partes fixas), e dá para escolher um canto
  if (!domingo && r.gloria && achar(i => i.momento === 'Glória') < 0) {
    const g = Ordinario.parte('gloria');
    const novo = g ? itemRezado(null, 'Glória', g.slides.map(s => RX_QUEM.test(s) ? s : 'T. ' + s).join('\n\n')) : { id: uid(), tipo: 'canto', momento: 'Glória', cantoId: '' };
    itens.splice(achar(ehKyrie) + 1, 0, novo);
  }
  if (domingo && !r.creio) { const c = achar(i => i.parte === 'creio-niceno'); if (c >= 0) itens.splice(c, 1); }
  // (1.9.33) 📌 Creio padrão da paróquia (Niceno, Apóstolos sempre, ou Apóstolos na Quaresma e no Tempo Pascal)
  if (typeof creioPadraoPara === 'function') {
    let tt = ''; try { tt = Liturgia.info(d).tituloTempo || ''; } catch (_) {}
    const pc = creioPadraoPara(tt), c = achar(i => i.tipo === 'ordinario' && /^creio-/.test(i.parte || ''));
    if (pc && c >= 0) itens[c].parte = pc;
  }
  // (1.8.10) domingos do Advento e da Quaresma: sem Glória (a Paulus não marca "glória" neles)
  if (domingo && !r.gloria) { const g = achar(i => i.momento === 'Glória'); if (g >= 0) itens.splice(g, 1); }

  // antífona de entrada logo depois do canto de entrada
  if (r.antifona) itens.splice(achar(i => i.momento === 'Entrada') + 1, 0,
    { id: uid(), tipo: 'texto', titulo: 'Antífona de Entrada', texto: r.antifona });

  // leituras: troca os espaços do modelo pelo texto da liturgia
  const slotLeitura = nome => achar(i => i.tipo === 'leitura' && (nome === 'Evangelho' ? i.evangelho : i.titulo?.startsWith(nome === 'Primeira Leitura' ? '1ª' : '2ª')));
  for (const l of r.leituras) {
    // quem fala, como nas partes fixas (1.6.14): L. leitor, P. padre, T. povo
    const fechamento = l.evangelho ? 'P. Palavra da Salvação.\nT. Glória a vós, Senhor.' : 'L. Palavra do Senhor.\nT. Graças a Deus.';
    const abertura = l.evangelho ? `P. O Senhor esteja convosco.\nT. Ele está no meio de nós.\n\nP. ${l.intro}.\nT. Glória a vós, Senhor.` : 'L. ' + l.intro + '.';
    const item = { id: uid(), tipo: 'texto', titulo: `${l.nome} (${l.ref})`, texto: `${abertura}\n\n${l.texto}\n\n${fechamento}` };
    // (1.8.5) com forma breve: entra a completa; a chave "Forma breve" no cabeçalho troca (app.js trocarForma)
    if (l.breve) {
      item.formas = { completa: { titulo: item.titulo, texto: item.texto },
        breve: { titulo: `${l.nome} (${l.breve.ref})`, texto: `${abertura}\n\n${l.breve.texto}\n\n${fechamento}` } };
      item.breve = false;
    }
    const s = slotLeitura(l.nome);
    if (s >= 0) itens[s] = item; else itens.splice(achar(i => i.tipo === 'salmo') + (l.nome === 'Primeira Leitura' ? 0 : 1), 0, item);
  }
  if (!r.leituras.some(l => l.nome === 'Segunda Leitura')) { const s = slotLeitura('Segunda Leitura'); if (s >= 0) itens.splice(s, 1); }

  if (r.salmo) {
    const s = achar(i => i.tipo === 'salmo');
    const item = { id: uid(), tipo: 'salmo', titulo: 'Salmo Responsorial', ref: r.salmo.ref, refrao: r.salmo.refrao, texto: r.salmo.estrofes.join('\n\n') };
    if (s >= 0) itens[s] = item; else itens.splice(achar(i => i.evangelho) , 0, item);
  }
  if (r.aclamacao?.refrao) {
    const s = achar(i => i.momento === 'Aclamação ao Evangelho');
    // item de canto "rezado" (app.js aclamacaoRezada): dá para trocar por um canto de aclamação
    const item = aclamacaoRezada({ refrao: r.aclamacao.refrao, texto: r.aclamacao.verso });
    if (s >= 0) itens[s] = item;
  }
  // (1.9.13) Oração Eucarística II nos dias de semana, III nos domingos e solenidades, com o prefácio do dia (regras do Missal)
  if (comOE2) {
    const regra = regraEuc(d), oe = domingo ? 'oe3' : 'oe2';
    if (!regra.semMissa) inserirEucaristia(itens, oe, prefacioDoDia(oeDe(oe), regra));
  }
  const pronto = comOracoesDoDia(itens, ora, !!r.antifona);
  return kyrieCantavel(pronto) || pronto;          // (1.9.25, MAT-0007) Kyrie rezado ou cantado
}

// ---------- Diálogo ----------

const LitDia = { lida: null, data: null };

// ---------- Busca automática na Paulus (só no aplicativo) ----------
// Cada dia tem uma página; elas se ligam pelos links "dia anterior / próximo dia".
// Começa na página principal (o dia de hoje no site) e anda pelos links até o dia pedido.

// Texto de um trecho de HTML como ficaria ao copiar da página (parágrafos e quebras viram linhas)
function htmlParaTexto(el) {
  const c = el.cloneNode(true);
  c.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
  c.querySelectorAll('p, div, h1, h2, h3, h4, li').forEach(b => b.append('\n'));
  return c.textContent.replace(/ /g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim();
}

function lerPaginaPaulus(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const titulo = (doc.querySelector('.titulo-liturgia')?.textContent || '').replace(/\s+/g, ' ').trim();
  const corpo = doc.querySelector('#texto');
  const md = titulo.match(/(\d{1,2})\s*[–-]?\s*([A-Za-zÀ-ú-]+)/);
  if (!md || !corpo) throw new Error('a página da Paulus mudou de formato');
  const links = [...doc.querySelectorAll('a[href*="/portal/liturgia-diaria/"]')]
    .map(a => ({ url: a.href, rot: a.textContent.replace(/\s+/g, ' ').trim() }))
    .filter(l => !/\/page\/|liturgia-diaria-das-horas/.test(l.url) && /^(Dia\s+)?\d{1,2}\b/i.test(l.rot))
    .map(l => ({ url: l.url, dia: +l.rot.match(/\d{1,2}/)[0] }));
  // cabeçalho no formato que o leitor conhece ("4 – DOMINGO") + o texto da liturgia
  return { dia: +md[1], links, texto: `${md[1]} – ${md[2].toUpperCase()}\n${htmlParaTexto(corpo)}` };
}

// data com esse dia do mês mais perto da data pedida
function dataDoDia(dia, perto) {
  for (let k = 0; k <= 20; k++) for (const s of [k, -k]) {
    const d = new Date(perto.getFullYear(), perto.getMonth(), perto.getDate() + s);
    if (d.getDate() === dia) return d;
  }
  return null;
}

async function buscarPaulus(alvo) {
  let url = URL_PAULUS;
  const vistos = new Set();
  // (1.8.10) A página principal é o dia de hoje no site: a data dela se acha perto de HOJE (não da data pedida),
  // senão um 20/12 pedido em novembro "achava" o 20/11. As seguintes ficam a um dia da anterior.
  let perto = new Date();
  for (let passo = 0; passo < 12; passo++) {
    if (vistos.has(url)) break;
    vistos.add(url);
    const pg = lerPaginaPaulus((await httpApp(url)).texto);
    const dataPg = dataDoDia(pg.dia, perto);
    if (!dataPg) throw new Error('não reconheci o dia na página da Paulus');
    if (isoData(dataPg) === isoData(alvo)) return pg.texto;
    const vizinho = new Date(dataPg.getFullYear(), dataPg.getMonth(), dataPg.getDate() + (dataPg < alvo ? 1 : -1));
    const link = pg.links.find(l => l.dia === vizinho.getDate());
    if (!link) throw new Error(dataPg < alvo
      ? `a Paulus ainda não publicou a liturgia desse dia (o mais adiantado é ${dataCurta(dataPg)})`
      : `esse dia já saiu do site da Paulus (o mais antigo é ${dataCurta(dataPg)})`);
    url = link.url;
    perto = vizinho;
  }
  throw new Error(alvo > new Date() ? 'a Paulus ainda não publicou a liturgia desse dia' : 'esse dia já saiu do site da Paulus');
}

// (1.8.10) Fonte principal das leituras escolhida nos Ajustes (Paulus, padrão; ou a API). Se a principal falhar,
// tenta a outra (reserva) e avisa de onde vieram as leituras.
async function lerDaFonte(fonte, d) {
  if (fonte === 'api') return lerLiturgiaApi(await buscarApiDia(d), d);
  const texto = await buscarPaulus(d);
  const r = lerLiturgiaColada(texto);
  r.fonte = 'paulus';
  return { r, texto };
}

async function buscarLiturgiaAutomatica() {
  const v = $('#litBuscaData').value;
  if (!v) return;
  const d = deIso(v);
  const b = $('#btnBuscarPaulus');
  const principal = S.config.fonteLeituras === 'api' ? 'api' : 'paulus', reserva = principal === 'api' ? 'paulus' : 'api';
  b.disabled = true; b.textContent = 'Buscando…';
  const aviso = t => { $('#litResumo').innerHTML = `<span class="sutil">${esc(t)}</span>`; };
  let res = null, fonte = principal, falha = '';
  try {
    aviso(`Buscando as leituras (${NOME_FONTE[principal]})…`);
    try { res = await lerDaFonte(principal, d); }
    catch (e) {
      falha = `${NOME_FONTE[principal]}: ${e.message}`;
      aviso(`${falha}. Tentando a reserva (${NOME_FONTE[reserva]})…`);
      fonte = reserva;
      try { res = await lerDaFonte(reserva, d); }
      catch (e2) { throw new Error(`${falha}; ${NOME_FONTE[reserva]}: ${e2.message}`); }
    }
    const r = res.r || res;
    $('#litTexto').value = res.texto || '';
    LitDia.lida = r;
    $('#litData').value = v;
    renderLiturgiaReconhecida();
    const li = document.createElement('li');
    li.className = fonte === principal ? 'sutil' : 'status';
    li.textContent = fonte === principal ? `Leituras: ${NOME_FONTE[fonte]}`
      : `Leituras: ${NOME_FONTE[fonte]} (reserva — ${falha})`;
    if (fonte === 'api') li.textContent += '. A API não traz a aclamação ao Evangelho: veja o aviso abaixo.';
    $('#litResumo .lit-lista')?.prepend(li);
  } catch (e) {
    $('#litResumo').innerHTML = `<span class="status erro">Não deu para buscar: ${esc(e.message)}. Dá para copiar e colar a página da Paulus, como antes.</span>`;
  } finally { b.disabled = false; b.textContent = '🌐 Buscar a liturgia'; }
}

function abrirLiturgiaDoDia() {
  $('#litBuscaData').value = isoData(new Date());
  $('#litAuto').hidden = !NO_APP;
  LitDia.lida = null;
  $('#litTexto').value = '';
  $('#litResumo').innerHTML = '<span class="sutil">Cole a página acima para ver o que foi reconhecido.</span>';
  $('#litCelebracoes').innerHTML = '';
  $('#btnLitMontar').disabled = true;
  const dlg = $('#dlgLiturgia');
  dlg.returnValue = '';
  dlg.showModal();
}

function processarColagem() {
  const txt = $('#litTexto').value;
  if (!txt.trim()) return;
  try {
    const r = lerLiturgiaColada(txt);
    LitDia.lida = r;
    const d = dataDaLiturgia(r);
    $('#litData').value = isoData(d);
    renderLiturgiaReconhecida();
  } catch (err) {
    LitDia.lida = null;
    $('#litResumo').innerHTML = `<span class="status erro">${esc(err.message)}</span>`;
    $('#litCelebracoes').innerHTML = '';
    $('#btnLitMontar').disabled = true;
  }
}

function renderLiturgiaReconhecida() {
  const r = LitDia.lida;
  if (!r) return;
  const d = deIso($('#litData').value);
  const solene = liturgiaSolene(r, d);
  $('#litOE2').checked = !solene;
  $('#litResumo').innerHTML = `
    <div><b>${esc(r.titulo)}</b> <span class="sutil">· ${esc(r.cor)}${r.gloria ? ' · Glória' : ''}${r.creio ? ' · Creio' : ''}</span></div>
    ${solene && d.getDay() !== 0 ? '<div class="sutil">⛪ Solenidade: o roteiro sai com o modelo de Missa dominical/solenidade (2ª leitura e Creio).</div>' : ''}
    <ul class="lit-lista">
      ${r.antifona ? '<li>✓ Antífona de entrada</li>' : ''}
      ${r.leituras.map(l => `<li>✓ ${esc(l.nome)}: ${esc(l.ref)}${l.breve ? ` <span class="sutil">(forma breve: ${esc(l.breve.ref)} — escolha na hora)</span>` : ''}</li>`).join('')}
      ${r.salmo ? `<li>✓ Salmo ${esc(r.salmo.ref.replace(/^Sl /, ''))} (refrão + ${r.salmo.estrofes.length} estrofes)</li>` : ''}
      ${r.aclamacao ? '<li>✓ Aclamação ao Evangelho</li>'
        // (MAT-0025, Luciano) a API não traz a aclamação: o que fazer no roteiro
        : r.fonte === 'api' ? '<li class="status">⚠ Aclamação ao Evangelho: a API não traz. No roteiro, escolha o canto de aclamação e escreva o versículo do dia no item (campo “Versículo do dia”), ou cole a página da Paulus aqui para trazer tudo.</li>' : ''}
      <li id="litOraStatus" class="sutil">Orações do dia: buscando…</li>
      <li><label class="check" title="Antífonas e orações que a paróquia já usou nesta celebração (📚 Textos da paróquia). O que não estiver guardado vem da internet.">
        <input type="checkbox" id="litBib" checked> 📚 Usar primeiro os textos guardados pela paróquia para este dia</label></li>
    </ul>`;
  pedirOracoesDoDia(d);
  const ocs = ocorrencias(d).filter(o => !o.cancelada);
  $('#litCelebracoes').innerHTML = ocs.length
    ? ocs.map((o, i) => {
        const existe = roteiroDaCelebracao(o), loc = localDe(o.localId);
        return `<label class="dist-item"><input type="checkbox" data-i="${i}" ${ehMissa(o.tipo) && !existe ? 'checked' : ''}>
          <span class="dist-quando">${o.hora}</span>${loc ? `<span class="card-ponto" style="background:${loc.cor}"></span>` : ''}
          <span class="dist-txt">${esc(o.texto)}</span>${existe ? '<span class="dist-existe">já tem roteiro — marque para refazer</span>' : ''}
          <select class="lit-cel estreito" data-i="${i}" hidden title="Dia com memória facultativa: qual Missa esta celebração vai celebrar (orações, antífonas, cor e 💡 Dica)"></select></label>`;
      }).join('')
    : '<p class="sutil">Nenhuma celebração na Agenda neste dia: será criado um roteiro avulso.</p>';
  LitDia.ocs = ocs;
  $('#btnLitMontar').disabled = false;
  preencherEscolhaCelebracao(d, ocs);
}

// (MAT-0027) Dia com memória facultativa: cada celebração marcada escolhe a sua Missa (a capela com a do dia, a matriz
// com a da memória…). Começa na do dia; se a celebração já tem roteiro com uma escolha, começa nela.
async function preencherEscolhaCelebracao(d, ocs) {
  const iso = isoData(d), { lista } = await opcoesCelebracaoDoDia(d);
  if (!lista.length || $('#litData').value !== iso) return;
  const nome = c => c.principal ? 'Missa do dia' : 'Memória: ' + c.liturgia.split(/[,.;]/)[0].trim();   // curto; o nome inteiro no title
  $$('#litCelebracoes select.lit-cel').forEach(sel => {
    const rot = roteiroDaCelebracao(ocs[+sel.dataset.i]), antes = rot?.celebracaoApi?.id;
    const k = Math.max(0, lista.findIndex(c => antes ? c.id === antes : c.principal));
    sel.innerHTML = lista.map((c, i) => `<option value="${i}" title="${esc(c.liturgia)}" ${i === k ? 'selected' : ''}>${esc(nome(c))}</option>`).join('');
    sel.style.maxWidth = '100%';
    sel.hidden = false;
  });
}

// Orações do dia da data escolhida (uma busca por data; a resposta fica guardada enquanto o programa está aberto)
function pedirOracoesDoDia(d) {
  const iso = isoData(d);
  LitDia.oracoes ||= {};
  const p = LitDia.oracoes[iso] ||= buscarOracoesDoDia(d).catch(e => { delete LitDia.oracoes[iso]; throw e; });
  p.then(o => {
    const el = $('#litOraStatus');
    if (!el || $('#litData').value !== iso) return;
    el.className = '';
    el.textContent = '✓ Orações do dia (API Liturgia Diária, de Dancrf): ' + [o.coleta && 'Coleta', o.oferendas && 'sobre as Oferendas', o.depois && 'depois da Comunhão',
      o.antComunhao && 'Antífona da Comunhão'].filter(Boolean).join(', ');
    // (MAT-0027) avisa já aqui que o dia tem memória facultativa (a escolha é feita ao montar)
    opcoesCelebracaoDoDia(d).then(({ lista }) => {
      const op = lista.filter(c => !c.principal);
      if (op.length && $('#litOraStatus') === el && $('#litData').value === iso)
        el.textContent += ` · Hoje também há: ${op.map(c => c.liturgia).join('; ')} — ${LitDia.ocs?.length ? 'escolha em cada celebração abaixo qual Missa celebrar.' : 'ao montar, você escolhe qual celebrar.'}`;
    });
  }, e => {
    const el = $('#litOraStatus');
    if (!el || $('#litData').value !== iso) return;
    el.className = 'sutil';
    el.textContent = `Orações do dia: não deu para buscar (${e.message}). O roteiro sai com a Coleta padrão.`;
  });
  return p;
}

async function montarRoteirosDaLiturgia() {
  const r = LitDia.lida;
  const d = deIso($('#litData').value);
  const domingo = liturgiaSolene(r, d);
  const comOE2 = $('#litOE2').checked;
  let ora = null;
  try { ora = await pedirOracoesDoDia(d); } catch { /* sem as orações do dia: fica a Coleta padrão */ }
  // (MAT-0027) dia com memória facultativa: cada celebração marcada traz a sua escolha (lista ao lado dela);
  // roteiro avulso (sem celebração na Agenda): pergunta na janela
  const { lista: opsCel, erro: erroCel } = await opcoesCelebracaoDoDia(d);
  let avisoCel = erroCel ? 'não deu para ver se hoje há memória facultativa' : '';
  const celDaLinha = i => {
    if (!opsCel.length) return null;
    const v = $(`#litCelebracoes select.lit-cel[data-i="${i}"]`)?.value;
    return opsCel[+v] || opsCel.find(c => c.principal) || opsCel[0];
  };
  const oraDe = cel => cel && !cel.principal ? oracoesDaCelebracao(cel) : ora;
  const comCel = (rot, cel) => { if (cel) gravarCelebracao(rot, cel); };
  const usadas = new Set();
  const marcadas = $$('#litCelebracoes input[type=checkbox]:checked').map(el => [LitDia.ocs[+el.dataset.i], celDaLinha(+el.dataset.i)]);
  // (1.9.20) 📚 os textos guardados pela paróquia para a celebração passam na frente dos da internet
  const usarBib = $('#litBib')?.checked !== false && typeof aplicarBiblioteca === 'function';
  let nBib = 0;
  const comBib = rot => { if (usarBib) try { nBib = Math.max(nBib, aplicarBiblioteca(rot, { substituir: true }).length); } catch (e) { console.warn('biblioteca', e); } };
  let primeiro = null, n = 0, nIl = 0;
  if (!LitDia.ocs.length) {
    const { cel } = opsCel.length ? await celebracaoParaRoteiro(null, d) : { cel: null };
    if (cel) usadas.add(cel);
    const titRot = cel && !cel.principal ? cel.liturgia.replace(/[.,]\s*Memória Facultativa\s*$/i, '') : r.titulo;   // (MAT-0027)
    const rot = novoRoteiro(`${DIAS_CURTOS[d.getDay()]} ${dataCurta(d)} — ${cap1(titRot)}`);
    rot.data = isoData(d);
    rot.itens = itensDaLiturgia(r, domingo, comOE2, oraDe(cel), d);
    comCel(rot, cel);
    comBib(rot);
    marcarLiturgia(rot, r);
    comCel(rot, cel);                                // a cor da celebração escolhida vence a da página
    if (!domingo) prepararMissaDaSemana(rot, d);     // (MAT-0033) abertura e comentário inicial
    if (!domingo && typeof aplicarIlustracaoStudio === 'function') { const il = await aplicarIlustracaoStudio(rot); if (il) nIl++; }   // (MAT-0056)
    S.roteiros.push(rot); await DB.salvar('roteiros', rot);
    primeiro = rot; n = 1;
  }
  for (const [o, cel] of marcadas) {
    if (cel) usadas.add(cel);
    const itens = itensDaLiturgia(r, domingo, comOE2, oraDe(cel), d);
    let rot = roteiroDaCelebracao(o);
    if (rot) { rot.itens = manterBoasVindas(rot.itens, itens); rot.atualizado = Date.now(); }   // (1.9.6) o vídeo de boas-vindas fica
    else rot = await criarRoteiroDaCelebracao(o, itens);
    comCel(rot, cel);
    comBib(rot);
    marcarLiturgia(rot, r);
    comCel(rot, cel);
    if (!domingo) prepararMissaDaSemana(rot, d);     // (MAT-0033) abertura e comentário inicial
    if (!domingo && typeof aplicarIlustracaoStudio === 'function') { const il = await aplicarIlustracaoStudio(rot); if (il) nIl++; }   // (MAT-0056)
    await DB.salvar('roteiros', rot);
    primeiro ||= rot; n++;
  }
  const mems = [...usadas].filter(c => !c.principal);
  if (primeiro) { trocarRoteiro(primeiro); mostrarAba('roteiros'); }
  const ro = primeiro?.itens || [], itOE = ro.find(i => i.tipo === 'eucaristica'), itPref = ro.find(i => i.tipo === 'prefacio');
  const faltam = comOE2 ? [itPref?.prefId, itOE?.oeId].filter(id => id && !temTexto(id)).map(nomeEuc) : [];
  toast(`${n} roteiro(s) montado(s) com a liturgia de ${dataCurta(d)}.` + (mems.length ? ` Com as orações de: ${mems.map(c => c.liturgia).join('; ')} (${[...usadas].some(c => c.principal) ? 'onde foi escolhida; as outras com as do dia' : 'em todas'}).` : '') +
    (avisoCel ? ` (${avisoCel}.)` : '') + (nIl ? ` 🎨 Ilustração do Studio na abertura.` : '') + (nBib ? ` 📚 ${nBib} texto(s) guardado(s) pela paróquia.` : '') + (faltam.length ? ` Cadastre no catálogo (✝) o texto de: ${faltam.join(' e ')}.` : ''));
}

// Título em CAIXA ALTA (Paulus) vira "Só a primeira maiúscula"; o da API já vem escrito normalmente
// A Paulus manda o título em maiúsculas ("SÃO LEÃO MAGNO, PAPA E DOUTOR DA IGREJA"): vira "São Leão Magno, papa e doutor
// da Igreja", como no calendário — nomes com maiúscula; ligações (de, da, e…) e, depois da vírgula, os títulos (papa,
// bispo, mártir…) em minúscula; "Terça-feira", "Bem-aventurada" só com a 1ª parte maiúscula.
// Também conserta o que as versões antigas guardaram ("São leão magno, papa e doutor da igreja").
const LIT_LIGACOES = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'as', 'os', 'em', 'no', 'na', 'nos', 'nas', 'à', 'ao', 'aos', 'às', 'para', 'por', 'com', 'ou']);
const LIT_TITULOS = /^(papas?|bispos?|arcebispos?|presbíteros?|sacerdotes?|diáconos?|doutor(a|es|as)?|mártir(es)?|virgem|virgens|abade|abadessa|monges?|eremitas?|religios[oa]s?|fundador(a|es|as)?|apóstolos?|evangelistas?|missionári[oa]s?|leig[oa]s?|companheir[oa]s?|confessor(es)?|viúvas?|reis?|rainhas?|esposos?|irmãos?|patron[oa]s?|catequistas?|beat[oa]s?)$/;
function nomeLiturgico(s) {
  if (!s) return s;
  const resto = s.slice(1);
  if (!(s === s.toUpperCase() || (resto === resto.toLowerCase() && /\s/.test(s)))) return s;   // já veio certo
  let depoisDaVirgula = false, primeira = true;
  return s.toLowerCase().split(/(\s+|,)/).map(t => {
    if (t === ',') { depoisDaVirgula = true; return t; }
    if (!t.trim()) return t;
    const [p, ...h] = t.split('-'); let r;
    const limpo = p.replace(/[^\p{L}]/gu, '');
    if (!primeira && LIT_LIGACOES.has(limpo)) r = p;
    else if (depoisDaVirgula && LIT_TITULOS.test(limpo)) r = p;
    else r = p.replace(/\p{L}/u, c => c.toUpperCase());
    primeira = false;
    // "Terça-feira", "Bem-aventurada" ficam com a 2ª parte minúscula; nomes ("Dung-Lac") não
    return [r, ...h.map(x => /^(feira|aventurad[oa]s?)$/.test(x) ? x : x.replace(/\p{L}/u, c => c.toUpperCase()))].join('-');
  }).join('');
}
const cap1 = nomeLiturgico;

// (MAT-0033/MAT-0034, pedido do Thiago Goulart — SJO) Missa sem folheto (dia de semana): o folheto é que traz a capa e o
// comentário inicial. Aqui o roteiro ganha
//  · a abertura: slide com o nome do dia litúrgico e a data, no layout da celebração (marcada "auto": refaz o texto
//    quando a liturgia do dia é montada de novo; se a pessoa editar, deixa de ser automática);
//  · o "Comentário inicial" vazio, para a equipe escrever (fica "a preencher");
//  · na Saudação, a fórmula escolhida para as Missas da semana (Saudação → 📌), se o item ainda não tem fórmula.
function prepararMissaDaSemana(rot, d) {
  const itens = rot.itens || (rot.itens = []);
  d = d || deIso(rot.data || isoData(new Date()));
  let tit = rot.tituloLiturgico || '';
  if (!tit) try { tit = Liturgia.info(d).titulo || ''; } catch (_) {}
  const dataLonga = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/^./, c => c.toUpperCase());
  const texto = [tit, dataLonga].filter(Boolean).join('\n');
  let ab = itens.find(i => i.abertura);
  let pos = 0;
  while (pos < itens.length && itens[pos].tipo === 'midia' && itens[pos].boasVindas) pos++;     // depois do vídeo de boas-vindas
  if (!ab) {
    ab = { id: uid(), tipo: 'imagem', abertura: true, auto: true, titulo: '', imagem: '', layout: 'esquerda', escurecer: 45, texto };
    itens.splice(pos, 0, ab);
  } else if (ab.auto) ab.texto = texto;
  if (!itens.some(i => i.tipo === 'texto' && /^coment[aá]rio inicial/i.test((i.titulo || '').trim())))
    itens.splice(itens.indexOf(ab) + 1, 0, { id: uid(), tipo: 'texto', titulo: 'Comentário inicial', texto: '' });
  const f = S.config.saudacaoSemana;
  if (f) for (const it of itens) if (it.tipo === 'ordinario' && it.parte === 'saudacao' && !it.formula) it.formula = f;
  return rot;
}
// roteiro de Missa montado sem folheto: tem a Saudação das partes fixas (o do folheto traz "Saudação" como texto)
const ehMissaSemFolheto = r => (r.itens || []).some(i => i.tipo === 'ordinario' && i.parte === 'saudacao') && !(r.itens || []).some(i => i.tipo === 'imagem' && i.abertura && i.imagem);

// Nome e cor da celebração vindos da Paulus ("ASSUNÇÃO…", "(branco, glória, creio)") vão para o card do roteiro
function marcarLiturgia(rot, r) {
  rot.liturgiaDe = rot.data || infoRoteiro(rot).iso;
  rot.tituloLiturgico = r.titulo ? cap1(r.titulo) : '';
  const cor = semAcento(r.cor || '');
  rot.cor = Liturgia.CORES[cor] ? cor : '';
}

function ligarLiturgiaDoDia() {
  $('#btnLiturgiaDia').addEventListener('click', abrirLiturgiaDoDia);
  $('#btnAbrirPaulus').addEventListener('click', () => window.open(URL_PAULUS, '_blank'));
  $('#btnBuscarPaulus').addEventListener('click', buscarLiturgiaAutomatica);
  $('#litTexto').addEventListener('input', processarColagem);
  $('#litData').addEventListener('change', renderLiturgiaReconhecida);
  $('#formLiturgia').addEventListener('submit', e => { if (e.submitter?.value === 'montar') montarRoteirosDaLiturgia(); });
}
