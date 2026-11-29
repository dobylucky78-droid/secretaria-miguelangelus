'use strict';
/*
 * (Secretaria 1.9.1) Quem entrou e o que pode usar. A tela de entrada, as senhas e os códigos ficam no programa (app\Acesso.cs);
 * aqui a página só pergunta quem é a pessoa, esconde o que ela não pode usar e, para o admin, abre Ajustes › 🔒 Acessos
 * (convidar pelo e-mail, o que cada pessoa pode usar, novo código, tirar o acesso).
 * Pela nuvem: um registro por pessoa (config 'seca-<id>', pasta "secretaria/", só entre as Secretarias). Senhas e códigos
 * vão só embaralhados (PBKDF2), feitos pelo programa.
 * Usa $, esc, toast, arqApp, DB, Sync, NO_APP, ligadaSync, enviarSecretaria, abrirDialogo (em tempo de execução).
 */

const Acc = { pessoa: null, carregado: false };
const ACESSO_PERMS = {
  agenda: '📅 Agenda: calendário, celebrações, paróquia e comunidades',
  avisos: '📢 Avisos paroquiais e avisos de uma celebração',
  marcacoes: '📒 Agenda de marcações',
  intencoes: '🕯 Intenções de Missa e relatório das ofertas',
  escala: '📋 Escalas',
  calPastoral: '📆 Calendário pastoral e portal',
  eventos: '🎉 Eventos com QR code',
  campanhas: '💝 Campanhas de arrecadação',
  ajustes: '⚙ Ajustes: nuvem, Holyrics, agenda da secretaria, dados de uma pessoa (LGPD)',
};
// cartões da tela inicial e itens do menu Ajustes → permissão
const PERM_CARTAO = { calendario: 'agenda', celebracoes: 'agenda', paroquia: 'agenda', avisos: 'avisos', avisosCel: 'avisos', marcacoes: 'marcacoes',
  agendaG: 'marcacoes', intencoes: 'intencoes', escala: 'escala', calPastoral: 'calPastoral', eventos: 'eventos', campanhas: 'campanhas', nuvem: 'ajustes' };
const PERM_MENU = { nuvem: 'ajustes', portal: 'ajustes', agendaG: 'ajustes', pasta: 'ajustes', lgpd: 'ajustes', paroquia: 'agenda',
  intTelao: 'intencoes', escMA: 'escala', acessos: 'admin' };

// sem o programa (navegador, testes) não há login: tudo liberado
function podeAcesso(perm) {
  if (!perm || !NO_APP) return true;
  const p = Acc.pessoa;
  if (!p) return false;
  if (p.admin) return true;
  return perm !== 'admin' && (p.perms || []).includes(perm);
}
const podeCartao = qual => podeAcesso(PERM_CARTAO[qual]);
const podeMenuSec = acao => podeAcesso(PERM_MENU[acao]);
function semAcesso() { toast('🔒 Você não tem acesso a esta parte. Fale com o admin da Secretaria.'); }

function aplicarAcessos() {
  document.querySelectorAll('#secretaria .sec-cartoes [data-sec]').forEach(b => {
    const ok = podeCartao(b.dataset.sec);
    b.classList.toggle('sem-acesso', !ok);
    if (b.dataset.sec !== 'agendaG') b.hidden = !ok;
    else if (typeof mostrarCartaoAgendaG === 'function') mostrarCartaoAgendaG();   // só se ligada (secretariaagendag.js) e se pode
    else if (!ok) b.hidden = true;
  });
  document.querySelectorAll('#menubar [data-menu^="sec-"]').forEach(b => {
    const ok = podeMenuSec(b.dataset.menu.slice(4));
    b.hidden = !ok;
  });
  // separadores do menu Ajustes sem nada entre eles somem
  document.querySelectorAll('#menubar .menu-itens').forEach(m => {
    let antes = null;
    for (const el of m.children) {
      if (el.tagName === 'HR') { el.hidden = !antes; antes = null; }
      else if (!el.hidden) antes = el;
    }
  });
  const quem = $('#accQuem');
  if (quem) quem.textContent = Acc.pessoa ? '👤 ' + (Acc.pessoa.admin ? 'admin' : (Acc.pessoa.nome || Acc.pessoa.email)) : '';
}

