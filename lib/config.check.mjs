// node lib/config.check.mjs — coerência do cadastro de segmentos e permissões.
const { CLOSERS, SEGMENTOS, SEGMENTOS_ESTRATEGIA, SEG_FINANCEIRO, ehDoFinanceiro, OWNER_ONBOARDING, PIPELINES_POR_SEG, SEG_CLOSER, segLideradoPor, EQUIPES_DE, closersDe, semEquipe, OWNER_POR_EMAIL, NOME_CLOSER, CLOSED_STAGES, ETAPAS_FORA_DO_CLOSER, ETAPAS_OCULTAS, cotaDoFarmer } =
  await import("./config.js");
const { ESTRATEGIAS } = await import("./estrategias.js");
const { ehGestor, segmentosDe, podeGerirCloser } = await import("./permissoes.js");

let falhou = false;
const ok = (cond, msg) => {
  console[cond ? "log" : "error"](cond ? "ok:" : "FALHOU:", msg);
  if (!cond) falhou = true;
};

// Um segmento sem funil abre a tabela vazia; sem estratégias, o closer não
// consegue enviar (o campo é obrigatório); e um ownerId repetido em dois
// segmentos torna SEG_CLOSER ambíguo, o que decide permissão de líder.
for (const seg of SEGMENTOS) {
  ok(PIPELINES_POR_SEG[seg]?.length > 0, `${seg} tem funil definido`);
  // O Farmer pode estar vazio: as dele saíram em 04/11/2026 e entram por
  // cadastro, não por código. Vazio é estado válido, lista ausente não é.
  ok(Array.isArray(ESTRATEGIAS[seg]), `${seg} tem lista de estratégias`);
}

const ids = SEGMENTOS.flatMap((s) => CLOSERS[s].map((c) => c.id));
ok(ids.length === new Set(ids).size, "nenhum closer em dois segmentos");
ok(Object.keys(SEG_CLOSER).length === ids.length, "todo closer tem segmento");

// Quem aprova quem. Um erro aqui deixa alguém decidindo sobre time que não é
// seu, ou um briefing sem ninguém que possa aprová-lo.
const usuario = (email) => ({ lidera: segLideradoPor(email) });
const cesar = usuario("cesar.filho@profissionaissa.com");
// O Daniel Sias virou closer comum em 03/11/2026: entra aqui para provar que
// perdeu a decisão, não para exercê-la.
const daniel = usuario("daniel.sias@profissionaissa.com");
const anaLidera = usuario("ana.machado@profissionaissa.com");
// Lidera o Farmer e não cura: só existe para separar liderar de curar.
const soLidera = { lidera: ["Farmer"] };
const nicollas = usuario("nicollas.lenuzza@profissionaissa.com");
const closerComum = usuario("nao.e.lider@profissionaissa.com");
const admin = { isAdmin: true };
// Segmento pode estar vazio (Farmer, enquanto o time de CS não entra): nesses
// casos o teste é pulado e dito em voz alta, nunca dado como aprovado.
const umDe = (seg) => CLOSERS[seg][0]?.id;
const comTime = (seg, msg, fn) => {
  if (!umDe(seg)) {

console.log(`pulado: ${msg} (${seg} está sem closers cadastrados)`);
    return;
  }
  ok(fn(), msg);
};

// Farmer virou o time de CS em 22/09/2026 e deixou de ser dele.
ok(segmentosDe(cesar).join() === "B2B", "Cesar lidera só o B2B");
comTime("Farmer", "Cesar não alcança o Farmer", () => !podeGerirCloser(cesar, umDe("Farmer")));
comTime("B2B", "Cesar aprova closer do B2B", () => podeGerirCloser(cesar, umDe("B2B")));
comTime("B2C", "Cesar não aprova closer do B2C", () => !podeGerirCloser(cesar, umDe("B2C")));
comTime("Farmer", "Ana decide só no Farmer", () =>
  podeGerirCloser(anaLidera, umDe("Farmer")) && !podeGerirCloser(anaLidera, umDe("B2B"))
);
ok(
  SEGMENTOS.filter((s) => umDe(s)).every((s) => !podeGerirCloser(daniel, umDe(s))),
  "Daniel Sias não aprova briefing de ninguém"
);
ok(SEG_CLOSER["80454577"] === "B2B", "Daniel Sias é closer do B2B");
comTime("B2C", "Nicollas decide só no B2C", () => podeGerirCloser(nicollas, umDe("B2C")));
comTime("B2B", "closer comum não gere ninguém", () =>
  !ehGestor(closerComum) && !podeGerirCloser(closerComum, umDe("B2B"))
);
ok(
  SEGMENTOS.filter((s) => umDe(s)).every((s) => podeGerirCloser(admin, umDe(s))),
  "admin alcança todos os segmentos com time"
);

