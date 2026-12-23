'use strict';
/*
 * Terço e Ângelus.
 * - Ângelus (item 'angelus'): a oração "Ângelus" das Orações; no Tempo Pascal (da Páscoa a Pentecostes), a "Regina Caeli".
 * - Terço (itens 'terco'): Abertura, 1º a 5º Mistério e Encerramento, um item para cada parte (o operador clica no mistério).
 *   Os mistérios do dia vêm sozinhos pelo dia da semana do roteiro (domingos do Advento: Gozosos; da Quaresma: Dolorosos)
 *   e dá para trocar. Em cada Ave-Maria, o telão mostra a dezena de contas com a conta da vez acesa.
 *   Opcional: trecho da Bíblia em cada mistério (da Bíblia do programa), oração depois do Glória (Jaculatória de Fátima ou
 *   outra cadastrada em Orações) e a Ladainha de Nossa Senhora no encerramento.
 * Os textos vêm das Orações (quem editar lá muda aqui também); se a oração tiver sido apagada, usa o texto tradicional.
 * Usa S, Oracoes, Biblia, Liturgia, dividir, versosEmSlides, quandoDoItem, deIso, uid, esc… (em tempo de execução).
 */

const MISTERIOS = {
  gozosos: { nome: 'Gozosos', um: 'Gozoso', lista: [
    ['A Anunciação do Anjo a Maria', 'Lc 1,26-38'],
    ['A Visitação de Maria a sua prima Isabel', 'Lc 1,39-45'],
    ['O Nascimento de Jesus em Belém', 'Lc 2,1-7'],
    ['A Apresentação do Menino Jesus no Templo', 'Lc 2,22-32'],
    ['A Perda e o Encontro do Menino Jesus no Templo', 'Lc 2,41-52'],
  ] },
  luminosos: { nome: 'Luminosos', um: 'Luminoso', lista: [
    ['O Batismo de Jesus no Jordão', 'Mt 3,13-17'],
    ['A Autorrevelação de Jesus nas Bodas de Caná', 'Jo 2,1-11'],
    ['O Anúncio do Reino de Deus e o convite à conversão', 'Mc 1,14-15'],
    ['A Transfiguração de Jesus', 'Lc 9,28-36'],
    ['A Instituição da Eucaristia', 'Lc 22,14-20'],
  ] },
  dolorosos: { nome: 'Dolorosos', um: 'Doloroso', lista: [
    ['A Agonia de Jesus no Horto das Oliveiras', 'Lc 22,39-46'],
    ['A Flagelação de Jesus', 'Jo 19,1'],
    ['A Coroação de Espinhos', 'Mt 27,27-31'],
    ['Jesus carrega a Cruz até o Calvário', 'Lc 23,26-32'],
    ['A Crucifixão e Morte de Jesus', 'Lc 23,33-46'],
  ] },
  gloriosos: { nome: 'Gloriosos', um: 'Glorioso', lista: [
    ['A Ressurreição de Jesus', 'Mc 16,1-7'],
    ['A Ascensão de Jesus ao Céu', 'At 1,6-11'],
    ['A Vinda do Espírito Santo sobre Maria e os Apóstolos', 'At 2,1-4'],
    ['A Assunção de Maria ao Céu', 'Lc 1,46-50'],
    ['A Coroação de Maria, Rainha do Céu e da Terra', 'Ap 12,1'],
  ] },
};
const DIAS_MISTERIOS = ['gloriosos', 'gozosos', 'dolorosos', 'gloriosos', 'luminosos', 'dolorosos', 'gozosos'];   // domingo a sábado

// Orações tradicionais acrescentadas na 1.6.3 (cadastradas uma vez em Orações; podem ser editadas)
const ORACOES_TERCO = [
  { titulo: 'Pai-Nosso', categoria: 'Outras', texto:
    'Pai nosso que estais nos céus,\nsantificado seja o vosso nome;\nvenha a nós o vosso Reino;\nseja feita a vossa vontade,\nassim na terra como no céu.\n\n' +
    'O pão nosso de cada dia nos dai hoje;\nperdoai-nos as nossas ofensas,\nassim como nós perdoamos\na quem nos tem ofendido;\n' +
    'e não nos deixeis cair em tentação,\nmas livrai-nos do mal.\nAmém.' },
  { titulo: 'Jaculatória de Fátima', categoria: 'Marianas', texto:
    'Ó meu Jesus, perdoai-nos,\nlivrai-nos do fogo do inferno,\nlevai as almas todas para o céu\ne socorrei principalmente as que mais precisarem.' },
  { titulo: 'Ângelus', categoria: 'Marianas', texto:
    'O Anjo do Senhor anunciou a Maria.\n— E ela concebeu do Espírito Santo.\n\n' +
    'Ave Maria, cheia de graça, o Senhor é convosco;\nbendita sois vós entre as mulheres,\ne bendito é o fruto do vosso ventre, Jesus.\n' +
    '— Santa Maria, Mãe de Deus, rogai por nós, pecadores,\nagora e na hora de nossa morte. Amém.\n\n' +
    'Eis aqui a serva do Senhor.\n— Faça-se em mim segundo a vossa palavra.\n\n' +
    'Ave Maria, cheia de graça, o Senhor é convosco;\nbendita sois vós entre as mulheres,\ne bendito é o fruto do vosso ventre, Jesus.\n' +
    '— Santa Maria, Mãe de Deus, rogai por nós, pecadores,\nagora e na hora de nossa morte. Amém.\n\n' +
    'E o Verbo se fez carne.\n— E habitou entre nós.\n\n' +
    'Ave Maria, cheia de graça, o Senhor é convosco;\nbendita sois vós entre as mulheres,\ne bendito é o fruto do vosso ventre, Jesus.\n' +
    '— Santa Maria, Mãe de Deus, rogai por nós, pecadores,\nagora e na hora de nossa morte. Amém.\n\n' +
    'Rogai por nós, santa Mãe de Deus.\n— Para que sejamos dignos das promessas de Cristo.\n\n' +
    'Oremos: Infundi, Senhor, como vos pedimos, a vossa graça em nossas almas,\npara que nós, que pela anunciação do Anjo\n' +
    'viemos ao conhecimento da encarnação de Jesus Cristo, vosso Filho,\npor sua paixão e morte sejamos conduzidos à glória da ressurreição.\n' +
    'Pelo mesmo Cristo, Senhor nosso.\n— Amém.' },
  { titulo: 'Regina Caeli (Rainha do Céu)', categoria: 'Marianas', texto:
    'Rainha do céu, alegrai-vos, aleluia!\n— Porque aquele que merecestes trazer em vosso seio, aleluia!\n\n' +
    'Ressuscitou como disse, aleluia!\n— Rogai a Deus por nós, aleluia!\n\n' +
    'Exultai e alegrai-vos, ó Virgem Maria, aleluia!\n— Porque o Senhor ressuscitou verdadeiramente, aleluia!\n\n' +
    'Oremos: Ó Deus, que vos dignastes alegrar o mundo\ncom a ressurreição do vosso Filho, nosso Senhor Jesus Cristo,\n' +
    'concedei-nos, vos suplicamos, que, por sua Mãe, a Virgem Maria,\nalcancemos as alegrias da vida eterna.\nPelo mesmo Cristo, Senhor nosso.\n— Amém.' },
  { titulo: 'Ladainha de Nossa Senhora', categoria: 'Ladainhas', texto: (() => {
    const pares = ['Senhor, tende piedade de nós.', 'Jesus Cristo, tende piedade de nós.', 'Senhor, tende piedade de nós.',
      'Jesus Cristo, ouvi-nos.', 'Jesus Cristo, atendei-nos.'];
    const blocos = [pares.slice(0, 3).map(p => `${p}\n— ${p}`).join('\n'), pares.slice(3).map(p => `${p}\n— ${p}`).join('\n')];
    blocos.push(['Deus Pai do céu,', 'Deus Filho, Redentor do mundo,', 'Deus Espírito Santo,', 'Santíssima Trindade, que sois um só Deus,']
      .join('\n') + '\n— tende piedade de nós.');
    const invoc = ['Santa Maria', 'Santa Mãe de Deus', 'Santa Virgem das virgens', 'Mãe de Cristo', 'Mãe da Igreja', 'Mãe da misericórdia',
      'Mãe da divina graça', 'Mãe da esperança', 'Mãe puríssima', 'Mãe castíssima', 'Mãe sempre virgem', 'Mãe imaculada', 'Mãe amável',
      'Mãe admirável', 'Mãe do bom conselho', 'Mãe do Criador', 'Mãe do Salvador', 'Virgem prudentíssima', 'Virgem venerável',
      'Virgem louvável', 'Virgem poderosa', 'Virgem clemente', 'Virgem fiel', 'Espelho de justiça', 'Sede da sabedoria',
      'Causa da nossa alegria', 'Vaso espiritual', 'Vaso honorífico', 'Vaso insigne de devoção', 'Rosa mística', 'Torre de Davi',
      'Torre de marfim', 'Casa de ouro', 'Arca da aliança', 'Porta do céu', 'Estrela da manhã', 'Saúde dos enfermos',
      'Refúgio dos pecadores', 'Conforto dos migrantes', 'Consoladora dos aflitos', 'Auxílio dos cristãos', 'Rainha dos anjos',
      'Rainha dos patriarcas', 'Rainha dos profetas', 'Rainha dos apóstolos', 'Rainha dos mártires', 'Rainha dos confessores',
      'Rainha das virgens', 'Rainha de todos os santos', 'Rainha concebida sem pecado original', 'Rainha elevada ao céu',
      'Rainha do santíssimo rosário', 'Rainha da família', 'Rainha da paz'];
    for (let i = 0; i < invoc.length; i += 5) blocos.push(invoc.slice(i, i + 5).map(x => x + ',').join('\n') + '\n— rogai por nós.');
    blocos.push('Cordeiro de Deus, que tirais os pecados do mundo,\n— perdoai-nos, Senhor.',
      'Cordeiro de Deus, que tirais os pecados do mundo,\n— ouvi-nos, Senhor.',
      'Cordeiro de Deus, que tirais os pecados do mundo,\n— tende piedade de nós.',
      'Rogai por nós, santa Mãe de Deus.\n— Para que sejamos dignos das promessas de Cristo.',
      'Oremos: Senhor Deus, nós vos suplicamos\nque concedais aos vossos servos perpétua saúde de alma e de corpo;\n' +
      'e que, pela gloriosa intercessão da bem-aventurada sempre Virgem Maria,\nsejamos livres da presente tristeza\n' +
      'e gozemos da eterna alegria.\nPor Cristo, nosso Senhor.\n— Amém.');
    return blocos.join('\n\n');
  })() },
  // Adoração ao Santíssimo
  { titulo: 'Graças e louvores', categoria: 'Eucaristia', texto:
    'Graças e louvores se deem a todo momento\n— ao Santíssimo e diviníssimo Sacramento.' },
  { titulo: 'Oração do Anjo de Fátima (Meu Deus, eu creio)', categoria: 'Eucaristia', texto:
    'Meu Deus, eu creio, adoro, espero e amo-vos.\nPeço-vos perdão para os que não creem,\nnão adoram, não esperam e não vos amam.\n\n' +
    'Santíssima Trindade, Pai, Filho e Espírito Santo,\nadoro-vos profundamente\ne ofereço-vos o preciosíssimo Corpo, Sangue, Alma e Divindade\n' +
    'de Jesus Cristo, presente em todos os sacrários da terra,\nem reparação dos ultrajes, sacrilégios e indiferenças\ncom que ele mesmo é ofendido.\n\n' +
    'E pelos méritos infinitos do seu Sacratíssimo Coração\ne do Coração Imaculado de Maria,\npeço-vos a conversão dos pobres pecadores.' },
  { titulo: 'Oração diante do Santíssimo (Do céu lhes destes o pão)', categoria: 'Eucaristia', texto:
    'Do céu lhes destes o pão.\n— Que contém todo o sabor.\n\n' +
    'Oremos: Senhor Jesus Cristo,\nque neste admirável sacramento\nnos deixastes o memorial da vossa paixão,\n' +
    'concedei-nos venerar com tão grande amor\nos sagrados mistérios do vosso Corpo e do vosso Sangue,\n' +
    'que sintamos sempre em nós os frutos da vossa redenção.\nVós que viveis e reinais para sempre.\n— Amém.' },
  { titulo: 'Louvores Divinos (Bendito seja Deus)', categoria: 'Eucaristia', texto:
    'Bendito seja Deus.\nBendito seja o seu santo nome.\nBendito seja Jesus Cristo, verdadeiro Deus e verdadeiro homem.\nBendito seja o nome de Jesus.\n\n' +
    'Bendito seja o seu sacratíssimo Coração.\nBendito seja o seu preciosíssimo Sangue.\nBendito seja Jesus no Santíssimo Sacramento do altar.\nBendito seja o Espírito Santo Paráclito.\n\n' +
    'Bendita seja a grande Mãe de Deus, Maria Santíssima.\nBendita seja a sua santa e imaculada Conceição.\nBendita seja a sua gloriosa Assunção.\n\n' +
    'Bendito seja o nome de Maria, Virgem e Mãe.\nBendito seja São José, seu castíssimo esposo.\nBendito seja Deus nos seus anjos e nos seus santos.' },
];

