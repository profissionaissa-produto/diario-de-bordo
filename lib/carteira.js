// Carteira do farmer: empresas onde ele é proprietário no HubSpot.
// Aqui não há rede — recebe as empresas já lidas e devolve a lista do dia,
// para a regra poder ser conferida sem depender do CRM.
import { ehGuardaChuva, DESCANSO_GUARDA_CHUVA } from "./guarda-chuva.js";
//
// As regras seguem o diário de bordo dos farmers já em produção
// (github.com/leandrobengochea-boop/farmers-dashboard), estudado para não
// reimplementar no escuro: mesmas fronteiras, mesmas cotas, mesma ordem.

// Como o farmer vai abordar a empresa. Escolher isso é a decisão da manhã:
// não há padrão preenchido, senão o dia começa no automático.
export const ABORDAGENS = [
  "OFERTA PARA REATIVAÇÃO",
  "REUNIÃO DE RELACIONAMENTO",
  "AGENDAR PSA FIRST",
  "ABERTURA - BUSCAR OPORTUNIDADE",
  "PRIMEIRO CONTATO",
  "ACOMPANHAMENTO DE TRAMITAÇÃO",
  "CONTATO PÓS-EVENTO",
];

// O que cada abordagem quer conseguir. Existe para a mensagem gerada saber a
// que ela serve: sem isto o modelo lê só o rótulo e escreve genérico.
// ponytail: primeira redação, escrita a partir do nome de cada uma. Quem toca
// o processo tem que revisar, é texto que define o que o cliente recebe.
export const OBJETIVO_ABORDAGEM = {
  "OFERTA PARA REATIVAÇÃO": "trazer de volta um cliente parado, com uma proposta concreta de novo evento",
  "REUNIÃO DE RELACIONAMENTO": "marcar uma conversa sem pauta de venda, para entender o momento da empresa",
  "AGENDAR PSA FIRST": "agendar a participação da empresa no PSA First",
  "ABERTURA - BUSCAR OPORTUNIDADE": "descobrir se existe evento ou demanda no radar da empresa",
  "PRIMEIRO CONTATO": "se apresentar e entender como a empresa costuma contratar palestrante",
  "ACOMPANHAMENTO DE TRAMITAÇÃO": "destravar a logística pendente de um evento já contratado",
  "CONTATO PÓS-EVENTO": "colher a percepção sobre o evento que aconteceu e abrir o próximo",
};

// O que aconteceu, registrado no fim do dia.
export const RESULTADOS = [
  { key: "efetivo", label: "Contato efetivo", cls: "ok" },
  { key: "tentativa", label: "Tentei, sem sucesso", cls: "meio" },
  { key: "nao_abordei", label: "Não abordei", cls: "nao" },
  // Não é resultado de abordagem: é dizer que a empresa não deveria estar
  // nesta carteira.
  { key: "trocar_segmento", label: "Trocar de segmento", cls: "troca" },
];

export const MINIMO_OBSERVACAO = 50;

// Texto é exigido onde o CRM não tem a resposta. Em tentativa não se pede: a
// ligação registrada já é a evidência.
export const EXIGE_OBSERVACAO = ["efetivo", "nao_abordei", "trocar_segmento"];

// "Trocar de segmento" fica fora do placar de efetividade — era marcando
// contato efetivo que a empresa indesejada sumia da lista, e isso inflava o
// número de todo mundo.
export const FORA_DO_PLACAR = ["trocar_segmento"];

// Fronteiras em meses desde a última contratação.
export const LIMITE_MESES = { entreEventos: 3, nutricao: 8, recompra: 12 };

// "extra" é o balde Entre eventos: entra fora da conta das 20.
export const BALDES = {
  extra: { label: "Entre eventos", faixa: "até 3 meses" },
  nutricao: { label: "Nutrição", faixa: "3 a 8 meses" },
  recompra: { label: "Recompra", faixa: "8 a 12 meses" },
  reativacao: { label: "Reativação", faixa: "mais de 12 meses" },
  primeiro_contato: { label: "Primeiro contato", faixa: "nunca contratou" },
};

// Pareto: poucas quentes, muitas frias.
export const COTA_DIARIA = { recompra: 5, nutricao: 3, reativacao: 12, extra: 3 };
export const EMPRESAS_DO_DIA =
  COTA_DIARIA.recompra + COTA_DIARIA.nutricao + COTA_DIARIA.reativacao;

// Balde seco não encolhe o dia: as vagas vão para os outros nesta ordem.
const CASCATA = ["reativacao", "nutricao", "recompra", "primeiro_contato"];