// Equipes: uma equipe escrita errado no cadastro esconderia o closer de todos
// os filtros sem dar erro nenhum.
for (const seg of SEGMENTOS) {
  const validas = EQUIPES_DE(seg);
  if (validas.length === 0) continue; // segmento sem equipes não tem o que conferir
  const erradas = CLOSERS[seg].filter((c) => c.equipe && !validas.includes(c.equipe));
  ok(erradas.length === 0, `equipes válidas em ${seg}${erradas.length ? ": " + erradas.map((c) => c.nome).join(", ") : ""}`);
  const soma = validas.reduce((n, e) => n + closersDe(seg, e).length, 0);
  ok(soma + semEquipe(seg) === CLOSERS[seg].length, `ninguém some dos filtros de equipe em ${seg}`);
}

// Texto que vai para o HubSpot na aprovação. b2b-3 e b2c-3 são estratégias
// diferentes: sem o segmento no rótulo, o CRM não distingue as duas.
const { rotuloDa } = await import("./estrategias.js");
ok(rotuloDa("b2b-3") === "B2B 3. Pré-briefing", "rótulo da estratégia leva segmento e número");
ok(rotuloDa("b2c-3") !== rotuloDa("b2b-3"), "b2c-3 não se confunde com b2b-3");
ok(rotuloDa("nao-existe") === "", "estratégia desconhecida não inventa texto");

// Num dropdown o HubSpot descarta valor fora da lista sem dar erro, então o
// valor enviado tem de ser resolvido contra as opções reais da propriedade.
const { valorDaEstrategia } = await import("./estrategias.js");
const texto = { tipo: "string", opcoes: [] };
const dropIds = { tipo: "enumeration", opcoes: [{ value: "b2b-3", label: "B2B 3. Pré-briefing" }] };
// Como a propriedade "estrategia" existe hoje na conta: valor = rótulo = só o
// título, sem prefixo nem número. Conferido com get_properties.
const comoEstaNaConta = {
  tipo: "enumeration",
  opcoes: [...ESTRATEGIAS.B2B, ...ESTRATEGIAS.B2C].map((e) => ({ value: e.titulo, label: e.titulo })),
};

ok(valorDaEstrategia(null, "b2b-3") === undefined, "propriedade inexistente: não envia nada");
// Campo de texto grava o título limpo, igual ao que o seletor antigo deixou
// nos 878 negócios. O rótulo com segmento e número é posição na lista e muda
// quando ela é reordenada, então não pode virar valor gravado.
ok(valorDaEstrategia(texto, "b2b-3") === "Pré-briefing", "campo de texto recebe o título limpo");
ok(!/B2B|\d\./.test(valorDaEstrategia(texto, "b2b-3")), "e sem prefixo nem número");
ok(valorDaEstrategia(dropIds, "b2b-3") === "b2b-3", "dropdown com o id casa direto");
ok(valorDaEstrategia(comoEstaNaConta, "b2b-3") === "Pré-briefing", "casa com a opção da conta (só o título)");
ok(
  valorDaEstrategia(comoEstaNaConta, "b2c-1") === "Demanda do B2B que ele poderia ser indicado",
  "estratégia de B2C também casa"
);
// A garantia que importa: toda estratégia do sistema encontra sua opção.
const semOpcao = [...ESTRATEGIAS.B2B, ...ESTRATEGIAS.B2C].filter(
  (e) => valorDaEstrategia(comoEstaNaConta, e.id) === undefined
);
ok(semOpcao.length === 0, "as 20 estratégias casam com as opções da propriedade");
// Se os rótulos ganharem o prefixo B2B/B2C depois, o valor interno continua
// sendo o título — a gravação não pode quebrar por causa disso.
const rotuloRenomeado = {
  tipo: "enumeration",
  opcoes: [{ value: "Pré-briefing", label: "B2B 3. Pré-briefing" }],
};
ok(valorDaEstrategia(rotuloRenomeado, "b2b-3") === "Pré-briefing", "renomear o rótulo não quebra a gravação");
ok(valorDaEstrategia(dropIds, "b2c-9") === undefined, "sem opção correspondente: não envia nada");