// Sequências (1.6.6): cantadas/rezadas antes da Aclamação ao Evangelho. Texto do Lecionário — confira com o da paróquia
// (são orações comuns: dá para corrigir em Orações → Sequências).
const ORACOES_SEQUENCIAS = [
  { titulo: 'Sequência Pascal (Cantai, cristãos)', categoria: 'Sequências', texto: [
    'Cantai, cristãos, afinal:\n“Salve, ó vítima pascal!”\nCordeiro inocente, o Cristo\nabriu-nos do Pai o aprisco.',
    'Por toda ovelha imolado,\ndo mundo lava o pecado.\nDuelam forte e mais forte:\né a vida que enfrenta a morte.',
    'O rei da vida, cativo,\né morto, mas reina vivo!\nResponde, pois, ó Maria:\nno teu caminho o que havia?',
    '“Vi Cristo ressuscitado,\no túmulo abandonado,\nos anjos da cor do sol,\ndobrado ao chão o lençol…',
    'O Cristo, que leva aos céus,\ncaminha à frente dos seus!”\nRessuscitou de verdade.\nÓ Rei, ó Cristo, piedade!',
  ].map((e, i) => `<b><vermelho>${i + 1}.</vermelho></b> ${e}`).join('\n\n') },       // nº da estrofe em vermelho e negrito
  { titulo: 'Sequência de Pentecostes (Espírito de Deus)', categoria: 'Sequências', texto: [
    'Espírito de Deus,\nenviai dos céus\num raio de luz!', 'Vinde, Pai dos pobres,\ndai aos corações\nvossos sete dons.',
    'Consolo que acalma,\nhóspede da alma,\ndoce alívio, vinde!', 'No labor descanso,\nna aflição remanso,\nno calor aragem.',
    'Enchei, luz bendita,\nchama que crepita,\no íntimo de nós!', 'Sem a luz que acode,\nnada o homem pode,\nnenhum bem há nele.',
    'Ao sujo lavai,\nao seco regai,\ncurai o doente.', 'Dobrai o que é duro,\nguiai no escuro,\no frio aquecei.',
    'Dai à vossa Igreja,\nque espera e deseja,\nvossos sete dons.', 'Dai em prêmio ao forte\numa santa morte,\nalegria eterna. Amém.',
  ].map((e, i) => `<b><vermelho>${i + 1}.</vermelho></b> ${e}`).join('\n\n') },       // nº da estrofe em vermelho e negrito
  // Corpus Christi (Lauda Sion): versão completa oficial para o Brasil (texto enviado pela paróquia, 12/10/2026).
  // A forma breve começa na estrofe "Eis o pão que os anjos comem" (21ª): para usá-la, apague as anteriores numa cópia.
  { titulo: 'Sequência de Corpus Christi (Terra, exulta de alegria)', categoria: 'Sequências', texto: [
    'Terra, exulta de alegria,\nlouva teu pastor e guia\ncom teus hinos, tua voz!',
    'Tanto possas, tanto ouses,\nem louvá-lo não repouses:\nsempre excede o teu louvor!',
    'Hoje a Igreja te convida:\nao pão vivo que dá vida\nvem com ela celebrar!',
    'Este pão que o mundo creia!\npor Jesus, na santa ceia,\nfoi entregue aos que escolheu.',
    'Nosso júbilo cantemos,\nnosso amor manifestemos,\npois transborda o coração!',
    'Quão solene a festa, o dia,\nque da Santa Eucaristia\nnos recorda a instituição!',
    'Novo Rei e nova mesa,\nnova Páscoa e realeza,\nfoi-se a Páscoa dos judeus.',
    'Era sombra o antigo povo,\no que é velho cede ao novo:\nfoge a noite, chega a luz.',
    'O que o Cristo fez na ceia,\nmanda à Igreja que o rodeia\nrepeti-lo até voltar.',
    'Seu preceito conhecemos:\npão e vinho consagremos\npara nossa salvação.',
    'Faz-se carne o pão de trigo,\nfaz-se sangue o vinho amigo:\ndeve-o crer todo cristão.',
    'Se não vês nem compreendes,\ngosto e vista tu transcendes,\nelevado pela fé.',
    'Pão e vinho, eis o que vemos;\nmas ao Cristo é que nós temos\nem tão ínfimos sinais...',
    'Alimento verdadeiro,\npermanece o Cristo inteiro\nquer no vinho, quer no pão.',
    'É por todos recebido,\nnão em parte ou dividido,\npois inteiro é que se dá!',
    'Um ou mil comungam dele,\ntanto este quanto aquele:\nmultiplica-se o Senhor.',
    'Dá-se ao bom como ao perverso,\nmas o efeito é bem diverso:\nvida e morte traz em si...',
    'Pensa bem: igual comida,\nse ao que é bom enche de vida,\ntraz a morte para o mau.',
    'Eis a hóstia dividida...\nQuem hesita, quem duvida?\nComo é toda o autor da vida,\na partícula também.',
    'Jesus não é atingido:\no sinal que é partido;\nmas não é diminuído,\nnem se muda o que contém.',
    'Eis o pão que os anjos comem\ntransformado em pão do homem;\nsó os filhos o consomem:\nnão será lançado aos cães!',
    'Em sinais prefigurado,\npor Abraão foi imolado,\nno cordeiro aos pais foi dado,\nno deserto foi maná...',
    'Bom Pastor, pão de verdade,\npiedade, ó Jesus, piedade,\nconservai-nos na unidade,\nextingui nossa orfandade,\ntransportai-nos para o Pai!',
    'Aos mortais dando comida,\ndais também o pão da vida;\nque a família assim nutrida\nseja um dia reunida\naos convivas lá do céu!',
  ].map((e, i) => `<b><vermelho>${i + 1}.</vermelho></b> ${e}`).join('\n\n') },       // nº da estrofe em vermelho e negrito
];

// Ladainhas (1.6.6), categoria "Ladainhas". Início e fim comuns; as invocações vão de 5 em 5 por tela, com a resposta.
// Confira com o livro da paróquia (dá para corrigir em Orações → Ladainhas; na de Todos os Santos, acrescente os padroeiros).
const INICIO_LADAINHA = ['Senhor, tende piedade de nós.\n— Senhor, tende piedade de nós.\nJesus Cristo, tende piedade de nós.\n— Jesus Cristo, tende piedade de nós.\n' +
  'Senhor, tende piedade de nós.\n— Senhor, tende piedade de nós.',
  'Jesus Cristo, ouvi-nos.\n— Jesus Cristo, ouvi-nos.\nJesus Cristo, atendei-nos.\n— Jesus Cristo, atendei-nos.',
  'Deus Pai do céu,\nDeus Filho, Redentor do mundo,\nDeus Espírito Santo,\nSantíssima Trindade, que sois um só Deus,\n— tende piedade de nós.'];
const CORDEIRO_LADAINHA = ['Cordeiro de Deus, que tirais os pecados do mundo,\n— perdoai-nos, Senhor.',
  'Cordeiro de Deus, que tirais os pecados do mundo,\n— ouvi-nos, Senhor.',
  'Cordeiro de Deus, que tirais os pecados do mundo,\n— tende piedade de nós.'];
const deCinco = (lista, resp) => { const b = []; for (let i = 0; i < lista.length; i += 5) b.push(lista.slice(i, i + 5).map(x => x + ',').join('\n') + `\n— ${resp}`); return b; };

const ORACOES_LADAINHAS = [
  // forma do Missal (Vigília Pascal, Batismo, Ordenações), sem os pedidos próprios de cada rito
  { titulo: 'Ladainha de Todos os Santos', categoria: 'Ladainhas', texto: [
    'Senhor, tende piedade de nós.\n— Senhor, tende piedade de nós.\nCristo, tende piedade de nós.\n— Cristo, tende piedade de nós.\n' +
    'Senhor, tende piedade de nós.\n— Senhor, tende piedade de nós.',
    ...deCinco(['Santa Maria, Mãe de Deus', 'São Miguel', 'Santos Anjos de Deus', 'São João Batista', 'São José',
      'São Pedro e São Paulo', 'Santo André', 'São João', 'Santa Maria Madalena', 'Santo Estêvão',
      'Santo Inácio de Antioquia', 'São Lourenço', 'Santa Perpétua e Santa Felicidade', 'Santa Inês', 'São Gregório',
      'Santo Agostinho', 'Santo Atanásio', 'São Basílio', 'São Martinho', 'São Bento',
      'São Francisco e São Domingos', 'São Francisco Xavier', 'São João Maria Vianney', 'Santa Catarina de Sena', 'Santa Teresa de Jesus',
      'Todos os Santos e Santas de Deus'], 'rogai por nós.'),
    'Sede-nos propício,\n— ouvi-nos, Senhor.',
    ...deCinco(['De todo mal', 'De todo pecado', 'Da morte eterna', 'Pela vossa encarnação', 'Pela vossa morte e ressurreição',
      'Pela efusão do Espírito Santo'], 'livrai-nos, Senhor.'),
    'Apesar de nossos pecados,\nJesus, Filho do Deus vivo,\n— ouvi-nos, Senhor.',
    'Cristo, ouvi-nos.\n— Cristo, ouvi-nos.\nCristo, atendei-nos.\n— Cristo, atendei-nos.',
  ].join('\n\n') },
  { titulo: 'Ladainha do Sagrado Coração de Jesus', categoria: 'Ladainhas', texto: [
    ...INICIO_LADAINHA,
    ...deCinco(['Coração de Jesus, Filho do Pai Eterno', 'Coração de Jesus, formado pelo Espírito Santo no seio da Virgem Mãe',
      'Coração de Jesus, substancialmente unido ao Verbo de Deus', 'Coração de Jesus, de majestade infinita', 'Coração de Jesus, templo santo de Deus',
      'Coração de Jesus, tabernáculo do Altíssimo', 'Coração de Jesus, casa de Deus e porta do céu', 'Coração de Jesus, fornalha ardente de caridade',
      'Coração de Jesus, receptáculo de justiça e de amor', 'Coração de Jesus, cheio de bondade e de amor',
      'Coração de Jesus, abismo de todas as virtudes', 'Coração de Jesus, digníssimo de todo louvor', 'Coração de Jesus, rei e centro de todos os corações',
      'Coração de Jesus, no qual estão todos os tesouros da sabedoria e da ciência', 'Coração de Jesus, no qual habita toda a plenitude da divindade',
      'Coração de Jesus, no qual o Pai pôs as suas complacências', 'Coração de Jesus, de cuja plenitude todos nós participamos',
      'Coração de Jesus, desejado das colinas eternas', 'Coração de Jesus, paciente e de muita misericórdia', 'Coração de Jesus, rico para todos que vos invocam',
      'Coração de Jesus, fonte de vida e de santidade', 'Coração de Jesus, propiciação por nossos pecados', 'Coração de Jesus, saturado de opróbrios',
      'Coração de Jesus, triturado por causa de nossos crimes', 'Coração de Jesus, feito obediente até a morte',
      'Coração de Jesus, transpassado pela lança', 'Coração de Jesus, fonte de toda consolação', 'Coração de Jesus, nossa vida e ressurreição',
      'Coração de Jesus, nossa paz e reconciliação', 'Coração de Jesus, vítima dos pecadores',
      'Coração de Jesus, salvação dos que em vós esperam', 'Coração de Jesus, esperança dos que morrem em vós', 'Coração de Jesus, delícia de todos os santos'],
      'tende piedade de nós.'),
    ...CORDEIRO_LADAINHA,
    'Jesus, manso e humilde de coração,\n— fazei o nosso coração semelhante ao vosso.',
    'Oremos: Deus onipotente e eterno,\nolhai para o Coração do vosso amantíssimo Filho\ne para os louvores e satisfações que ele, em nome dos pecadores, vos tributa;\n' +
    'e aos que imploram a vossa misericórdia, concedei benigno o perdão,\nem nome do mesmo Jesus Cristo, vosso Filho,\nque convosco vive e reina por todos os séculos dos séculos.\n— Amém.',
  ].join('\n\n') },
  { titulo: 'Ladainha de São Miguel Arcanjo', categoria: 'Ladainhas', texto: [
    ...INICIO_LADAINHA,
    ...deCinco(['Santa Maria, Rainha dos Anjos', 'São Miguel', 'São Miguel, cheio da graça de Deus', 'São Miguel, perfeito adorador do Verbo Divino',
      'São Miguel, coroado de honra e de glória', 'São Miguel, poderosíssimo príncipe dos exércitos do Senhor',
      'São Miguel, porta-estandarte da Santíssima Trindade', 'São Miguel, guardião do Paraíso', 'São Miguel, guia e consolador do povo israelita',
      'São Miguel, esplendor e fortaleza da Igreja militante', 'São Miguel, honra e alegria da Igreja triunfante', 'São Miguel, luz dos anjos',
      'São Miguel, baluarte dos cristãos', 'São Miguel, força daqueles que combatem pelo estandarte da cruz',
      'São Miguel, luz e confiança das almas no último momento da vida', 'São Miguel, socorro muito certo',
      'São Miguel, nosso auxílio em todas as adversidades', 'São Miguel, arauto da sentença eterna',
      'São Miguel, consolador das almas que estão no Purgatório', 'São Miguel, a quem o Senhor incumbiu de receber as almas que estão no Purgatório',
      'São Miguel, nosso príncipe', 'São Miguel, nosso advogado'], 'rogai por nós.'),
    ...CORDEIRO_LADAINHA,
    'Rogai por nós, ó glorioso São Miguel, príncipe da Igreja de Cristo,\n— para que sejamos dignos de suas promessas.',
  ].join('\n\n') },
  // com as invocações acrescentadas pelo Papa Francisco em 2021
  { titulo: 'Ladainha de São José', categoria: 'Ladainhas', texto: [
    ...INICIO_LADAINHA,
    ...deCinco(['Santa Maria', 'São José', 'Ilustre filho de Davi', 'Luz dos Patriarcas', 'Esposo da Mãe de Deus',
      'Guarda do Redentor', 'Casto guarda da Virgem', 'Sustentador do Filho de Deus', 'Zeloso defensor de Cristo', 'Servidor de Cristo',
      'Ministro da salvação', 'Chefe da Sagrada Família', 'José justíssimo', 'José castíssimo', 'José prudentíssimo',
      'José fortíssimo', 'José obedientíssimo', 'José fidelíssimo', 'Espelho de paciência', 'Amante da pobreza',
      'Modelo dos operários', 'Glória da vida doméstica', 'Guarda das virgens', 'Sustentáculo das famílias', 'Apoio nas dificuldades',
      'Consolação dos infelizes', 'Esperança dos enfermos', 'Padroeiro dos exilados', 'Padroeiro dos aflitos', 'Padroeiro dos pobres',
      'Padroeiro dos moribundos', 'Terror dos demônios', 'Protetor da Santa Igreja'], 'rogai por nós.'),
    ...CORDEIRO_LADAINHA,
    'Ele o constituiu senhor de sua casa.\n— E administrador de todos os seus bens.',
    'Oremos: Ó Deus, que por inefável providência\nvos dignastes escolher São José para esposo de vossa Mãe Santíssima,\n' +
    'concedei-nos que, venerando-o como protetor na terra,\nmereçamos tê-lo como intercessor no céu.\nVós que viveis e reinais pelos séculos dos séculos.\n— Amém.',
  ].join('\n\n') },
];

