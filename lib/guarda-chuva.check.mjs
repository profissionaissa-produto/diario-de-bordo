// node lib/guarda-chuva.check.mjs — as contas de contrato guarda-chuva.
// Sem rede: a lista é fixa e o casamento é por nome normalizado.
const { CONTAS_GUARDA_CHUVA, ehGuardaChuva, chaveDaConta, DESCANSO_GUARDA_CHUVA, SELO_GUARDA_CHUVA, APELIDOS, REDES_GUARDA_CHUVA } =
  await import("./guarda-chuva.js");
const { emDescanso, COOLDOWN_POR_RESULTADO } = await import("./carteira.js");

let falhou = false;
const ok = (cond, msg) => {
  if (!cond) falhou = true;
  console.log((cond ? "ok: " : "FALHOU: ") + msg);
};

// A lista veio do levantamento de 01/12/2026.
ok(CONTAS_GUARDA_CHUVA.length === 465, "são 465 contas");
ok(new Set(CONTAS_GUARDA_CHUVA).size === CONTAS_GUARDA_CHUVA.length, "sem nome repetido");
ok(
  CONTAS_GUARDA_CHUVA.every((n) => n === n.trim() && n.length > 1),
  "nenhum nome entrou com espaço sobrando ou vazio"
);
ok(
  !CONTAS_GUARDA_CHUVA.some((n) => n.includes("—") || /\(\s*cerca/i.test(n)),
  "o texto explicativo do levantamento não entrou no nome"
);

// O nome no HubSpot não é igual ao do levantamento: muda caixa, acento,
// pontuação e sufixo de tipo societário.
ok(ehGuardaChuva("Gerdau"), "nome igual casa");
ok(ehGuardaChuva("  GERDAU  "), "caixa e espaço em volta não atrapalham");
ok(ehGuardaChuva("Gerdau S/A"), "sufixo de tipo societário sai");
ok(ehGuardaChuva("Gerdau Ltda."), "e o ltda com ponto também");
ok(ehGuardaChuva("Petrobras"), "acento não é exigido");
ok(ehGuardaChuva("Thermo Fisher Scientific"), "nome com três palavras casa");

// Casa por igualdade, nunca por "contém". Senão uma conta curta marcaria meia
// carteira: "Vale" pegaria "Vale do Sol", e a conta errada entraria no ciclo
// de 15 dias.
ok(ehGuardaChuva("Vale"), "Vale está na lista");
ok(!ehGuardaChuva("Vale do Sol"), "mas Vale do Sol não é a Vale");
ok(!ehGuardaChuva("Valetec"), "nem Valetec");
ok(!ehGuardaChuva("Empresa Que Não Existe"), "quem não está na lista não recebe selo");
ok(!ehGuardaChuva("") && !ehGuardaChuva(null) && !ehGuardaChuva(undefined), "vazio não casa com nada");

// A chave é o que compara: sem ela, dois nomes iguais escritos diferente
// viravam duas contas.
ok(chaveDaConta("L'Oréal") === chaveDaConta("L Oreal"), "apóstrofo e acento somem da chave");
ok(chaveDaConta("  Rede   D'Or  ") === chaveDaConta("Rede D Or"), "espaço repetido some");

// ------------------------------------------------- o descanso de 15 dias
// O pedido: indicar o contato uma vez a cada 15 dias até ser efetivo. Sem
// isto a conta voltava em 2 ou 3 dias, como o resto da carteira.
const HOJE = "2026-12-02";
const hist = (resultado, data) => ({ ultimaData: data, ultimoResultado: resultado });

ok(DESCANSO_GUARDA_CHUVA === 15, "o descanso da conta guarda-chuva é de 15 dias");
ok(COOLDOWN_POR_RESULTADO.tentativa === 3, "e o do resto da carteira continua 3 na tentativa");

ok(emDescanso(hist("tentativa", "2026-11-25"), HOJE, "Gerdau") === true, "7 dias depois de tentar, a conta ainda descansa");
ok(emDescanso(hist("tentativa", "2026-11-17"), HOJE, "Gerdau") === false, "15 dias depois, ela volta");
ok(emDescanso(hist("tentativa", "2026-11-25"), HOJE, "Padaria do Zé") === false, "empresa comum volta em 3 dias");
ok(emDescanso(hist("nao_abordei", "2026-11-28"), HOJE, "Gerdau") === true, "não abordei também segura 15 dias");
ok(emDescanso(hist("nao_abordei", "2026-11-28"), HOJE, "Padaria do Zé") === false, "na comum, não abordei solta em 2");

// Contato efetivo mantém os 30 dias de todo mundo: a conversa aconteceu e o
// follow vive no negócio, não na lista do dia.
ok(emDescanso(hist("efetivo", "2026-11-17"), HOJE, "Gerdau") === true, "efetivo segura a conta guarda-chuva além dos 15");
ok(emDescanso(hist("efetivo", "2026-10-25"), HOJE, "Gerdau") === false, "e solta nos 30, como as outras");

// Sem histórico não há descanso: a conta nunca trabalhada entra normalmente.
ok(emDescanso(null, HOJE, "Gerdau") === false, "conta sem histórico não descansa");
ok(emDescanso({}, HOJE, "Gerdau") === false, "nem histórico sem data");

ok(SELO_GUARDA_CHUVA === "Reunião Contrato Guarda-chuva", "o selo é o nome combinado");

// ------------------------------------------------- furar a fila
// Elegível não basta: numa carteira de 200 com cota de 20, a conta disputava
// vaga e podia não aparecer no dia em que venceu o ciclo de 15.
const { montaListaDoDia, EMPRESAS_DO_DIA } = await import('./carteira.js');
const emp = (id, nome, ultimaCompra) => ({ id, nome, ultimaCompra, ultimoContato: null });

// 30 empresas comuns na frente e uma conta guarda-chuva no fim da lista.
const muitas = Array.from({ length: 30 }, (_, i) => emp(String(i + 1), 'Padaria ' + i, '2024-01-01'));
const comConta = [...muitas, emp('999', 'Gerdau', '2024-01-01')];
const lista = montaListaDoDia(comConta, HOJE, new Map(), new Set(), 20);
ok(lista.length === 20, 'o dia continua com 20, a conta não se soma à cota');
ok(lista.some((e) => e.id === '999'), 'a conta guarda-chuva entra mesmo com 30 na frente');
ok(lista[0].id === '999', 'e entra em primeiro');
ok(lista.filter((e) => e.guardaChuva).length === 1, 'só ela vem marcada como guarda-chuva');

// Entre contas guarda-chuva, quem está há mais tempo sem contato vai antes.
const duas = [
  { ...emp('a', 'Gerdau', '2024-01-01'), ultimoContato: '2026-10-01' },
  { ...emp('b', 'Vale', '2024-01-01'), ultimoContato: '2026-06-01' },
];
const ordem = montaListaDoDia(duas, HOJE, new Map(), new Set(), 20);
ok(ordem[0].id === 'b', 'entre as contas, a mais tempo sem contato vem primeiro');

// Conta em descanso não fura fila nenhuma: a prioridade é para quem está
// elegível, não para quem acabou de ser trabalhada.
const emDescansoAgora = new Map([['999', hist('tentativa', '2026-11-25')]]);
const semEla = montaListaDoDia(comConta, HOJE, emDescansoAgora, new Set(), 20);
ok(!semEla.some((e) => e.id === '999'), 'conta guarda-chuva em descanso não entra');

// ------------------------------------------- nome diferente no HubSpot
// O levantamento diz Axia e o CRM tem AXIA/Eletrobras. Casar só por
// igualdade deixava 74 contas de fora, e o usuário apontou três delas à mão.
// Resolvidas uma a uma em 02/12/2026 contra as carteiras.
ok(ehGuardaChuva('AXIA/Eletrobras'), 'Axia casa com AXIA/Eletrobras');
ok(ehGuardaChuva('SERASA'), 'Serasa Experian casa com SERASA');
ok(ehGuardaChuva('Tegma - Estagiários'), 'Tegma casa com Tegma - Estagiários');
ok(ehGuardaChuva('GENERAL MOTORS SOUTH AMÉRICA'), 'General Motors casa com o nome longo do CRM');
ok(Object.keys(APELIDOS).length === 73, 'são 73 apelidos resolvidos');

// Rede: uma linha no levantamento, uma empresa por unidade no HubSpot.
ok(REDES_GUARDA_CHUVA.length === 10, 'são 10 redes');
ok(ehGuardaChuva('SEBRAE/RR'), 'unidade do Sebrae casa');
ok(ehGuardaChuva('Senac/PR'), 'unidade do Senac casa');
ok(ehGuardaChuva('Unimed Poços de Caldas'), 'unidade da Unimed casa');
ok(ehGuardaChuva('SEST SENAT Campinas'), 'unidade do Sest Senat casa');
// Prefixo em limite de palavra: rede não pode pegar quem só começa parecido.
ok(!ehGuardaChuva('Senaco'), 'Senaco não é unidade do Senac');
ok(!ehGuardaChuva('Sebraeville'), 'nem Sebraeville do Sebrae');

console.log(falhou ? "\nFALHOU" : "\ntudo certo");
process.exit(falhou ? 1 : 0);
