import { auth } from "../../../auth";
import { getDayBriefings, dbReady } from "../../../lib/db";
import { dayKey } from "../../../lib/week";
import { VERSAO_REGRAS } from "../../../lib/carteira";
import { NOME_CLOSER, SEG_CLOSER } from "../../../lib/config";
import { diagnosticoTarefas, historicoDeProps, sondaReunioes } from "../../../lib/hubspot";
import { envioConfigurado, bccDeLog, testaCredencial, formaDaChave, diagnosticoDaChave } from "../../../lib/gmail";

// Diagnóstico: o que está gravado para o dia, exatamente como o banco devolve.
// ponytail: rota de apoio; remover quando o fluxo estiver estável.
export async function GET(req) {
  const session = await auth();
  if (!session?.user?.isAdmin) {
    return Response.json({ error: "Apenas admin." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);

  // ?deal=<id> responde só sobre a criação de tarefa naquele negócio.
  const deal = searchParams.get("deal");
  if (deal) return Response.json(await diagnosticoTarefas(deal));

  // ?carteira=<ownerId> — por que a lista do dia saiu do tamanho que saiu.
  //
  // A conta do farmer não fecha sem isto: ele vê 200 na carteira e 6 na lista,
  // e nada diz onde foram parar as outras. Metade do motivo mora no HubSpot,
  // que é a janela sem contato, e metade no banco do Diário, que é o descanso
  // por resultado. Só daqui dá para ver os dois juntos.
  const carteira = searchParams.get("carteira");
  if (carteira) {
    if (!dbReady()) return Response.json({ error: "Banco não configurado." }, { status: 503 });
    const { resumoDaCarteira } = await import("../../../lib/dia-farmer");
    return Response.json({
      ownerId: carteira,
      nome: NOME_CLOSER[String(carteira)] || null,
      dia: searchParams.get("dia") || dayKey(),
      ...(await resumoDaCarteira(carteira, searchParams.get("dia") || dayKey())),
    });
  }

  // ?dias=<ownerId> — os últimos dias desse farmer, como o banco guarda.
  // Responde se a lista de hoje foi montada hoje ou veio congelada de antes, e
  // com qual carimbo de regras.
  const dias = searchParams.get("dias");
  if (dias) {
    if (!dbReady()) return Response.json({ error: "Banco não configurado." }, { status: 503 });
    const { diasDoFarmer } = await import("../../../lib/db");
    return Response.json({
      ownerId: dias,
      nome: NOME_CLOSER[String(dias)] || null,
      regrasAtuais: VERSAO_REGRAS,
      dias: await diasDoFarmer(dias, Number(searchParams.get("limite")) || 12),
    });
  }

  // ?hist=<id>&props=a,b — quem alterou cada propriedade, e por qual fonte.
  const hist = searchParams.get("hist");
  if (hist) {
    const props = (searchParams.get("props") || "temperatura_atual,estrategia,observacoes")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return Response.json(await historicoDeProps(hist, props));
  }

  // ?env responde só quais integrações estão configuradas. Booleano, nunca o
  // valor: a chave não sai do ambiente nem para o admin.
  if (searchParams.has("env")) {
    return Response.json({
      IA_PROVEDOR: process.env.IA_PROVEDOR || "openai (padrão)",
      OPENAI_API_KEY: !!process.env.OPENAI_API_KEY,
      OPENAI_MODELO: process.env.OPENAI_MODELO || "gpt-5-mini (padrão)",
      GEMINI_API_KEY: !!process.env.GEMINI_API_KEY,
      GEMINI_MODELO: process.env.GEMINI_MODELO || "gemini-2.5-flash (padrão)",
      GOOGLE_SA_EMAIL: !!process.env.GOOGLE_SA_EMAIL,
      GOOGLE_SA_KEY: !!process.env.GOOGLE_SA_KEY,
      HUBSPOT_BCC: !!process.env.HUBSPOT_BCC,
      HUBSPOT_TOKEN: !!process.env.HUBSPOT_TOKEN,
      PSA_API_KEY: !!process.env.PSA_API_KEY,
      DATABASE_URL: !!(process.env.DATABASE_URL || process.env.POSTGRES_URL),
    });
  }

  // ?reunioes=<pipeline> conta reunião e chamada nos negócios abertos, e diz
  // se há transcrição. O conector de IA bloqueia esses objetos, então medir
  // pelo token da aplicação é o único caminho. Não grava nada.
  if (searchParams.has("reunioes")) {
    const seg = searchParams.get("reunioes") || "B2B";
    const pipeline = seg === "B2C" ? "725182862" : "default";
    const fechadas = seg === "B2C" ? ["1105295876", "1059939760"] : ["1076664460", "1076664462", "1076664461"];
    try {
      return Response.json({ segmento: seg, ...(await sondaReunioes(pipeline, fechadas)) });
    } catch (e) {
      console.error("[diag] sonda de reuniões falhou:", e);
      return Response.json({ ok: false, erro: e.message });
    }
  }

  // ?gmail prova a credencial de envio de ponta a ponta, menos o envio: pede o
  // token personificando quem está logado. É aqui que aparece
  // "unauthorized_client" se a delegação do Workspace não estiver liberada
  // para o escopo. Nenhum e-mail sai, então dá para validar sem escrever para
  // um cliente de verdade.
  if (searchParams.has("gmail")) {
    if (!envioConfigurado()) {
      return Response.json({ ok: false, erro: "GOOGLE_SA_EMAIL ou GOOGLE_SA_KEY ausentes no ambiente." });
    }
    try {
      await testaCredencial(session.user.email);
      return Response.json({
        ok: true,
        personificando: session.user.email,
        bccDeLogConfigurado: !!bccDeLog(),
      });
    } catch (e) {
      // O motivo vai inteiro: "falhou" mandaria procurar no lugar errado. E
      // junto vai a forma da chave, porque o erro do Node para PEM deformado é
      // só "DECODER routines::unsupported" e não diz o que está errado.
      const forma = formaDaChave(process.env.GOOGLE_SA_KEY);
      return Response.json({
        ok: false,
        erro: e.message,
        provavelCausa: diagnosticoDaChave(forma) || "A forma da chave está boa. Veja a delegação no Workspace.",
        chave: forma,
      });
    }
  }

  // Diagnóstico da busca na web. Diz só SE cada variável existe e devolve o
  // erro cru do Google. Valor de chave não sai daqui nem em diagnóstico.
  if (searchParams.get("busca")) {
    const { buscaWebPronta, buscaNoticias } = await import("../../../lib/busca-web");
    const tem = (n) => !!(process.env[n] || "").trim();
    const fora = {
      OPENAI_API_KEY: tem("OPENAI_API_KEY"),
      YOUTUBE_API_KEY: tem("YOUTUBE_API_KEY"),
      prontaParaBuscar: buscaWebPronta(),
    };
    try {
      fora.resultado = await buscaNoticias(searchParams.get("busca"), 3);
    } catch (e) {
      fora.erro = e.message;
      fora.google = e.bruto || null;
    }
    return Response.json(fora);
  }

  const dia = searchParams.get("dia") || dayKey();
  const briefings = await getDayBriefings(dia);

  return Response.json({
    diaConsultado: dia,
    diaDoServidor: dayKey(),
    horaDoServidor: new Date().toISOString(),
    bancoConfigurado: dbReady(),
    total: briefings.length,
    briefings: briefings.map((b) => ({
      ownerId: b.ownerId,
      closer: NOME_CLOSER[b.ownerId] || "(fora da lista de closers)",
      segmento: SEG_CLOSER[b.ownerId] || "(sem segmento)",
      status: b.status,
      negocios: Object.keys(b.items).length,
      itens: b.items,
    })),
  });
}
