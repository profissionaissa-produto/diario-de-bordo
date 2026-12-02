// Configuração de domínio, papéis e mapeamentos de negócio.

export const ALLOWED_DOMAIN = "profissionaissa.com";

// Admins veem todos os closers / ambos os segmentos.
// Padrão abaixo; env ADMIN_EMAILS (CSV) sobrescreve se definida.
const DEFAULT_ADMINS = [
  "marcio.spagnolo@profissionaissa.com",
  "crm.psa@profissionaissa.com",
  "mattheus.santos@profissionaissa.com",
  "leonardo.moreira@profissionaissa.com",
  // Entrou em 27/11/2026. O e-mail foi conferido na lista de owners do
  // HubSpot antes de entrar aqui: errar uma letra não dá erro em lugar
  // nenhum, a pessoa só continua sem acesso e ninguém sabe por quê.
  "emanuelle.smaniotto@profissionaissa.com",
];
export const ADMIN_EMAILS = (process.env.ADMIN_EMAILS
  ? process.env.ADMIN_EMAILS.split(",")
  : DEFAULT_ADMINS
)
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

// Funil do HubSpot de cada segmento. Não existe funil "Farmer" na conta
// (conferido), então o segmento aponta para o funil de Vendas B2B.
// ponytail: isso vem de quando Farmer era um time de closers do B2B. Agora
// Farmer é o time de CS, e o funil dos negócios deles precisa ser confirmado —
// enquanto não for, a tabela deles mostra os deals que tiverem no B2B.
export const PIPELINES_POR_SEG = {
  B2B: ["default"],
  B2C: ["725182862"],
  Farmer: ["default"],
};

// Pipelines que contam como "funil de closer" (id do HubSpot -> rótulo do segmento).
export const CLOSER_PIPELINES = { default: "B2B", "725182862": "B2C" };

// Closers por segmento (ownerId do HubSpot). Define quem aparece no seletor do admin
// quando B2B ou B2C está selecionado. Ids confirmados na conta.
// Nome fica aqui de propósito: buscar os owners no HubSpot a cada tela pagina
// centenas de registros e consome a cota diária da API à toa.
// As tramitações são do processo de CS, que no Diário é o segmento Farmer.
export const SEG_TRAMITACOES = "Farmer";

// Equipes dentro de um segmento. Quem ainda não tem equipe aparece só em
// "Todas": some de um filtro de equipe, então as telas mostram quantos estão
// nessa situação em vez de deixar gente desaparecer calada.
// O B2B saiu daqui em 03/11/2026: Dani e Vince viraram um squad só, e segmento
// sem equipe some do filtro em vez de mostrar uma pílula única sem função.
export const EQUIPES = {
  // A Leticia saiu em 03/11/2026 e voltou em 17/11/2026 com um time novo.
  // O squad da Katyeli deixou de existir em 02/12/2026: ela migrou para closer
  // do B2B e o time dela passou para a Camila.
  Farmer: ["Camila", "Leticia"],
};

