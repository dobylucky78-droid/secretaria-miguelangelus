'use strict';
/*
 * (1.9.8) Quem recebe o Pix: lê a imagem do QR code (biblioteca jsQR, lib/jsqr, Apache-2.0) e o "BR Code" do Banco
 * Central que vem dentro dele (EMV: campo 59 = nome do recebedor, 60 = cidade, 26 = chave ou link do Pix, 54 = valor).
 * Mostra "Recebedor: PAROQUIA …" ao lado do QR (Ajustes → Pix e as campanhas): um QR trocado aparece na hora com outro nome.
 * O CRC do fim do código (campo 63) também é conferido. Tudo no computador: nada vai para a internet.
 */
const PixLeitor = { cache: new Map() };

// Lê o texto do QR de uma imagem (dataURL). Tenta com margem branca em volta (QR recortado rente não é achado sem ela).
async function lerQrDeImagem(url) {
  if (!url || typeof jsQR !== 'function') return null;
  const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = url; });
  const lado = Math.max(img.width, img.height), k = Math.min(1, 1000 / lado);
  const w = Math.round(img.width * k), h = Math.round(img.height * k), m = Math.round(Math.max(w, h) * .1);
  const cv = document.createElement('canvas'); cv.width = w + 2 * m; cv.height = h + 2 * m;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
  g.drawImage(img, m, m, w, h);
  const d = g.getImageData(0, 0, cv.width, cv.height);
  return jsQR(d.data, d.width, d.height, { inversionAttempts: 'attemptBoth' })?.data || null;
}

