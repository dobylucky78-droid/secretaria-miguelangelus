'use strict';
/*
 * Secretaria MiguelAngelus (1.0.0): o mesmo programa aberto como index.html?app=secretaria (SECRETARIA = true).
 * Só a Agenda (paróquia, comunidades, celebrações recorrentes e do dia) e os Avisos paroquiais — um "gerador de
 * conteúdo" para o MiguelAngelus: tudo vai pela nuvem da paróquia (config/agenda.json e config/avisos.json) e aparece
 * nos roteiros e na tela de avisos do MiguelAngelus. Também imprime os avisos de uma celebração (PDF) e gera as
 * imagens deles para o Holyrics.
 * A tela de controle (roteiros, cantos, projeção…) fica escondida pelo CSS (html.app-secretaria).
 * Usa $, $$, S, esc, Agenda, ocorrencias, AvPar, avisosVigentes, abrirAgenda, abrirAvisosPar, abrirAjustes, Sync… (em tempo de execução).
 */
// VERSAO_SECRETARIA fica no <head> do index.html (o splash usa antes deste arquivo carregar)

const NOVIDADES_SECRETARIA = [
  { versao: '1.9.5', data: '2026-12-25', itens: [
    '💝 Não mostrar a meta: em 💝 Campanhas, no Mostrador da meta, a opção "🚫 Não mostrar a meta" deixa no telão e no site só o cartaz e o QR do Pix (sem barra, percentual nem valores). A meta e o arrecadado continuam aqui na Secretaria, na lista e no histórico, para vocês acompanharem.',
    '📢 Site da paróquia: os cartazes da agenda no site (Clara Press) passam a entrar com a mesma antecedência dos 📢 avisos automáticos (os "dias antes" escolhidos aqui).',
  ] },
  { versao: '1.9.4', data: '2026-12-23', itens: [
    '⬆ Atualizar o portal com o acesso vencido: se o Google tiver derrubado a permissão da conta do portal, o botão ⬆ Atualizar o portal (⚙ Ajustes › 🌐 Portal) abre o navegador para você escolher a conta dona do portal e clicar em Permitir, e depois põe o código novo no mesmo portal (o link e os dados continuam os mesmos). Se escolher outra conta, a Secretaria avisa e não mexe em nada. Não use 🌐 Criar o portal para isso: ele faz um portal novo, com outro link.',
  ] },
  { versao: '1.9.3', data: '2026-12-23', itens: [
    '⛪ Pastorais no site da paróquia (Clara Press): de hora em hora, junto com o 📆 Calendário pastoral, a Secretaria manda para a nuvem só o nome das pastorais e os eventos aprovados dos próximos 6 meses (sem descrição, reuniões ou nomes de pessoas). O Clara Press monta com isso as páginas das pastorais e o calendário do site.',
    '🌐 Portal 0.7.0: aba nova para o coordenador escrever a página pública da pastoral no site (quem somos, encontros, como participar, contato da pastoral). Vai sem o nome de quem escreveu e só aparece depois que a Pascom aprova no Clara Press. Para ligar, clique em ⬆ Atualizar o portal.',
    '💬 Escala para o WhatsApp: na 📅 Escala do mês, o botão "💬 Texto para o WhatsApp…" monta o texto pronto para colar no grupo dos voluntários (todas as funções ou uma só), só com nomes, dia e hora.',
    '💠 QR do Pix gerado pela chave: em Ajustes → 💠 Pix e no formulário da campanha, "Gerar pela chave…" monta o QR (sem valor fixo) com a chave, o nome de quem recebe e a cidade. Continua pedindo a senha do Pix e mostrando para quem vai o dinheiro. Antes de usar, leia o QR com o aplicativo do banco.',
    '🔑 Conectar a conta Google ficou mais paciente: o programa espera até 15 minutos pela volta do navegador (antes eram 5) e não cai mais em "127.0.0.1 se recusou a se conectar" quando o navegador abre outra conexão antes.',
    '✏️ No portal, o lápis de editar não aparece mais como um traço no Windows.',
  ] },
  { versao: '1.9.2', data: '2026-11-29', itens: [
    '🔒 Sem senha de fábrica: na primeira vez em cada computador, a Secretaria pede para criar a senha do admin (usuário: admin). Quem já tinha trocado a senha na 1.9.1 continua entrando com o mesmo usuário e a mesma senha.',
    '✉ Convites para outras pessoas: em Ajustes › 🔒 Acessos, o admin convida pelo e-mail, marca o que a pessoa pode usar (Agenda, Avisos, Marcações, Intenções e ofertas, Escalas, Calendário pastoral, Eventos, Campanhas, Ajustes) e recebe um código de 8 letras, que vale 7 dias e uma vez só. A pessoa abre a Secretaria, clica em “Tenho um convite”, põe o e-mail, o código e a senha que quiser; depois entra com o e-mail e a senha. O que ela não pode usar some da tela.',
    '☁ Os acessos valem em todos os computadores ligados à mesma nuvem da paróquia (só entre as Secretarias, nunca no MiguelAngelus; as senhas vão só embaralhadas). Num computador novo, o admin cria uma senha, liga a nuvem e daí em diante vale o admin da paróquia.',
    '🔑 Esqueceu a senha? O admin gera um código novo em 🔒 Acessos e a pessoa usa “Tenho um convite” de novo. 🗑 Tirar acesso vale em todos os computadores. Para trocar de pessoa sem fechar, clique no seu nome (👤, no alto) › Sair.',
  ] },
  { versao: '1.9.1', data: '2026-11-29', itens: [
    '🔒 Usuário e senha para abrir a Secretaria: antes de qualquer dado aparece a tela de entrada (usuário de fábrica: admin). Troque logo no link “Trocar o usuário ou a senha…” da própria tela. A senha não fica escrita em lugar nenhum, só embaralhada. Esqueceu? Apague o arquivo acesso.txt em %LOCALAPPDATA%\\SecretariaMiguelAngelus e volta o usuário e a senha de fábrica. Depois de 5 tentativas erradas, a tela pede 30 segundos de espera.',
  ] },
  { versao: '1.9.0', data: '2026-11-28', itens: [
    '🚪 Espaços e recursos de cada igreja (portal 0.6.0): em ⚙ Agenda › Paróquia › Matriz e capelas, cada igreja ganhou a lista dos seus espaços (salão, salas, pátio…) e dos seus recursos (cozinha, estacionamento, som externo…). O portal recebe a lista sozinho.',
    '📅 No evento (aqui e no portal) agora se escolhe a igreja, o espaço (ou a própria igreja), os recursos que vai usar e “até que horas”. Os lugares fora das igrejas continuam como texto, em ⛪ Pastorais e programação.',
    '🔴 Choques mais certos: mesmo espaço em horários que se cruzam (com a hora do fim; sem ela, 2 horas), o mesmo recurso no mesmo horário (ex.: duas pastorais com a cozinha) e ⛪ evento na própria igreja na hora de uma Missa da Agenda. Aparecem no portal, no 📅 Calendário e no ✅ Aprovar (também no “Ajustar e aprovar”, que agora muda o espaço, os recursos e a hora do fim).',
    '👥 Evento interno do grupo: a pastoral escolhe se o evento é da paróquia (todos veem, depois de aprovado) ou interno (só quem entra no portal vê). O interno não vira aviso paroquial; outro coordenador o vê só como “Ocupado”, para ninguém marcar em cima.',
    '🔗 Membros dos grupos: na aba 👥 Membros do portal, cada coordenação copia o link de convite (WhatsApp ou e-mail). Quem entra pelo link pede para ser membro e a própria coordenação aprova, sem passar pela secretaria. O membro vê os eventos da paróquia e os internos do grupo dele, e pode alternar entre ⛪ Paróquia e 👥 o grupo.',
    '🗓 Agenda por espaços: nova aba 🗓 Espaços no 📆 Calendário pastoral. Uma igreja por vez, com uma coluna para a igreja e uma para cada espaço, por dia (hora a hora) ou por semana: eventos (tracejado = esperando aprovação), Missas da Agenda e 📒 marcações, com 🔴 nos choques. Clique num horário livre para pôr um evento ali.',
    '🚪 No portal, os coordenadores têm a mesma grade (botão 🚪 na agenda), para achar um horário livre. As marcações vão para lá só como “Ocupado”, sem nomes nem o tipo; a Secretaria manda sozinha as Missas e as marcações dos próximos 90 dias.',
    'Para usar: abra ⚙ Ajustes › 🌐 Portal e clique em ⬆ Atualizar o portal.',
  ] },
  { versao: '1.8.0', data: '2026-11-25', itens: [
    '📨 Entregas das pastorais (portal 0.4.0): em 📆 Calendário pastoral › 📨 Entregas, peça algo às pastorais com prazo (ex.: “Planejamento 2027, até 27/11” ou a avaliação do ano), para todas ou só algumas. No portal, cada coordenação entrega na aba 📨 Entregas, escrevendo e/ou mandando um arquivo (PDF, planilha, documento ou foto, até 5 MB), e vê quanto falta para o prazo.',
    '✅ Aqui você vê quem entregou e quem falta (“2 de 3 entregaram”), baixa os arquivos, marca ✔ o que chegou por fora (em papel, por e-mail, na reunião), copia 📋 a cobrança pronta para o grupo dos coordenadores e 🖨 imprime a situação para a reunião. Com o ano do calendário preenchido, aparece quantos eventos cada pastoral já pôs no 📅 calendário daquele ano. 🔒 Fechar para de receber.',
    '🔴 Choque de sala: em ⛪ Pastorais e programação, escreva os espaços da paróquia (igreja, salão, salas, capelas). No portal eles viram a lista do campo Local. Dois eventos no mesmo local, no mesmo dia e com menos de 2 horas entre os começos (ou sem hora) aparecem com 🔴, no portal (ao pôr o evento e no calendário) e aqui (no 📅 Calendário e no ✅ Aprovar, que mostra o choque em vermelho e acompanha o “Ajustar e aprovar”). Mesmo dia em outro lugar continua só ⚠.',
    '🤝 Reuniões (portal 0.5.0): em 📆 Calendário pastoral › 🤝 Reuniões, marque a reunião do Conselho Pastoral com a pauta (ela entra no 📅 calendário para quem entra no portal, mas não vira aviso paroquial), 📋 copie o convite para o grupo, anote a presença de cada pastoral (veio, representante, faltou, justificou), a ata e os encaminhamentos (para todas, uma pastoral ou a coordenação da paróquia, com responsável e prazo). Com a ata 🌐 publicada, cada coordenação vê no portal, na aba 🤝 Reuniões, e marca ✔ feito; aqui aparece “✔ 3 de 5”. 🖨 Ata para imprimir e 📊 presença de cada pastoral no ano.',
    '🚶 Ano Jubilar: em ⛪ Pastorais e programação, ligue o Ano Jubilar com o nome e as datas. No portal, a pastoral marca o evento dela como 🚶 peregrinação; no 📅 Calendário aparece quantas pastorais já marcaram e quais não, com 📋 lembrete pronto para o grupo e o filtro “🚶 Só as peregrinações”.',
    '🚶 Romarias: no 📒 Agenda de marcações há o tipo “Romaria / peregrinação”, com quantos peregrinos, de onde vêm e se querem confissão ou Missa. Filtrando por romaria, aparece o total de grupos e peregrinos no período e no Ano Jubilar inteiro (também na folha impressa).',
    'Para usar: abra ⚙ Ajustes › 🌐 Portal e clique em ⬆ Atualizar o portal.',
  ] },
  { versao: '1.7.4', data: '2026-11-25', itens: [
    '📢 Avisos paroquiais automáticos: cada evento aprovado do 📆 Calendário pastoral entra sozinho nos avisos paroquiais, em todas as celebrações de todas as comunidades (e no MiguelAngelus, pela nuvem). Começa 3 semanas antes e sai no dia seguinte ao evento (no de vários dias, depois do último). ⏳ Provisórios e pedidos ainda não aprovados não entram. Se o evento mudar de data no portal, o aviso acompanha; se sair do calendário, o aviso sai.',
    '⚙ Em 📆 Calendário pastoral › ⛪ Pastorais e programação › 📢 Avisos paroquiais automáticos: ligar ou desligar, quantos dias ou semanas antes e quais pastorais viram aviso. Para um evento só, use o 📢/🔕 na linha dele no 📅 Calendário (ou o 🔕 na lista de avisos).',
    '🎉 Os eventos com cartaz não se repetem: se já existe um aviso feito à mão para o evento, não entra outro; se não existe, o aviso automático já sai com o slide do evento no telão.',
  ] },
  { versao: '1.7.3', data: '2026-11-25', itens: [
    '📥 Programação como proposta (portal 0.3.1): um arquivo de programação marcado como proposta (por exemplo, o planejamento do ano que uma pastoral mandou em planilha) entra ⏳ provisório e vai para a aba ✅ Aprovar, para você decidir um a um. Quem não entrou no portal só vê depois de aprovado. Se o portal ainda for o antigo, a Secretaria avisa e não manda nada.',
    '⛪ Ao trazer uma programação, a pastoral que já existe com o mesmo nome é usada (não aparece repetida na lista).',
  ] },
  { versao: '1.7.2', data: '2026-11-25', itens: [
    '✅ Aprovar o calendário pastoral (portal 0.3.0): o que as coordenações põem no portal fica ⏳ provisório. Só quem entra no portal vê, e o calendário aberto não mostra. Na aba ✅ Aprovar do 📆 Calendário pastoral você decide um a um, em letra grande, para fazer na reunião das pastorais. Para cada pedido aparece o que mais está marcado nesses dias, e há um motivo opcional para quando não aprovar (a pastoral vê o motivo).',
    '🔁 Num evento já aprovado, mudar o dia, a hora ou o local (ou tirar o evento) também vai para a aprovação; até lá, vale o que estava aprovado. Nome, pastoral e detalhes a coordenação muda sozinha, a qualquer hora.',
    '📥 O que a Secretaria põe (a programação trazida, o ＋ Novo evento do card e os 🎉 eventos com cartaz) já entra aprovado. Quem tem “muda tudo” no portal também não precisa de aprovação.',
    '✏ Ajustar e aprovar: na reunião, dá para acertar ali mesmo o dia, a hora, o local ou o nome e aprovar assim, sem recusar. O aviso de outras pastorais muda junto com a data. No portal, a pastoral vê o que ela pediu e como ficou.',
    '📝 Relatório do mês: cada pessoa escreve só o relatório das pastorais marcadas para ela, mesmo quem tem “muda tudo” (antes, o “muda tudo” abria o relatório de todas). A secretaria continua vendo todos no card.',
    'Para usar: abra ⚙ Ajustes › 🌐 Portal e clique em ⬆ Atualizar o portal.',
  ] },
  { versao: '1.7.1', data: '2026-11-25', itens: [
    '📆 Calendário pastoral (card novo na tela inicial; portal 0.2.0): no portal, cada coordenação põe os eventos da sua pastoral em qualquer dia, e todos veem tudo, num calendário do mês ou numa lista. Cada um muda e apaga só os eventos da própria pastoral; quem tem "muda tudo" muda qualquer evento, inclusive os da paróquia. Quando duas pastorais marcam o mesmo dia aparece um ⚠, mas pode.',
    '🎉 Os eventos com cartaz (Eventos com QR code) entram sozinhos no calendário pastoral, como da paróquia. Mudou ou apagou na Secretaria, muda ou some lá também; no portal ninguém mexe neles.',
    '📝 Relatório do mês: cada coordenação escreve no portal o resumo das atividades da sua pastoral no mês; a secretaria vê e imprime o relatório de atividades das pastorais (um mês ou vários).',
    '📲 No portal, ao tocar num evento aparecem os detalhes e os botões para pôr na agenda do celular (ou no Google Agenda).',
    '👀 Calendário aberto: quem recebe o link pode só ver o calendário, sem entrar e sem mudar nada (não aparecem os nomes de quem lançou). A escala nunca abre sem entrar.',
    '🙋 Cada coisa no seu lugar: quem pode mexer no calendário se aprova no card 📆 Calendário pastoral; quem pode mudar a escala, em 📋 Escalas → 🌐 Portal. No "Pedir acesso", a pessoa marca o que precisa.',
    '⚙ Ajustes → 🌐 Portal das pastorais e conta Google: a conta (a mesma da ☁ nuvem ou uma à parte, só para o portal e as agendas), criar e atualizar o portal. 📋 Copiar o link já vem com um recado pronto para o WhatsApp.',
    '📥 Trazer uma programação: a secretaria põe de uma vez o calendário do ano da paróquia (arquivo .json); o que já está lá não se repete.',
    '⛪ O brasão da paróquia e o logo da Pascom (opcional) aparecem grandes na entrada do portal.',
  ] },
  { versao: '1.7.0', data: '2026-11-24', itens: [
    '🌐 Portal das pastorais (ideia do Luciano, da Paróquia Coração Eucarístico de Jesus e Santa Marina; em teste): uma página na internet, na conta Google da paróquia, onde cada coordenação entra com nome e senha e escreve a escala da sua pastoral. A secretaria aprova quem pode entrar e o que chega do portal passa por uma prévia, para aplicar ou descartar.',
    '🧭 A Secretaria cria o portal sozinha: em 📋 Escalas → 🌐 Portal, clique em "🌐 Criar o portal da paróquia". Ela cria o projeto na conta Google da paróquia, põe o código, publica e abre o portal para você clicar em Permitir. Depois é só copiar o link e mandar para as coordenações.',
    '⬆ Atualizar o portal: quando sair uma versão nova do portal, o botão aparece na aba, e a Secretaria atualiza o código sem mudar o link.',
    '⛪ O portal tem a cara da Secretaria MiguelAngelus, com o nome e o brasão da paróquia no alto. Os dados ficam numa pasta do Drive da paróquia, que só o portal enxerga.',
  ] },
  { versao: '1.6.0', data: '2026-11-23', itens: [
    '📋 Escalas (pedido do Luciano, da Paróquia Coração Eucarístico de Jesus e Santa Marina): coordenação de liturgia, ministros, liturgia, músicos, projeção, coroinhas, acólitos… A escala do mês sai numa folha para imprimir, por igreja.',
    '👥 Equipes e agenda: cada equipe tem nome, função e membros, e se programa igual às celebrações recorrentes: em quais Missas da Agenda serve, toda semana ou só na 1ª, 2ª, 3ª, 4ª ou última semana do mês. Aparecem as próximas datas e o aviso quando duas equipes da mesma função caem na mesma Missa.',
    '✍ Na escala do mês, a equipe programada vem em cinza; escreva por cima para trocar só numa Missa (o nome de outra equipe ou de pessoas). Apagando, volta a programada; "—" = ninguém. Na folha sai o nome da equipe e os membros.',
    '🎲 Rodízio para coroinhas e acólitos: o programa só sugere, dividindo por igual entre quem faz aquela função, sem repetir a pessoa no mesmo dia. Tudo se muda à mão.',
    '🙋 Pessoas: nome, telefone (fica só na Secretaria), igreja, funções e "avulso" para quem pode cobrir qualquer Missa. Os avulsos saem no fim da folha.',
    '📎 Subir arquivo ou planilha: guarde a escala que a equipe já usa (PDF, imagem, planilha .xlsx ou .csv) junto do mês. De PDF e planilha, a Secretaria lê os nomes, procura cada Missa na Agenda (data, hora e igreja) e mostra uma prévia: você diz qual coluna é qual função e põe na escala.',
    '⬇ Planilha padrão: escolha as funções e baixe uma planilha do mês com todas as Missas da Agenda (data, dia, hora, igreja e as colunas de cada função: 6 por função, 10 para os músicos, o que não for usado fica em branco), com o brasão da paróquia no canto e os títulos em negrito. Mande para o coordenador da equipe preencher; quando voltar, é só subir e conferir.',
    '⚙ Funções: mude os nomes, a ordem, quantas vagas e se é equipe fixa ou rodízio; crie outras (acolhida, comentarista…).',
    '📱 Escalas no MiguelAngelus (Ajustes, vem desligado): ligado, a escala de cada Missa dos próximos 45 dias vai para a 💡 Dica dos celulares do MiguelAngelus 1.9.20 (a cola dos coroinhas). Vão só a função e os nomes.',
    '🔒 Os telefones, igrejas e observações das escalas ficam só entre os computadores da Secretaria (os nomes também, se a chave acima estiver desligada), e entram na procura de 🔒 Dados de uma pessoa (LGPD).',
  ] },
  { versao: '1.5.2', data: '2026-11-22', itens: [
    '🔍 Tamanho da tela (zoom do programa): agora vai de 50% a 200% e também funciona com Ctrl e a rodinha do mouse (além de Ctrl e +, Ctrl e −, Ctrl e 0). Encolha para os quadros caberem em telas pequenas. Fica em Ajustes → Aparência do app.',
    '☁ Procurar atualizações: quando o GitHub pede uma pausa nas consultas (acontece quando vários computadores da mesma rede procuram ao mesmo tempo), o aviso agora diz isso e a hora em que dá para tentar de novo, em vez de parecer falta de internet.',
  ] },
  { versao: '1.5.1', data: '2026-11-21', itens: [
    '🏷 A versão do programa aparece na barra de cima da janela ("Secretaria MiguelAngelus 1.5.1") e, pequena, ao lado do nome, como no MiguelAngelus e no Cast.',
  ] },
  { versao: '1.5.0', data: '2026-11-19', itens: [
    '🕯 Intenções no MiguelAngelus (telão): nova chave em Ajustes → 🕯 Intenções no MiguelAngelus. Vem DESLIGADA. Ligada, o operador do MiguelAngelus pode trazer as intenções de cada Missa para o roteiro e mostrar no telão: vão só o tipo e a intenção; o "a pedido de", o responsável, o telefone e a oferta ficam na Secretaria. Deixe desligada se muitas intenções chegam na hora, na entrada da igreja, e são lidas só do papel. A tela de Intenções de Missa mostra se a chave está ligada ou desligada e onde mudar.',
    '🔒 Dados de uma pessoa (LGPD), em Ajustes: procure pelo nome ou pelo telefone e aparecem todas as marcações e intenções onde a pessoa está. "🖨 Relatório para a pessoa" imprime ou salva em PDF tudo o que a secretaria guarda dela; "🗑 Apagar os marcados" apaga de vez, também nos outros computadores da secretaria (a intenção de 7º dia lançada pela marcação vai junto).',
    '📈 Histórico do andamento das campanhas: cada vez que o arrecadado muda, ou a campanha é pausada, encerrada ou reaberta, fica registrado com a data e a hora. O histórico aparece na própria campanha, com quanto entrou entre uma atualização e outra, e dá para imprimir. As campanhas que já existiam começam pelo andamento que tinham.',
  ] },
  { versao: '1.4.1', data: '2026-11-18', itens: [
    '💠 Para quem vai o Pix de cada campanha: embaixo do QR code aparece o recebedor que está dentro do próprio QR (nome, cidade e chave). Ao escolher o QR, o programa pergunta se é para ele mesmo e já preenche a chave, se o campo estiver vazio. Se a chave escrita for diferente da chave do QR, aparece um alerta. Tudo é lido no próprio computador, sem internet.',
  ] },
  { versao: '1.4.0', data: '2026-11-18', itens: [
    '📢 Tipo do aviso: 📢 Aviso, 🎉 Evento ou 💝 Campanha. No de evento ou de campanha, escolha qual dos já cadastrados, ou "Não tem cadastrado", e aí fica só o texto. A folha impressa traz todos os textos nesta ordem: avisos comuns, avisos de evento e avisos de campanha (em cada grupo, primeiro os sem cadastro). No telão do MiguelAngelus, no lugar de cada aviso ligado entra o slide do evento ou da campanha, na mesma ordem em que o leitor lê. As imagens para o Holyrics seguem a mesma sequência.',
  ] },
  { versao: '1.3.0', data: '2026-11-18', itens: [
    '💝 Campanhas de arrecadação (reforma, festa, obra social…): título, descrição, a arte feita no Canva, o QR code do Pix da campanha e a chave, a meta e quanto já foi arrecadado (ou só o percentual). Você escolhe se os valores aparecem no telão ou só o percentual. Botões ⏸ Pausar, ■ Encerrar e ▶ Reabrir; encerrada sai do telão, ou vira um slide "Muito obrigado!" com o resultado, se marcar "🙏 Agradecimento no telão". Vai pela nuvem para o MiguelAngelus, que mostra no item 💝 Campanhas do roteiro; só a Secretaria atualiza o andamento.',
    '🎨 Mostrador da meta de cada campanha: barra, termômetro, círculo, tijolos (cada tijolo = 10%) ou coração enchendo. O slide da campanha tem fundo vinho e faixa dourada "💝 CAMPANHA", com "💠 DOE PELO PIX" no QR; o do evento ganhou a faixa azul "🎉 EVENTO" e "📅 SALVE NA AGENDA" no QR, para ninguém confundir os dois.',
    '🔒 O QR code e a chave Pix de cada campanha ficam protegidos por uma senha de 4 números da própria campanha (criada ao salvar): ninguém troca o Pix da campanha por outro sem a senha. Atualizar o andamento não pede senha.',
  ] },
  { versao: '1.2.0', data: '2026-11-17', itens: [
    '🙏 Eventos de vários dias no mesmo horário (novena, tríduo, semana missionária): marque "Todos os dias, no mesmo horário" e o QR vira um compromisso por dia na agenda do celular (ex.: novena de 15 a 23/12, 19h30 às 21h → 9 compromissos), em vez de um bloco só. Uma dica no formulário explica como preencher cada caso.',
    '📆 (Em teste) Agenda da secretaria: liga a agenda compartilhada do Google da secretaria, numa conta própria, em Ajustes → 📆 Agenda da secretaria. Ver é livre; para criar, mudar ou apagar, a pessoa entra com nome e senha. Quem não liga não vê nada diferente.',
  ] },
  { versao: '1.1.0', data: '2026-11-14', itens: [
    '☰ Menu no alto da janela: Ajustes (nuvem, pasta do Holyrics, paróquia e comunidades, aparência) e Ajuda (Como usar com F1, vídeos, site, e-mail de contato, novidades, atualização, Sobre).',
    '📒 Marcações por igreja: batizados, casamentos, 15 anos, 7º dia, crismas, 1ª comunhão, bênçãos. Visão por dia, semana e mês, filtros, busca, aviso de choque de horário e impressão. O 7º dia escolhe a Missa e já cria a intenção.',
    '🕯 Intenções de Missa: por celebração, agrupadas por tipo. "A pedido de" é lido na Missa; o "Responsável" (quem pediu e fez a oferta) fica só na secretaria. Folha para ler no ambão (sem valores) e relatório de ofertas por período e igreja.',
    '🎉 Eventos com QR code: título, data, local, descrição e cartaz (modelo 1080 × 1350 px). Imagem Full HD para o Holyrics e cartaz A4 para o mural, com o QR que põe o evento na agenda do celular. Os eventos aparecem também no MiguelAngelus.',
    '☁ Duas ou mais secretarias na mesma nuvem: marcações, intenções e eventos vão e voltam sozinhos. Se outro computador mudou ou apagou o mesmo item, o programa pergunta antes de salvar.',
    '📅 Campos de data com o calendário que abre ao clicar.',
  ] },
  { versao: '1.0.0', data: '2026-11-13', itens: [
    '🎉 Primeira versão da Secretaria MiguelAngelus: a Agenda da paróquia (comunidades, celebrações recorrentes e do dia) e os Avisos paroquiais, sincronizados pela nuvem com o MiguelAngelus.',
    '📢 Avisos com data de início e de fim, para uma, várias ou todas as comunidades.',
    '🖨 Avisos de uma celebração: folha A4 para ler no ambão (ou PDF) e imagens Full HD para o Holyrics, gravadas na pasta de imagens dele.',
  ] },
];