// Tramitação é trabalho do CS: um closer de B2B não pode abrir o board, e um
// farmer sem liderança precisa poder.
const { podeVerTramitacoes } = await import("./permissoes.js");
const umFarmer = umDe("Farmer");
const umCloser = umDe("B2B");
ok(podeVerTramitacoes(admin, umCloser), "admin vê as tramitações");
ok(podeVerTramitacoes(anaLidera, null), "quem lidera o CS vê o board inteiro");
comTime("Farmer", "farmer vê as próprias tramitações", () => podeVerTramitacoes(closerComum, umFarmer));
comTime("B2B", "closer de B2B não vê tramitações", () => !podeVerTramitacoes(closerComum, umCloser));
ok(!podeVerTramitacoes(nicollas, umCloser), "líder de B2C não vê tramitações");

// Líder de equipe responde só pela própria equipe, não pelo segmento inteiro.
const { equipeLideradaPor, EQUIPE_CLOSER } = await import("./config.js");
const { equipeLiderada } = await import("./permissoes.js");
const liderEq = (email) => ({ lidera: null, lideraEquipe: equipeLideradaPor(email) });
const camila = liderEq("camila.fay@profissionaissa.com");

const daEquipe = (eq) => CLOSERS.Farmer.find((c) => c.equipe === eq)?.id;
ok(ehGestor(camila), "líder de equipe é gestora");
ok(segmentosDe(camila).join() === "Farmer", "líder de equipe alcança só o segmento dela");
ok(podeGerirCloser(camila, daEquipe("Camila")), "Camila aprova a própria equipe");
ok(!podeGerirCloser(camila, daEquipe("Leticia")), "Camila não aprova a equipe da Leticia");
comTime("B2B", "líder de equipe não alcança outro segmento", () => !podeGerirCloser(camila, umDe("B2B")));
ok(podeVerTramitacoes(camila, null), "líder de equipe do CS vê tramitações");
ok(equipeLiderada(camila)?.equipe === "Camila", "equipe liderada é reconhecida");

// A Camila Fay é só gestora: lidera a equipe e não tem carteira, então não
// pode aparecer como farmer no cadastro.
ok(!NOME_CLOSER["81035544"], "a gestora do Farmer não está na lista de quem trabalha empresa");

// A Katyeli migrou para closer do B2B em 02/12/2026 e o squad dela foi para a
// Camila. Ela não lidera mais equipe nenhuma, e agora tem funil em vez de
// carteira.
const katyeli = liderEq("katyeli.madril@profissionaissa.com");
ok(!ehGestor(katyeli), "Katyeli não é mais gestora");
ok(CLOSERS.B2B.some((c) => c.id === "80454582"), "Katyeli é closer do B2B");
ok(!CLOSERS.Farmer.some((c) => c.id === "80454582"), "e não está no Farmer");
ok(!EQUIPES_DE("Farmer").includes("Katyeli"), "o squad da Katyeli não existe mais");
ok(CLOSERS.Farmer.every((c) => c.equipe !== "Katyeli"), "e ninguém ficou apontando para ele");

// Todo líder de equipe aponta para uma equipe que existe de verdade.
for (const [email, v] of Object.entries((await import("./config.js")).LIDERES_EQUIPE)) {
  ok(EQUIPES_DE(v.seg).includes(v.equipe), `equipe de ${email} existe em ${v.seg}`);
}

// Exceções de e-mail: o login não bate com o owner e sem o mapa o acesso morre.
for (const [email, id] of Object.entries(OWNER_POR_EMAIL)) {
  ok(!!NOME_CLOSER[id], `exceção de e-mail aponta para closer cadastrado: ${email}`);
}

