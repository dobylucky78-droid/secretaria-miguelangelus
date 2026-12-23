'use strict';
// (MAT-0056, pedido do Marcio — SJO) Ilustração do dia feita no Clara Studio na Abertura das Missas da semana.
// Só funciona com a pasta configurada em Ajustes → 🎨 Ilustrações do Studio (vazia = desligado, é o padrão).
// Procura "Ilustração AAAA-MM-DD …" (vertical → layout Capa do folheto) e, se não houver, "Abertura AAAA-MM-DD …" (16:9 → Só a imagem).
// Nunca troca uma imagem escolhida à mão (só a que ela mesma pôs, marcada em imagemStudio), a não ser pelo botão do item.

const ilustracoesPasta = () => (NO_APP && S.config.ilustracoesPasta) || '';

async function aplicarIlustracaoStudio(rot, { forcar = false } = {}) {
  const pasta = ilustracoesPasta(); if (!pasta || !rot) return null;
  const ab = (rot.itens || []).find(i => i.tipo === 'imagem' && i.abertura); if (!ab) return null;
  if (ab.imagem && !ab.imagemStudio && !forcar) return null;          // escolhida à mão (ou capa do folheto): não mexe
  const data = rot.data || (typeof infoRoteiro === 'function' ? infoRoteiro(rot).iso : '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) return null;
  let r;
  try { if (typeof escutarRespostasSync === 'function') escutarRespostasSync(); r = await arqApp('ilustracaoBuscar', { pasta, data }, 60000); }
  catch (e) { console.warn('ilustração do Studio', e); return null; }
  if (!r.achou) return null;
  if (ab.imagemStudio === r.nome && ab.imagem && !forcar) return r.nome;   // já é esta
  const bin = atob(r.base64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  ab.imagem = await reduzirImagem(new Blob([u8], { type: r.mime }), 1920, 0.88);
  ab.layout = r.tipoIl === 'ilustracao' ? 'capa' : 'so';
  ab.imagemStudio = r.nome;
  rot.atualizado = Date.now();
  return r.nome;
}

// botão 🎨 no item da Abertura (busca de novo, mesmo por cima da imagem atual)
async function usarIlustracaoStudioNoItem() {
  const rot = S.roteiro;
  if (!ilustracoesPasta()) { toast('Configure a pasta em Ajustes → 🎨 Ilustrações do Studio.'); return; }
  const nome = await aplicarIlustracaoStudio(rot, { forcar: true });
  if (!nome) { toast(`Não achei ilustração do Studio para ${rot?.data ? dataCurta(deIso(rot.data)) : 'a data deste roteiro'} na pasta configurada.`); return; }
  salvarRoteiro();
  if (typeof renderRoteiroLista === 'function') renderRoteiroLista();
  atualizarSlides(); renderCabecalho();
  toast('🎨 Ilustração do Studio: ' + nome);
}

// Ajustes → 🎨 Ilustrações do Studio
function renderAjusteIlustracoes() {
  const p = $('#ilPasta'); if (!p) return;
  const pasta = S.config.ilustracoesPasta || '';
  p.textContent = pasta || '(desligado: nenhuma pasta escolhida)';
  $('#ilDesligar').hidden = !pasta;
  $('#ilSoApp').hidden = NO_APP;
  $$('#ilEscolher, #ilSugerir').forEach(b => b.disabled = !NO_APP);
}
function ligarAjusteIlustracoes() {
  if (!$('#ilPasta')) return;
  const pronto = () => { if (typeof escutarRespostasSync === 'function') escutarRespostasSync(); };
  $('#ilEscolher').addEventListener('click', async () => {
    pronto(); const r = await arqApp('ilustracaoEscolherPasta', { atual: S.config.ilustracoesPasta || '' });
    if (!r.pasta) return;
    S.config.ilustracoesPasta = r.pasta; salvarConfig(); renderAjusteIlustracoes();     // só neste computador
  });
  $('#ilSugerir').addEventListener('click', async () => {
    pronto(); const r = await arqApp('ilustracaoSugerir', {});
    if (!r.pasta) { toast('Não achei a pasta Imagens do Clara Studio neste computador. Use "Escolher pasta…".'); return; }
    S.config.ilustracoesPasta = r.pasta; salvarConfig(); renderAjusteIlustracoes();
    toast('🎨 Pasta do Studio: ' + r.pasta);
  });
  $('#ilDesligar').addEventListener('click', () => { S.config.ilustracoesPasta = ''; salvarConfig(); renderAjusteIlustracoes(); });
  $('#dlgAjustes [data-ajsec="ilustracoes"]')?.addEventListener('click', renderAjusteIlustracoes);
  renderAjusteIlustracoes();
}
document.addEventListener('DOMContentLoaded', () => { try { ligarAjusteIlustracoes(); } catch (e) { console.warn(e); } });
