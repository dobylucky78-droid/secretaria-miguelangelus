'use strict';
/*
 * Sincronização entre os computadores da paróquia (só no aplicativo).
 * Onde: Google Drive da paróquia (login dentro do app) ou uma pasta do computador (Google Drive para computador, OneDrive…).
 * Na nuvem, cada registro é um arquivo:  roteiros/<id>.json, cantos/<id>.json, oracoes/…, biblias/…, apresentacoes/…,
 *   config/agenda.json, config/eucaristia.json, config/pix.json, config/avisos.json; apagados em removidos/<store>__<id>.json; mídias em midias/<id>.json (+ .bin).
 * Ao abrir: baixa o que mudou (vale o mais novo, pelo campo "atualizado"). Ao fechar e de tempos em tempos: envia o que mudou aqui.
 * Mídias (vídeo/áudio) só sobem se a pessoa quiser, e só descem quando alguém pede "Baixar".
 * Os ajustes deste computador (telão, NDI, câmeras…) NÃO são sincronizados.
 * Usa S, DB, Midia, NO_APP, toast, renderMidias… (em tempo de execução).
 */

const Sync = { estado: { vistos: {}, enviados: {}, removidos: [] }, pedidos: {}, seq: 0, sujo: false, ocupado: false, ultimo: 0, erro: null, timer: 0 };

// (Secretaria MiguelAngelus) a Secretaria só recebe e envia a Agenda e os Avisos…
// (1.1) …e, numa pasta SÓ DELA ("secretaria/"), as marcações e intenções; os eventos em "eventos/". Um arquivo por item
// (secm-/seci-/sece-), compartilhados entre os computadores da secretaria.
// O MiguelAngelus lê e grava SÓ a pasta "eventos/" (aba 🎉 Eventos); marcações e intenções nunca chegam a ele.
// (protótipo da Agenda Google) secu- = pessoas que podem mexer na agenda (nome + senha com hash), também só entre as Secretarias
// (1.9.6) secc- = campanhas de arrecadação, na pasta "campanhas/": a Secretaria cria e atualiza; o MiguelAngelus só lê e mostra
// (Secretaria 1.5.0) secn- = nomes das intenções de cada Missa, na pasta "intencoes/", SÓ quando a paróquia liga a chave
// "Intenções no MiguelAngelus" (nasce desligada): só o tipo e o texto da intenção. O MiguelAngelus só lê.
// (Secretaria 1.6.0) secv- = 📋 escala de voluntários (pessoas, equipes, escala do mês): só entre as Secretarias, na pasta "secretaria/"
// (Secretaria 1.6.0 / MiguelAngelus 1.9.20) secs- = escala de cada Missa (só função e nomes), na pasta "escalas/", SÓ quando a
// paróquia liga a chave "Escalas no MiguelAngelus" (nasce desligada). O MiguelAngelus só lê (💡 Dica dos celulares).
const ehItemSecretaria = id => /^sec[mieucnvsa]-/.test(id || '');
const ehEscalaMA = id => /^secs-/.test(id || '');
const ehEvento = id => /^sece-/.test(id || '');
const ehCampanha = id => /^secc-/.test(id || '');
const ehIntTelao = id => /^secn-/.test(id || '');
const GRUPOS_SYNC = typeof SECRETARIA !== 'undefined' && SECRETARIA ? [
  { sub: 'config', store: 'config', filtro: r => ['agenda', 'avisos'].includes(r.id) },
  { sub: 'secretaria', store: 'config', filtro: r => /^sec[miuva]-/.test(r.id || '') },   // marcações, intenções, escala e (1.9.1) acessos seca-: só a Secretaria
  // eventos numa pasta própria: o MiguelAngelus também lê (aba 🎉 Eventos) e pode criar, como nos avisos
  { sub: 'eventos', store: 'config', filtro: r => ehEvento(r.id) },
  { sub: 'campanhas', store: 'config', filtro: r => ehCampanha(r.id) },
  { sub: 'intencoes', store: 'config', filtro: r => ehIntTelao(r.id) },
  { sub: 'escalas', store: 'config', filtro: r => ehEscalaMA(r.id) },
] : [
  { sub: 'config', store: 'config', filtro: r => ['agenda', 'eucaristia', 'pix', 'avisos', 'perfis', 'ordinario', 'links', 'joyPerfis', 'classificacoes', 'tercos'].includes(r.id) },
  { sub: 'roteiros', store: 'roteiros' },
  { sub: 'cantos', store: 'cantos' },
  { sub: 'oracoes', store: 'oracoes' },
  { sub: 'apresentacoes', store: 'midias', filtro: r => r.tipo === 'apresentacao' },
  { sub: 'biblias', store: 'biblias', filtro: r => !r.junto },   // a Bíblia que vem com o programa não sobe (todos já a têm)
  { sub: 'partituras', store: 'partituras' },                   // (1.8.6) páginas da partitura de cada canto (JPEG)
  { sub: 'eventos', store: 'config', filtro: r => ehEvento(r.id) },   // (1.9) 🎉 eventos, os mesmos da Secretaria
  { sub: 'campanhas', store: 'config', filtro: r => ehCampanha(r.id) },   // (1.9.6) 💝 campanhas: só lê (quem mexe é a Secretaria)
  { sub: 'intencoes', store: 'config', filtro: r => ehIntTelao(r.id) },   // (1.9.12) 🕯 nomes das intenções: só lê (se a paróquia ligar)
  { sub: 'escalas', store: 'config', filtro: r => ehEscalaMA(r.id) },     // (1.9.20) 📋 escala de cada Missa: só lê (se a paróquia ligar)
];
const ligadaSync = () => NO_APP && (S.config.syncModo === 'google' || (S.config.syncModo === 'pasta' && S.config.syncPasta));

// Conversa com o aplicativo (operações de arquivo na pasta / no Google Drive)
function arqApp(acao, dados = {}, tempo = 300000) {
  return new Promise((ok, falha) => {
    const id = 's' + (++Sync.seq);
    const relogio = setTimeout(() => { delete Sync.pedidos[id]; falha(new Error('o programa não respondeu')); }, tempo);
    Sync.pedidos[id] = r => { clearTimeout(relogio); r.ok ? ok(r) : falha(new Error(r.erro || 'erro')); };
    window.chrome.webview.postMessage({ tipo: 'arquivo', id, acao, ...dados });
  });
}

async function carregarEstadoSync() {
  const r = await DB.obter('config', 'sync');
  Sync.estado = Object.assign({ vistos: {}, enviados: {}, removidos: [] }, r?.valor || {});
}
let timerEstado = 0;
function salvarEstadoSync(agora = false) {
  clearTimeout(timerEstado);
  const f = () => DB.salvar('config', { id: 'sync', valor: Sync.estado }, { daNuvem: true });
  if (agora) return f();
  timerEstado = setTimeout(f, 1000);
}