// cada sequência/ladainha é cadastrada uma vez só (se a paróquia apagar, não volta); a lista guarda as já cadastradas
async function semearSequencias() {
  const todas = [...ORACOES_SEQUENCIAS, ...ORACOES_LADAINHAS];
  const feitas = S.config.sequenciasSemeadas;
  const ja = Array.isArray(feitas) ? feitas : feitas ? ORACOES_SEQUENCIAS.slice(0, 2).map(o => o.titulo) : [];
  if (todas.every(o => ja.includes(o.titulo))) return;
  for (const o of todas) {
    if (ja.includes(o.titulo) || Oracoes.lista.some(x => x.titulo === o.titulo)) continue;
    const nova = { id: uid(), ...o, padrao: true };
    await DB.salvar('oracoes', nova);
    Oracoes.lista.push(nova);
  }
  S.config.sequenciasSemeadas = todas.map(o => o.titulo);
  salvarConfig();
}

// 1.6.7: a Ladainha de Nossa Senhora (cadastrada em Marianas na 1.6.3) vai para Ladainhas, junto das outras — uma vez só
async function ladainhaNSParaLadainhas() {
  if (S.config.ladainhaNSMovida) return;
  const o = Oracoes.lista.find(x => x.titulo === 'Ladainha de Nossa Senhora' && x.categoria === 'Marianas');
  if (o) { o.categoria = 'Ladainhas'; await DB.salvar('oracoes', o); }
  S.config.ladainhaNSMovida = true;
  salvarConfig();
}

// No roteiro da Missa do Domingo da Páscoa e de Pentecostes, a Sequência entra antes da Aclamação ao Evangelho
function comSequencia(d, itens) {
  let titulo = '';
  try { titulo = Liturgia.info(d).titulo || ''; } catch (_) {}
  const nome = /^Domingo da Páscoa/.test(titulo) ? 'Sequência Pascal (Cantai, cristãos)'
    : /^Pentecostes/.test(titulo) ? 'Sequência de Pentecostes (Espírito de Deus)'
    : /Corpo e Sangue de Cristo/.test(titulo) ? 'Sequência de Corpus Christi (Terra, exulta de alegria)' : '';
  const o = nome && Oracoes.lista.find(x => x.titulo === nome);
  if (!o || itens.some(i => i.tipo === 'canto' && i.momento === 'Sequência')) return itens;
  let k = itens.findIndex(i => i.tipo === 'canto' && i.momento === 'Aclamação ao Evangelho');
  if (k < 0) k = itens.findIndex(i => i.tipo === 'leitura' && i.evangelho);
  const novo = itens.slice();
  // como o Glória: um item de canto do momento "Sequência" — rezado (o texto da oração) ou um canto escolhido na lista
  novo.splice(k < 0 ? novo.length : k, 0, itemCantoDeOracao('Sequência', o));
  return novo;
}

// Roteiro de Adoração ao Santíssimo (Agenda → tipo "Adoração"): exposição, orações, Palavra, silêncio, Tão Sublime e bênção.
// Os cantos ficam para escolher (o "Tão Sublime Sacramento" já vem, se estiver nos Cantos).
function itensDaAdoracao() {
  const oracao = titulo => {
    const o = Oracoes.lista.find(x => x.titulo === titulo);
    return o ? { id: uid(), tipo: 'oracao', oracaoId: o.id } : null;
  };
  const canto = (momento, procura) => {
    const c = procura ? S.cantos.find(x => semAcento(x.titulo || '').toLowerCase().includes(procura)) : null;
    return { id: uid(), tipo: 'canto', momento, cantoId: c ? c.id : '' };
  };
  return [
    { id: uid(), tipo: 'texto', titulo: 'Adoração ao Santíssimo', texto: 'Adoração ao Santíssimo Sacramento' },
    canto('Adoração'),                                       // exposição
    oracao('Graças e louvores'),
    oracao('Oração do Anjo de Fátima (Meu Deus, eu creio)'),
    { id: uid(), tipo: 'leitura', titulo: 'Leitura', ref: '', evangelho: false },
    canto('Adoração'),
    { id: uid(), tipo: 'texto', titulo: 'Adoração', texto: 'Momento de adoração em silêncio' },
    { id: uid(), tipo: 'preces', titulo: 'Preces', resposta: 'Senhor, escutai a nossa prece.', convite: '', texto: '', conclusao: '' },
    canto('Adoração', 'tao sublime'),                        // Tão Sublime Sacramento
    oracao('Oração diante do Santíssimo (Do céu lhes destes o pão)'),
    { id: uid(), tipo: 'texto', titulo: 'Bênção do Santíssimo', texto: 'Bênção do Santíssimo' },
    oracao('Louvores Divinos (Bendito seja Deus)'),
    oracao('Graças e louvores'),
    canto('Final'),
  ].filter(Boolean);
}

// Cadastra (uma vez) as orações do Terço, do Ângelus e da Adoração que ainda não existem — mesmo esquema das orações-padrão
async function semearOracoesTerco() {
  if (S.config.oracoesTercoSemeadas) return;
  for (const o of ORACOES_TERCO) {
    if (Oracoes.lista.some(x => x.titulo === o.titulo)) continue;
    const nova = { id: uid(), ...o, padrao: true };
    await DB.salvar('oracoes', nova);
    Oracoes.lista.push(nova);
  }
  S.config.oracoesTercoSemeadas = true;
  salvarConfig();
}

// Texto de uma oração pelo título (o das Orações, se existir; senão o tradicional)
function textoOracao(titulo) {
  const o = Oracoes.lista.find(x => x.titulo === titulo);
  if (o) return o.texto;
  const p = [...ORACOES_TERCO, ...ORACOES_PADRAO, ...ORACOES_IDIOMAS].find(x => x.titulo === titulo);
  return p ? p.texto : '';
}

// ---------- Orações em outros idiomas (MAT-0024, Terço Missionário / das Nações) ----------
// No catálogo de Orações, "Pai-Nosso (Latim)", "Ave-Maria (Latim)"… Qualquer idioma que a paróquia criar com esse nome
// ("Pai-Nosso (Coreano)") entra sozinho na lista do terço. Formas tradicionais; confira com quem fala o idioma.
// Ave-Maria em dois blocos (a 2ª parte vira a resposta do povo, como a em português); Pai-Nosso em dois slides.
const CAT_IDIOMAS = 'Terço em outros idiomas';
const ORACOES_IDIOMAS = [
  ['Latim',
    'Pater noster, qui es in caelis, sanctificetur nomen tuum. Adveniat regnum tuum. Fiat voluntas tua, sicut in caelo et in terra.\n\nPanem nostrum quotidianum da nobis hodie, et dimitte nobis debita nostra, sicut et nos dimittimus debitoribus nostris. Et ne nos inducas in tentationem, sed libera nos a malo. Amen.',
    'Ave Maria, gratia plena, Dominus tecum. Benedicta tu in mulieribus, et benedictus fructus ventris tui, Iesus.\n\nSancta Maria, Mater Dei, ora pro nobis peccatoribus, nunc et in hora mortis nostrae. Amen.'],
  ['Espanhol',
    'Padre nuestro, que estás en el cielo, santificado sea tu Nombre; venga a nosotros tu reino; hágase tu voluntad en la tierra como en el cielo.\n\nDanos hoy nuestro pan de cada día; perdona nuestras ofensas, como también nosotros perdonamos a los que nos ofenden; no nos dejes caer en la tentación, y líbranos del mal. Amén.',
    'Dios te salve, María, llena eres de gracia, el Señor es contigo. Bendita tú eres entre todas las mujeres, y bendito es el fruto de tu vientre, Jesús.\n\nSanta María, Madre de Dios, ruega por nosotros, pecadores, ahora y en la hora de nuestra muerte. Amén.'],
  ['Inglês',
    'Our Father, who art in heaven, hallowed be thy name; thy kingdom come; thy will be done on earth as it is in heaven.\n\nGive us this day our daily bread; and forgive us our trespasses, as we forgive those who trespass against us; and lead us not into temptation, but deliver us from evil. Amen.',
    'Hail Mary, full of grace, the Lord is with thee. Blessed art thou amongst women, and blessed is the fruit of thy womb, Jesus.\n\nHoly Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen.'],
  ['Italiano',
    'Padre nostro, che sei nei cieli, sia santificato il tuo nome, venga il tuo regno, sia fatta la tua volontà, come in cielo così in terra.\n\nDacci oggi il nostro pane quotidiano, e rimetti a noi i nostri debiti come noi li rimettiamo ai nostri debitori, e non ci indurre in tentazione, ma liberaci dal male. Amen.',
    'Ave, o Maria, piena di grazia, il Signore è con te. Tu sei benedetta fra le donne e benedetto è il frutto del tuo seno, Gesù.\n\nSanta Maria, Madre di Dio, prega per noi peccatori, adesso e nell\'ora della nostra morte. Amen.'],
  ['Francês',
    'Notre Père, qui es aux cieux, que ton nom soit sanctifié, que ton règne vienne, que ta volonté soit faite sur la terre comme au ciel.\n\nDonne-nous aujourd\'hui notre pain de ce jour. Pardonne-nous nos offenses, comme nous pardonnons aussi à ceux qui nous ont offensés. Et ne nous laisse pas entrer en tentation, mais délivre-nous du Mal. Amen.',
    'Je vous salue, Marie, pleine de grâce, le Seigneur est avec vous. Vous êtes bénie entre toutes les femmes, et Jésus, le fruit de vos entrailles, est béni.\n\nSainte Marie, Mère de Dieu, priez pour nous, pauvres pécheurs, maintenant et à l\'heure de notre mort. Amen.'],
  ['Alemão',
    'Vater unser im Himmel, geheiligt werde dein Name. Dein Reich komme. Dein Wille geschehe, wie im Himmel, so auf Erden.\n\nUnser tägliches Brot gib uns heute. Und vergib uns unsere Schuld, wie auch wir vergeben unsern Schuldigern. Und führe uns nicht in Versuchung, sondern erlöse uns von dem Bösen. Amen.',
    'Gegrüßet seist du, Maria, voll der Gnade, der Herr ist mit dir. Du bist gebenedeit unter den Frauen, und gebenedeit ist die Frucht deines Leibes, Jesus.\n\nHeilige Maria, Mutter Gottes, bitte für uns Sünder jetzt und in der Stunde unseres Todes. Amen.'],
  ['Polonês',
    'Ojcze nasz, któryś jest w niebie, święć się imię Twoje, przyjdź królestwo Twoje, bądź wola Twoja jako w niebie, tak i na ziemi.\n\nChleba naszego powszedniego daj nam dzisiaj. I odpuść nam nasze winy, jako i my odpuszczamy naszym winowajcom. I nie wódź nas na pokuszenie, ale nas zbaw ode złego. Amen.',
    'Zdrowaś Maryjo, łaski pełna, Pan z Tobą. Błogosławionaś Ty między niewiastami i błogosławiony owoc żywota Twojego, Jezus.\n\nŚwięta Maryjo, Matko Boża, módl się za nami grzesznymi teraz i w godzinę śmierci naszej. Amen.'],
  ['Esperanto',
    'Patro nia, kiu estas en la ĉielo, sanktigata estu Via nomo. Venu Via regno, fariĝu Via volo, kiel en la ĉielo, tiel ankaŭ sur la tero.\n\nNian panon ĉiutagan donu al ni hodiaŭ. Kaj pardonu al ni niajn ŝuldojn, kiel ankaŭ ni pardonas al niaj ŝuldantoj. Kaj ne konduku nin en tenton, sed liberigu nin de la malbono. Amen.',
    'Saluton, Maria, plena de graco, la Sinjoro estas kun vi. Benata vi estas inter la virinoj, kaj benata estas la frukto de via ventro, Jesuo.\n\nSankta Maria, Patrino de Dio, preĝu por ni pekuloj, nun kaj en la horo de nia morto. Amen.'],
  ['Grego',
    'Πάτερ ἡμῶν ὁ ἐν τοῖς οὐρανοῖς, ἁγιασθήτω τὸ ὄνομά σου· ἐλθέτω ἡ βασιλεία σου· γενηθήτω τὸ θέλημά σου, ὡς ἐν οὐρανῷ καὶ ἐπὶ τῆς γῆς.\n\nΤὸν ἄρτον ἡμῶν τὸν ἐπιούσιον δὸς ἡμῖν σήμερον· καὶ ἄφες ἡμῖν τὰ ὀφειλήματα ἡμῶν, ὡς καὶ ἡμεῖς ἀφίεμεν τοῖς ὀφειλέταις ἡμῶν· καὶ μὴ εἰσενέγκῃς ἡμᾶς εἰς πειρασμόν, ἀλλὰ ῥῦσαι ἡμᾶς ἀπὸ τοῦ πονηροῦ. Ἀμήν.',
    'Χαῖρε, Μαρία, κεχαριτωμένη, ὁ Κύριος μετὰ σοῦ. Εὐλογημένη σὺ ἐν γυναιξί, καὶ εὐλογημένος ὁ καρπὸς τῆς κοιλίας σου, Ἰησοῦς.\n\nἉγία Μαρία, Μήτηρ τοῦ Θεοῦ, πρέσβευε ὑπὲρ ἡμῶν τῶν ἁμαρτωλῶν, νῦν καὶ ἐν τῇ ὥρᾳ τοῦ θανάτου ἡμῶν. Ἀμήν.'],
  ['Hebraico',
    'אבינו שבשמים, יתקדש שמך, תבוא מלכותך, ייעשה רצונך כבשמים כן בארץ.\n\nאת לחם חוקנו תן לנו היום, וסלח לנו על חטאינו כפי שסולחים גם אנחנו לחוטאים לנו, ואל תביאנו לידי ניסיון, כי אם חלצנו מן הרע. אמן.',
    'שלום לך מרים, מלאת חסד, האדון עמך. ברוכה את בנשים, וברוך פרי בטנך ישוע.\n\nמרים הקדושה, אם האלוהים, התפללי בעדנו החוטאים, עתה ובשעת מותנו. אמן.'],
  ['Japonês',
    '天にまします我らの父よ、願わくは御名の尊まれんことを、御国の来たらんことを、御旨の天に行わるるごとく地にも行われんことを。\n\n我らの日用の糧を今日我らに与え給え。我らが人に赦すごとく、我らの罪を赦し給え。我らを試みに引き給わざれ、我らを悪より救い給え。アーメン。',
    'めでたし聖寵充ち満てるマリア、主御身と共にまします。御身は女のうちにて祝せられ、御胎内の御子イエズスも祝せられ給う。\n\n天主の御母聖マリア、罪人なる我らのために、今も臨終の時も祈り給え。アーメン。'],
].flatMap(([idioma, pn, am]) => [
  { titulo: `Pai-Nosso (${idioma})`, categoria: CAT_IDIOMAS, texto: pn },
  { titulo: `Ave-Maria (${idioma})`, categoria: CAT_IDIOMAS, texto: am }]);