export const CLOSERS = {
  // Squad único desde 03/11/2026. Sem `equipe`: o B2B não está mais dividido.
  B2B: [
    { id: "80454588", nome: "João Gabriel Marins Pereira" },
    { id: "92333469", nome: "Rafael Oliveira Alves" },
    { id: "80454586", nome: "Rafael Teixeira" },
    { id: "86859895", nome: "Mateus Mariano" },
    { id: "80454576", nome: "Eduardo Vince" },
    { id: "80454584", nome: "Cesar Luiz dos Santos Filho" },
    { id: "79760744", nome: "Diego Iram Conceição da Silva" },
    { id: "85002012", nome: "Bruna Machado" },
    { id: "87159365", nome: "João Lucas Backmann" },
    // Veio do Farmer em 03/11/2026 e passou a atuar como closer comum: saiu de
    // LIDERES junto, então não aprova mais briefing de ninguém.
    { id: "80454577", nome: "Daniel Bento Sias" },
    // Migraram do Farmer em 02/12/2026. Ids conferidos nos owners do HubSpot
    // na mesma data, os três ativos. Saíram da lista do Farmer: aparecer nos
    // dois lugares daria carteira e funil para a mesma pessoa.
    //
    // A Katyeli liderava um squad, e ele foi para a Camila junto. Ela saiu de
    // LIDERES_EQUIPE: aqui ela é closer comum e não aprova briefing de
    // ninguém.
    { id: "89632472", nome: "Maria Eduarda Porto Guimaraes" },
    { id: "98715090", nome: "Vitor França Martini" },
    { id: "80454582", nome: "Katyeli Ceroni Madril" },
  ],
  // Time de CS (farmers). Ids confirmados um a um nos owners do HubSpot.
  // Squads redistribuídos em 03/11/2026: ninguém mais fora de equipe.
  Farmer: [
    // Eram o squad da Katyeli até 02/12/2026, quando ela migrou para closer do
    // B2B e o time passou para a Camila.
    { id: "93599591", nome: "Bruna Halfen Saraiva", equipe: "Camila" },
    { id: "85846971", nome: "Francielle Teles Lenz", equipe: "Camila" },
    { id: "94316537", nome: "Maria Julia Heredia Beck de Azevedo", equipe: "Camila" },
    // A Maria Eduarda saiu daqui em 02/12/2026: migrou para closer do B2B.

    { id: "88200239", nome: "Luiza Teixeira Basteiro Rodriguez", equipe: "Camila" },
    { id: "92704130", nome: "Talita Santos Cruz", equipe: "Camila" },
    { id: "81033487", nome: "Gustavo Stivanin Pacheco", equipe: "Camila" },
    // O Leonardo Bitencourt Machado saiu daqui em 02/12/2026: migrou para
    // closer do B2C.

    // Squad da Leticia, de volta desde 17/11/2026. O Vitor saiu em 02/12/2026
    // para ser closer do B2B, e o João Paulo entrou no lugar dele, vindo do
    // B2C. Id conferido nos owners do HubSpot na mesma data, ativo.
    { id: "88628309", nome: "João Paulo da Silveira Araújo", equipe: "Leticia" },
    { id: "94028856", nome: "Andrei Felippe Freitas de Mello", equipe: "Leticia" },
    { id: "97204561", nome: "Juliano Machado Marques", equipe: "Leticia" },
  ],
  B2C: [
    { id: "99956263", nome: "Indira Bauer" },
    { id: "99230962", nome: "Andrea Maria de Vargas" },
    { id: "79760676", nome: "Amanda de Oliveira" },
    { id: "79760746", nome: "Mayda Quadros" },
    { id: "89632494", nome: "Willker Santos Belous" },
    // O João Paulo saiu daqui em 02/12/2026: foi para o squad da Leticia.
    { id: "88628313", nome: "Gabrielly Milani da Silva" },
    // Veio do Farmer, squad da Camila, em 02/12/2026. Id conferido nos owners
    // do HubSpot na data, ativo.
    { id: "97763591", nome: "Leonardo Bitencourt Machado" },
  ],
};

// Derivados de CLOSERS: acrescentar um segmento acima basta, sem mexer aqui.
export const SEGMENTOS = Object.keys(CLOSERS);

// Seguimento financeiro. Não entra em CLOSERS de propósito: SEGMENTOS é a
// lista de funis de venda, e cada entrada dela precisa de funil em
// PIPELINES_POR_SEG. O financeiro não vende, trabalha os tickets de CS que já
// foram vendidos, então ganharia um funil falso e uma aba de negócios vazia.
export const SEG_FINANCEIRO = "Financeiro";

// Ids medidos um a um nos owners do HubSpot em 08/11/2026, os dois ativos.
// Cuidado com a Yaskara: há duas homônimas desativadas no cadastro, 81099536 e
// 81189518. A ativa é a de baixo, e owner desativado quebra calado.
export const FINANCEIRO = [
  { id: "86184663", nome: "Yaskara Concato" },
  { id: "84793065", nome: "Rafael de Azevedo Charlau" },
];

export const FINANCEIRO_IDS = FINANCEIRO.map((p) => p.id);
export const ehDoFinanceiro = (ownerId) => FINANCEIRO_IDS.includes(String(ownerId));