async function conectarArmazem() {
  await arqApp('definirRaiz', { modo: S.config.syncModo, raiz: S.config.syncPasta || '' });
}

function progresso(txt) {
  const el = $('#syncProgresso');
  if (el) { el.hidden = !txt; el.querySelector('span').textContent = txt || ''; }
  if (txt && typeof statusAbertura === 'function') statusAbertura('Nuvem: ' + txt.replace(/…$/, '') + '…');
  try { renderSync(txt); } catch (_) {}
}

// Junta em `base` a apresentação (layout, tema) de cada capela de `outra` que for mais nova (layoutEm).
// A paróquia (apresentação padrão) e cada comunidade, pelo id. Devolve true se mudou algo em `base`.
function juntarApresentacoes(base, outra) {
  let mudou = false;
  const levar = (de, para) => {
    if (!de || !para || (de.layoutEm || 0) <= (para.layoutEm || 0)) return;
    for (const k of ['layout', 'tema']) { if (de[k] === undefined) delete para[k]; else para[k] = structuredClone(de[k]); }
    para.layoutEm = de.layoutEm;
    mudou = true;
  };
  levar(outra.paroquia, base.paroquia ||= {});
  for (const l of base.locais || []) levar((outra.locais || []).find(x => x.id === l.id), l);
  return mudou;
}

// ---------- baixar (ao abrir) ----------
async function puxarSync() {
  let novos = 0;
  // (1.8.10) primeira sincronização deste computador (ou da Secretaria): a Agenda, os Avisos e os ajustes que já estão na
  // nuvem valem mais que os daqui (que acabaram de nascer vazios) — senão um computador novo apagaria a Agenda da paróquia
  const primeira = !Object.keys(Sync.estado.vistos || {}).length;
  for (const g of GRUPOS_SYNC) {
    const arqs = (await arqApp('listar', { sub: g.sub })).arquivos.filter(a => a.nome.endsWith('.json'));
    const mudados = arqs.filter(a => Sync.estado.vistos[`${g.sub}/${a.nome}`] !== a.mtime);
    for (let i = 0; i < mudados.length; i += 40) {
      progresso(`Baixando ${g.sub}… ${Math.min(i + 40, mudados.length)}/${mudados.length}`);
      const lote = mudados.slice(i, i + 40);
      const itens = (await arqApp('lerVarios', { caminhos: lote.map(a => `${g.sub}/${a.nome}`) })).itens;
      for (const it of itens) {
        const a = lote.find(x => `${g.sub}/${x.nome}` === it.caminho);
        if (!it.texto) continue;
        let obj; try { obj = JSON.parse(it.texto); } catch (_) { continue; }
        if (!obj?.id || (g.filtro && !g.filtro(obj))) continue;
        const local = await DB.obter(g.store, obj.id);
        // Agenda: a apresentação de cada capela (imagens, tamanhos, tema) não é atropelada pelo resto da Agenda que
        // veio do outro computador — vale, capela por capela, a mais nova (layoutEm). (1.6.6)
        // (1.8.10) Avisos: junta aviso por aviso (a secretaria e a projeção podem mexer ao mesmo tempo). Só quando os dois lados
        // já são da versão nova (têm "apagados"); com um computador antigo, continua valendo o arquivo mais novo.
        if (g.store === 'config' && obj.id === 'avisos' && local?.valor?.apagados && obj.valor?.apagados && typeof juntarAvisos === 'function') {
          const r = juntarAvisos(local.valor, obj.valor);
          const faltaNaNuvem = juntarAvisos(obj.valor, local.valor).mudouBase;
          if (r.mudouBase || faltaNaNuvem) {
            if (faltaNaNuvem) { await DB.salvar('config', { id: 'avisos', valor: r.valor }); Sync.sujo = true; }
            else await DB.salvar('config', { ...obj, valor: r.valor }, { daNuvem: true });
            novos++;
          }
          Sync.estado.vistos[it.caminho] = a.mtime;
          Sync.estado.enviados['config:avisos'] = Math.max(Sync.estado.enviados['config:avisos'] || 0, faltaNaNuvem ? 0 : obj.atualizado || 0);
          continue;
        }
        if (g.store === 'config' && obj.id === 'agenda' && local?.valor && obj.valor) {
          const nuvemMaisNova = primeira || (obj.atualizado || 0) > (local.atualizado || 0);
          const base = nuvemMaisNova ? obj.valor : local.valor, outra = nuvemMaisNova ? local.valor : obj.valor;
          const mudou = juntarApresentacoes(base, outra);
          if (nuvemMaisNova || mudou) {
            // juntou algo do outro lado: grava como mudança deste computador (vai para a nuvem na próxima sincronização)
            if (mudou) { await DB.salvar('config', { id: 'agenda', valor: base }); Sync.sujo = true; }
            else await DB.salvar('config', obj, { daNuvem: true });
            novos++;
          }
          Sync.estado.vistos[it.caminho] = a.mtime;
          const k = `config:agenda`;
          Sync.estado.enviados[k] = Math.max(Sync.estado.enviados[k] || 0, mudou ? 0 : obj.atualizado || 0);
          continue;
        }
        if (!local || (obj.atualizado || 0) > (local.atualizado || 0) || (primeira && g.store === 'config')) {
          if (g.store === 'midias' && local?.blob) obj.blob = local.blob;
          await DB.salvar(g.store, obj, { daNuvem: true });
          novos++;
        }
        Sync.estado.vistos[it.caminho] = a.mtime;
        const k = `${g.store}:${obj.id}`;
        Sync.estado.enviados[k] = Math.max(Sync.estado.enviados[k] || 0, obj.atualizado || 0);
      }
    }
  }
  // apagados em outro computador
  // (1.9.12) pela data do arquivo: o mesmo item apagado de novo (depois de voltar a existir) regrava o mesmo arquivo
  const rem = (await arqApp('listar', { sub: 'removidos' })).arquivos.filter(a => Sync.estado.vistos[`removidos/${a.nome}`] !== a.mtime);
  if (rem.length) {
    const itens = (await arqApp('lerVarios', { caminhos: rem.map(a => `removidos/${a.nome}`) })).itens;
    for (const it of itens) {
      try {
        const x = JSON.parse(it.texto);
        const local = await DB.obter(x.store, x.id);
        if (local && (local.atualizado || 0) <= x.quando) { await DB.remover(x.store, x.id, { daNuvem: true }); novos++; }
      } catch (_) {}
      Sync.estado.vistos[it.caminho] = rem.find(a => `removidos/${a.nome}` === it.caminho)?.mtime || 1;
    }
  }
  if (SECRETARIA) {
    // (1.9.1) a lista de quem pode entrar: junta com a do programa (app\Acesso.cs) e guarda o que precisa subir
    if (typeof guardarAcessosNoDB === 'function') try { await guardarAcessosNoDB(); } catch (e) { console.warn('acessos:', e); }
    await salvarEstadoSync(true); return novos;      // a Secretaria não usa mídias
  }
  // catálogo de mídias na nuvem (só a ficha; o arquivo desce quando alguém pede)
  const fichas = (await arqApp('listar', { sub: 'midias' })).arquivos.filter(a => a.nome.endsWith('.json') && Sync.estado.vistos[`midias/${a.nome}`] !== a.mtime);
  if (fichas.length) {
    const itens = (await arqApp('lerVarios', { caminhos: fichas.map(a => `midias/${a.nome}`) })).itens;
    for (const it of itens) {
      try {
        const f = JSON.parse(it.texto);
        const local = await DB.obter('midias', f.id);
        if (!local) { await DB.salvar('midias', { ...f, nuvem: true, soNuvem: true, blob: null }, { daNuvem: true }); novos++; }
        else if (!local.nuvem) await DB.salvar('midias', { ...local, nuvem: true }, { daNuvem: true });
      } catch (_) {}
      Sync.estado.vistos[it.caminho] = fichas.find(a => `midias/${a.nome}` === it.caminho)?.mtime || 1;
    }
  }
  // vídeos/áudios das pastas que alguém mandou para a nuvem (só as fichas; o arquivo desce quando pedem ⬇)
  const pastas = (await arqApp('listar', { sub: 'pastas' })).arquivos.filter(a => a.nome.endsWith('.json') && Sync.estado.vistos[`pastas/${a.nome}`] !== a.mtime);
  if (pastas.length) {
    Sync.estado.pastas ||= {};
    const itens = (await arqApp('lerVarios', { caminhos: pastas.map(a => `pastas/${a.nome}`) })).itens;
    for (const it of itens) {
      try { const f = JSON.parse(it.texto); Sync.estado.pastas[f.chave] = f; } catch (_) {}
      Sync.estado.vistos[it.caminho] = pastas.find(a => `pastas/${a.nome}` === it.caminho)?.mtime || 1;
    }
    novos += itens.length;
  }
  await salvarEstadoSync(true);
  return novos;
}