// ---------------------------------------------- curadoria de estratégias
const { SEMENTES, montaEstrategias, indexaPorId, proximoId, precisaPalestrante, precisaReferencia } = await import("./estrategias.js");
const { CURADORES_ESTRATEGIA, segCuradoPor } = await import("./config.js");
const { podeCriarEstrategia, podeConfigurar, segsConfiguraveis } = await import("./permissoes.js");

// O Farmer não herda a lista do B2B: técnica de fechamento não é assunto de
// quem cuida de cliente que já comprou. A lista dele é a das abordagens que a
// tela do farmer sempre teve, que antes viviam só no código e por isso não
// apareciam em Configurações.
const { ABORDAGENS } = await import("./carteira.js");
ok(SEMENTES.Farmer.length === ABORDAGENS.length, "o Farmer tem uma estratégia por abordagem");
ok(
  SEMENTES.Farmer.every((e, i) => e.titulo === ABORDAGENS[i]),
  "e o título é igual ao da abordagem, que é o valor gravado no HubSpot"
);
ok(
  !SEMENTES.Farmer.some((e) => SEMENTES.B2B.some((b) => b.titulo === e.titulo)),
  "nenhuma do Farmer veio do B2B"
);
ok(SEMENTES.B2B.length > 0 && SEMENTES.B2C.length > 0, "B2B e B2C seguem com as listas delas");

// Cadastrar em um segmento não pode vazar para os outros.
const nova = { id: "farmer-11", seg: "Farmer", titulo: "Retomada pós-evento", desc: "x" };
const mix = montaEstrategias([nova]);
ok(mix.Farmer.some((e) => e.id === "farmer-11"), "cadastrada entra no segmento dela");
ok(!mix.B2B.some((e) => e.id === "farmer-11"), "cadastrada no Farmer não aparece no B2B");
ok(mix.B2B.length === SEMENTES.B2B.length, "B2B segue com as dez originais");
ok(montaEstrategias([{ ...nova, seg: "Inexistente" }]).Inexistente === undefined, "segmento desconhecido é descartado");

// Editar uma das dez originais: o banco grava uma linha com o MESMO id e ela
// substitui a original no lugar. Se virasse item novo, a lista teria duas
// com o mesmo número e a editada pularia para o fim.
const original = SEMENTES.B2B[2];
const editada = { id: original.id, seg: "B2B", titulo: "Pré-briefing turbinado", desc: "texto novo" };
const comEdicao = montaEstrategias([editada]);
ok(comEdicao.B2B.length === SEMENTES.B2B.length, "editar uma original não aumenta a lista");
ok(comEdicao.B2B[2].id === original.id, "e ela fica na mesma posição");
ok(comEdicao.B2B[2].titulo === "Pré-briefing turbinado", "o título novo vale");
ok(comEdicao.B2B[2].desc === "texto novo", "a descrição nova também");
ok(SEMENTES.B2B[2].titulo === original.titulo, "a semente em memória não é alterada");
// Edição parcial não pode apagar o que não veio.
const soTitulo = montaEstrategias([{ id: original.id, seg: "B2B", titulo: "Outro nome" }]);
ok(soTitulo.B2B[2].desc === original.desc, "campo não enviado mantém o valor da original");

// O número aparece na tela e o closer fala dele na reunião: dois itens com o
// mesmo número seriam indistinguíveis.
ok(proximoId("B2B", SEMENTES.B2B) === "b2b-11", "próximo id do B2B continua a numeração");
ok(proximoId("Farmer", SEMENTES.Farmer) === "farmer-8", "o Farmer continua a numeração das sete");
ok(proximoId("Farmer", mix.Farmer) === "farmer-12", "duas cadastradas não repetem número");
ok(proximoId("Inexistente", []) === null, "segmento desconhecido não gera id");