// Quantos dias a empresa descansa antes de voltar, conforme o que aconteceu.
export const COOLDOWN_POR_RESULTADO = {
  // Pula um dia e volta. Era 1, que deixava a empresa voltar já no dia
  // seguinte: quem abrisse o Diário dois dias seguidos sem registrar nada
  // recebia a mesma lista, e o dia parecia não ter andado. O dia de amanhã
  // nunca repete o de hoje, e a empresa não evapora: volta depois.
  nao_abordei: 2,
  tentativa: 3, // ninguém fala com decisor na primeira ligação
  efetivo: 30, // a conversa aconteceu; o follow-up vive no negócio
  trocar_segmento: 30, // rede de segurança: quem segura é o pedido em aberto
};
// Dia sem fechamento é tratado como não abordada — senão bastaria não fechar
// o dia para a lista sumir. Mesmo prazo, pelo mesmo motivo.
export const COOLDOWN_SEM_RESULTADO = 2;

// Três "não atendeu" seguidos normalmente é dado velho ou porta que não abre
// sozinha, não falta de esforço. A empresa NÃO sai do rodízio.
export const TENTATIVAS_ATE_AUXILIO = 3;

// Empresa procurada nos últimos 15 dias não entra na lista de ninguém.
//
// É regra de negócio, não afinação de rodízio: clientes reclamaram de contato
// excessivo. Vale por cima de tudo, inclusive do descanso por resultado, e
// conta qualquer contato registrado no CRM, não só o que saiu do Diário. Uma
// ligação do closer na semana passada já tira a empresa daqui.
//
// Era 30 até 25/11/2026 e sufocava carteira pequena. Medido na Francielle
// Lenz, 244 empresas: com 30 dias ela tinha ZERO empresas livres e o dia dela
// saía com 4; com 15 dias são 57, e 86 quando os contatos novos passarem a
// gravar como atividade em vez de nota.
export const JANELA_SEM_CONTATO = 15;

// Carimbo das regras que montaram uma lista. A lista do dia congela depois de
// montada, de propósito, mas lista montada com regra velha não pode continuar
// valendo só porque já estava gravada: ela volta a ser montada na primeira
// abertura. Mudou regra que decide quem entra na lista, muda esta data.
export const VERSAO_REGRAS = "2026-11-25";

// Resultados em que o farmer falou ou tentou falar com a empresa. "Não
// abordei" fica fora: ele não procurou ninguém, e trocar de segmento também
// não é contato.
export const CONTATO_FEITO = ["tentativa", "efetivo"];

// A janela olha os dois lados, porque nenhum sozinho sabe de tudo:
//
//   ultimoContato         atividade no HubSpot, do farmer ou de qualquer outro
//   ultimoContatoFeito    o que o farmer registrou no Diário
//
// O segundo existe porque registrar "falei" ou "tentei" no Diário não cria
// atividade no HubSpot: grava abordagem e estratégia na empresa, e isso não
// mexe em nenhuma data de contato de lá. Sem olhar o Diário, a empresa que o
// farmer trabalhou na semana passada voltava para a lista dele.
export const contatadaHaPouco = (ultimoContato, hoje, ultimoContatoFeito = null) =>
  [ultimoContato, ultimoContatoFeito].some(
    (d) => !!d && diasEntre(d, hoje) < JANELA_SEM_CONTATO
  );

const menosMeses = (iso, meses) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - meses);
  return d.toISOString().slice(0, 10);
};