// Onboarding. É para ela que vai a tarefa de cobrar a NF do palestrante,
// porque é quem fala com o palestrante. Id medido na mesma rodada, ativo.
export const OWNER_ONBOARDING = "86256444"; // Ana Carolina Vaz

// Segmentos que têm lista de estratégia para curar. É mais largo do que
// SEGMENTOS porque o financeiro também cobra com estratégia por tentativa,
// mesmo sem ter funil de venda.
export const SEGMENTOS_ESTRATEGIA = [...SEGMENTOS, SEG_FINANCEIRO];

export const CLOSERS_BY_SEG = Object.fromEntries(
  SEGMENTOS.map((s) => [s, CLOSERS[s].map((c) => c.id)])
);

export const EQUIPES_DE = (seg) => EQUIPES[seg] || [];

export const EQUIPE_CLOSER = Object.fromEntries(
  SEGMENTOS.flatMap((s) => CLOSERS[s].filter((c) => c.equipe).map((c) => [c.id, c.equipe]))
);

// Quantas empresas o dia traz, quando é diferente das 20 do padrão. É por
// equipe, não por pessoa: quem entrar no squad já nasce com a cota dele, e
// ninguém precisa lembrar de cadastrar nome novo aqui.
export const COTA_POR_EQUIPE = { Leticia: 50 };

// A exceção de alguém dentro do squad. Existe porque a cota da equipe é a
// regra e a da pessoa é o caso: deixar a regra na tabela de cima e a exceção
// aqui evita que um nome novo no squad herde, sem querer, a cota de um colega.
//
// Juliano Machado Marques entrou em 02/12/2026 com 20 em vez das 50 da
// Leticia, por decisão do usuário.
export const COTA_POR_PESSOA = { 97204561: 20 };

export const cotaDoFarmer = (ownerId, padrao) =>
  COTA_POR_PESSOA[String(ownerId)] ||
  COTA_POR_EQUIPE[EQUIPE_CLOSER[String(ownerId)]] ||
  padrao;

// Closers de um segmento, opcionalmente de uma equipe. Equipe inválida (ou
// ausente) devolve o time inteiro.
export function closersDe(seg, equipe) {
  const lista = CLOSERS[seg] || [];
  if (!equipe || !EQUIPES_DE(seg).includes(equipe)) return lista;
  return lista.filter((c) => c.equipe === equipe);
}

// Quantos ainda estão sem equipe num segmento que já tem equipes definidas.
export function semEquipe(seg) {
  if (EQUIPES_DE(seg).length === 0) return 0;
  return (CLOSERS[seg] || []).filter((c) => !c.equipe).length;
}

// Líderes são closers com funil próprio que também aprovam, reprovam e editam
// os briefings do time deles — diferente do admin, que alcança todos os
// segmentos. O valor é o segmento que a pessoa lidera.
// Eduardo, Cesar e Diego também são closers do B2B (constam em CLOSERS); o Nicollas
// apenas lidera o B2C, sem funil próprio.
// O valor pode ser um segmento ou uma lista deles. O Cesar liderava B2B e
// Farmer quando Farmer era um grupo de closers no mesmo funil; desde a
// reorganização de 22/09/2026, Farmer é o time de CS e não é dele.
export const LIDERES = {
  "eduardo.vince@profissionaissa.com": "B2B",
  "cesar.filho@profissionaissa.com": "B2B",
  "diego.conceicao@profissionaissa.com": "B2B",
  "nicollas.lenuzza@profissionaissa.com": "B2C",
  // O Daniel Sias saiu daqui em 03/11/2026: virou closer de B2B e não aprova
  // mais briefing.
  // Lideram o Farmer sem funil próprio, como o Nicollas no B2C.
  "ana.machado@profissionaissa.com": "Farmer",
  // O Leandro é gestor da Katyeli e da Camila. Em 17/11/2026 entrou a terceira
  // equipe, a da Leticia, e ele continua alcançando o segmento inteiro, ou
  // seja, passou a aprovar também o squad dela. Se a Leticia não responder a
  // ele, o certo é tirá-lo daqui e pôr os três squads em LIDERES_EQUIPE, que
  // precisaria aceitar mais de uma equipe por pessoa.
  "leandro.bengochea@profissionaissa.com": "Farmer",
};