// CRC16-CCITT (0x1021, começa em 0xFFFF): o do BR Code
function crcPix(texto) {
  let crc = 0xFFFF;
  for (const b of new TextEncoder().encode(texto)) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

// Campos EMV "ID(2) TAMANHO(2) VALOR" → { '00': '01', '26': '…', … }
function camposEmv(s) {
  const r = {};
  for (let i = 0; i + 4 <= s.length;) {
    const id = s.slice(i, i + 2), n = parseInt(s.slice(i + 2, i + 4), 10);
    if (!/^\d\d$/.test(id) || isNaN(n) || i + 4 + n > s.length) return null;
    r[id] = s.slice(i + 4, i + 4 + n); i += 4 + n;
  }
  return r;
}

// O texto do QR é um Pix? → { nome, cidade, chave, link, valor, crcOk } ou null
function lerBrCode(texto) {
  const t = (texto || '').trim(), c = camposEmv(t);
  if (!c || c['00'] !== '01') return null;
  // a conta do Pix: um dos campos 26 a 51 com "br.gov.bcb.pix"
  let conta = null;
  for (let id = 26; id <= 51; id++) {
    const sub = c[String(id)] && camposEmv(c[String(id)]);
    if (sub && (sub['00'] || '').toLowerCase() === 'br.gov.bcb.pix') { conta = sub; break; }
  }
  if (!conta) return null;
  const k = t.lastIndexOf('6304');
  const crcOk = k >= 0 && k + 8 === t.length && crcPix(t.slice(0, k + 4)) === t.slice(k + 4).toUpperCase();
  return { nome: (c['59'] || '').trim(), cidade: (c['60'] || '').trim(), chave: (conta['01'] || '').trim(),
    link: (conta['25'] || '').trim(), valor: c['54'] ? +c['54'] : 0, crcOk };
}

// Imagem do QR → { pix } | { erro: 'sem-qr' | 'nao-pix', texto } (guardado: a mesma imagem não é lida de novo)
async function recebedorDoQr(url) {
  if (!url) return null;
  const chave = url.length + ':' + url.slice(-120);
  if (PixLeitor.cache.has(chave)) return PixLeitor.cache.get(chave);
  let r;
  try {
    const texto = await lerQrDeImagem(url);
    if (!texto) r = { erro: 'sem-qr' };
    else { const pix = lerBrCode(texto); r = pix ? { pix } : { erro: 'nao-pix', texto }; }
  } catch (e) { r = { erro: 'sem-qr' }; }
  PixLeitor.cache.set(chave, r);
  return r;
}

// a chave fica inteira: ela já é pública (aparece no telão) e é o que se confere
function textoRecebedor(r) {
  if (!r) return '';
  if (r.erro === 'sem-qr') return '⚠ Não consegui ler este QR code. Confira a imagem (precisa ser o QR inteiro e nítido).';
  if (r.erro === 'nao-pix') return '⚠ Este QR code não é de Pix: ' + (r.texto || '').slice(0, 60);
  const p = r.pix;
  return [`Recebedor: ${p.nome || '(sem nome no código)'}`, p.cidade, p.chave ? 'Chave: ' + p.chave : p.link ? 'Pix com link (QR dinâmico)' : '',
    p.valor ? 'Valor fixo: ' + p.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '', p.crcOk ? '' : '⚠ código com erro de conferência']
    .filter(Boolean).join(' · ');
}

// Mostra o recebedor num elemento (HTML): verde se leu, amarelo se não leu ou não é Pix
async function mostrarRecebedor(el, url) {
  if (!el) return null;
  if (!url) { el.hidden = true; el.textContent = ''; return null; }
  el.hidden = false; el.className = 'pix-rec lendo'; el.textContent = 'Lendo o QR code…';
  const r = await recebedorDoQr(url);
  el.className = 'pix-rec ' + (r?.pix && r.pix.crcOk ? 'ok' : 'alerta');
  el.textContent = (r?.pix ? '✅ ' : '') + textoRecebedor(r);
  return r;
}

// ---------- (1.9.33) gerar o QR pela chave (BR Code estático do Banco Central) ----------
// Sem imagem do banco: a paróquia digita a chave, o nome e a cidade e o programa monta o "Pix copia e cola" e o QR.
// QR estático, sem valor (a pessoa digita quanto quer), identificador "***". Tudo no computador.
function cpfValido(d) {
  if (!/^\d{11}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
  for (const n of [9, 10]) {
    let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i);
    if ((s * 10 % 11) % 10 !== +d[n]) return false;
  }
  return true;
}
// a chave como o Pix espera: CPF/CNPJ só números, telefone +55…, e-mail e chave aleatória em minúsculas
function normalizarChavePix(bruta) {
  let t = (bruta || '').trim().replace(/^(chave( pix)?|pix|cnpj|cpf|e-?mail|telefone|celular|fone)(\s*:\s*|\s+)/i, '').trim();
  if (!t) return { erro: 'Digite a chave Pix.' };
  if (t.includes('@')) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) ? { chave: t.toLowerCase(), tipo: 'e-mail' } : { erro: 'Este e-mail não parece certo.' };
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) return { chave: t.toLowerCase(), tipo: 'chave aleatória' };
  const d = t.replace(/\D/g, '');
  if (t.startsWith('+')) return d.length >= 12 && d.length <= 13 ? { chave: '+' + d, tipo: 'telefone' } : { erro: 'Telefone com +55: confira os números.' };
  if (d.length === 14 && !/[()]/.test(t)) return { chave: d, tipo: 'CNPJ' };
  if (d.length === 11 && !/[()]/.test(t) && cpfValido(d)) return { chave: d, tipo: 'CPF' };
  if (d.length === 10 || d.length === 11) return { chave: '+55' + d, tipo: 'telefone' };
  if (d.length === 12 || d.length === 13) return d.startsWith('55') ? { chave: '+' + d, tipo: 'telefone' } : { erro: 'Não reconheci a chave.' };
  return { erro: 'Não reconheci a chave. Use o CNPJ, o e-mail, o telefone ou a chave aleatória.' };
}
// nome e cidade do recebedor: sem acentos, em maiúsculas, nos tamanhos do BR Code (25 e 15)
const textoBrCode = (s, max) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 .\-]/g, ' ')
  .replace(/\s+/g, ' ').trim().toUpperCase().slice(0, max).trim();
function montarBrCode({ chave, nome, cidade, txid = '***' }) {
  const f = (id, v) => id + String(v.length).padStart(2, '0') + v;
  const s = f('00', '01') + f('26', f('00', 'br.gov.bcb.pix') + f('01', chave)) + f('52', '0000') + f('53', '986') + f('58', 'BR') +
    f('59', textoBrCode(nome, 25)) + f('60', textoBrCode(cidade, 15)) + f('62', f('05', txid)) + '6304';
  return s + crcPix(s);
}
// o QR em imagem (PNG, com margem branca) do texto do BR Code
function qrPixImagem(texto) {
  const q = qrcode(0, 'M'); q.addData(texto); q.make();
  return q.createDataURL(10, 4);
}