export function diasEntre(de, ate) {
  const a = new Date(`${de}T12:00:00Z`).getTime();
  const b = new Date(`${ate}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

// Classifica pelo tempo desde a última contratação. Comparação de texto: as
// datas vêm como YYYY-MM-DD e a ordem alfabética é a cronológica.
export function classifica(ultimaCompra, hoje) {
  if (!ultimaCompra) return { balde: "primeiro_contato", dias: null };
  const dias = diasEntre(ultimaCompra, hoje);
  if (ultimaCompra > menosMeses(hoje, LIMITE_MESES.entreEventos)) return { balde: "extra", dias };
  if (ultimaCompra <= menosMeses(hoje, LIMITE_MESES.recompra)) return { balde: "reativacao", dias };
  if (ultimaCompra <= menosMeses(hoje, LIMITE_MESES.nutricao)) return { balde: "recompra", dias };
  return { balde: "nutricao", dias };
}

// Descanso conforme o último resultado registrado.
//
// Conta de contrato guarda-chuva descansa 15 dias quando o contato não foi
// efetivo, no lugar dos 2 ou 3 do resto da carteira: o processo pede para
// indicar essas contas uma vez a cada 15 dias até alguém falar com a empresa.
// Contato efetivo mantém os 30 dias de todo mundo, porque aí a conversa
// aconteceu e o follow vive no negócio.
export function emDescanso(hist, hoje, nome = "") {
  if (!hist?.ultimaData) return false;
  const r = hist.ultimoResultado;
  const padrao = r ? COOLDOWN_POR_RESULTADO[r] ?? COOLDOWN_SEM_RESULTADO : COOLDOWN_SEM_RESULTADO;
  const exigido =
    r !== "efetivo" && ehGuardaChuva(nome) ? DESCANSO_GUARDA_CHUVA : padrao;
  return diasEntre(hist.ultimaData, hoje) < exigido;
}

export const precisaAuxilio = (hist) => (hist?.tentativasSeguidas ?? 0) >= TENTATIVAS_ATE_AUXILIO;

// Ordem dentro do balde:
// - recompra e nutrição: mais perto de estourar a janela primeiro (compra mais antiga)
// - reativação e extra: a mais morna primeiro (compra mais recente)
// Desempate sempre por quem está há mais tempo sem contato efetivo.
function ordena(balde, a, b) {
  if (balde === "recompra" || balde === "nutricao") {
    const d = (a.ultimaCompra ?? "").localeCompare(b.ultimaCompra ?? "");
    if (d !== 0) return d;
  }
  if (balde === "reativacao" || balde === "extra") {
    const d = (b.ultimaCompra ?? "").localeCompare(a.ultimaCompra ?? "");
    if (d !== 0) return d;
  }
  return (a.ultimoContato ?? "").localeCompare(b.ultimoContato ?? "");
}

// A lista do dia: 20 do compromisso mais os extras.
//   empresas: [{ id, nome, ultimaCompra, ultimoContato, noFunil }]
//   historico: Map id -> { ultimaData, ultimoResultado, tentativasSeguidas, aparicoes }
//   trocando: Set de ids com pedido de troca de segmento em aberto
export function montaListaDoDia(
  empresas,
  hoje,
  historico = new Map(),
  trocando = new Set(),
  totalDoDia = EMPRESAS_DO_DIA
) {
  // A cota de cada balde acompanha o tamanho do dia, para a mistura continuar
  // a mesma: dobrar o dia não pode virar reativação pura.
  const fator = totalDoDia / EMPRESAS_DO_DIA;
  const cota = (b) => Math.round(COTA_DIARIA[b] * fator);

  const comBalde = empresas.map((e) => ({ ...e, ...classifica(e.ultimaCompra, hoje) }));

  // Empresa com negócio aberto já está sendo trabalhada e ocuparia vaga à toa.
  // Empresa com troca de segmento em aberto é o problema, não a tarefa.
  // Empresa procurada dentro da janela sem contato não pode ser procurada de novo.
  const disponiveis = comBalde.filter((e) => {
    const hist = historico.get(String(e.id));
    return (
      !contatadaHaPouco(e.ultimoContato, hoje, hist?.ultimoContatoFeito) &&
      !emDescanso(hist, hoje, e.nome) &&
      !e.noFunil &&
      !trocando.has(String(e.id))
    );
  });

  const pools = {};
  for (const b of Object.keys(BALDES)) {
    pools[b] = disponiveis
      .filter((e) => e.balde === b)
      // Quem pediu auxílio vai na frente do próprio balde: de nada adianta
      // marcar a empresa se ela não entrar na lista do dia.
      .sort((x, y) => {
        const ax = precisaAuxilio(historico.get(String(x.id))) ? 0 : 1;
        const ay = precisaAuxilio(historico.get(String(y.id))) ? 0 : 1;
        return ax - ay || ordena(b, x, y);
      });
  }

  const escolhidas = [];
  const usados = new Set();
  const puxa = (balde, quantidade) => {
    let pegos = 0;
    for (const e of pools[balde] || []) {
      if (pegos >= quantidade) break;
      // Teto do dia, que as cotas sozinhas não garantem desde que as contas
      // guarda-chuva passaram a entrar antes delas.
      if (balde !== "extra" && escolhidas.length >= totalDoDia) break;
      if (usados.has(e.id)) continue;
      usados.add(e.id);
      escolhidas.push({ ...e, extra: balde === "extra" });
      pegos++;
    }
    return pegos;
  };

  // Conta de contrato guarda-chuva entra antes de tudo, em qualquer balde.
  // Sem isto ela só ficava elegível: numa carteira de 200 com cota de 20, ela
  // disputava vaga com as outras e podia não aparecer no dia em que venceu o
  // ciclo de 15. O ciclo só vale se a conta de fato for listada.
  //
  // Elas ocupam vaga do dia, não se somam a ela: o dia continua do tamanho
  // que o farmer consegue trabalhar.
  // Entre elas, a que está há mais tempo sem contato vai primeiro: se não
  // couberem todas no dia, quem esperou mais é quem entra.
  const semContatoPrimeiro = (x, y) =>
    String(x.ultimoContato || "").localeCompare(String(y.ultimoContato || ""));
  for (const e of disponiveis
    .filter((e) => e.balde !== "extra" && ehGuardaChuva(e.nome))
    .sort(semContatoPrimeiro)) {
    if (escolhidas.length >= totalDoDia) break;
    if (usados.has(e.id)) continue;
    usados.add(e.id);
    escolhidas.push({ ...e, extra: false, guardaChuva: true });
  }

  for (const balde of ["recompra", "nutricao", "reativacao"]) puxa(balde, cota(balde));

  for (const balde of CASCATA) {
    const falta = totalDoDia - escolhidas.length;
    if (falta <= 0) break;
    puxa(balde, falta);
  }

  // Extras entram por último e ficam fora da conta do dia.
  puxa("extra", cota("extra"));

  return escolhidas;
}

// Histórico por empresa, a partir dos dias anteriores já registrados.
// Espera as linhas ordenadas por empresa e data decrescente.
export function montaHistorico(linhas) {
  const mapa = new Map();
  for (const l of linhas) {
    const feito = CONTATO_FEITO.includes(l.resultado) ? l.data : null;
    const atual = mapa.get(l.companyId);
    if (!atual) {
      mapa.set(l.companyId, {
        companyId: l.companyId,
        ultimaData: l.data,
        ultimoResultado: l.resultado ?? null,
        // A última vez que o farmer falou ou tentou falar. Diferente de
        // ultimaData, que é só a última vez que a empresa apareceu na lista.
        ultimoContatoFeito: feito,
        tentativasSeguidas: l.resultado === "tentativa" ? 1 : 0,
        aparicoes: 1,
      });
      continue;
    }
    atual.aparicoes++;
    // As linhas vêm da mais nova para a mais velha, então a primeira que
    // aparecer é a mais recente e as seguintes não substituem.
    if (feito && !atual.ultimoContatoFeito) atual.ultimoContatoFeito = feito;
    // Só conta a sequência enquanto ela não for interrompida por outro resultado.
    if (l.resultado === "tentativa" && atual.tentativasSeguidas === atual.aparicoes - 1) {
      atual.tentativasSeguidas++;
    }
  }
  return mapa;
}

// Situação do dia, derivada do que foi preenchido — não há status guardado
// para sair do ar com o que a tela mostra.
export function situacaoDoDia(itens) {
  if (!itens || itens.length === 0) return { chave: "sem_lista", label: "Sem lista" };
  const comAbordagem = itens.filter((e) => e.abordagem).length;
  // Trocar de segmento não é abordagem, mas é registro: conta como fechada.
  const comResultado = itens.filter((e) => e.resultado).length;
  if (comResultado === itens.length) return { chave: "fechado", label: "Dia fechado" };
  if (comAbordagem === itens.length) return { chave: "iniciado", label: "Dia iniciado" };
  if (comAbordagem > 0) return { chave: "mapeando", label: "Mapeando" };
  return { chave: "nao_iniciado", label: "Não iniciado" };
}

// Placar do dia: trocas de segmento ficam de fora, e extras também — as
// quatro faixas precisam somar exatamente o compromisso.
export function placarDoDia(itens) {
  const doCompromisso = (itens || []).filter((e) => !e.extra && !FORA_DO_PLACAR.includes(e.resultado));
  const conta = (k) => doCompromisso.filter((e) => e.resultado === k).length;
  const total = doCompromisso.length;
  return {
    total,
    efetivo: conta("efetivo"),
    tentativa: conta("tentativa"),
    nao_abordei: conta("nao_abordei"),
    sem_registro: doCompromisso.filter((e) => !e.resultado).length,
    trocas: (itens || []).filter((e) => e.resultado === "trocar_segmento").length,
    // Efetivo sobre o compromisso, não sobre o que foi preenchido.
    pct: total ? Math.round((conta("efetivo") / total) * 100) : 0,
  };
}