async function semearOracoesIdiomas() {
  if (S.config.oracoesIdiomasSemeadas) return;
  for (const o of ORACOES_IDIOMAS) {
    if (Oracoes.lista.some(x => x.titulo === o.titulo)) continue;
    const nova = { id: uid(), ...o, padrao: true };
    await DB.salvar('oracoes', nova);
    Oracoes.lista.push(nova);
  }
  S.config.oracoesIdiomasSemeadas = true;
  salvarConfig();
}
const RX_IDIOMA = /^(Pai-Nosso|Ave-Maria)\s*\((.+)\)\s*$/;
// idiomas que têm pelo menos o Pai-Nosso ou a Ave-Maria em Orações
function idiomasDisponiveis() {
  const s = new Set();
  for (const o of Oracoes.lista) { const m = RX_IDIOMA.exec(o.titulo || ''); if (m) s.add(m[2].trim()); }
  return [...s].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
const temOracao = t => Oracoes.lista.some(o => o.titulo === t);
// hebraico, árabe… se escrevem da direita para a esquerda: o telão vira o texto
const idiomaRtl = nome => /hebrai|arabe|aramaic|persa|farsi|urdu|iidiche|idiche/.test(semAcento(String(nome || '')).toLowerCase());
const SO_PORTUGUES = '-';
// idioma do mistério: o escolhido no item; sem escolha, o da sugestão da versão; '' = português
function idiomaDoGrupo(it, v = versaoTerco(it)) {
  if (!v?.idiomas || it?.parte !== 'misterio') return '';
  const x = it.idioma ?? v.idiomasPadrao?.[(it.n || 1) - 1] ?? '';
  return x === SO_PORTUGUES ? '' : String(x);
}
// k = 0: o Pai-Nosso; 1…total: as Ave-Marias. Modo (vale para o terço inteiro): só a 1ª, todas, só a última, ou marcar uma a uma
function rezaNoIdioma(it, k, total) {
  const modo = it.idiomaModo || 'primeira';
  if (modo === 'marcar') return (Array.isArray(it.idiomaMarcas) ? it.idiomaMarcas : [0, 1]).includes(k);
  if (k === 0) return it.idiomaPN !== false;
  return modo === 'todas' || (modo === 'ultima' ? k === total : k === 1);
}
function marcarIdiomaTerco(it, k, sim) {
  const m = new Set(Array.isArray(it.idiomaMarcas) ? it.idiomaMarcas : [0, 1]);
  if (sim) m.add(k); else m.delete(k);
  it.idiomaMarcas = [...m].sort((a, b) => a - b);
}
const MODOS_IDIOMA = [['primeira', 'só a 1ª Ave-Maria'], ['todas', 'todas as Ave-Marias'], ['ultima', 'só a última Ave-Maria'], ['marcar', 'marcar uma a uma']];
function descricaoIdioma(it, f) {
  const k = [...Array(f.porGrupo + 1).keys()].filter(x => rezaNoIdioma(it, x, f.porGrupo));
  const pn = k.includes(0), am = k.filter(x => x > 0);
  const ams = !am.length ? '' : am.length === f.porGrupo ? 'todas as Ave-Marias' : am.length === 1 ? `a ${am[0]}ª Ave-Maria` : `as Ave-Marias ${am.join(', ')}`;
  return [pn ? 'Pai-Nosso' : '', ams].filter(Boolean).join(' e ') || 'nada (tudo em português)';
}

// ---------- Versões do terço (1.7.3) ----------
// Terços com outros textos ("pelos Filhos", da Misericórdia…): cada parte pode trocar o texto; o que ficar vazio é o
// tradicional. Guardadas na config 'tercos' { lista } — vão para os outros computadores pela nuvem.
// { id, nome, grupo ('' = os do dia), abertura, titulos[5], meditacoes[5], contaMaior, contasMenores, gloria (bool), depois, final }
// titulos: dezenas com tema próprio ("1ª Dezena — Nazaré: Escola da vocação") no lugar dos mistérios
const TercoVersoes = { lista: [] };
async function carregarTercoVersoes() {
  const r = await DB.obter('config', 'tercos');
  TercoVersoes.lista = r?.valor?.lista || [];
  await semearTercosProntos();                 // (1.9.26) os terços que a Igreja reza, uma vez só
  if (typeof renderTercoAjustes === 'function') renderTercoAjustes();
}
const salvarTercoVersoes = () => DB.salvar('config', { id: 'tercos', valor: { lista: TercoVersoes.lista } });

// (1.9.26, MAT-0008) Terços que a Igreja reza, já prontos (cadastrados uma vez como versões; dá para editar ou excluir).
// Orações de devoção tradicionais — a redação varia um pouco de livreto para livreto: confira com o da paróquia.
const TERCOS_PRONTOS = [
  { nome: 'Terço da Misericórdia', rotulo: 'Dezena', grupos: 5, contas: 10, pingente: 4, gloria: false,
    abertura: 'Em nome do Pai, e do Filho e do Espírito Santo.\n— Amém.\n\n[Pai-Nosso]\n\n[Ave-Maria]\n\n[Creio]',
    contaMaior: 'Eterno Pai, eu vos ofereço o Corpo e Sangue, Alma e Divindade de vosso diletíssimo Filho, Nosso Senhor Jesus Cristo,\n— em expiação dos nossos pecados e dos do mundo inteiro.',
    contasMenores: 'Pela sua dolorosa Paixão,\n— tende misericórdia de nós e do mundo inteiro.',
    final: 'Deus Santo, Deus Forte, Deus Imortal,\n— tende piedade de nós e do mundo inteiro. (3×)\n\nÓ Sangue e Água, que jorrastes do Coração de Jesus como fonte de misericórdia para nós,\n— eu confio em vós!\n\nJesus, eu confio em vós!\n\nEm nome do Pai, e do Filho e do Espírito Santo.\n— Amém.',
    historia: 'Jesus ensinou esta oração a Santa Faustina Kowalska, religiosa polonesa, em Vilnius, em setembro de 1935, como ela conta no seu Diário. Reza-se de preferência às três da tarde, a Hora da Misericórdia, e na novena que prepara o Domingo da Divina Misericórdia (2º Domingo da Páscoa), instituído por São João Paulo II no ano 2000, quando canonizou Santa Faustina.',
    referencia: 'Diário de Santa Faustina, nº 474–476 e 687; Santuário da Divina Misericórdia (Cracóvia-Łagiewniki); festa instituída em 2000.' },
  { nome: 'Terço das Santas Chagas', rotulo: 'Dezena', grupos: 5, contas: 10, pingente: 4, gloria: false,
    abertura: 'Ó Jesus, divino Redentor, sede misericordioso para conosco e para com o mundo inteiro.\n— Amém.\n\nDeus Santo, Deus Forte, Deus Imortal,\n— tende piedade de nós e do mundo inteiro. Amém.\n\nGraça e misericórdia, ó meu Jesus, durante os perigos presentes;\n— cobri-nos com o vosso preciosíssimo Sangue. Amém.\n\nEterno Pai, usai de misericórdia para conosco pelo Sangue de Jesus Cristo, vosso único Filho;\n— usai de misericórdia para conosco, nós vo-lo suplicamos. Amém, amém, amém.',
    contaMaior: 'Eterno Pai, eu vos ofereço as Chagas de Nosso Senhor Jesus Cristo\n— para curar as de nossas almas.',
    contasMenores: 'Meu Jesus, perdão e misericórdia,\n— pelos méritos de vossas santas Chagas.',
    final: 'Eterno Pai, eu vos ofereço as Chagas de Nosso Senhor Jesus Cristo\n— para curar as de nossas almas. (3×)\n\nEm nome do Pai, e do Filho e do Espírito Santo.\n— Amém.',
    historia: 'Devoção que a Irmã Maria Marta Chambon (1841–1907), religiosa da Visitação em Chambéry, na França, recebeu de Jesus, que lhe pediu que se rezasse às suas Santas Chagas pela Igreja e pelas almas. Os escritos dela foram examinados pela autoridade da Igreja, e a devoção se espalhou pelas comunidades da Visitação e pelo mundo.',
    referencia: 'Irmã Maria Marta Chambon, Mosteiro da Visitação de Chambéry; Ordem da Visitação de Santa Maria.' },
  { nome: 'Coroa de São Miguel Arcanjo', rotulo: 'Saudação', grupos: 9, contas: 3, pingente: 0, gloria: false,
    abertura: 'Deus, vinde em nosso auxílio.\n— Senhor, apressai-vos em socorrer-nos.\n\n[Glória ao Pai]',
    titulos: ['Coro dos Serafins', 'Coro dos Querubins', 'Coro dos Tronos', 'Coro das Dominações', 'Coro das Potestades', 'Coro das Virtudes', 'Coro dos Principados', 'Coro dos Arcanjos', 'Coro dos Anjos'],
    meditacoes: [
      'Pela intercessão de São Miguel e do coro celeste dos Serafins, o Senhor nos torne dignos de arder na chama de uma perfeita caridade.\n— Amém.',
      'Pela intercessão de São Miguel e do coro celeste dos Querubins, o Senhor nos dê a graça de deixar o caminho do pecado e seguir o da perfeição cristã.\n— Amém.',
      'Pela intercessão de São Miguel e do coro celeste dos Tronos, o Senhor derrame em nossos corações o espírito de verdadeira e sincera humildade.\n— Amém.',
      'Pela intercessão de São Miguel e do coro celeste das Dominações, o Senhor nos dê a graça de dominar os nossos sentidos e corrigir as nossas más inclinações.\n— Amém.',
      'Pela intercessão de São Miguel e do coro celeste das Potestades, o Senhor proteja as nossas almas contra as ciladas e tentações do demônio.\n— Amém.',
      'Pela intercessão de São Miguel e do coro admirável das Virtudes celestes, o Senhor não nos deixe cair em tentação, mas nos livre do mal.\n— Amém.',
      'Pela intercessão de São Miguel e do coro celeste dos Principados, o Senhor encha as nossas almas do espírito de verdadeira e sincera obediência.\n— Amém.',
      'Pela intercessão de São Miguel e do coro celeste dos Arcanjos, o Senhor nos conceda a perseverança na fé e nas boas obras, para chegarmos à glória do Paraíso.\n— Amém.',
      'Pela intercessão de São Miguel e do coro celeste de todos os Anjos, o Senhor nos conceda ser guardados por eles nesta vida e conduzidos à glória eterna do céu.\n— Amém.'],
    final: 'Um Pai-Nosso em honra de São Miguel:\n\n[Pai-Nosso]\n\nUm Pai-Nosso em honra de São Gabriel:\n\n[Pai-Nosso]\n\nUm Pai-Nosso em honra de São Rafael:\n\n[Pai-Nosso]\n\nUm Pai-Nosso em honra do nosso Anjo da Guarda:\n\n[Pai-Nosso]\n\n' +
      'Gloriosíssimo São Miguel, chefe e príncipe dos exércitos celestes, guardião das almas, vencedor dos espíritos rebeldes,\nlivrai de todo mal a nós que recorremos a vós com confiança,\ne fazei que, por vossa proteção, sirvamos a Deus cada dia com mais fidelidade.\n\n' +
      'Rogai por nós, ó glorioso São Miguel, príncipe da Igreja de Cristo,\n— para que sejamos dignos de suas promessas.\n\n' +
      'Oremos: Deus todo-poderoso e eterno, que, por bondade e misericórdia para a salvação dos homens, escolhestes o gloriosíssimo Arcanjo São Miguel para príncipe da vossa Igreja,\nfazei que, protegidos por ele contra todos os inimigos, na hora da nossa morte sejamos por ele levados à presença da vossa Majestade.\nPor Cristo, nosso Senhor.\n— Amém.',
    historia: 'Segundo a tradição, o próprio São Miguel apareceu a Antônia de Astônaco, religiosa portuguesa, e pediu que fosse honrado com nove saudações, uma para cada coro dos Anjos, prometendo a sua companhia e a dos Anjos a quem as rezasse. O Papa Pio IX concedeu indulgências a esta prática em 8 de agosto de 1851. É muito rezada na "Quaresma de São Miguel" (15 de agosto a 29 de setembro).',
    referencia: '"Coroa Angélica" ou "Terço de São Miguel"; Pio IX, indulgências de 8/8/1851; festa dos Arcanjos em 29 de setembro.' },
  { nome: 'Terço das Sete Dores de Nossa Senhora', rotulo: 'Dor', grupos: 7, contas: 7, pingente: 0, gloria: true,
    abertura: 'Deus, vinde em nosso auxílio.\n— Senhor, apressai-vos em socorrer-nos.\n\n[Glória ao Pai]',
    titulos: ['A profecia de Simeão (Lc 2,34-35)', 'A fuga para o Egito (Mt 2,13-15)', 'A perda do Menino Jesus no Templo (Lc 2,41-50)', 'O encontro com Jesus a caminho do Calvário', 'Maria aos pés da Cruz (Jo 19,25-30)', 'Maria recebe nos braços o corpo de Jesus', 'A sepultura de Jesus (Jo 19,40-42)'],
    final: 'Três Ave-Marias em honra das lágrimas de Nossa Senhora:\n\n[Ave-Maria ×3]\n\nRogai por nós, Virgem dolorosíssima,\n— para que sejamos dignos das promessas de Cristo.\n\nEm nome do Pai, e do Filho e do Espírito Santo.\n— Amém.',
    historia: 'É a coroa dos Servos de Maria (Servitas), ordem fundada em Florença em 1233 por sete santos fundadores, que fizeram das dores de Nossa Senhora o centro da sua devoção. A Igreja celebra Nossa Senhora das Dores em 15 de setembro, logo depois da Exaltação da Santa Cruz.',
    referencia: 'Ordem dos Servos de Maria (Servitas); memória de Nossa Senhora das Dores, 15 de setembro; Lc 2,35 ("uma espada transpassará a tua alma").' },
  { nome: 'Terço de Nossa Senhora das Lágrimas', rotulo: 'Grupo', grupos: 7, contas: 7, pingente: 0, gloria: false,
    abertura: 'Ó Jesus crucificado, prostrados a vossos pés, nós vos oferecemos as lágrimas daquela que, com amor tão compassivo, vos acompanhou no caminho doloroso do Calvário.\n\nFazei, ó bom Mestre, que saibamos aproveitar as lições que elas nos dão, para que, cumprindo na terra a vossa santíssima vontade, possamos um dia, no céu, louvar-vos por toda a eternidade.\n— Amém.',
    contaMaior: 'Vede, ó Jesus, que são as lágrimas daquela que mais vos amou na terra\n— e que mais vos ama no céu.',
    contasMenores: 'Meu Jesus, ouvi os nossos rogos,\n— pelas lágrimas de vossa Mãe Santíssima.',
    final: 'Vede, ó Jesus, que são as lágrimas daquela que mais vos amou na terra\n— e que mais vos ama no céu. (3×)\n\n' +
      'Ó Maria, Mãe do amor, das dores e da misericórdia, nós vos suplicamos: uni as vossas preces às nossas, para que Jesus, vosso divino Filho, ouça, em nome das vossas lágrimas de Mãe, os nossos pedidos e nos conceda, além das graças que pedimos, a coroa da vida eterna.\n— Amém.\n\nEm nome do Pai, e do Filho e do Espírito Santo.\n— Amém.',
    historia: 'Devoção nascida no Brasil, em Campinas (SP). Em 8 de novembro de 1929, Jesus ensinou as invocações à Irmã Amália de Jesus Flagelado, do Instituto das Missionárias de Jesus Crucificado; em 8 de março de 1930, Nossa Senhora lhe apareceu e entregou a coroa das lágrimas. O bispo de Campinas, Dom Francisco de Campos Barreto, aprovou a devoção, que se espalhou pelo Brasil e pelo mundo.',
    referencia: 'Irmã Amália de Jesus Flagelado; Missionárias de Jesus Crucificado (Campinas, SP); Dom Francisco de Campos Barreto, bispo de Campinas.' },
  { nome: 'Coroa Franciscana (Sete Alegrias de Nossa Senhora)', rotulo: 'Alegria', grupos: 7, contas: 10, pingente: 0, gloria: true,
    abertura: 'Em nome do Pai, e do Filho e do Espírito Santo.\n— Amém.',
    titulos: ['A Anunciação do Anjo a Maria', 'A Visitação a Isabel', 'O Nascimento de Jesus', 'A Adoração dos Magos', 'O encontro de Jesus no Templo', 'Jesus ressuscitado aparece à sua Mãe', 'A Assunção e a Coroação de Maria'],
    final: 'Duas Ave-Marias, completando 72, os anos da vida de Nossa Senhora na terra, segundo a tradição:\n\n[Ave-Maria ×2]\n\nPelas intenções do Santo Padre, o Papa:\n\n[Pai-Nosso]\n\n[Ave-Maria]\n\nEm nome do Pai, e do Filho e do Espírito Santo.\n— Amém.',
    historia: 'Conta-se que, em 1422, um jovem noviço franciscano que costumava enfeitar uma imagem de Nossa Senhora com uma coroa de flores ouviu dela que lhe agradaria mais uma "coroa" de orações pelas suas sete alegrias. A devoção foi espalhada pelos frades franciscanos, por isso também é chamada de Rosário Seráfico.',
    referencia: '"Coroa Franciscana" ou "Rosário Seráfico" (as Sete Alegrias de Maria); Ordem dos Frades Menores, século XV.' },
  { nome: 'Coroinha da Imaculada Conceição (12 estrelas)', rotulo: 'Coroa', grupos: 3, contas: 4, pingente: 0, gloria: true,
    abertura: 'Dignai-vos aceitar o meu louvor, ó Virgem santíssima;\n— dai-me força contra os vossos inimigos.',
    titulos: ['Coroa de excelência: Maria, Mãe de Deus', 'Coroa de poder: Maria, Rainha do céu e da terra', 'Coroa de bondade: Maria, Mãe de misericórdia'],
    final: 'Bendita seja a santa e imaculada Conceição da bem-aventurada Virgem Maria, Mãe de Deus.\n\nEm nome do Pai, e do Filho e do Espírito Santo.\n— Amém.',
    historia: 'Também chamada "Coroinha da Santíssima Virgem": doze Ave-Marias, como as doze estrelas da coroa da Mulher do Apocalipse (Ap 12,1), em três grupos que honram a excelência, o poder e a bondade de Maria. São Luís Maria Grignion de Montfort (1673–1716) a recomendava aos seus discípulos.',
    referencia: 'Ap 12,1; São Luís Maria Grignion de Montfort, "Tratado da Verdadeira Devoção à Santíssima Virgem".' },
  // (MAT-0024, pedido do Luciano) o terço tradicional com um idioma em cada mistério; os idiomas são só a sugestão inicial:
  // em cada mistério do roteiro se escolhe outro (ou só português), entre os que existem em Orações
  { nome: 'Terço Missionário (das Nações)', rotulo: '', grupos: 5, contas: 10, pingente: 4, gloria: true, idiomas: true,
    idiomasPadrao: ['Inglês', 'Espanhol', 'Italiano', 'Francês', 'Latim'],
    historia: 'O Terço Missionário foi proposto pelo então Mons. Fulton Sheen em 1951, no seu programa de rádio, para rezar pelo mundo inteiro: cada dezena tem a cor de um continente — verde pela África, vermelho pelas Américas, branco pela Europa, azul pela Oceania e amarelo pela Ásia.\n\nEm muitas comunidades ele é rezado como "Terço das Nações": em cada mistério, o Pai-Nosso e uma ou mais Ave-Marias são rezados num idioma, lembrando os povos por quem se reza. É muito rezado em outubro, o Mês Missionário.',
    referencia: 'Fulton J. Sheen, "World Mission Rosary" (1951); Pontifícias Obras Missionárias (POM); Mês Missionário, outubro.' },
  // (MAT-0032, pedido do Thiago Goulart — SJO) o terço tradicional, com os mistérios do dia e a oração de Fátima; nas 3 Ave-Marias
  // do começo, antes de cada uma, o versículo do Ângelus (tirado da oração "Ângelus" das Orações)
  { nome: 'Terço dos Homens', rotulo: '', grupos: 5, contas: 10, pingente: 4, gloria: true, angelus: true, fatima: true,
    lema: 'Homens de joelhos,\nfamílias de pé!',
    historia: 'O Terço dos Homens é um movimento de oração presente em muitas paróquias do Brasil: grupos formados principalmente por homens se reúnem, em geral uma vez por semana, para rezar o terço juntos na igreja, pela família, pela paróquia e pelas intenções de cada um.\n\nO lema do movimento é "Homens de joelhos, famílias de pé": o homem que reza sustenta a sua família.\n\nEm muitos grupos, as três Ave-Marias do começo são rezadas com os versículos do Ângelus, lembrando a Anunciação do Anjo a Maria.',
    referencia: 'Movimento Terço dos Homens (procure a coordenação da sua diocese); a oração do Ângelus.' },
];
async function semearTercosProntos() {
  const feitos = Array.isArray(S.config.tercosProntos) ? S.config.tercosProntos : [];
  const faltam = TERCOS_PRONTOS.filter(p => !feitos.includes(p.nome));
  if (!faltam.length) return;
  for (const p of faltam) {
    if (TercoVersoes.lista.some(x => x.nome.toLowerCase() === p.nome.toLowerCase())) continue;
    const v = { ...VERSAO_VAZIA(), ...structuredClone(p), padrao: true };
    v.titulos = Array.from({ length: v.grupos }, (_, k) => p.titulos?.[k] || '');
    v.meditacoes = Array.from({ length: v.grupos }, (_, k) => p.meditacoes?.[k] || '');
    TercoVersoes.lista.push(v);
  }
  await salvarTercoVersoes();
  S.config.tercosProntos = TERCOS_PRONTOS.map(p => p.nome);
  salvarConfig();
}
const versaoTerco = it => (it?.versao && TercoVersoes.lista.find(v => v.id === it.versao)) || null;
const VERSAO_VAZIA = () => ({ id: uid(), nome: '', grupo: '', abertura: '', titulos: ['', '', '', '', ''], meditacoes: ['', '', '', '', ''], contaMaior: '', contasMenores: '', gloria: true, depois: '', final: '',
  rotulo: '', grupos: 5, contas: 10, pingente: 4 });
const preenchido = t => !!String(t || '').trim();
// (1.9.26, MAT-0008) terços com outro número de grupos e de contas (Coroa de São Miguel 9×3, Sete Dores 7×7, Lágrimas 7×7…).
// forma: grupos, contas menores por grupo e contas do pingente (as da abertura, antes do 1º grupo; 0 = nenhuma)
const limitar = (x, a, b, padrao) => { const n = parseInt(x, 10); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : padrao; };
const formaTerco = v => ({ grupos: limitar(v?.grupos, 1, 15, 5), porGrupo: limitar(v?.contas, 1, 15, 10), pingente: v ? limitar(v.pingente, 0, 6, 4) : 4 });
const rotuloGrupo = v => String(v?.rotulo || '').trim();
const ordinalGrupo = (rot, n) => `${n}${/^(mist[eé]rio|grupo|terço)$/i.test(rot) ? 'º' : 'ª'}`;     // 1º Grupo, 1ª Dor, 1ª Saudação
const nomeGrupo = (v, n) => `${ordinalGrupo(rotuloGrupo(v) || 'Dezena', n)} ${rotuloGrupo(v) || 'Dezena'}`;   // "1ª Dezena", "3ª Dor", "2º Mistério"
const comDezenas = v => !!rotuloGrupo(v) || !!v?.titulos?.some(preenchido);   // versão com grupos próprios (sem os mistérios do dia)
const tituloDezena = (v, n) => String(v?.titulos?.[n - 1] || '').trim();

// data do roteiro a que o item pertence (não só o aberto: a lista de cards e a Agenda também perguntam); sem data, hoje
const dataDoItemTerco = it => {
  const r = S.roteiro?.itens.includes(it) ? S.roteiro : (S.roteiros || []).find(x => x.itens?.includes(it));
  const iso = r ? infoRoteiro(r).iso : '';
  return iso ? deIso(iso) : new Date();
};
const tempoPascal = d => { try { return Liturgia.info(d).tempo === 'Páscoa'; } catch (_) { return false; } };

// Mistérios do dia: pela semana; nos domingos do Advento e do Natal, Gozosos; nos da Quaresma, Dolorosos
function misteriosDoDia(d) {
  if (d.getDay() === 0) {
    try {
      const t = Liturgia.info(d).tempo;
      if (t === 'Advento' || t === 'Natal') return 'gozosos';
      if (t === 'Quaresma') return 'dolorosos';
    } catch (_) {}
  }
  return DIAS_MISTERIOS[d.getDay()];
}

// ---------- Itens ----------

// Os 7 itens do terço (abertura, 5 mistérios, encerramento), com as escolhas comuns repetidas em cada um
function itensDoTerco(d = new Date(), versaoId = '') {
  const jac = Oracoes.lista.find(o => o.titulo === 'Jaculatória de Fátima');
  const v = TercoVersoes.lista.find(x => x.id === versaoId);
  const comum = { grupo: v?.grupo || misteriosDoDia(d), comBiblia: false, jaculatoria: jac && (!v?.padrao || v.fatima) ? jac.id : '', ladainha: false, versao: v ? v.id : '' };
  return [
    { id: uid(), tipo: 'terco', parte: 'abertura', ...comum },
    ...Array.from({ length: formaTerco(v).grupos }, (_, k) => ({ id: uid(), tipo: 'terco', parte: 'misterio', n: k + 1, ref: '', ...comum })),
    { id: uid(), tipo: 'terco', parte: 'final', ...comum },
  ];
}

// Escolhas que valem para o terço inteiro: mudar num item muda nos outros itens do terço do roteiro
const CAMPOS_TERCO_COMUNS = ['grupo', 'comBiblia', 'jaculatoria', 'ladainha', 'versao', 'idiomaModo', 'idiomaPN', 'aveNumero'];
function aoMudarTerco(it, campo) {
  if (!CAMPOS_TERCO_COMUNS.includes(campo) || !S.roteiro?.itens.includes(it)) return;
  // trocou a versão: os mistérios passam a ser os dela (ou os do dia, se ela não fixa)
  if (campo === 'versao') { const v = versaoTerco(it); it.grupo = v?.grupo || misteriosDoDia(dataDoItemTerco(it)); aoMudarTerco(it, 'grupo'); }
  for (const x of S.roteiro.itens) if (x.tipo === 'terco' && x !== it) x[campo] = it[campo];
  if (campo === 'versao') ajustarGruposTerco(it);
  if (campo === 'grupo') for (const x of S.roteiro.itens) if (x.tipo === 'terco') x.ref = '';   // referência própria era de outro mistério
}

// (1.9.26) trocou para uma versão com outro número de grupos: o roteiro ganha ou perde itens de grupo (antes do encerramento)
function ajustarGruposTerco(it) {
  const itens = S.roteiro.itens, n = formaTerco(versaoTerco(it)).grupos;
  const grupos = itens.filter(x => x.tipo === 'terco' && x.parte === 'misterio');
  if (!grupos.length || grupos.length === n) return;
  if (it.parte === 'misterio' && it.n > n) it.n = n;                     // o item aberto continua no roteiro
  for (const x of grupos) if (x !== it && (x.n > n || (it.parte === 'misterio' && x.n === it.n))) itens.splice(itens.indexOf(x), 1);
  const ficam = itens.filter(x => x.tipo === 'terco' && x.parte === 'misterio');
  const tem = new Set(ficam.map(x => x.n));
  const base = { ...ficam[0] || it, ref: '' };
  delete base.idioma; delete base.idiomaMarcas;                         // (MAT-0024) idioma é de cada mistério
  let pos = itens.indexOf(ficam[ficam.length - 1]) + 1;
  for (let k = 1; k <= n; k++) {
    if (tem.has(k)) { pos = itens.indexOf(ficam.find(x => x.n === k)) + 1; continue; }
    itens.splice(pos++, 0, { ...base, id: uid(), tipo: 'terco', parte: 'misterio', n: k });
  }
  if (S.atual) S.atual.rIdx = itens.indexOf(it);
}

const misterioDe = it => {
  const g = MISTERIOS[it.grupo] || MISTERIOS.gozosos;
  const [nome, ref] = g.lista[(it.n || 1) - 1] || g.lista[0];
  return { g, nome, ref: (it.ref || '').trim() || ref };
};

function resumoTerco(it) {
  const g = MISTERIOS[it.grupo] || MISTERIOS.gozosos, v = versaoTerco(it);
  if (it.parte === 'abertura') return { rot: 'Terço', tit: `Abertura${v ? ' · ' + v.nome : ''}${comDezenas(v) ? '' : ' · Mistérios ' + g.nome}`, vazio: false };
  if (it.parte === 'final') return { rot: 'Terço', tit: v && preenchido(v.final) ? 'Encerramento' : `Encerramento · Salve-Rainha${it.ladainha ? ' e Ladainha' : ''}`, vazio: false };
  if (comDezenas(v)) return { rot: 'Terço', tit: `${nomeGrupo(v, it.n)}${tituloDezena(v, it.n) ? ' — ' + tituloDezena(v, it.n) : ''}`, vazio: false };
  const m = misterioDe(it);
  const lg = idiomaDoGrupo(it, v);
  return { rot: 'Terço', tit: `${it.n}º Mistério ${g.um}: ${m.nome}${lg ? ' · 🌐 ' + lg : ''}`, vazio: false };
}

// ---------- Slides ----------

// Ave-Maria num slide só, a 2ª parte como resposta do povo; com as contas da dezena embaixo
function slideAveMaria(k, total, rodape, idioma = '', soNumero = false) {
  // (1.6.15) texto corrido em dois blocos (Ave Maria… Jesus. / — Santa Maria… Amém) e "largo": o telão usa a largura
  // toda da área e a letra cabe em ~6 linhas (antes as quebras curtas da oração davam 11 linhas de letra miúda)
  // (MAT-0024) idioma: a "Ave-Maria (Latim)" das Orações; se não existir, a em português
  const lg = idioma && temOracao(`Ave-Maria (${idioma})`) ? idioma : '';
  // (MAT-0032) slide padrão: só o número da Ave-Maria, grande, com as contas acendendo (o povo já sabe a oração)
  if (soNumero) return slideNumeroTerco(k, total, `Ave-Maria${lg ? ' (' + lg + ')' : ''}`, `${rodape} · Ave-Maria ${k}/${total}${lg ? ' · ' + lg : ''}`);
  const corrido = p => p.replace(/\s*\n\s*/g, ' ').trim();
  const partes = dividir(textoOracao(lg ? `Ave-Maria (${lg})` : 'Ave-Maria')).map(corrido);
  const resto = partes.slice(1).join(' ').replace(/^—\s*/, '');
  const texto = partes.length > 1 ? `${partes[0]}\n— ${resto}` : partes[0] || 'Ave Maria…';
  return { texto, rodape: `${rodape} · Ave-Maria ${k}/${total}${lg ? ' · ' + lg : ''}`, contas: { total, atual: k }, largo: true, ...(idiomaRtl(lg) ? { rtl: true } : {}) };
}

const slidesOracao = (titulo, rodape = titulo) => dividir(textoOracao(titulo)).map(t => ({ texto: t, rodape }));
// (MAT-0024) Pai-Nosso no idioma do mistério (o das Orações); sem ele, em português
const slidesPaiNosso = idioma => idioma && temOracao(`Pai-Nosso (${idioma})`)
  ? slidesOracao(`Pai-Nosso (${idioma})`, `Pai-Nosso · ${idioma}`).map(s => idiomaRtl(idioma) ? { ...s, rtl: true } : s)
  : slidesOracao('Pai-Nosso');
const SINAL_DA_CRUZ = 'Em nome do Pai, e do Filho e do Espírito Santo.\n— Amém.';

// (1.6.15) Diagramação do terço no telão: cada oração em texto corrido (as quebras curtas viram espaço; a resposta do
// povo "— …" e a letra de quem fala continuam em linha própria) e "largo" — usa a largura toda e a letra cabe em ~6 linhas
function corridoTerco(t) {
  const out = [];
  for (const l of String(t || '').split('\n')) {
    const novo = !out.length || /^\s*(—|R\.|[PTLCD]\.\s)/.test(l) || /^\s*<b>/.test(l) !== /^\s*<b>/.test(out[out.length - 1]);
    if (novo) out.push(l.trim()); else out[out.length - 1] += ' ' + l.trim();
  }
  return out.join('\n');
}
const largoTerco = s => s.versos || s.titulo ? s : { ...s, texto: corridoTerco(s.texto), largo: true };

// Onde está no terço (para o desenho do terço que se preenche, no canto do telão — 1.6.15). As contas, na ordem em que
// se reza: 0 a cruz · 1 Pai-Nosso · 2–4 as três Ave-Marias · 5 Pai-Nosso do 1º mistério · 6–15 a 1ª dezena · 16 Pai-Nosso
// do 2º · … · 50–59 a 5ª dezena. feitas = contas já rezadas; atual = a da vez (-1: nenhuma acesa)
// (1.9.26) com a forma da versão: pingente = contas antes do 1º grupo (4 no tradicional: Pai-Nosso e 3 Ave-Marias)
const contaDoPaiNosso = (n, f = formaTerco(null)) => f.pingente + 1 + (f.porGrupo + 1) * (n - 1);
const contasDoTerco = f => contaDoPaiNosso(f.grupos, f) + f.porGrupo + 1;         // todas (60 no tradicional)
const marcarTerco = (slides, feitas, atual = -1, f = formaTerco(null)) => slides.map(s => ({ ...s, terco: { feitas, atual, grupos: f.grupos, porGrupo: f.porGrupo, pingente: f.pingente } }));

// (MAT-0032) Terço dos Homens: o k-ésimo versículo do Ângelus ("O Anjo do Senhor…", "Eis aqui a serva…", "E o Verbo…"),
// tirado da oração "Ângelus" das Orações (quem editar lá muda aqui); se não achar, o tradicional
const ANGELUS_VERSICULOS = ['O Anjo do Senhor anunciou a Maria.\n— E ela concebeu do Espírito Santo.',
  'Eis aqui a serva do Senhor.\n— Faça-se em mim segundo a vossa palavra.', 'E o Verbo se fez carne.\n— E habitou entre nós.'];
function versiculoAngelus(k) {
  let blocos = [];
  try { blocos = dividir(textoOracao('Ângelus')).map(b => b.trim()).filter(b => b && !/^(ave,?\s+maria|—?\s*santa maria)/i.test(semAcento(b))); } catch (_) {}
  return blocos.length >= 3 ? blocos[k - 1] : ANGELUS_VERSICULOS[k - 1];
}

// (MAT-0032) "Slide padrão": o número grande ("3ª") e o nome da oração embaixo; as contas da dezena continuam no slide
function slideNumeroTerco(k, total, nome, rodape) {
  return { linhas: true, texto: `${k}ª\n${nome}`, rodape, contas: { total, atual: k }, numeroTerco: true };
}

// Conta menor de uma versão ("Deus, mantenha meus filhos de pé!"): como a Ave-Maria — num slide, com a dezena embaixo
function slideContaMenor(texto, k, total, rodape, soNumero = false) {
  if (soNumero) {
    const nome = String(texto).trim().split('\n')[0].replace(/^\s*([PTLCD]\.|—)\s*/, '').replace(/\(\s*\d+\s*x\s*\)/gi, '').replace(/[,;:]\s*$/, '').trim();
    return slideNumeroTerco(k, total, nome.length > 42 ? nome.slice(0, 40).replace(/\s+\S*$/, '') + '…' : nome, `${rodape} · ${k}/${total}`);
  }
  const t = corridoTerco(String(texto).replace(/\(\s*\d+\s*x\s*\)/gi, '').trim());
  return { texto: t, rodape: `${rodape} · ${k}/${total}`, contas: { total, atual: k }, largo: true };
}

// (1.9.26) Nos textos das versões, um bloco só com o nome de uma oração entre colchetes vira a oração inteira, como está
// em Orações: [Pai-Nosso], [Ave-Maria], [Glória ao Pai], [Salve-Rainha], [Creio]… e [Ave-Maria ×3] repete.
function slidesDoTextoTerco(t, rodape) {
  const out = [];
  for (const b of dividir(t)) {
    const m = b.trim().match(/^\[([^\]]+?)\s*(?:[x×]\s*(\d+))?\]$/i);
    const nome = m && semAcento(m[1].trim()).toLowerCase(), vezes = m ? limitar(m[2], 1, 15, 1) : 1;
    if (nome === 'creio') {
      const c = Ordinario.parte('creio-apostolico');
      if (c) { for (let k = 0; k < vezes; k++) out.push(...continuarFalas(c.slides).map(x => ({ texto: x, rodape: 'Creio' }))); continue; }
    }
    const o = nome && [...Oracoes.lista, ...ORACOES_TERCO, ...ORACOES_PADRAO].find(x => semAcento(x.titulo || '').toLowerCase() === nome);
    if (o && o.titulo === 'Ave-Maria') { for (let k = 1; k <= vezes; k++) out.push(slideAveMaria(k, vezes, rodape)); continue; }
    if (o) { for (let k = 0; k < vezes; k++) out.push(...slidesOracao(o.titulo)); continue; }
    out.push({ texto: b, rodape });
  }
  return out;
}