function renderSecretariaSemana() {
  const el = $('#secSemana');
  if (!el) return;
  const hoje = new Date(), dias = [];
  for (let k = 0; k < 7; k++) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + k), iso = isoData(d);
    const ocs = ocorrencias(d);
    // (1.1) marcações do dia (só deste computador) e intenções de cada Missa
    const marcs = typeof Marc !== 'undefined' ? Marc.lista.filter(m => m.data === iso && m.situacao !== 'cancelada' && m.tipo !== '7dia') : [];
    if (!ocs.length && !marcs.length) continue;
    dias.push(`<div class="sec-dia"><div class="sec-dia-tit">${k === 0 ? 'Hoje' : k === 1 ? 'Amanhã' : DIAS[d.getDay()]}, ${dataCurta(d)}
        ${marcs.length ? `<span class="sec-marcs" data-sec-marc="${iso}" title="${esc(marcs.map(m => `${m.hora} ${tipoMarc(m.tipo)[1]}: ${m.nomes.split('\n')[0]}`).join('\n'))}">📒 ${marcs.length} marcaç${marcs.length > 1 ? 'ões' : 'ão'}</span>` : ''}</div>
      ${ocs.map(o => {
        const loc = localDe(o.localId), n = o.cancelada ? 0 : avisosVigentes(iso, o.localId).length;
        const ni = !o.cancelada && typeof Int !== 'undefined' && ehMissa(o.tipo) ? intencoesDe(iso, o).length : 0;
        return `<div class="sec-ev ${o.cancelada ? 'cancelada' : ''}" data-iso="${iso}" data-chave="${esc(o.chave)}" title="${o.cancelada ? 'Cancelada neste dia' : 'Ver os avisos desta celebração'}">
          <span class="sec-hora">${esc(o.hora)}</span>${loc ? `<span class="card-ponto" style="background:${loc.cor}"></span>` : ''}
          <span class="sec-txt">${esc(o.texto)}${o.cancelada ? ' <i>(cancelada)</i>' : ''}</span>
          ${ni ? `<span class="sec-int" data-sec-int title="Ver as intenções desta Missa">🕯 ${ni}</span>` : ''}
          ${o.cancelada ? '' : `<span class="sec-av">${n ? `📢 ${n} aviso${n > 1 ? 's' : ''}` : 'sem avisos'}</span>`}</div>`;
      }).join('')}</div>`);
  }
  el.innerHTML = dias.length ? dias.join('')
    : `<p class="sutil">Nenhuma celebração nos próximos 7 dias. ${Agenda.dados.locais.length ? 'Cadastre as celebrações em ⛪ Celebrações recorrentes.' : 'Comece pela 🏛 Paróquia e comunidades.'}</p>`;
}