// Quem cadastra estratégia nova, e em qual segmento. É mais estreito do que
// liderar: liderar o segmento não dá esse direito, senão todo líder passaria a
// mexer na lista que o time inteiro usa.
export const CURADORES_ESTRATEGIA = {
  "cesar.filho@profissionaissa.com": "B2B",
  "ana.machado@profissionaissa.com": "Farmer",
};

export const segCuradoPor = (email) =>
  CURADORES_ESTRATEGIA[String(email || "").toLowerCase()] || null;

// Liderança de uma equipe, não do segmento inteiro: aprova, reprova e edita
// só os briefings da própria equipe. Diferente de LIDERES, que alcança o
// segmento todo. E-mails conferidos nos owners do HubSpot.
export const LIDERES_EQUIPE = {
  // A Katyeli saiu daqui em 02/12/2026: virou closer do B2B e o squad dela
  // passou para a Camila, que agora responde pelos dois times juntos.
  "camila.fay@profissionaissa.com": { seg: "Farmer", equipe: "Camila" },
  // Voltou em 17/11/2026 com o squad. Owner 80454607, Leticia Silva dos
  // Santos, ativa. O e-mail é o mesmo de quando ela liderou antes.
  "leticia.santos@profissionaissa.com": { seg: "Farmer", equipe: "Leticia" },
};

export const equipeLideradaPor = (email) =>
  LIDERES_EQUIPE[String(email || "").toLowerCase()] || null;

// Quem entra no Google com um e-mail diferente do que está cadastrado no owner
// do HubSpot. Sem isto o login morre em "sem cadastro no HubSpot", porque a
// busca é feita pelo e-mail. Conferido owner a owner na API.
// Hoje está vazio: os dois casos suspeitos (Francielle Sotoriva e Rafael
// Brack) foram conferidos e o login bate com o owner. O mecanismo fica porque
// o problema é real e silencioso — quem cair nele simplesmente não entra.
export const OWNER_POR_EMAIL = {};

// Sempre uma lista, para quem consome não precisar saber da diferença.
export const segLideradoPor = (email) => {
  const v = LIDERES[String(email || "").toLowerCase()];
  if (!v) return null;
  return Array.isArray(v) ? v : [v];
};

export const NOME_CLOSER = Object.fromEntries(
  SEGMENTOS.flatMap((s) => CLOSERS[s].map((c) => [c.id, c.nome]))
);

export const SEG_CLOSER = Object.fromEntries(
  SEGMENTOS.flatMap((s) => CLOSERS[s].map((c) => [c.id, s]))
);

// Etapas de Ganho/Fechado/Perdido a EXCLUIR da contagem de "ativo no funil".
// As flags nativas do HubSpot (hs_is_closed / isClosed) estão inconsistentes nesta
// conta (ex: a etapa "Ganho / Contrato assinado" não é marcada como fechada), então
// listamos explicitamente. Medido contra o HubSpot: sem estas, Rafael = 47 ativos no B2B.
//   B2B (default):  1076664460 Ganho/Contrato · 1076664462 Negócio fechado · 1076664461 Perdido
//   B2C (725182862): 1105295876 Ganho · 1059939760 Perdido
export const CLOSED_STAGES = [
  "1076664460",
  "1076664462",
  "1076664461",
  "1105295876",
  "1059939760",
];

// Etapas que não são de fechamento mas também não são mais trabalho do closer.
// O negócio segue vivo, só que com outra pessoa, e ficar na lista do dia faz o
// closer gastar o dia cobrando quem não depende mais dele.
//   1451255875 Aguardando Onboarding, no funil B2B
//
// Separada de CLOSED_STAGES de propósito: aquela lista responde "o negócio
// acabou", esta responde "não é mais contigo". Medido em 24/11/2026: 5
// negócios aqui, 2 do Mateus Mariano, 2 do Daniel Bento Sias e 1 do Rafael
// Teixeira.
export const ETAPAS_FORA_DO_CLOSER = ["1451255875"];