// ---------- enviar (ao fechar e de tempos em tempos) ----------
const NOME_GRUPO = { config: 'agenda e ajustes', roteiros: 'roteiros', cantos: 'cantos', oracoes: 'orações', apresentacoes: 'apresentações', biblias: 'Bíblias', partituras: 'partituras' };
const mudadosDe = async g => (await DB.todos(g.store)).filter(r => !g.filtro || g.filtro(r))
  .filter(r => { const k = `${g.store}:${r.id}`; return !(k in Sync.estado.enviados) || (r.atualizado || 0) > Sync.estado.enviados[k]; });

// aoAndar(feitos, total, grupo): para mostrar o andamento (ex.: barra da janela de fechar)
async function enviarSync(aoAndar) {
  let enviados = 0;
  const pendentes = [];
  for (const g of GRUPOS_SYNC) pendentes.push([g, await mudadosDe(g)]);
  const total = pendentes.reduce((n, [, m]) => n + m.length, 0) + Sync.estado.removidos.length;
  aoAndar?.(0, total, '');
  for (const [g, mudados] of pendentes) {
    // lotes por tamanho (Bíblias são grandes: vão uma a uma)
    let lote = [], peso = 0;
    const despachar = async () => {
      if (!lote.length) return;
      progresso(`Enviando ${g.sub}… (${enviados + lote.length})`);
      aoAndar?.(enviados, total, NOME_GRUPO[g.sub] || g.sub);
      const r = await arqApp('gravarVarios', { itens: lote.map(x => ({ caminho: x.caminho, texto: x.texto })) });
      for (const gv of r.gravados) Sync.estado.vistos[gv.caminho] = gv.mtime;
      for (const x of lote) Sync.estado.enviados[x.k] = x.atualizado;
      enviados += lote.length; lote = []; peso = 0;
      aoAndar?.(enviados, total, NOME_GRUPO[g.sub] || g.sub);
      salvarEstadoSync();
    };
    for (const reg of mudados) {
      const copia = g.store === 'midias' ? { ...reg, blob: undefined } : reg;
      const texto = JSON.stringify(copia);
      lote.push({ caminho: `${g.sub}/${reg.id}.json`, texto, k: `${g.store}:${reg.id}`, atualizado: reg.atualizado || 0 });
      peso += texto.length;
      if (lote.length >= 60 || peso > 3e6) await despachar();
    }
    await despachar();
  }
  // apagados aqui → marca na nuvem e remove o arquivo
  const pend = Sync.estado.removidos.splice(0);
  for (const x of pend) {
    // o grupo certo pelo filtro (no store "config" há mais de um grupo na Secretaria: a Agenda/Avisos e os itens dela)
    const sub = GRUPOS_SYNC.find(g => g.store === x.store && (!g.filtro || g.filtro({ id: x.id, tipo: x.apresentacao ? 'apresentacao' : undefined })))?.sub;
    if (!sub) continue;
    const r = await arqApp('gravarVarios', { itens: [{ caminho: `removidos/${x.store}__${x.id}.json`, texto: JSON.stringify(x) }] });
    Sync.estado.vistos[`removidos/${x.store}__${x.id}.json`] = r.gravados[0].mtime;
    await arqApp('apagar', { caminho: `${sub}/${x.id}.json` }).catch(() => {});
    delete Sync.estado.enviados[`${x.store}:${x.id}`];
    enviados++;
    aoAndar?.(enviados, total, 'itens apagados');
  }
  await salvarEstadoSync(true);
  return enviados;
}

// Ciclo completo (botão "Sincronizar agora"): baixa e envia
async function sincronizarAgora({ silencioso = false } = {}) {
  if (!ligadaSync() || Sync.ocupado) return;
  Sync.ocupado = true; Sync.erro = null;
  try {
    await conectarArmazem();
    const baixados = await puxarSync();
    const enviados = await enviarSync();
    Sync.ultimo = Date.now(); Sync.sujo = false;
    if (baixados) await recarregarDadosDaNuvem();
    if (!silencioso) toast(`☁ Sincronizado: ${baixados} recebido(s), ${enviados} enviado(s).`);
  } catch (e) {
    Sync.erro = e.message;
    if (!silencioso) toast('☁ Não sincronizou: ' + e.message);
  } finally { Sync.ocupado = false; progresso(''); }
}