function renderSecretariaNuvem() {
  const el = $('#secNuvem');
  if (!el) return;
  const ligada = ligadaSync();
  const quando = Sync.ultimo ? new Date(Sync.ultimo).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
  el.className = 'sec-nuvem ' + (!ligada ? 'desligada' : Sync.erro ? 'erro' : 'ok');
  el.innerHTML = !ligada
    ? '☁ <b>Nuvem desligada.</b> Conecte ao Google Drive da paróquia (o mesmo do MiguelAngelus) em <button type="button" data-sec="nuvem">☁ Nuvem da paróquia</button> — senão o que for feito aqui não chega ao MiguelAngelus.'
    : Sync.ocupado ? '☁ Sincronizando…'
    : Sync.erro ? `☁ Não sincronizou: ${esc(Sync.erro)} <button type="button" data-sec-sync>Tentar de novo</button>`
    : `☁ Sincronizado com o MiguelAngelus${quando ? ` às ${quando}` : ''}${Sync.sujo ? ' · <b>há mudanças para enviar</b>' : ''} <button type="button" data-sec-sync>Sincronizar agora</button>`;
}

function renderSecretaria() { renderSecretariaNuvem(); renderSecretariaSemana(); }

// Mexeu na Agenda ou nos Avisos: envia logo (a secretaria quer ver no MiguelAngelus sem esperar)
async function enviarSecretaria() {
  renderSecretaria();
  if (!ligadaSync() || Sync.ocupado) return;
  await sincronizarAgora({ silencioso: true });
  renderSecretaria();
}