function slidesTerco(it) {
  const g = MISTERIOS[it.grupo] || MISTERIOS.gozosos, v = versaoTerco(it), f = formaTerco(v);
  const pronto = l => l.map(largoTerco);
  const doTexto = slidesDoTextoTerco;
  const soNumero = !!it.aveNumero;          // (MAT-0032) slide padrão: Ave-Marias só com o número
  const marca = (sl, feitas, atual = -1) => marcarTerco(sl, feitas, atual, f);
  const fim = () => {
    const out = [];
    if (v && !v.gloria) return out;                 // versão sem o Glória: nem a oração de depois do Glória
    const jac = it.jaculatoria && Oracoes.lista.find(o => o.id === it.jaculatoria);
    if (jac) out.push(...dividir(jac.texto).map(t => ({ texto: t, rodape: jac.titulo })));
    return out;
  };
  // capa e anúncio do mistério/dezena: as linhas ficam como estão (o automático não junta: "1ª Dezena" / "Nazaré…")
  const capa = { linhas: true, texto: !v ? `Santo Terço\nMistérios ${g.nome}` : comDezenas(v) ? `${/^(terço|coroa|coroinha|rosário)\b/i.test(v.nome) ? '' : 'Santo Terço\n'}${v.nome}` : `Santo Terço\n${v.nome}\nMistérios ${g.nome}`, rodape: '' };
  if (it.parte === 'abertura') {
    if (v && preenchido(v.abertura)) return [...marca([capa], 0), ...marca(pronto(doTexto(v.abertura, v.nome)), 0)];
    const creio = Ordinario.parte('creio-apostolico');
    return [
      ...marca([capa], 0),
      ...marca(pronto([{ texto: SINAL_DA_CRUZ, rodape: 'Sinal da cruz' },
        ...(creio ? continuarFalas(creio.slides).map(t => ({ texto: t, rodape: 'Creio' })) : [])]), 0, 0),
      ...marca(pronto(slidesOracao('Pai-Nosso')), 1, 1),
      ...[1, 2, 3].flatMap(k => [
        // (MAT-0032) Terço dos Homens: o versículo do Ângelus antes de cada uma das 3 Ave-Marias
        ...(v?.angelus ? marca(pronto([{ texto: versiculoAngelus(k), rodape: 'Ângelus' }]), 1 + k, 1 + k) : []),
        { ...slideAveMaria(k, 3, v?.angelus ? 'Ângelus' : 'Fé, esperança e caridade', '', soNumero), terco: { feitas: 1 + k, atual: 1 + k, grupos: f.grupos, porGrupo: f.porGrupo, pingente: f.pingente } }]),
      ...marca(pronto(slidesOracao('Glória ao Pai')), Math.min(5, f.pingente + 1)),
    ];
  }
  const total = contasDoTerco(f);
  if (it.parte === 'final') {
    // (MAT-0032) versão com lema (Terço dos Homens): o último slide é o lema, em linhas próprias, para ficar no telão no fim
    const lema = v && preenchido(v.lema) ? marca([{ linhas: true, texto: String(v.lema).trim(), rodape: v.nome }], total) : [];
    if (v && preenchido(v.final)) return [...marca(pronto(doTexto(v.final, v.nome)), total), ...lema];
    return [...marca(pronto([
      ...slidesOracao('Salve-Rainha'),
      ...(it.ladainha ? slidesOracao('Ladainha de Nossa Senhora') : []),
      { texto: SINAL_DA_CRUZ, rodape: 'Sinal da cruz' },
    ]), total), ...lema];
  }
  const m = misterioDe(it), b = contaDoPaiNosso(it.n || 1, f), dezenas = comDezenas(v);
  // versão com grupos próprios: "1ª Dezena / Nazaré: Escola da vocação", "3ª Dor / A perda do Menino Jesus" no lugar do mistério
  const titulo = dezenas ? nomeGrupo(v, it.n) : `${it.n}º Mistério ${g.um}`;
  const out = marca([dezenas ? { linhas: true, texto: [titulo, tituloDezena(v, it.n)].filter(Boolean).join('\n'), rodape: v.nome }
    : { linhas: true, texto: `${titulo}\n${m.nome}`, rodape: `Mistérios ${g.nome} · ${m.ref}` }], b);
  if (it.comBiblia && S.biblia && !dezenas) {
    const r = Biblia.resolver(S.biblia, m.ref);
    if (!r.erro) out.push(...marca(versosEmSlides(r), b));
  }
  const med = v?.meditacoes?.[(it.n || 1) - 1];
  if (preenchido(med)) out.push(...marca(pronto(doTexto(med, titulo)), b));
  const lg = idiomaDoGrupo(it, v), noIdioma = k => !!lg && rezaNoIdioma(it, k, f.porGrupo);   // (MAT-0024)
  out.push(...marca(pronto(v && preenchido(v.contaMaior) ? doTexto(v.contaMaior, `${titulo} · conta maior`) : slidesPaiNosso(noIdioma(0) ? lg : '')), b, b));
  for (let k = 1; k <= f.porGrupo; k++) {
    const s = v && preenchido(v.contasMenores) ? slideContaMenor(v.contasMenores, k, f.porGrupo, titulo, soNumero) : slideAveMaria(k, f.porGrupo, titulo, noIdioma(k) ? lg : '', soNumero);
    out.push({ ...s, terco: { feitas: b + k, atual: b + k, grupos: f.grupos, porGrupo: f.porGrupo, pingente: f.pingente } });
  }
  const depois = [...(!v || v.gloria ? slidesOracao('Glória ao Pai') : []), ...(v && preenchido(v.depois) ? doTexto(v.depois, titulo) : []), ...fim()];
  if (depois.length) out.push(...marca(pronto(depois), b + f.porGrupo + 1));
  return out;
}
function slidesAngelus(it) {
  const titulo = tempoPascal(dataDoItemTerco(it)) ? 'Regina Caeli (Rainha do Céu)' : 'Ângelus';
  return slidesOracao(titulo);
}