async function iniciarAcessos() {
  if (!NO_APP) return;
  $('#menubar').insertAdjacentHTML('beforeend', `
    <div class="menu acc-menu"><button class="menu-titulo" id="accQuem" title="Quem está usando a Secretaria"></button>
      <div class="menu-itens"><button data-menu="sec-sair">🚪 Sair (entrar com outra pessoa)</button></div></div>`);
  document.body.insertAdjacentHTML('beforeend', HTML_ACESSOS);
  ligarAcessos();
  aplicarAcessos();      // enquanto não sabe quem é: tudo escondido
  try {
    const r = await arqApp('acessoSessao');
    Acc.pessoa = r.pessoa;
  } catch (e) { toast('🔒 Não deu para saber quem entrou: ' + e.message); }
  Acc.carregado = true;
  aplicarAcessos();
  if (typeof renderSecretaria === 'function') renderSecretaria();
  guardarAcessosNoDB();  // o que mudou na tela de entrada (convite aceito, senha trocada) vai para a nuvem
}

async function sairAcessos() {
  if (ligadaSync() && Sync.sujo && !Sync.ocupado) { toast('☁ Enviando as mudanças antes de sair…'); try { await sincronizarAgora({ silencioso: true }); } catch (_) {} }
  try { await arqApp('acessoSair'); } catch (_) {}
}

// ---------------------------------------------------------------- nuvem
// Junta a lista que a nuvem trouxe (registros seca-) com a do programa e guarda o que precisa subir.
async function guardarAcessosNoDB() {
  if (!NO_APP) return;
  const lista = (await DB.todos('config')).filter(r => /^seca-/.test(r.id || '') && r.valor).map(r => r.valor);
  const r = await arqApp('acessoDaNuvem', { lista });
  for (const p of r.subir || []) await DB.salvar('config', { id: 'seca-' + p.id, valor: p, atualizado: p.atualizado }, { daNuvem: true });
  if ((r.subir || []).length) { Sync.sujo = true; }
  if (r.aviso) alert('🔒 ' + r.aviso);
  if (r.sessao) { Acc.pessoa = r.sessao; aplicarAcessos(); }
  if (r.saiu) { alert('🔒 O admin tirou o seu acesso à Secretaria.'); sairAcessos(); }
  return r;
}