function abrirSecretaria(qual) {
  if (typeof podeCartao === 'function' && !podeCartao(qual)) return semAcesso();   // (1.9.1) acessos.js
  switch (qual) {
    case 'calendario': case 'celebracoes': case 'paroquia': return abrirAgenda(qual);
    case 'avisos': return abrirAvisosPar();
    case 'avisosCel': return abrirAvisosCelebracao();
    case 'nuvem': return abrirAjustes('sync');
    case 'marcacoes': return abrirMarcacoes();
    case 'intencoes': return abrirIntencoes();
    case 'eventos': return abrirEventos();
    case 'campanhas': return abrirCampanhas();     // (1.9.6) campanhas.js
    case 'agendaG': return abrirAgendaG();
    case 'escala': return abrirEscala();           // (1.6.0) escala.js
    case 'calPastoral': return abrirCalPastoral(); // (1.7.1) portal.js
  }
}

function iniciarSecretaria() {
  // marca, abertura e Sobre com o nome e o ícone da Secretaria
  $('.marca').innerHTML = '<img src="img/secretaria.svg" alt="" class="logo-mini"> <span class="dourado">Miguel</span>Angelus <span class="marca-sec">Secretaria</span>';
  $('.marca').title = 'Sobre a Secretaria MiguelAngelus';
  // (1.5.1) versão na barra da janela e ao lado do nome, como no MiguelAngelus e no Cast
  document.title = `Secretaria MiguelAngelus ${VERSAO_SECRETARIA}`;
  $('.marca').insertAdjacentHTML('beforeend', ` <span class="marca-versao">versão ${esc(VERSAO_SECRETARIA)}</span>`);
  // Sobre: o cartão da Secretaria no lugar do logotipo do MiguelAngelus; créditos, brasão e redes continuam os mesmos
  const logo = $('#dlgSobre .logo-boas-vindas');
  if (logo) logo.outerHTML = `<div class="sobre-sec"><img src="img/secretaria.svg" alt="">
      <div><div class="sobre-sec-nome"><span class="dourado">Miguel</span>Angelus <span class="marca-sec">Secretaria</span></div>
      <div class="sobre-sec-sub">Agenda e avisos da paróquia</div></div></div>`;
  const intro = $('#dlgSobre .sobre > p');
  if (intro) intro.innerHTML = 'Programa da família <b>MiguelAngelus</b> para a <b>secretaria paroquial</b>: cadastra a agenda da paróquia ' +
    '(celebrações das comunidades) e os avisos paroquiais, que chegam pela nuvem aos roteiros e ao telão do MiguelAngelus. ' +
    'Também imprime os avisos de cada celebração e gera as imagens para o Holyrics.';
  const versao = `Secretaria MiguelAngelus ${VERSAO_SECRETARIA}`;
  $('#versaoApp').textContent = versao + ' · ' + (NO_APP ? 'aplicativo para Windows' : 'no navegador');
  document.querySelectorAll('[data-versao]').forEach(e => e.textContent = 'Versão ' + VERSAO_SECRETARIA);
  $('#secretaria').hidden = false;
  iniciarCadastrosSecretaria();     // secretariacadastros.js: menu Ajustes/Ajuda, marcações e intenções
  iniciarAcessos();                 // (1.9.1) acessos.js: quem entrou e o que pode usar
  const explica = $('[data-ajpainel="sync"] > p.sutil.pequeno');
  if (explica) explica.innerHTML = 'Use a <b>mesma</b> nuvem do MiguelAngelus (a conta do Google Drive da paróquia, ou a mesma pasta compartilhada). ' +
    'Ao abrir, a Secretaria pega o que há de mais novo; o que mudar aqui vai logo para a nuvem. A Agenda, os Avisos e os Eventos vão e vêm com o MiguelAngelus. ' +
    '🔒 As marcações e as intenções (com nomes, telefones e ofertas) ficam só entre os computadores da Secretaria. Roteiros, cantos e o resto continuam só no MiguelAngelus.';

  $('#secretaria').addEventListener('click', e => {
    const b = e.target.closest('[data-sec]');
    if (b) return abrirSecretaria(b.dataset.sec);
    if (e.target.closest('[data-sec-sync]')) return enviarSecretaria();
    const mc = e.target.closest('[data-sec-marc]');
    if (mc && !podeCartao('marcacoes')) return semAcesso();
    if (e.target.closest('.sec-ev [data-sec-int]') && !podeCartao('intencoes')) return semAcesso();
    if (e.target.closest('.sec-ev') && !e.target.closest('[data-sec-int]') && !podeCartao('avisos')) return semAcesso();
    if (mc) { Marc.visao = 'dia'; Marc.ref = deIso(mc.dataset.secMarc); return abrirMarcacoes(); }
    const ei = e.target.closest('.sec-ev [data-sec-int]');
    if (ei) { const p = ei.closest('.sec-ev'); return abrirIntencoes(p.dataset.iso, p.dataset.chave); }
    const ev = e.target.closest('.sec-ev:not(.cancelada)');
    if (ev) {
      abrirAvisosCelebracao();
      $('#apcData').value = ev.dataset.iso;
      renderAvisosCelebracao();
      const i = AvCel.ocs.findIndex(o => o.chave === ev.dataset.chave);
      if (i >= 0) { $('#apcCel').value = String(i); renderListaCelebracao(); }
    }
  });
  // ao fechar a Agenda, os Avisos ou os Ajustes: atualiza a tela e manda para a nuvem
  for (const id of ['dlgAgenda', 'dlgAvisosPar', 'dlgEvento']) $('#' + id).addEventListener('close', () => setTimeout(enviarSecretaria, 300));
  $('#dlgAjustes').addEventListener('close', renderSecretaria);
  // atalhos da tela de projeção (setas, B, M, A…) não valem aqui
  document.addEventListener('keydown', e => {
    if (e.key === 'F11' || e.ctrlKey || e.target.closest?.('input, textarea, select, [contenteditable="true"], dialog')) return;
    e.stopImmediatePropagation();
  }, true);
  setInterval(() => { if (Sync.sujo && !Sync.ocupado && ligadaSync()) enviarSecretaria(); }, 30000);
  setInterval(renderSecretaria, 15000);   // o que chegou da nuvem aparece na semana sem precisar clicar
  // novidades da Secretaria (as do MiguelAngelus não aparecem aqui)
  try {
    const vista = localStorage.getItem('secretaria.novidades');
    if (vista !== VERSAO_SECRETARIA) {
      localStorage.setItem('secretaria.novidades', VERSAO_SECRETARIA);
      if (vista) setTimeout(() => { $('#novCorpo').innerHTML = htmlVersoes(NOVIDADES_SECRETARIA, VERSAO_SECRETARIA); abrirDialogo('dlgNovidades'); }, 1200);
    }
  } catch (_) {}
  renderSecretaria();
  Promise.resolve(AvPar.pronto).then(renderSecretaria, renderSecretaria);   // conta de novo quando os avisos acabarem de carregar
  // sem nada cadastrado e sem nuvem: começa pela nuvem (a Agenda da paróquia já está lá, feita no MiguelAngelus)
  if (!ligadaSync() && !Agenda.dados.locais.length) setTimeout(() => { if (podeAcesso('ajustes')) abrirAjustes('sync'); }, 1400);
}