// A nova precisa ser legível onde o briefing já foi gravado.
const idxMix = indexaPorId(mix);
ok(idxMix["farmer-11"]?.titulo === "Retomada pós-evento", "índice enxerga a cadastrada");
ok(rotuloDa("farmer-11", idxMix) === "FARMER 11. Retomada pós-evento", "rótulo da cadastrada leva segmento e número");
ok(rotuloDa("b2b-3", idxMix) === "B2B 3. Pré-briefing", "índice completo não muda o rótulo das originais");
// Opção que ainda não existe no HubSpot: não inventa valor para o dropdown.
ok(valorDaEstrategia(comoEstaNaConta, "farmer-11", idxMix) === undefined, "estratégia sem opção na conta não é enviada");

// Curar é mais estreito do que liderar: líder não mexe na lista do time.
const curador = (email) => ({ curaEstrategia: segCuradoPor(email) });
const cesarC = curador("cesar.filho@profissionaissa.com");
const anaC = curador("ana.machado@profissionaissa.com");
ok(podeCriarEstrategia(cesarC, "B2B"), "Cesar cadastra estratégia de B2B");
ok(!podeCriarEstrategia(cesarC, "Farmer"), "Cesar não cadastra no Farmer");
ok(podeCriarEstrategia(anaC, "Farmer"), "Ana cadastra estratégia de Farmer");
ok(!podeCriarEstrategia(anaC, "B2B"), "Ana não cadastra no B2B");
ok(!podeCriarEstrategia(soLidera, "Farmer"), "liderar o Farmer não dá direito de cadastrar");
ok(!podeCriarEstrategia(cesarC, ""), "segmento vazio não cadastra nada");

// A aba Configurações só existe para quem tem o que configurar.
ok(podeConfigurar(cesarC) && podeConfigurar(anaC), "curador enxerga Configurações");
ok(!podeConfigurar(soLidera) && !podeConfigurar(closerComum), "quem não cura não enxerga Configurações");
ok(segsConfiguraveis(cesarC).join() === "B2B", "Cesar configura só o B2B");
ok(segsConfiguraveis(anaC).join() === "Farmer", "Ana configura só o Farmer");
// Admin mantém o painel: sem isso não consegue nem abrir a tela para conferir.
// A lista a curar é mais larga do que SEGMENTOS: o Financeiro tem estratégia
// de cobrança por tentativa, mas não tem funil de venda, então fica fora de
// CLOSERS e entra só aqui.
ok(
  segsConfiguraveis(admin).join() === SEGMENTOS_ESTRATEGIA.join(),
  "admin configura todos os segmentos que têm lista"
);
ok(
  SEGMENTOS.every((s) => SEGMENTOS_ESTRATEGIA.includes(s)),
  "todo segmento de venda também tem lista de estratégia"
);
ok(
  SEGMENTOS_ESTRATEGIA.includes(SEG_FINANCEIRO) && !SEGMENTOS.includes(SEG_FINANCEIRO),
  "o Financeiro cura lista sem virar funil de venda"
);
// Semente faltando é lista fantasma: montaEstrategias descarta o que foi
// cadastrado num segmento que ela não conhece, e some sem erro.
for (const seg of SEGMENTOS_ESTRATEGIA) {
  ok(Array.isArray(SEMENTES[seg]), `${seg} tem lista de estratégia em SEMENTES`);
  ok(!!proximoId(seg, []), `${seg} tem prefixo de id para estratégia nova`);
}
ok(
  ehDoFinanceiro("86184663") && ehDoFinanceiro("84793065"),
  "a Yas e o Charlau estão no time financeiro"
);
ok(!ehDoFinanceiro("81099536"), "a Yaskara desativada não entra no time");
ok(!!OWNER_ONBOARDING, "o owner do onboarding está cadastrado, senão a tarefa da NF fica sem dono");
ok(podeCriarEstrategia(admin, "B2B"), "admin cadastra estratégia");