// Depois de receber coisas de outro computador com o programa já aberto
async function recarregarDadosDaNuvem() {
  S.cantos = await DB.todos('cantos');
  if (typeof carregarPartituras === 'function') await carregarPartituras();   // (1.8.6)
  const roteiros = await DB.todos('roteiros');
  if (roteiros.length) {
    const ativo = S.roteiro?.id;
    S.roteiros = roteiros;
    S.roteiro = S.roteiros.find(r => r.id === ativo) || S.roteiros[0];
    if (typeof separarCantaveisNosRoteiros === 'function') await separarCantaveisNosRoteiros();
  }
  Oracoes.lista = await DB.todos('oracoes');
  if (typeof juntarOracoesRepetidas === 'function') await juntarOracoesRepetidas();   // a nuvem trouxe cópias de outro computador
  Midia.lista = await DB.todos('midias');
  // (1.8.8) Bíblias que chegaram (só reindexa se mudou alguma)
  const bs = await DB.todos('biblias');
  const marca = l => l.map(b => b.id + ':' + (b.atualizado || 0) + ':' + (b.livros?.length || 0)).sort().join('|');
  if (marca(bs) !== marca(S.biblias || [])) {
    const ativa = S.biblia?.id;
    S.biblias = bs.map(Biblia.indexar);
    S.biblia = S.biblias.find(b => b.id === ativa) || S.biblias[0] || null;
    try { renderBiblia(); renderNavBiblia(); } catch (_) {}
  }
  const ag =await DB.obter('config', 'agenda'); if (ag?.valor) Object.assign(Agenda.dados, ag.valor);
  if (typeof carregarPix === 'function') await carregarPix();
  if (typeof carregarAvisosPar === 'function') await carregarAvisosPar();
  if (typeof carregarPerfis === 'function') await carregarPerfis();
  if (typeof carregarOrdinarioEditado === 'function') { await carregarOrdinarioEditado(); try { renderOrdinario(); } catch (_) {} }
  if (typeof carregarLinks === 'function') await carregarLinks();
  if (typeof carregarJoyPerfis === 'function') await carregarJoyPerfis();
  if (typeof carregarClassificacoes === 'function') await carregarClassificacoes();
  if (typeof carregarTercoVersoes === 'function') await carregarTercoVersoes();     // 📿 versões do terço
  if (typeof carregarEucaristia === 'function') await carregarEucaristia();         // textos da Eucaristia e nomes do Papa/Bispo
  if (typeof recarregarCadastrosSecretaria === 'function') await recarregarCadastrosSecretaria();   // (Secretaria 1.1)
  try { renderCantos(); renderOracoes(); renderMidias(); renderRoteiroCab(); renderRoteiroLista(); } catch (_) {}
  if (typeof oferecerJuntarRoteiros === 'function') setTimeout(() => oferecerJuntarRoteiros(), 500);   // cópias de outro computador
}

// Ao abrir o programa, antes de carregar os dados (chamado por iniciar())
async function sincronizarAoAbrir() {
  escutarRespostasSync();
  if (!ligadaSync()) return;
  await carregarEstadoSync();
  // na abertura, quem mostra o andamento é a tela de abertura (splash); a faixa antiga só se ela não existir
  const tela = $('#splash') && !$('#splash').hidden ? { hidden: true } : $('#syncAbertura');
  tela.hidden = false;
  try {
    await Promise.race([(async () => { await conectarArmazem(); await puxarSync(); Sync.ultimo = Date.now(); })(),
      new Promise((_, f) => setTimeout(() => f(new Error('a nuvem demorou demais; seguindo com os dados deste computador')), 120000))]);
  } catch (e) { Sync.erro = e.message; setTimeout(() => toast('☁ ' + e.message), 1500); }
  finally { tela.hidden = true; progresso(''); }
}

// ---------- mídias ----------
function bytesParaBase64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}

async function enviarMidiaNuvem(m) {
  if (!ligadaSync() || !m?.blob) return;
  const PEDACO = 4 * 1024 * 1024, total = m.blob.size;
  try {
    await conectarArmazem();
    for (let ini = 0; ini < total || ini === 0; ini += PEDACO) {
      const u8 = new Uint8Array(await m.blob.slice(ini, ini + PEDACO).arrayBuffer());
      const fim = ini + PEDACO >= total;
      toast(`☁ Enviando "${m.nome}"… ${Math.min(100, Math.round((ini + u8.length) / Math.max(1, total) * 100))}%`);
      await arqApp('gravarBinario', { caminho: `midias/${m.id}.bin`, inicio: ini, base64: bytesParaBase64(u8), fim });
      if (fim) break;
    }
    const ficha = { id: m.id, tipo: m.tipo, nome: m.nome, arquivo: m.arquivo, mime: m.mime, tamanho: m.tamanho, duracao: m.duracao, criado: m.criado, atualizado: Date.now() };
    await arqApp('gravarVarios', { itens: [{ caminho: `midias/${m.id}.json`, texto: JSON.stringify(ficha) }] });
    m.nuvem = true;
    await DB.salvar('midias', m, { daNuvem: true });
    renderMidias();
    toast(`☁ "${m.nome}" está na nuvem.`);
  } catch (e) { alert(`Não foi possível enviar "${m.nome}" para a nuvem:\n${e.message}`); }
}

async function baixarMidiaNuvem(m) {
  const PEDACO = 4 * 1024 * 1024, partes = [];
  try {
    await conectarArmazem();
    let ini = 0, total = 1;
    while (ini < total) {
      const r = await arqApp('lerBinario', { caminho: `midias/${m.id}.bin`, inicio: ini, tamanho: PEDACO });
      total = r.total;
      const bin = atob(r.base64), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      if (!u8.length) break;
      partes.push(u8); ini += u8.length;
      toast(`☁ Baixando "${m.nome}"… ${Math.round(ini / Math.max(1, total) * 100)}%`);
    }
    m.blob = new Blob(partes, { type: m.mime || '' });
    m.soNuvem = false;
    await DB.salvar('midias', m, { daNuvem: true });
    renderMidias(); renderSlides();
    toast(`☁ "${m.nome}" baixado neste computador.`);
  } catch (e) { alert(`Não foi possível baixar "${m.nome}":\n${e.message}`); }
}