// ---------------------------------------------------------------- Ajustes › 🔒 Acessos (só o admin)
const HTML_ACESSOS = `
<dialog id="dlgAcessos" class="dlg-sec dlg-sec-largo">
  <form method="dialog" class="form">
    <h2>🔒 Acessos à Secretaria</h2>
    <p class="sutil pequeno">Cada pessoa entra com o e-mail e a senha dela. Convide pelo e-mail, marque o que ela pode usar e passe o
      <b>código</b> (vale 7 dias e uma vez só): ela abre a Secretaria, clica em <b>Tenho um convite</b> e cria a senha. Vale em todos os
      computadores ligados à mesma ☁ nuvem da paróquia. Esqueceu a senha? <b>🔑 Novo código</b>.</p>
    <div id="accLista" class="acc-lista"></div>
    <div class="linha"><button type="button" id="accNovo" class="primario">✉ Convidar pessoa…</button><span class="espaco"></span><button value="ok">Fechar</button></div>
  </form>
</dialog>
<dialog id="dlgAcessoPessoa" class="dlg-sec">
  <form method="dialog" class="form">
    <h2 id="apTitulo">✉ Convidar pessoa</h2>
    <label>Nome <input id="apNome" maxlength="80" placeholder="Ex.: Maria (secretaria da manhã)"></label>
    <label>E-mail <input id="apEmail" type="email" maxlength="120" placeholder="nome@exemplo.com"></label>
    <fieldset class="acc-perms"><legend>O que pode usar</legend><div id="apPerms"></div>
      <p class="sutil pequeno">Os Ajustes de 🔒 Acessos são só do admin.</p></fieldset>
    <div class="linha"><button type="button" id="apTodos">Marcar tudo</button><span class="espaco"></span>
      <button value="cancelar">Cancelar</button><button type="button" id="apSalvar" class="primario">Convidar</button></div>
  </form>
</dialog>
<dialog id="dlgAcessoCodigo" class="dlg-sec">
  <form method="dialog" class="form">
    <h2>🔑 Código do convite</h2>
    <p id="acPara" class="pequeno"></p>
    <div id="acCodigo" class="acc-codigo"></div>
    <p class="sutil pequeno" id="acValidade"></p>
    <textarea id="acMsg" rows="6" readonly></textarea>
    <p class="sutil pequeno">O código só aparece agora: copie a mensagem e mande para a pessoa (WhatsApp, e-mail…). Se perder, gere outro com 🔑 Novo código.</p>
    <div class="linha"><button type="button" id="acCopiar" class="primario">📋 Copiar a mensagem</button><span class="espaco"></span><button value="ok">Fechar</button></div>
  </form>
</dialog>`;

let accEditando = null;

async function abrirAcessos() {
  if (!podeAcesso('admin')) return semAcesso();
  await renderAcessos();
  abrirDialogo('dlgAcessos');
}

async function renderAcessos() {
  const el = $('#accLista');
  let r;
  try { r = await arqApp('acessoLista'); } catch (e) { el.innerHTML = `<p class="erro">${esc(e.message)}</p>`; return; }
  Acc.lista = r.pessoas;
  const data = ms => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  el.innerHTML = r.pessoas.map(p => {
    const situ = p.admin ? '<span class="acc-tag admin">admin</span>'
      : p.convite ? (p.validade < Date.now() ? '<span class="acc-tag vencido">convite vencido</span>' : `<span class="acc-tag conv">convite até ${data(p.validade)}</span>`)
      : '<span class="acc-tag ok">ativa</span>';
    const perms = p.admin ? 'tudo, e os acessos' : (p.perms.length ? p.perms.map(k => (ACESSO_PERMS[k] || k).split(':')[0]).join(' · ') : 'nada marcado');
    return `<div class="acc-item" data-id="${esc(p.id)}">
      <div><b>${esc(p.admin ? 'Admin' : p.nome || p.email)}</b> ${situ}<div class="sutil pequeno">${esc(p.admin ? 'entra como “admin”' : p.email)}</div>
        <div class="pequeno">${esc(perms)}</div></div>
      ${p.admin ? '<span class="sutil pequeno">a senha do admin se troca na tela de entrada</span>' : `<div class="acc-acoes">
        <button type="button" data-acc="editar">✎ O que pode</button>
        <button type="button" data-acc="codigo">🔑 Novo código</button>
        <button type="button" data-acc="tirar">🗑 Tirar acesso</button></div>`}
    </div>`;
  }).join('') || '<p class="sutil">Ninguém além do admin ainda.</p>';
}

function abrirPessoaAcesso(p) {
  accEditando = p || null;
  $('#apTitulo').textContent = p ? '✎ O que ' + (p.nome || p.email) + ' pode usar' : '✉ Convidar pessoa';
  $('#apNome').value = p?.nome || '';
  $('#apEmail').value = p?.email || '';
  $('#apEmail').disabled = !!p;
  $('#apSalvar').textContent = p ? 'Salvar' : 'Convidar';
  $('#apPerms').innerHTML = Object.entries(ACESSO_PERMS).map(([k, t]) =>
    `<label class="acc-perm"><input type="checkbox" value="${k}" ${p ? (p.perms.includes(k) ? 'checked' : '') : (k === 'ajustes' ? '' : 'checked')}> ${esc(t)}</label>`).join('');
  abrirDialogo('dlgAcessoPessoa');
}