// Remover tira da escolha, mas o histórico tem que continuar legível.
const { semOcultas } = await import("./estrategias.js");
const comExtra = montaEstrategias([{ id: "farmer-11", seg: "Farmer", titulo: "Retomada pós-evento", desc: "x" }]);
const visivel = semOcultas(comExtra, { Farmer: { "b2b-1": "Ana" } });
ok(!visivel.Farmer.some((e) => e.id === "b2b-1"), "estratégia removida sai da lista do segmento");
ok(visivel.B2B.some((e) => e.id === "b2b-1"), "remover no Farmer não remove no B2B");
ok(visivel.Farmer.some((e) => e.id === "farmer-11"), "o resto da lista do Farmer continua");
ok(indexaPorId(comExtra)["b2b-1"], "estratégia removida ainda resolve no índice do histórico");
ok(semOcultas(comExtra, {}).Farmer.length === comExtra.Farmer.length, "sem remoções a lista não muda");

// A abordagem do farmer vai para a empresa pelo mesmo resolvedor da estratégia.
const { valorNaOpcao } = await import("./estrategias.js");
const propAbordagem = { tipo: "enumeration", opcoes: ABORDAGENS.map((a) => ({ value: a, label: a })) };
ok(
  ABORDAGENS.every((a) => valorNaOpcao(propAbordagem, [a]) === a),
  "as 7 abordagens casam com as opções da propriedade"
);
ok(valorNaOpcao(propAbordagem, ["ABORDAGEM QUE NÃO EXISTE"]) === undefined, "abordagem fora da lista não é enviada");
ok(valorNaOpcao(null, ["PRIMEIRO CONTATO"]) === undefined, "sem a propriedade na conta, nada é enviado");
ok(valorNaOpcao({ tipo: "string", opcoes: [] }, ["PRIMEIRO CONTATO"]) === "PRIMEIRO CONTATO", "campo de texto recebe o próprio rótulo");
for (const [email, seg] of Object.entries(CURADORES_ESTRATEGIA)) {
  ok(SEGMENTOS.includes(seg), `curadoria de ${email} aponta para segmento que existe`);
}

// Ana entrou como líder do Farmer: precisa aprovar o time dela e ninguém mais.
const ana = usuario("ana.machado@profissionaissa.com");
ok(ehGestor(ana), "Ana é gestora");
ok(segmentosDe(ana).join() === "Farmer", "Ana alcança só o Farmer");
ok(podeGerirCloser(ana, CLOSERS.Farmer[0].id), "Ana aprova briefing de farmer");
ok(!podeGerirCloser(ana, CLOSERS.B2B[0].id), "Ana não aprova briefing de B2B");

// O Leandro é gestor do Farmer inteiro: tem que alcançar todas as equipes, sem virar admin nem ganhar a curadoria de estratégia.
const leandro = usuario("leandro.bengochea@profissionaissa.com");
ok(ehGestor(leandro), "Leandro é gestor");
ok(segmentosDe(leandro).join() === "Farmer", "Leandro alcança só o Farmer");
for (const eq of EQUIPES_DE("Farmer")) {
  ok(podeGerirCloser(leandro, daEquipe(eq)), `Leandro aprova briefing da equipe ${eq}`);
}
ok(!podeGerirCloser(leandro, CLOSERS.B2B[0].id), "Leandro não aprova briefing de B2B");
ok(!leandro.isAdmin && !podeConfigurar({ curaEstrategia: segCuradoPor("leandro.bengochea@profissionaissa.com") }),
  "Leandro não é admin nem cura estratégia");


// --------------------------------- estratégias que pedem palestrante
// Quatro estratégias falam de UM palestrante, não da empresa. O closer escolhe
// quem na hora de gerar, e três delas dependem de material que está no YouTube
// ou no Instagram.
ok(precisaPalestrante("Pré-briefing"), "pré-briefing pede palestrante");
ok(precisaPalestrante("Vídeo do Palestrante"), "vídeo do palestrante pede");
ok(precisaPalestrante("Conteúdo ou notícia do segmento"), "conteúdo do segmento pede");
ok(precisaPalestrante("Short ou corte de palestra do nome indicado"), "short pede");
ok(!precisaPalestrante("PSA Experience"), "PSA Experience não pede");
ok(!precisaPalestrante("Escassez com lastro verificável no CRM"), "escassez não pede");
ok(!precisaPalestrante(""), "sem estratégia não pede");