// ---------- vídeos e áudios das PASTAS (Holyrics…) por demanda ----------
// Na nuvem: pastas/<chave>.bin + pastas/<chave>.json (ficha com o tipo e o caminho dentro da pasta, ex.: "Musicas/9. Comunhão/x.mp4").
// Quem baixa grava na MESMA subpasta da sua pasta de vídeos/áudios — e os roteiros passam a achar o arquivo.
function chavePasta(tipo, caminho) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (const ch of `${tipo}:${caminho}`) { const c = ch.codePointAt(0); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 + c, 2246822519) >>> 0; }
  return `${tipo}-${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}
const fichaPasta = m => Sync.estado.pastas?.[chavePasta(m.tipo, m.caminho)] || null;

function mostrarProgressoMidia(rotulo) {
  let ultimo = 0;
  Sync.progressoMidia = (feito, total) => {
    const pc = Math.round(feito / Math.max(1, total) * 100);
    if (pc !== ultimo) { ultimo = pc; toast(`☁ ${rotulo}… ${pc}% (${fmtTamanho(feito)} de ${fmtTamanho(total)})`); }
  };
}

// Vídeo da pasta com imagem que o motor não mostra (formato antigo "mp4v"): avisa antes de subir
function temImagem(m) {
  if (m.tipo !== 'video') return Promise.resolve(true);
  return new Promise(ok => {
    const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true;
    const fim = r => { v.removeAttribute('src'); ok(r); };
    v.onloadedmetadata = () => fim(!!v.videoWidth); v.onerror = () => fim(true); setTimeout(() => fim(true), 10000);
    v.src = m.url;
  });
}

// fila = true: veio da fila (☑ Marcar) — sem perguntas, erro volta para a fila em vez de alert
async function enviarPastaNuvem(m, fila) {
  if (!ligadaSync() || !m?.pasta || m.faltando) return;
  if (Sync.ocupadoMidia) { if (!fila) toast('☁ Espere: já está enviando ou baixando um arquivo.'); return; }
  if (!fila && !await temImagem(m) && !confirm(`"${m.nome}" está num formato antigo (MPEG-4 Parte 2): nas outras máquinas também vai tocar só o som.\n\nEnviar mesmo assim? (Melhor converter para H.264 antes.)`)) return;
  if (!fila && !confirm(`Enviar "${m.nome}" (${fmtTamanho(m.tamanho)}) para o Google Drive da paróquia?\nOs outros computadores poderão baixá-lo para a pasta ${m.tipo === 'video' ? 'de vídeos' : 'de áudios'} deles.`)) return;
  const chave = chavePasta(m.tipo, m.caminho);
  Sync.ocupadoMidia = true;
  try {
    await conectarArmazem();
    if (!fila) mostrarProgressoMidia(`Enviando "${m.nome}"`);
    await arqApp('midiaSubir', { tipoMidia: m.tipo, caminho: m.caminho, destino: `pastas/${chave}.bin` }, 6 * 3600 * 1000);
    const ficha = { chave, tipo: m.tipo, caminho: m.caminho, nome: m.nome, tamanho: m.tamanho, atualizado: Date.now() };
    const r = await arqApp('gravarVarios', { itens: [{ caminho: `pastas/${chave}.json`, texto: JSON.stringify(ficha) }] });
    (Sync.estado.pastas ||= {})[chave] = ficha;
    Sync.estado.vistos[`pastas/${chave}.json`] = r.gravados[0].mtime;
    salvarEstadoSync(true);
    if (!fila) toast(`☁ "${m.nome}" está na nuvem. Nos outros computadores aparece com ⬇ Baixar.`);
    return true;
  } catch (e) { if (fila) throw e; alert(`Não foi possível enviar "${m.nome}":\n${e.message}`); }
  finally { Sync.ocupadoMidia = false; if (!fila) Sync.progressoMidia = null; renderMidias(); }
}

// (1.9.4) Quem não tem a pasta do Holyrics: cria Documentos\MiguelAngelus\Vídeos (ou \Áudios) para receber da nuvem,
// com as mesmas subpastas de quem enviou (assim os roteiros acham os arquivos)
async function garantirPastaMidia(tipo) {
  if (S.config[CFG_PASTA[tipo]]) return true;
  const nome = tipo === 'video' ? 'Vídeos' : 'Áudios';
  if (!confirm(`Este computador ainda não tem pasta de ${nome.toLowerCase()}.\n\nCriar "Documentos\\MiguelAngelus\\${nome}" e baixar para lá, com as mesmas subpastas da nuvem?\n\n(Se este computador tem o Holyrics, cancele e escolha a pasta dele em 📁 Escolher pasta.)`)) return false;
  const r = await arqApp('midiaPastaPadrao', { tipoMidia: tipo });
  S.config[CFG_PASTA[tipo]] = r.pasta;
  salvarConfig();
  if (r.recarregar) Midia.recarregarNoFim = true;     // o endereço da pasta nova só vale depois de recarregar a página
  Midia.pastas[tipo] = { raiz: r.pasta, arquivos: [], mapa: new Map() };
  toast(`📁 Pasta criada: ${r.pasta}`);
  return true;
}
function recarregarSePastaNova() {
  if (!Midia.recarregarNoFim) return false;
  Midia.recarregarNoFim = false;
  toast('Abrindo a pasta nova…');
  setTimeout(() => location.reload(), 1200);
  return true;
}

async function baixarPastaNuvem(f, fila) {
  if (!ligadaSync() || !f) return;
  if (Sync.ocupadoMidia) { if (!fila) toast('☁ Espere: já está enviando ou baixando um arquivo.'); return; }
  if (!fila && !await garantirPastaMidia(f.tipo)) return;
  Sync.ocupadoMidia = true;
  try {
    await conectarArmazem();
    if (!fila) mostrarProgressoMidia(`Baixando "${f.nome}"`);
    await arqApp('midiaBaixar', { tipoMidia: f.tipo, caminho: f.caminho, origem: `pastas/${f.chave}.bin` }, 6 * 3600 * 1000);
    if (fila) return true;
    toast(`☁ "${f.nome}" baixado em ${f.caminho}.`);
    if (!recarregarSePastaNova()) await lerPastaMidia(f.tipo);          // relê a pasta: o roteiro passa a achar o arquivo
  } catch (e) { if (fila) throw e; alert(`Não foi possível baixar "${f.nome}":\n${e.message}`); }
  finally { Sync.ocupadoMidia = false; if (!fila) { Sync.progressoMidia = null; renderMidias(); if (S.atual?.item.tipo === 'midia') { renderCabecalho(); renderSlides(); } } }
}

// ---------- (1.9.4) fila: ☑ marcados → ⬇ baixar / ☁↑ enviar, um por vez, em segundo plano ----------
Midia.fila = [];          // { acao: 'baixar'|'enviar', tipo, caminho, nome, tamanho }
Midia.filaInfo = null;    // { feitos, total, erros: [], atual, pc, parar }

// O que dá para fazer com os marcados desta aba
function marcadosDaAba() {
  const tipo = Midia.tipoAba, baixar = [], enviar = [];
  for (const id of Midia.marcados) {
    const m = midiaDaPasta(id);
    if (!m || m.tipo !== tipo) continue;
    const ficha = Sync.estado.pastas?.[chavePasta(m.tipo, m.caminho)];
    if (m.faltando) { if (ficha) baixar.push(ficha); }
    else if (!ficha) enviar.push(m);
  }
  return { baixar, enviar };
}
const somaTam = l => l.reduce((s, x) => s + (x.tamanho || 0), 0);

function renderBarraMarcados() {
  const el = $('#barraMarcados');
  if (!el) return;
  const tipoAba = Midia.tipoAba === 'video' || Midia.tipoAba === 'audio';
  el.hidden = !Midia.marcando || !tipoAba;
  if (!el.hidden) {
    const { baixar, enviar } = marcadosDaAba();
    const n = [...Midia.marcados].filter(id => id.startsWith(`pasta:${Midia.tipoAba}:`)).length;
    el.innerHTML = `<span>${n ? `${n} marcado(s)` : 'Marque arquivos ou pastas (☐).'}</span>
      ${baixar.length ? `<button class="primario" data-fila="baixar" title="Baixar da nuvem para a pasta deste computador, nas mesmas subpastas">⬇ Baixar ${baixar.length} (${fmtTamanho(somaTam(baixar))})</button>` : ''}
      ${enviar.length ? `<button class="primario" data-fila="enviar" title="Enviar para o Google Drive da paróquia (os outros computadores poderão baixar)">☁↑ Enviar ${enviar.length} (${fmtTamanho(somaTam(enviar))})</button>` : ''}
      ${n ? '<button data-fila="limpar" title="Desmarcar tudo">Desmarcar</button>' : ''}`;
  }
  renderFilaMidia();
}

function renderFilaMidia() {
  const el = $('#filaMidia');
  if (!el) return;
  const fi = Midia.filaInfo;
  el.hidden = !fi;
  if (!fi) return;
  const a = fi.atual;
  el.innerHTML = `<div class="fila-txt">${a ? `${a.acao === 'baixar' ? '⬇ Baixando' : '☁↑ Enviando'} ${fi.feitos + 1} de ${fi.total}: <b>${esc(a.nome)}</b> · ${fi.pc || 0}%` : 'Terminando…'}
      ${fi.erros.length ? `<br><span class="erro">${fi.erros.length} com problema (tenta de novo marcando outra vez)</span>` : ''}</div>
    <div class="fila-barra"><i style="width:${Math.round(((fi.feitos + (fi.pc || 0) / 100) / Math.max(1, fi.total)) * 100)}%"></i></div>
    <button data-fila="parar" title="Para depois do arquivo que está indo agora">■ Parar a fila</button>`;
}

async function acaoMarcados(acao) {
  if (acao === 'limpar') { Midia.marcados.clear(); return renderMidias(); }
  const { baixar, enviar } = marcadosDaAba();
  const lista = acao === 'baixar' ? baixar : enviar;
  if (!lista.length) return;
  const nomeTipo = Midia.tipoAba === 'video' ? 'vídeos' : 'áudios';
  if (acao === 'baixar') {
    if (!await garantirPastaMidia(Midia.tipoAba)) return;
    if (!confirm(`Baixar ${lista.length} arquivo(s) (${fmtTamanho(somaTam(lista))}) da nuvem para a pasta de ${nomeTipo} deste computador?\nVão um por vez, em segundo plano; dá para continuar usando o MiguelAngelus.`)) return;
  } else if (!confirm(`Enviar ${lista.length} arquivo(s) (${fmtTamanho(somaTam(lista))}) para o Google Drive da paróquia?\nVão um por vez, em segundo plano; os outros computadores poderão baixá-los.`)) return;
  const ja = new Set(Midia.fila.map(x => x.acao + '|' + x.tipo + '|' + x.caminho));
  for (const x of lista) {
    const k = acao + '|' + x.tipo + '|' + x.caminho;
    if (!ja.has(k)) { Midia.fila.push({ acao, tipo: x.tipo, caminho: x.caminho, nome: x.nome, tamanho: x.tamanho }); ja.add(k); }
    Midia.marcados.delete(idPasta(x.tipo, x.caminho));
  }
  if (Midia.filaInfo) Midia.filaInfo.total = Midia.filaInfo.feitos + Midia.fila.length + (Midia.filaInfo.atual ? 1 : 0);
  renderMidias();
  processarFilaMidia();
}

function pararFilaMidia() {
  if (!Midia.filaInfo) return;
  Midia.filaInfo.parar = true;
  Midia.fila = [];
  toast('A fila para depois do arquivo que está indo agora.');
  renderFilaMidia();
}

async function processarFilaMidia() {
  if (Midia.filaInfo?.rodando) return;
  const fi = Midia.filaInfo = { feitos: 0, total: Midia.fila.length, erros: [], atual: null, pc: 0, rodando: true };
  const tipos = new Set();
  Sync.progressoMidia = (feito, total) => {
    const pc = Math.round(feito / Math.max(1, total) * 100);
    if (pc !== fi.pc) { fi.pc = pc; renderFilaMidia(); }
  };
  while (Midia.fila.length && !fi.parar) {
    while (Sync.ocupadoMidia) await new Promise(r => setTimeout(r, 1000));   // espera um envio avulso terminar
    const x = fi.atual = Midia.fila.shift(); fi.pc = 0; renderFilaMidia();
    tipos.add(x.tipo);
    try {
      if (x.acao === 'baixar') {
        const f = Sync.estado.pastas?.[chavePasta(x.tipo, x.caminho)];
        if (!f) throw new Error('não está mais na nuvem');
        await baixarPastaNuvem(f, true);
      } else {
        const m = midiaDaPasta(idPasta(x.tipo, x.caminho));
        if (!m || m.faltando) throw new Error('o arquivo não está mais na pasta');
        await enviarPastaNuvem(m, true);
      }
    } catch (e) { fi.erros.push(`${x.nome}: ${e.message}`); console.warn('fila de mídias', x, e); }
    fi.feitos++;
  }
  const ok = fi.feitos - fi.erros.length;
  Sync.progressoMidia = null;
  Midia.filaInfo = null;
  renderFilaMidia();
  toast(`☁ Fila terminada: ${ok} de ${fi.feitos} arquivo(s)${fi.erros.length ? `; ${fi.erros.length} com problema` : ''}.`);
  if (fi.erros.length) alert('Não deu certo com estes arquivos:\n\n' + fi.erros.slice(0, 15).join('\n') + (fi.erros.length > 15 ? `\n… e mais ${fi.erros.length - 15}` : ''));
  if (recarregarSePastaNova()) return;
  for (const t of tipos) await lerPastaMidia(t);
  renderMidias();
}

// ---------- tela (Ajustes) ----------
function renderSync(trabalhando) {
  const selo = $('#estadoSync'), info = $('#syncInfo');
  const lig = ligadaSync();
  let txt;
  if (!NO_APP) txt = 'A sincronização funciona só no aplicativo MiguelAngelus.exe.';
  else if (!lig) txt = 'Desligada.';
  else if (trabalhando) txt = '☁ ' + trabalhando;
  else if (Sync.erro) txt = '⚠ ' + Sync.erro;
  else if (Sync.ultimo) txt = `☁ Sincronizado às ${new Date(Sync.ultimo).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}${Sync.sujo ? ' · mudanças a enviar' : ''}`;
  else txt = '☁ Ligada.';
  if (info) { info.textContent = txt; info.className = 'status ' + (Sync.erro ? 'erro' : lig ? 'ok' : ''); }
  if (selo) {
    selo.hidden = !lig;
    selo.textContent = trabalhando ? '☁ …' : Sync.erro ? '☁ ⚠' : Sync.sujo ? '☁ •' : '☁';
    selo.title = txt;
    selo.classList.toggle('erro', !!Sync.erro);
  }
  const modo = S.config.syncModo || '';
  $$('[data-syncmodo]').forEach(el => { el.hidden = el.dataset.syncmodo !== modo; });
  // (1.8.8) ☁ Atualizar nas abas: só com a sincronização ligada; gira enquanto trabalha
  $$('[data-nuvem]').forEach(b => { b.hidden = !lig; b.classList.toggle('girando', !!trabalhando || Sync.ocupado); });
}

// (1.8.8) ☁ Atualizar (Roteiros, Cantos, Bíblia, Orações e Apresentações): busca na nuvem o que os outros computadores
// mudaram, sem esperar a sincronização automática nem reabrir o programa; aproveita e manda o que mudou aqui.
async function atualizarDaNuvem() {
  if (!ligadaSync()) { toast('☁ A sincronização está desligada (Ajustes › Sincronização).'); return; }
  if (Sync.ocupado) { toast('☁ Já está sincronizando… espere um pouco.'); return; }
  const botoes = $$('[data-nuvem]');
  botoes.forEach(b => { b.disabled = true; });
  Sync.ocupado = true; Sync.erro = null; renderSync('Buscando na nuvem…');
  try {
    await conectarArmazem();
    const baixados = await puxarSync();
    const enviados = await enviarSync();
    Sync.ultimo = Date.now(); Sync.sujo = false;
    if (baixados) await recarregarDadosDaNuvem();
    const env = enviados ? ` · ${enviados} enviado(s) daqui` : '';
    toast(baixados ? `☁ ${baixados} ${baixados === 1 ? 'item novo veio' : 'itens novos vieram'} da nuvem${env}.` : `☁ Já estava tudo em dia${env}.`);
  } catch (e) {
    Sync.erro = e.message;
    toast('☁ Não atualizou: ' + e.message + ' (sem internet?)');
  } finally {
    Sync.ocupado = false; progresso('');
    botoes.forEach(b => { b.disabled = false; });
    renderSync();
  }
}
document.addEventListener('click', e => { if (e.target.closest('[data-nuvem]')) atualizarDaNuvem(); });

async function atualizarStatusGoogle() {
  if (!NO_APP) return;
  try {
    const st = await arqApp('googleStatus');
    $('#syncGoogleInfo').innerHTML = !st.temCliente ? 'Falta carregar o arquivo do Google (ID do cliente).'
      : !st.conectado ? 'Arquivo do Google carregado. Clique em <b>Conectar</b>.'
      : `Conectado${st.email ? ' como <b>' + esc(st.email) + '</b>' : ''}.`;
    $('#btnGoogleConectar').textContent = st.conectado ? 'Conectar de novo' : 'Conectar';
    $('#btnGoogleDesconectar').hidden = !st.conectado;
  } catch (e) { $('#syncGoogleInfo').textContent = e.message; }
}

// Respostas do programa (precisa estar ouvindo já na abertura, antes do resto da tela existir)
let escutandoSync = false;
function escutarRespostasSync() {
  if (escutandoSync || !NO_APP) return;
  escutandoSync = true;
  window.chrome.webview.addEventListener('message', async e => {
    const r = e.data;
    if (r?.tipo === 'arquivoResposta' && Sync.pedidos[r.id]) { const cb = Sync.pedidos[r.id]; delete Sync.pedidos[r.id]; cb(r); }
    if (r?.tipo === 'midiaProgresso' && Sync.progressoMidia) Sync.progressoMidia(r.feito, r.total);
    // o programa vai fechar: envia o que mudou e libera
    if (r?.tipo === 'fechando') confirmarFechar();
  });
}

// ---------- ao fechar: confirmar e mandar para a nuvem ----------
const paraPrograma = msg => window.chrome.webview.postMessage(msg);
// (MAT-0030) S.config.syncAoFechar: '' = perguntar · 'sincronizar' · 'fechar' (vale só para este computador)
async function guardarEscolhaFechar() {
  const cx = $('#fecharLembrar');
  if (!cx?.checked) return;
  S.config.syncAoFechar = cx.dataset.escolha;
  const sel = $('#syncAoFechar'); if (sel) sel.value = S.config.syncAoFechar;
  try { await DB.salvar('config', { id: 'geral', valor: S.config }); } catch (_) {}   // direto (o salvarConfig espera 300 ms e o programa fecha antes)
}
async function confirmarFechar() {
  if (!ligadaSync()) return paraPrograma({ tipo: 'podeFechar' });
  ligarFechar();                                       // (caso feche antes de terminar de abrir)
  paraPrograma({ tipo: 'segurarFechar' });            // o programa espera a resposta desta janela
  // (MAT-0030) Google Drive sem o arquivo do Google ou com a conta desconectada: não tem como sincronizar, fecha direto
  if (S.config.syncModo === 'google') {
    try { const st = await arqApp('googleStatus', {}, 4000); if (!st.temCliente || !st.conectado) return paraPrograma({ tipo: 'podeFechar' }); } catch (_) {}
  }
  const escolha = S.config.syncAoFechar || '';
  if (escolha === 'fechar') return paraPrograma({ tipo: 'podeFechar' });
  const dlg = $('#dlgFechar'), pend = Sync.sujo || Sync.estado.removidos.length > 0;
  const cx = $('#fecharLembrar'); if (cx) cx.checked = false;
  const lembrar = $('#fecharLembrarLinha'); if (lembrar) lembrar.hidden = !!escolha;
  $('#fecharInfo').innerHTML = pend
    ? '<b>Há mudanças neste computador</b> que ainda não foram para a nuvem. Sincronize para os outros computadores receberem.'
    : 'Tudo o que foi feito aqui já está na nuvem. Pode sincronizar mesmo assim, para garantir.';
  $('#fecharStatus').textContent = '';
  $('#fecharBarra').hidden = true;
  dlg.querySelectorAll('button').forEach(b => { b.disabled = false; });
  $('#btnFecharSync').textContent = '☁ Sincronizar e fechar';
  if (!dlg.open) dlg.showModal();
  if (escolha === 'sincronizar') { sincronizarEFechar(); return; }   // (MAT-0030) escolha lembrada: já começa; se falhar, os botões voltam
  $('#btnFecharSync').focus();
}
async function sincronizarEFechar() {
  const dlg = $('#dlgFechar');
  const cx = $('#fecharLembrar'); if (cx) cx.dataset.escolha = 'sincronizar';
  await guardarEscolhaFechar();
  dlg.querySelectorAll('button').forEach(b => { b.disabled = true; });
  const barra = $('#fecharBarra');
  barra.hidden = false; barra.removeAttribute('value');          // sem valor = barra "andando" (conectando)
  $('#fecharStatus').textContent = '☁ Conectando à nuvem…';
  try {
    await conectarArmazem();
    const n = await enviarSync((feitos, total, grupo) => {
      if (!total) { barra.max = 1; barra.value = 1; $('#fecharStatus').textContent = '☁ Nada de novo para enviar.'; return; }
      barra.max = total; barra.value = feitos;
      $('#fecharStatus').textContent = `☁ Enviando${grupo ? ' ' + grupo : ''}… ${feitos} de ${total} (${Math.round(feitos * 100 / total)}%)`;
    });
    Sync.sujo = false; Sync.ultimo = Date.now();
    barra.max = 1; barra.value = 1;
    $('#fecharStatus').textContent = `☁ Pronto: ${n} item(ns) enviado(s). Fechando…`;
    setTimeout(() => paraPrograma({ tipo: 'podeFechar' }), 900);
  } catch (e) {
    barra.hidden = true;
    $('#fecharStatus').textContent = '⚠ Não sincronizou: ' + e.message + ' (sem internet?)';
    dlg.querySelectorAll('button').forEach(b => { b.disabled = false; });
    $('#btnFecharSync').textContent = '☁ Tentar de novo';
  }
}
let fecharLigado = false;
function ligarFechar() {
  const dlg = $('#dlgFechar');
  if (!dlg || fecharLigado) return;
  fecharLigado = true;
  $('#btnFecharSync').addEventListener('click', sincronizarEFechar);
  $('#btnFecharSem').addEventListener('click', async () => {
    const cx = $('#fecharLembrar'); if (cx) cx.dataset.escolha = 'fechar';
    await guardarEscolhaFechar();
    paraPrograma({ tipo: 'podeFechar' });
  });
  const cancelar = () => { if (dlg.open) dlg.close(); paraPrograma({ tipo: 'cancelarFechar' }); };
  $('#btnFecharCancelar').addEventListener('click', cancelar);
  dlg.addEventListener('cancel', e => { e.preventDefault(); if (!$('#btnFecharCancelar').disabled) cancelar(); });   // Esc
}

function ligarSincronia() {
  ligarFechar();
  if (!NO_APP) { renderSync(); return; }
  escutarRespostasSync();
  DB.aoMudar = () => { Sync.sujo = true; renderSync(); };
  DB.aoRemover = (store, id) => {
    const apresentacao = store === 'midias' && Midia.lista.find(m => m.id === id)?.tipo === 'apresentacao';
    // (Secretaria 1.1) marcação/intenção/evento apagado; no MiguelAngelus, só o evento
    const itemSec = store === 'config' && (SECRETARIA ? ehItemSecretaria(id) : ehEvento(id));
    if (!['roteiros', 'cantos', 'oracoes', 'biblias', 'partituras'].includes(store) && !apresentacao && !itemSec) return;
    Sync.estado.removidos.push({ store, id, quando: Date.now(), apresentacao });
    Sync.sujo = true; salvarEstadoSync(); renderSync();
  };
  // envia de tempos em tempos (a cada 3 min, se houver mudança)
  setInterval(() => { if (Sync.sujo && !Sync.ocupado) sincronizarAgora({ silencioso: true }).then(() => renderSync()); }, 180000);

  $('#syncModo').addEventListener('change', e => {
    S.config.syncModo = e.target.value; salvarConfig(); renderSync();
    if (S.config.syncModo === 'google') atualizarStatusGoogle();
  });
  $('#btnSyncPasta').addEventListener('click', async () => {
    try { const r = await arqApp('escolherPasta'); if (r.ok && r.pasta) { S.config.syncPasta = r.pasta; $('#syncPasta').value = r.pasta; salvarConfig(); renderSync(); } } catch (_) {}
  });
  $('#btnGoogleArquivo').addEventListener('click', async () => {
    try { await arqApp('googleCarregarCliente'); } catch (e) { if (e.message !== 'cancelado') alert(e.message); }
    atualizarStatusGoogle();
  });
  $('#btnGoogleConectar').addEventListener('click', async () => {
    $('#syncGoogleInfo').textContent = 'Abrindo o navegador: entre com a conta da paróquia e autorize o MiguelAngelus…';
    try { await arqApp('googleConectar'); } catch (e) { alert('Não foi possível conectar:\n' + e.message); }
    atualizarStatusGoogle();
  });
  $('#btnGoogleDesconectar').addEventListener('click', async () => {
    if (!confirm('Desconectar este computador do Google Drive? (Nada é apagado na nuvem.)')) return;
    await arqApp('googleDesconectar'); atualizarStatusGoogle();
  });
  $('#btnSyncAgora').addEventListener('click', () => sincronizarAgora());
  $('#estadoSync').addEventListener('click', () => abrirAjustes('sync'));
  $('#syncModo').value = S.config.syncModo || '';
  $('#syncPasta').value = S.config.syncPasta || '';
  // (MAT-0030) Ao fechar o programa: perguntar / sempre sincronizar / sempre fechar sem sincronizar
  const aoFechar = $('#syncAoFechar');
  if (aoFechar) {
    aoFechar.value = S.config.syncAoFechar || '';
    aoFechar.addEventListener('change', e => { S.config.syncAoFechar = e.target.value; salvarConfig(); });
  }
  renderSync();
  if (S.config.syncModo === 'google') atualizarStatusGoogle();
}