function resumoAngelus(it) {
  const pascal = tempoPascal(dataDoItemTerco(it));
  return { rot: 'Oração', tit: pascal ? 'Regina Caeli (no Tempo Pascal, no lugar do Ângelus)' : 'Ângelus', vazio: false };
}

// ---------- Edição (cabeçalho do item) ----------

function htmlCabTerco(it) {
  const opcoesGrupo = Object.entries(MISTERIOS).map(([k, g]) => `<option value="${k}" ${k === it.grupo ? 'selected' : ''}>Mistérios ${g.nome}</option>`).join('');
  const jac = `<option value="">— nenhuma —</option>` + Oracoes.lista.slice().sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'))
    .map(o => `<option value="${o.id}" ${o.id === it.jaculatoria ? 'selected' : ''}>${esc(o.titulo)}</option>`).join('');
  const dia = misteriosDoDia(dataDoItemTerco(it)), v = versaoTerco(it);
  const versoes = `<option value="">Tradicional</option>` + TercoVersoes.lista.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    .map(x => `<option value="${x.id}" ${x.id === it.versao ? 'selected' : ''}>${esc(x.nome)}</option>`).join('');
  const dezenas = comDezenas(v);           // versão com dezenas de tema próprio: sem mistérios nem trecho da Bíblia
  const linha2 = it.parte === 'misterio' && !dezenas
    ? `<label class="check" title="Lê o trecho da Bíblia do programa depois do anúncio do mistério"><input type="checkbox" data-campo="comBiblia" ${it.comBiblia ? 'checked' : ''}> Trecho da Bíblia</label>
       ${it.comBiblia ? `<input data-campo="ref" class="estreito" value="${esc(it.ref || '')}" placeholder="${esc(misterioDe({ ...it, ref: '' }).ref)}" title="Vazio: o trecho de costume">` : ''}`
    : it.parte === 'final' && !(v && preenchido(v.final))
      ? `<label class="check"><input type="checkbox" data-campo="ladainha" ${it.ladainha ? 'checked' : ''}> Ladainha de Nossa Senhora</label>`
      : '';
  return `<div class="cab-linha"><span class="tag t-terco">Terço</span>
      <label class="check" title="Versões do terço com outros textos (Ajustes → 📿 Terço → Versões do terço)">Versão <select data-campo="versao" class="estreito">${versoes}</select></label>
      ${dezenas ? '' : `<select data-campo="grupo" class="estreito">${opcoesGrupo}</select>`}
      ${!dezenas && it.grupo !== dia ? `<span class="sutil pequeno">(o do dia: ${MISTERIOS[dia].nome})</span>` : ''}
      ${v && !v.gloria ? '' : `<label class="check" title="Oração depois do Glória, em cada mistério (cadastre outras em Orações)">Depois do Glória <select data-campo="jaculatoria" class="estreito">${jac}</select></label>`}
      ${linha2}</div>
    <div class="cab-linha"><label class="check" title="Slide específico: a oração inteira em cada conta (como sempre foi). Slide padrão: só o número grande (1ª, 2ª…) com as contas acendendo — vale para o terço inteiro">Ave-Marias no telão
      <select data-campo="aveNumero" class="estreito"><option value="" ${it.aveNumero ? '' : 'selected'}>Slide específico (a oração inteira)</option><option value="numero" ${it.aveNumero ? 'selected' : ''}>Slide padrão (só o número)</option></select></label></div>
    ${v?.idiomas ? htmlIdiomasTerco(it, v) : ''}
    ${it.comBiblia && !S.biblia ?'<p class="sutil pequeno" style="margin:0">Sem Bíblia no programa: o trecho não entra.</p>' : ''}
    ${htmlHistoriaTerco(v)}
    <p class="sutil pequeno" style="margin:0">Cada <b>Próximo</b> avança uma Ave-Maria; o telão mostra a dezena com a conta da vez acesa. As escolhas acima valem para o terço inteiro.</p>
    <div class="cab-linha"><label class="check" title="No telão, durante o terço: Nossa Senhora no canto de baixo à esquerda e o terço que vai se preenchendo à direita (este computador)"><input type="checkbox" data-tercocantos ${S.config.tercoCantos !== false ? 'checked' : ''}> Imagens nos cantos (Nossa Senhora e o terço que se preenche)</label>
      <button type="button" data-tercoimg title="Uma imagem sua de Nossa Senhora para o canto de baixo à esquerda (PNG ou JPG, de preferência com fundo transparente)">🖼 ${S.config.tercoImagem ? 'Trocar' : 'Escolher'} a imagem de Nossa Senhora…</button>
      ${S.config.tercoImagem ? '<button type="button" data-tercoimg-padrao title="Volta para o desenho que vem com o programa">Usar a padrão</button>' : ''}</div>
    ${S.config.tercoCantos !== false ? htmlLadoTerco() : ''}`;
}