function mostrarCodigo(p, codigo) {
  const validade = new Date(p.validade).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  $('#acPara').innerHTML = `Para <b>${esc(p.nome || p.email)}</b> (${esc(p.email)})`;
  $('#acCodigo').textContent = codigo;
  $('#acValidade').textContent = `Vale até ${validade}, uma vez só.`;
  $('#acMsg').value = `Olá${p.nome ? ', ' + p.nome.split(' ')[0] : ''}! Você foi convidado(a) para usar a Secretaria MiguelAngelus da paróquia.\n\n` +
    `1. Abra a Secretaria MiguelAngelus e clique em "Tenho um convite".\n2. E-mail: ${p.email}\n3. Código: ${codigo}\n4. Crie a sua senha.\n\n` +
    `Depois é só entrar com o seu e-mail e a sua senha. O código vale até ${validade} e só uma vez.`;
  abrirDialogo('dlgAcessoCodigo');
}

async function depoisDeMudarAcessos() {
  await guardarAcessosNoDB();
  await renderAcessos();
  if (ligadaSync()) enviarSecretaria();
}

function ligarAcessos() {
  $('#accNovo').addEventListener('click', () => abrirPessoaAcesso(null));
  $('#apTodos').addEventListener('click', () => $('#apPerms').querySelectorAll('input').forEach(c => c.checked = true));
  $('#apSalvar').addEventListener('click', async () => {
    const perms = [...$('#apPerms').querySelectorAll('input:checked')].map(c => c.value);
    try {
      if (accEditando) {
        await arqApp('acessoMudar', { id: accEditando.id, nome: $('#apNome').value, perms });
        $('#dlgAcessoPessoa').close();
        toast('🔒 Acesso atualizado.');
        await depoisDeMudarAcessos();
      } else {
        const r = await arqApp('acessoConvidar', { email: $('#apEmail').value, nome: $('#apNome').value, perms });
        $('#dlgAcessoPessoa').close();
        await depoisDeMudarAcessos();
        mostrarCodigo(r.pessoa, r.codigo);
      }
    } catch (e) { alert(e.message); }
  });
  $('#accLista').addEventListener('click', async e => {
    const b = e.target.closest('[data-acc]');
    if (!b) return;
    const p = Acc.lista.find(x => x.id === b.closest('.acc-item').dataset.id);
    if (!p) return;
    try {
      if (b.dataset.acc === 'editar') return abrirPessoaAcesso(p);
      if (b.dataset.acc === 'codigo') {
        if (!confirm(`Gerar um código novo para ${p.nome || p.email}?\n\nA senha atual dela deixa de valer: ela entra com o código em "Tenho um convite" e cria outra.`)) return;
        const r = await arqApp('acessoNovoCodigo', { id: p.id });
        await depoisDeMudarAcessos();
        return mostrarCodigo(r.pessoa, r.codigo);
      }
      if (b.dataset.acc === 'tirar') {
        if (!confirm(`Tirar o acesso de ${p.nome || p.email}?\n\nEla não entra mais em nenhum computador da paróquia (depois que a nuvem sincronizar). Dá para convidar de novo depois.`)) return;
        await arqApp('acessoRemover', { id: p.id });
        toast('🔒 Acesso retirado.');
        await depoisDeMudarAcessos();
      }
    } catch (err) { alert(err.message); }
  });
  $('#acCopiar').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#acMsg').value); toast('📋 Mensagem copiada.'); }
    catch (_) { $('#acMsg').select(); document.execCommand('copy'); toast('📋 Mensagem copiada.'); }
  });
}