// O time renomeia em Configurações e já escreveu "Nutrição - Pré-briefing"
// para a mesma que no código é só "Pré-briefing". Amarrar no título exato
// quebraria no primeiro prefixo, e amarrar no id quebraria na renomeação.
ok(precisaPalestrante("Nutrição - Vídeo do Palestrante"), "o prefixo de categoria não atrapalha");
ok(precisaPalestrante("Evolução - Pré-briefing"), "nem em outra categoria");
ok(precisaPalestrante("NUTRIÇÃO - CONTEUDO OU NOTICIA DO SEGMENTO"), "nem caixa alta sem acento");

// Material de fora: vídeo, corte e notícia. O pré-briefing é conversa, não tem
// link nenhum para colar.
ok(precisaReferencia("Vídeo do Palestrante"), "vídeo pede material");
ok(precisaReferencia("Short ou corte de palestra do nome indicado"), "short pede material");
ok(precisaReferencia("Conteúdo ou notícia do segmento"), "notícia pede material");
ok(!precisaReferencia("Pré-briefing"), "pré-briefing não pede material");
ok(!precisaReferencia("PSA Experience"), "quem não pede palestrante também não pede material");

// ------------------------------------------- o que o funil do closer esconde
// Aguardando Onboarding não é fechamento: o negócio segue vivo, com outra
// pessoa. Ficar na lista do dia faz o closer cobrar quem não depende mais
// dele. Medido em 24/11/2026: 5 negócios na etapa, todos no B2B.
ok(ETAPAS_FORA_DO_CLOSER.includes("1451255875"), "Aguardando Onboarding sai do funil do closer");
ok(!CLOSED_STAGES.includes("1451255875"), "mas não entra como etapa de fechamento: o negócio não acabou");
ok(
  CLOSED_STAGES.every((id) => ETAPAS_OCULTAS.includes(id)) &&
    ETAPAS_FORA_DO_CLOSER.every((id) => ETAPAS_OCULTAS.includes(id)),
  "e a lista que vai para o HubSpot junta as duas"
);
ok(
  new Set(ETAPAS_OCULTAS).size === ETAPAS_OCULTAS.length,
  "sem etapa repetida: id duplicado no filtro é sinal de regra escrita duas vezes"
);



// ------------------------------------------------- mudanças de 02/12/2026
// Maria Eduarda e Vitor migraram do Farmer para closer do B2B, e o João Paulo
// veio do B2C para o squad da Leticia no lugar do Vitor. Ids conferidos nos
// owners do HubSpot na data, os quatro ativos.
const idsDe = (seg) => CLOSERS[seg].map((c) => c.id);
ok(idsDe('B2B').includes('89632472'), 'Maria Eduarda é closer do B2B');
ok(idsDe('B2B').includes('98715090'), 'Vitor França Martini é closer do B2B');
ok(!idsDe('Farmer').includes('89632472'), 'e a Maria Eduarda saiu do Farmer');
ok(!idsDe('Farmer').includes('98715090'), 'e o Vitor também');
ok(EQUIPE_CLOSER['88628309'] === 'Leticia', 'João Paulo está no squad da Leticia');
ok(!idsDe('B2C').includes('88628309'), 'e saiu do B2C');

// Ninguém pode estar em dois segmentos: daria carteira e funil para a mesma
// pessoa, e as telas dividiriam o dia dela em dois.
const todos = SEGMENTOS.flatMap((s) => idsDe(s));
ok(new Set(todos).size === todos.length, 'ninguém aparece em dois segmentos');

// A cota da pessoa fura a do squad.
ok(cotaDoFarmer('97204561', 20) === 20, 'Juliano recebe 20, não as 50 da Leticia');
ok(cotaDoFarmer('94028856', 20) === 50, 'o resto do squad da Leticia segue com 50');
ok(cotaDoFarmer('85846971', 20) === 20, 'quem não tem cota de squad fica no padrão');
ok(cotaDoFarmer('nao-existe', 20) === 20, 'id desconhecido cai no padrão em vez de quebrar');

ok(CLOSERS.B2C.some((c) => c.id === '97763591'), 'Leonardo Bitencourt Machado é closer do B2C');
ok(!CLOSERS.Farmer.some((c) => c.id === '97763591'), 'e saiu do squad da Camila');

process.exit(falhou ? 1 : 0);