// (MAT-0024) 🌐 Terço com idiomas: no mistério, o idioma dele; em qualquer item, o que se reza no idioma (vale para o terço todo)
function htmlIdiomasTerco(it, v) {
  const f = formaTerco(v), modo = it.idiomaModo || 'primeira', langs = idiomasDisponiveis();
  const selModo = `<label class="check" title="O que se reza no idioma em cada mistério (vale para o terço inteiro)">No idioma:
      <select data-campo="idiomaModo" class="estreito">${MODOS_IDIOMA.map(([k, t]) => `<option value="${k}" ${k === modo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${modo === 'marcar' ? '' : `<label class="check"><input type="checkbox" data-campo="idiomaPN" ${it.idiomaPN !== false ? 'checked' : ''}> e o Pai-Nosso</label>`}`;
  const dica = `<p class="sutil pequeno" style="margin:0">Glória, oração de Fátima, anúncio dos mistérios, abertura e encerramento ficam em português.
    Para outro idioma, crie em 🙏 Orações a "Pai-Nosso (Coreano)" e a "Ave-Maria (Coreano)" — ele aparece aqui.</p>`;
  if (it.parte !== 'misterio') return `<div class="cab-linha">🌐 ${selModo}<span class="sutil pequeno">O idioma de cada mistério se escolhe no próprio mistério.</span></div>${dica}`;
  const atual = idiomaDoGrupo(it, v);
  const lista = atual && !langs.includes(atual) ? [...langs, atual] : langs;
  const opts = `<option value="${SO_PORTUGUES}" ${atual ? '' : 'selected'}>Só português</option>` +
    lista.map(l => `<option value="${esc(l)}" ${l === atual ? 'selected' : ''}>${esc(l)}${langs.includes(l) ? '' : ' (sem as orações)'}</option>`).join('');
  const marcas = modo === 'marcar' && atual
    ? `<div class="cab-linha"><span class="pequeno">Em ${esc(atual)}:</span>` + [...Array(f.porGrupo + 1).keys()].map(k =>
        `<label class="check" title="${k ? k + 'ª Ave-Maria' : 'Pai-Nosso'}"><input type="checkbox" data-campo="idiomaMarca" data-n="${k}" ${rezaNoIdioma(it, k, f.porGrupo) ? 'checked' : ''}> ${k ? k + 'ª AM' : 'Pai-Nosso'}</label>`).join('') + '</div>'
    : '';
  return `<div class="cab-linha">🌐 <label class="check" title="Idioma deste mistério (os que existem em Orações)">Idioma deste mistério
      <select data-campo="idioma" class="estreito">${opts}</select></label> ${selModo}</div>${marcas}
    ${atual ? `<p class="sutil pequeno" style="margin:0">Em ${esc(atual)}: ${descricaoIdioma(it, f)}.</p>` : ''}${dica}`;
}

// (1.9.26, pedido do usuário) 📖 História deste terço: de onde veio, e onde pesquisar mais (versão com o campo "historia")
const HISTORIA_TRADICIONAL = {
  historia: 'O Rosário nasceu na Idade Média, quando os fiéis que não sabiam ler os 150 Salmos rezavam 150 Ave-Marias, contadas em contas. A tradição o liga a São Domingos (século XIII), e a forma de hoje foi fixada pelo Papa São Pio V em 1569. Em 2002, São João Paulo II acrescentou os Mistérios Luminosos. O terço é a quarta parte do Rosário: cinco mistérios, com um Pai-Nosso, dez Ave-Marias e o Glória em cada um.',
  referencia: 'São João Paulo II, Carta Apostólica "Rosarium Virginis Mariae" (2002); Catecismo da Igreja Católica, nº 971 e 2708.' };
function htmlHistoriaTerco(v) {
  const h = v && preenchido(v.historia) ? v : !v ? HISTORIA_TRADICIONAL : null;
  if (!h) return '';
  const ps = String(h.historia).trim().split(/\n\s*\n/).map(p => `<p class="pequeno" style="margin:4px 0">${esc(p)}</p>`).join('');
  return `<details class="terco-historia"><summary>📖 História deste terço</summary>${ps}
    ${preenchido(h.referencia) ? `<p class="sutil pequeno" style="margin:4px 0">🔎 Para pesquisar: ${esc(h.referencia)}</p>` : ''}</details>`;
}

// Texto para imprimir (sem repetir as 10 Ave-Marias)
function textoTercoParaPapel(it) {
  const g = MISTERIOS[it.grupo] || MISTERIOS.gozosos;
  const jac = it.jaculatoria && Oracoes.lista.find(o => o.id === it.jaculatoria), v = versaoTerco(it);
  const primeira = t => String(t || '').trim().split('\n')[0].replace(/^\s*([PTLCD]\.|—)\s*/, '');
  const sub = v && comDezenas(v) ? v.nome : `${v ? v.nome + ' · ' : ''}Mistérios ${g.nome}`;
  if (it.parte === 'abertura') return v && preenchido(v.abertura) ? `${sub}\n${v.abertura.trim()}` : `${v ? v.nome + ' · ' : ''}Mistérios ${g.nome}\nSinal da cruz · Creio · Pai-Nosso · 3 Ave-Marias · Glória`;
  if (it.parte === 'final') return v && preenchido(v.final) ? v.final.trim() : `Salve-Rainha${it.ladainha ? ' · Ladainha de Nossa Senhora' : ''} · Sinal da cruz`;
  const m = misterioDe(it);
  if (!v) return `${m.nome} (${m.ref})\nPai-Nosso · 10 Ave-Marias · Glória${jac ? ' · ' + jac.titulo : ''}`;
  const med = v.meditacoes?.[(it.n || 1) - 1];
  return [comDezenas(v) ? `${nomeGrupo(v, it.n)}${tituloDezena(v, it.n) ? ' — ' + tituloDezena(v, it.n) : ''}` : `${m.nome} (${m.ref})`, preenchido(med) ? med.trim() : '',
    `${preenchido(v.contaMaior) ? primeira(v.contaMaior) : 'Pai-Nosso'} · ${formaTerco(v).porGrupo}× ${preenchido(v.contasMenores) ? primeira(v.contasMenores).replace(/\(\s*\d+\s*x\s*\)/i, '').trim() : 'Ave-Maria'}` +
      `${v.gloria ? ' · Glória' + (jac ? ' · ' + jac.titulo : '') : ''}${preenchido(v.depois) ? ' · ' + primeira(v.depois) : ''}`,
    idiomaDoGrupo(it, v) ? `🌐 Em ${idiomaDoGrupo(it, v)}: ${descricaoIdioma(it, formaTerco(v))}` : ''].filter(Boolean).join('\n');
}

function adicionarTercoAoRoteiro() {
  const novos = itensDoTerco(deIso(infoRoteiro(S.roteiro).iso || isoData(new Date())));
  const pos = adicionarAoRoteiro(novos[0]);
  S.roteiro.itens.splice(pos + 1, 0, ...novos.slice(1));
  salvarRoteiro();
  abrirItem(novos[0], pos);
}

function novoRoteiroTerco(versaoId = '') {
  const hoje = new Date(), v = TercoVersoes.lista.find(x => x.id === versaoId);
  const r = novoRoteiro(`Terço${v ? ' — ' + v.nome : ''} ${hoje.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`);
  r.data = isoData(hoje);
  r.itens = itensDoTerco(hoje, versaoId);
  S.roteiros.push(r);
  DB.salvar('roteiros', r);
  trocarRoteiro(r);
  mostrarAba('roteiros');
  abrirItem(r.itens[0], 0);
  toast(comDezenas(v) ? `Terço ${v.nome} montado.` : `Terço montado com os Mistérios ${MISTERIOS[r.itens[0].grupo].nome}. Dá para trocar no item.`);
}

// Ajustes → 📿 Terço (as mesmas opções do cabeçalho do item, com a prévia da imagem)
function renderTercoAjustes() {
  const el = $('#tercoAjustes');
  if (!el) return;
  const img = S.config.tercoImagem || 'img/nossa-senhora-terco.svg';
  const versoes = TercoVersoes.lista.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const modelo = S.config.tercoModelo || 'redondo', contas = S.config.tercoContas || 'lisas';
  el.innerHTML = `
    <h4 style="margin:4px 0">Versões do terço</h4>
    <p class="sutil pequeno">Terços com outros textos — pelos Filhos, da Misericórdia… Cada parte pode trocar o texto; o que ficar vazio é o
      tradicional. No roteiro, escolha a versão no cabeçalho de qualquer item do terço. Vão para os outros computadores pela nuvem.</p>
    <div class="tv-lista">${versoes.length ? versoes.map(x => `<div class="linha tv-item"><b>📿 ${esc(x.nome)}</b>
        <span class="sutil pequeno">${comDezenas(x) ? `${formaTerco(x).grupos} × ${formaTerco(x).porGrupo} contas` : x.grupo ? 'Mistérios ' + MISTERIOS[x.grupo].nome : 'mistérios do dia'}</span><span class="espaco"></span>
        <button type="button" data-tv-roteiro="${x.id}" title="Cria um roteiro novo com o terço nesta versão">Novo roteiro</button>
        <button type="button" data-tv-editar="${x.id}">✎ Editar</button></div>`).join('')
      : '<p class="sutil pequeno">Nenhuma versão ainda: só o terço tradicional.</p>'}</div>
    <div class="linha"><button type="button" data-tv-nova>＋ Nova versão</button>
      <button type="button" data-tv-importar title="Arquivo .json de versão do terço (como os de canto)">📥 Importar de arquivo…</button></div>
    <hr style="margin:12px 0;border:0;border-top:1px solid var(--borda)">
    <label class="check"><input type="checkbox" data-tercocantos ${S.config.tercoCantos !== false ? 'checked' : ''}> Imagens nos cantos de baixo durante o terço</label>
    <p class="sutil pequeno">À esquerda, Nossa Senhora; à direita, o desenho do terço que vai se preenchendo conforme se reza (contas rezadas
      em dourado, a da vez acesa). O texto desvia das imagens; as imagens de baixo da comunidade dão lugar às do terço só durante o terço.</p>
    ${htmlLadoTerco()}
    <h4 style="margin:8px 0 4px">Desenho do terço</h4>
    <div class="terco-modelos">${TERCO_MODELOS.map(m => cartaoTerco('modelo', m, modelo === m.id, { modelo: m.id, contas })).join('')}</div>
    <h4 style="margin:8px 0 4px">Contas</h4>
    <div class="terco-modelos">${TERCO_CONTAS.map(c => cartaoTerco('contas', c, contas === c.id, { modelo, contas: c.id })).join('')}</div>
    <div class="linha" style="align-items:flex-end;gap:14px;margin-top:10px">
      <img src="${esc(img)}" alt="" style="height:150px;background:#4a1016;border-radius:8px;padding:6px">
      <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-start">
        <button type="button" data-tercoimg>🖼 ${S.config.tercoImagem ? 'Trocar' : 'Escolher'} a imagem de Nossa Senhora…</button>
        ${S.config.tercoImagem ? '<button type="button" data-tercoimg-padrao>Usar a padrão (o desenho do programa)</button>' : '<span class="sutil pequeno">Agora: o desenho que vem com o programa.</span>'}
        <span class="sutil pequeno">De preferência PNG com fundo transparente. Fica neste computador.</span>
      </div>
    </div>
    <p class="sutil pequeno">Também dá para mudar no cabeçalho de qualquer item do terço no roteiro. A letra, as cores e as margens seguem
      a 🎨 Aparência do telão.</p>`;
}
// (MAT-0032) Onde fica o desenho do terço: à direita com Nossa Senhora à esquerda (como sempre), ou no canto de baixo à
// esquerda, ficando na tela as imagens do layout da celebração (a da direita)
function htmlLadoTerco() {
  const esq = S.config.tercoLado === 'esquerda';
  return `<div class="cab-linha"><label class="check" title="Vale para este computador">Desenho do terço
    <select data-tercolado class="estreito"><option value="direita" ${esq ? '' : 'selected'}>à direita, com Nossa Senhora à esquerda</option>
      <option value="esquerda" ${esq ? 'selected' : ''}>à esquerda, com o layout da celebração na tela</option></select></label></div>`;
}

// Cartão de escolha com o desenho de exemplo (no meio da 3ª dezena: 1ª e 2ª rezadas, a da vez acesa)
function cartaoTerco(campo, op, escolhido, opc) {
  const svg = svgTerco(31, 31, { ...opc, vez: S.config.corRotulo, linha: '#ffffff' });
  return `<button type="button" class="terco-modelo${escolhido ? ' escolhido' : ''}" data-terco-${campo}="${op.id}" aria-pressed="${escolhido}">
    <img alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}"><span>${esc(op.nome)}</span></button>`;
}
const atualizarTercoTelas = () => { renderTercoAjustes(); if (S.atual?.item?.tipo === 'terco') renderCabecalho(); };

// Editor de uma versão do terço
let tvEditando = null;
function abrirEditorVersaoTerco(id) {
  const v = TercoVersoes.lista.find(x => x.id === id);
  tvEditando = v ? structuredClone(v) : VERSAO_VAZIA();
  const f = $('#formTercoVersao'), x = tvEditando;
  for (const k of ['nome', 'grupo', 'abertura', 'contaMaior', 'contasMenores', 'depois', 'final', 'rotulo', 'historia', 'referencia']) f[k].value = x[k] || '';
  const fo = formaTerco(x);
  f.grupos.value = fo.grupos; f.contas.value = fo.porGrupo; f.pingente.value = fo.pingente;
  renderGruposEditor(x.titulos || [], x.meditacoes || []);
  f.gloria.checked = x.gloria !== false;
  f.querySelector('.tv-med').open = [...(x.meditacoes || []), ...(x.titulos || [])].some(preenchido);
  $('#btnTercoVersaoExcluir').hidden = !v;
  const dlg = $('#dlgTercoVersao');
  dlg.returnValue = '';
  dlg.showModal();
  f.nome.focus();
}
// (1.9.26) campos de título e meditação, um par para cada grupo (o número de grupos é o do formulário)
function renderGruposEditor(titulos, meditacoes) {
  const f = $('#formTercoVersao'), n = limitar(f.grupos.value, 1, 15, 5), rot = f.rotulo.value.trim();
  const ord = k => ordinalGrupo(rot || 'Mistério', k);
  $('#tvGrupos').innerHTML = Array.from({ length: n }, (_, i) => `
    <label class="campo">${ord(i + 1)} — título <small class="sutil">(opcional)</small><input name="tit${i + 1}" value="${esc(titulos[i] || '')}" placeholder="${rot ? '' : `vazio: o ${i + 1}º mistério do dia`}"></label>
    <label class="campo">${ord(i + 1)} — meditação <textarea name="med${i + 1}" rows="3">${esc(meditacoes[i] || '')}</textarea></label>`).join('');
}
const gruposDoEditor = () => {
  const f = $('#formTercoVersao'), n = limitar(f.grupos.value, 1, 15, 5);
  return { titulos: Array.from({ length: n }, (_, i) => (f['tit' + (i + 1)]?.value || '').trim()),
    meditacoes: Array.from({ length: n }, (_, i) => (f['med' + (i + 1)]?.value || '').replace(/\r/g, '').trim()) };
};

// Depois de mudar as versões: o roteiro aberto mostra os textos novos
function aposMudarVersoesTerco() {
  salvarTercoVersoes();
  atualizarTercoTelas();
  if (S.atual?.item?.tipo === 'terco') atualizarSlides();
  if (typeof renderRoteiroLista === 'function') renderRoteiroLista();
}
function ligarVersoesTerco() {
  const f = $('#formTercoVersao');
  f.addEventListener('submit', e => {
    if (e.submitter?.value !== 'salvar') return;
    const x = tvEditando;
    for (const k of ['nome', 'grupo', 'abertura', 'contaMaior', 'contasMenores', 'depois', 'final', 'rotulo', 'historia', 'referencia']) x[k] = f[k].value.replace(/\r/g, '').trim();
    x.grupos = limitar(f.grupos.value, 1, 15, 5); x.contas = limitar(f.contas.value, 1, 15, 10); x.pingente = limitar(f.pingente.value, 0, 6, 4);
    Object.assign(x, gruposDoEditor());
    x.gloria = f.gloria.checked;
    const i = TercoVersoes.lista.findIndex(v => v.id === x.id);
    if (i >= 0) TercoVersoes.lista[i] = x; else TercoVersoes.lista.push(x);
    aposMudarVersoesTerco();
    toast(`📿 Versão "${x.nome}" salva.`);
  });
  // mudou o número de grupos ou o nome do grupo: refaz os campos sem perder o que já foi escrito
  for (const k of ['grupos', 'rotulo']) f[k].addEventListener('input', () => { const g = gruposDoEditor(); renderGruposEditor(g.titulos, g.meditacoes); });
  $('#btnTercoVersaoExcluir').addEventListener('click', () => {
    const x = tvEditando;
    if (!x || !confirm(`Excluir a versão do terço "${x.nome}"? (Nos outros computadores também.)\nOs roteiros que a usam voltam ao terço tradicional.`)) return;
    TercoVersoes.lista = TercoVersoes.lista.filter(v => v.id !== x.id);
    $('#dlgTercoVersao').close();
    aposMudarVersoesTerco();
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-tv-nova], [data-tv-editar], [data-tv-roteiro], [data-tv-importar]');
    if (!b) return;
    if (b.matches('[data-tv-nova]')) return abrirEditorVersaoTerco('');
    if (b.matches('[data-tv-editar]')) return abrirEditorVersaoTerco(b.dataset.tvEditar);
    if (b.matches('[data-tv-roteiro]')) { $('#dlgAjustes')?.close(); return novoRoteiroTerco(b.dataset.tvRoteiro); }
    importarVersoesTerco();
  });
}
// Arquivo .json { app: 'MiguelAngelus', tipo: 'terco-versoes', versoes: [...] } — a de mesmo nome é substituída (pergunta antes)
function importarVersoesTerco() {
  const inp = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  inp.onchange = async () => {
    const f = inp.files[0];
    if (!f) return;
    let d;
    try { d = JSON.parse(await f.text()); } catch (_) { return toast('Esse arquivo não é de versão do terço.'); }
    const lista = d?.tipo === 'terco-versoes' && Array.isArray(d.versoes) ? d.versoes : null;
    if (!lista?.length) return toast('Esse arquivo não é de versão do terço.');
    let n = 0;
    for (const novo of lista) {
      if (!preenchido(novo.nome)) continue;
      const v = { ...VERSAO_VAZIA(), ...novo, id: uid() };
      const ng = formaTerco(v).grupos;
      v.meditacoes = Array.from({ length: ng }, (_, i) => String(novo.meditacoes?.[i] || ''));
      v.titulos = Array.from({ length: ng }, (_, i) => String(novo.titulos?.[i] || ''));
      const igual = TercoVersoes.lista.findIndex(x => x.nome.toLowerCase() === v.nome.toLowerCase());
      if (igual >= 0) {
        if (!confirm(`Já existe a versão "${TercoVersoes.lista[igual].nome}". Substituir pelos textos do arquivo?`)) continue;
        v.id = TercoVersoes.lista[igual].id;              // os roteiros que já usam continuam ligados a ela
        TercoVersoes.lista[igual] = v;
      } else TercoVersoes.lista.push(v);
      n++;
    }
    if (!n) return;
    aposMudarVersoesTerco();
    toast(`📿 ${n === 1 ? 'Versão do terço importada' : n + ' versões do terço importadas'}.`);
  };
  inp.click();
}