// O que o funil do closer não mostra, nem na contagem nem na lista do dia.
export const ETAPAS_OCULTAS = [...CLOSED_STAGES, ...ETAPAS_FORA_DO_CLOSER];

// Estilo visual por valor da propriedade temperatura_atual (valor interno -> classe).
// Valores vêm do HubSpot; um valor sem estilo cai no visual neutro.
export const TEMP_STYLE = {
  Forecast: "fc",
  "Vou vender": "vv",
  "Não levo fé": "lm", // rótulo exibido: "Larguei de mão"
  "Café com leite": "cl",
};

// Link para o registro do negócio no HubSpot.
// Onde a estratégia do dia é gravada no negócio.
//
// A propriedade antiga, `estrategia`, é um seletor de 20 opções fixas. Toda
// estratégia cadastrada no Diário que não estivesse entre elas era descartada
// pelo HubSpot sem erro, e o briefing gravava tudo menos a estratégia.
//
// A nova é texto livre, e é o Diário que passa a ser dono da lista. A antiga
// continua no HubSpot com os 878 negócios já preenchidos: ela só deixa de
// receber escrita.
// Conferido na conta em 11/11/2026: type "string", sem opções.
export const PROP_ESTRATEGIA = process.env.PROP_ESTRATEGIA || "estrategia_de_abordagem";

export const HUBSPOT_PORTAL_ID = process.env.HUBSPOT_PORTAL_ID || "49656171";
export const empresaUrl = (id) =>
  `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL_ID}/record/0-2/${id}`;
export const dealUrl = (id) =>
  `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL_ID}/record/0-3/${id}`;
// 0-5 é o ticket. É para cá que a tela manda quem vai ligar: o discador é o do
// HubSpot e não vai ter outro.
export const ticketUrl = (id) =>
  `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL_ID}/record/0-5/${id}`;

// HubSpot não expõe a foto do usuário pela API; guardamos uma por closer.
// e-mail -> caminho em /public. Sem entrada = avatar de iniciais.
// Foto por ownerId (o HubSpot não expõe avatar pela API). Vinculado ao id, não
// ao e-mail, para não depender de adivinhar endereços.
export const FOTOS = {
  "80454586": "/avatars/rafael.jpg", // Rafael Teixeira
  "92704130": "/avatars/talita.jpg", // Talita Santos Cruz
  "92333469": "/avatars/rafael-alves.jpg", // Rafael Oliveira Alves
  "86859895": "/avatars/mateus.jpg", // Mateus Mariano
  "80454588": "/avatars/joao-gabriel.jpg", // João Gabriel Marins Pereira
  "89632494": "/avatars/willker.jpg", // Willker Santos Belous
  "79760676": "/avatars/amanda.jpg", // Amanda de Oliveira
  "79760746": "/avatars/mayda.jpg", // Mayda Quadros
  "88628309": "/avatars/joao-paulo.jpg", // João Paulo da Silveira Araújo
  "88628313": "/avatars/gabrielly.jpg", // Gabrielly Milani da Silva
  "88200239": "/avatars/luiza.jpg", // Luiza Rodriguez
  "80454576": "/avatars/eduardo-vince.jpg", // Eduardo Vince (líder B2B)
  "80454584": "/avatars/cesar.jpg", // Cesar Luiz dos Santos Filho (líder B2B)
  "79760744": "/avatars/diego.jpg", // Diego Iram Conceição da Silva (líder B2B)
  "85002012": "/avatars/bruna-machado.jpg", // Bruna Machado
  "81033487": "/avatars/gustavo-pacheco.jpg", // Gustavo Stivanin Pacheco
  "89632472": "/avatars/maria-eduarda.jpg", // Maria Eduarda Porto Guimaraes
  "87159365": "/avatars/joao-lucas.jpg", // João Lucas Backmann
  // O arquivo foi gravado com o nome do meio, que é como ele assina.
  "94028856": "/avatars/andrei-felippe.jpg", // Andrei Felippe Freitas de Mello
};

export const fotoDe = (ownerId) => FOTOS[String(ownerId)] || null;