// Quadro "Gerar pela chave": devolve { url, chave, brcode } ou null. padrao = { chave, nome, cidade } para começar preenchido.
function gerarQrPelaChave(padrao = {}) {
  return new Promise(ok => {
    const dlg = document.createElement('dialog');
    dlg.className = 'dlg-pix-chave';
    dlg.innerHTML = `<form method="dialog" class="pilha">
      <h3>💠 Gerar o QR code pela chave Pix</h3>
      <p class="sutil pequeno">Para quando o banco não deu a imagem do QR. O programa monta o QR do Pix com a chave, sem valor
        fixo (a pessoa digita quanto quer). Depois, <b>leia o QR com o aplicativo do banco</b> e confira o nome antes de usar.</p>
      <label class="campo">Chave Pix (CNPJ, e-mail, telefone ou chave aleatória)<input name="chave" maxlength="80" required></label>
      <label class="campo">Nome de quem recebe (como está no banco; até 25 letras)<input name="nome" maxlength="60" required></label>
      <label class="campo">Cidade (até 15 letras)<input name="cidade" maxlength="40" required></label>
      <div class="pix-gerado linha"><div class="pix-prev" data-prev><span class="sutil pequeno">O QR aparece aqui.</span></div>
        <div class="pequeno" data-info></div></div>
      <div class="linha"><span class="espaco"></span><button type="button" data-nao>Cancelar</button>
        <button type="submit" class="primario" data-sim disabled>Usar este QR</button></div></form>`;
    document.body.appendChild(dlg);
    const campo = n => dlg.querySelector(`[name=${n}]`);
    campo('chave').value = padrao.chave || ''; campo('nome').value = padrao.nome || ''; campo('cidade').value = padrao.cidade || '';
    let atual = null;
    const atualizar = () => {
      const k = normalizarChavePix(campo('chave').value), nome = textoBrCode(campo('nome').value, 25), cidade = textoBrCode(campo('cidade').value, 15);
      const info = dlg.querySelector('[data-info]'), prev = dlg.querySelector('[data-prev]');
      atual = null;
      const falta = k.erro && campo('chave').value.trim() ? k.erro : !k.chave ? '' : !nome ? 'Falta o nome de quem recebe.' : !cidade ? 'Falta a cidade.' : '';
      if (falta || !k.chave || !nome || !cidade) {
        prev.innerHTML = '<span class="sutil pequeno">O QR aparece aqui.</span>'; info.textContent = falta;
      } else {
        const brcode = montarBrCode({ chave: k.chave, nome, cidade });
        atual = { url: qrPixImagem(brcode), chave: k.chave, brcode };
        prev.innerHTML = `<img src="${atual.url}" alt="QR do Pix">`;
        info.innerHTML = '';
        for (const l of [`Recebedor: ${nome}`, `Cidade: ${cidade}`, `Chave (${k.tipo}): ${k.chave}`]) info.append(Object.assign(document.createElement('div'), { textContent: l }));
      }
      dlg.querySelector('[data-sim]').disabled = !atual;
    };
    dlg.addEventListener('input', atualizar);
    const fim = v => { dlg.close(); dlg.remove(); ok(v); };
    dlg.querySelector('[data-nao]').onclick = () => fim(null);
    dlg.oncancel = e => { e.preventDefault(); fim(null); };
    dlg.querySelector('form').onsubmit = e => { e.preventDefault(); if (atual) fim(atual); };
    atualizar();
    dlg.showModal(); campo(padrao.chave ? 'nome' : 'chave').focus();
  });
}

// Ao escolher um QR novo: mostra para quem vai o dinheiro e pede confirmação (devolve true para guardar)
async function confirmarRecebedor(url) {
  const r = await recebedorDoQr(url);
  if (r?.pix) return confirm(`Este QR code manda o Pix para:\n\n${textoRecebedor(r).split(' · ').join('\n')}\n\nÉ isso mesmo? (OK = guardar)`);
  return confirm(textoRecebedor(r) + '\n\nGuardar mesmo assim?');
}