// Imagens do terço no telão (1.6.15): liga/desliga e imagem própria de Nossa Senhora (ficam na config deste computador)
document.addEventListener('change', e => {
  if (e.target.matches?.('[data-tercolado]')) {
    S.config.tercoLado = e.target.value; salvarConfig(); enviarConfigTelao(); atualizarTercoTelas(); return;
  }
  if (!e.target.matches?.('[data-tercocantos]')) return;
  S.config.tercoCantos = e.target.checked; salvarConfig(); enviarConfigTelao(); atualizarTercoTelas();
});
document.addEventListener('click', e => {
  const m = e.target.closest('[data-terco-modelo], [data-terco-contas]');
  if (m) {
    if (m.dataset.tercoModelo) S.config.tercoModelo = m.dataset.tercoModelo; else S.config.tercoContas = m.dataset.tercoContas;
    salvarConfig(); enviarConfigTelao(); atualizarTercoTelas();
    return;
  }
  if (e.target.closest('[data-tercoimg-padrao]')) { S.config.tercoImagem = ''; salvarConfig(); enviarConfigTelao(); atualizarTercoTelas(); return; }
  if (!e.target.closest('[data-tercoimg]')) return;
  const inp = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
  inp.onchange = async () => {
    const f = inp.files[0];
    if (!f || !/^image\//.test(f.type)) return;
    // reduz para no máximo 700 px de altura (a config vai para o telão a cada mudança)
    const url = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f); });
    const img = await new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = url; });
    const esc = Math.min(1, 700 / img.height), c = document.createElement('canvas');
    c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    S.config.tercoImagem = c.toDataURL('image/png'); salvarConfig(); enviarConfigTelao(); atualizarTercoTelas();
    toast('🖼 Imagem de Nossa Senhora do terço trocada.');
  };
  inp.click();
});