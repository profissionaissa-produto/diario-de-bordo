"use client";

import { useState } from "react";
import Link from "next/link";
import { BALDES } from "../lib/carteira";
import { ehGuardaChuva, SELO_GUARDA_CHUVA } from "../lib/guarda-chuva";
import { canaisLiberados } from "../lib/canal";
import { briefingDoContato } from "../lib/briefing-contato";
import Mensagem from "./Mensagem";
import { resumoDoHubspot } from "../lib/carteira-texto";

const dataBR = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : "—");

// Dois estados, não quatro: o dia do farmer não espera aprovação de ninguém.
// Ou ele confirmou o que vai fazer, ou ainda está montando.
const STATUS_LABEL = {
  rascunho: "Dia não iniciado",
  iniciado: "Dia iniciado",
};

function Linha({ e, ctx, estrategias, contatos, tentativas, historico, onAbordagem }) {
  const [abordagem, setAbordagem] = useState(e.abordagem || "");
  // Só leitura desde que a coluna da lista curada saiu: a decisão do dia virou
  // a própria coluna Estratégia. O que já foi gravado antes continua indo para
  // o prompt e para o briefing.
  const estrategia = e.estrategia || "";
  const [contexto, setContexto] = useState(e.contexto || "");
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState("");
  const [aberta, setAberta] = useState(false);

  async function salvar(campos) {
    setBusy(true);
    setErro("");
    try {
      const res = await fetch("/api/carteira", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerId: ctx.ownerId, dia: ctx.dia, companyId: e.id, ...campos }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Falha ao salvar.");
      }
      return true;
    } catch (err) {
      setErro(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function escolher(valor) {
    const anterior = abordagem;
    setAbordagem(valor);
    // Não finge que salvou: volta ao anterior se a gravação falhar.
    if (await salvar({ abordagem: valor })) onAbordagem(e.id, valor);
    else setAbordagem(anterior);
  }

  const semCanal = canaisLiberados(tentativas).length === 0;
  // A mensagem vem depois da decisão, não antes: sem a estratégia do dia o
  // texto não tem a que servir.
  const falta = [!abordagem && "a estratégia"].filter(Boolean);
  const briefing = briefingDoContato({
    contatos: historico,
    abordagem,
    estrategia: estrategias.find((s) => s.id === estrategia) || null,
  });

  return (
    <>
    <tr className={abordagem ? "linha-pronta" : ""}>
      <td className="deal">
        {e.extra && <span className="emp-tag">extra</span>}
        {e.precisaAuxilio && <span className="emp-tag auxilio">auxílio</span>}
        {/* Conta no perfil de contrato guarda-chuva. O selo é calculado pelo
            nome na hora de desenhar: não vem do banco, então mexer na lista
            de contas vale na abertura seguinte, sem remontar lista do dia. */}
        {ehGuardaChuva(e.nome) && (
          <span
            className="emp-tag guarda-chuva"
            title="Conta com porte para contrato guarda-chuva. Volta à lista a cada 15 dias enquanto o contato não for efetivo."
          >
            {SELO_GUARDA_CHUVA}
          </span>
        )}
        {e.selo && (
          <span className="emp-tag selo" title="Negócio registrado e mais de uma reunião de relacionamento com você">
            relacionamento
          </span>
        )}
        <a className="deal-link" href={e.url} target="_blank" rel="noreferrer">{e.nome}</a>
        {e.orientacao && (
          <div className="emp-orientacao">
            {e.orientacao.texto}
            <span className="emp-orientacao-autor">{e.orientacao.autor}</span>
          </div>
        )}
      </td>

      <td>
        <span className={"emp-balde b-" + e.balde}>{BALDES[e.balde]?.label || e.balde}</span>
      </td>

      <td className="col-data">{dataBR(e.ultimaCompra)}</td>


      <td>
        <div className="select-wrap">
          <select
            className="emp-abordagem"
            value={abordagem}
            disabled={busy}
            onChange={(ev) => escolher(ev.target.value)}
          >
            <option value="">Escolher estratégia…</option>
            {/* Sai da lista de Configurações, não de uma lista fixa no
                código: é lá que o time edita o que usa todo dia. O valor
                gravado continua sendo o título, que é o que vai para a
                propriedade da empresa no HubSpot. */}
            {estrategias.map((s) => (
              <option key={s.id} value={s.titulo} title={s.desc}>{s.titulo}</option>
            ))}
          </select>
        </div>
        {erro && <span className="err">{erro}</span>}
      </td>

      <td>
        {/* Antes do primeiro contato a coluna é entrada: o que o farmer
            escreve aqui entra no prompt. Depois dele vira registro do que foi
            feito, que é o que o líder precisa ler. */}
        {briefing ? (
          <div className="emp-briefing">
            {briefing}
            {contexto && <span className="emp-briefing-nota">{contexto}</span>}
          </div>
        ) : (
          // Salva ao sair do campo: digitar não pode disparar uma chamada por tecla.
          <textarea
            className="obs emp-contexto"
            placeholder="Contexto (opcional)"
            value={contexto}
            onChange={(ev) => setContexto(ev.target.value)}
            onBlur={() => contexto !== (e.contexto || "") && salvar({ contexto })}
          />
        )}
      </td>

      {/* A ação fica na ponta da linha de propósito: a linha se lê da esquerda
          para a direita, e mandar a mensagem é o último passo, depois de a
          estratégia e o contexto estarem definidos. */}
      <td className="col-acao">
        <button
          type="button"
          className="btn-msg"
          onClick={() => setAberta((v) => !v)}
          disabled={semCanal || falta.length > 0}
          title={
            semCanal
              ? "Os três canais já esgotaram nesta empresa"
              : falta.length > 0
                ? `Defina ${falta.join(" e ")} para liberar a mensagem`
                : undefined
          }
        >
          {semCanal
            ? "Canais esgotados"
            : falta.length > 0
              ? `Defina ${falta.join(" e ")}`
              : "Gerar mensagem"}
        </button>
      </td>
    </tr>


    {aberta && (
      <Mensagem
        // O que vale é o que está escolhido na tela agora. Passar e.abordagem
        // mostrava o valor do servidor, que ainda é o anterior até a página
        // recarregar, e a janela abria com a abordagem em branco.
        empresa={{ ...e, abordagem, contexto, estrategia }}
        contatos={contatos}
        tentativas={tentativas}
        historico={historico}
        estrategia={estrategias.find((x) => x.id === estrategia) || null}
        ctx={ctx}
        onFechar={() => setAberta(false)}
      />
    )}
    </>
  );
}

function Tabela({ itens, ctx, estrategias, contatos, tentativas, historicoContato, onAbordagem }) {
  return (
    <div className="tscroll">
      <table>
        <thead>
          <tr>
            <th style={{ width: "24%" }}>Empresa</th>
            <th style={{ width: "11%" }}>Etapa</th>
            <th style={{ width: "11%" }}>Última compra</th>
            <th style={{ width: "22%" }}>Estratégia</th>
            <th style={{ width: "17%" }}>Contexto</th>
            <th style={{ width: "15%" }}>Mensagem</th>
          </tr>
        </thead>
        <tbody>
          {itens.map((e) => (
            <Linha
              key={e.id}
              e={e}
              ctx={ctx}
              estrategias={estrategias}
              contatos={contatos[e.id] || []}
              tentativas={tentativas[e.id] || {}}
              historico={historicoContato[e.id] || []}
              onAbordagem={onAbordagem}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ListaDoDia({ itens, ctx, estrategias = [], contatos = {}, tentativas = {}, historicoContato = {}, briefing = null, demandas = null }) {
  // Só o que mudou nesta sessão. A verdade é `itens`, que vem do servidor:
  // semear um mapa no primeiro render e contar por ele deixava o contador
  // preso ao que havia na tela naquele instante.
  const [mudadas, setMudadas] = useState({});
  const abordagemDe = (e) => (e.id in mudadas ? mudadas[e.id] : e.abordagem || "");

  const doCompromisso = itens.filter((e) => !e.extra);
  const extras = itens.filter((e) => e.extra);
  // A lista inteira é o compromisso, extras inclusive.
  const faltam = itens.filter((e) => !abordagemDe(e)).length;
  const marcar = (id, v) => setMudadas((a) => ({ ...a, [id]: v }));

  // O farmer inicia o próprio dia e não espera ninguém. O estado vem do
  // servidor e muda aqui sem recarregar a tela.
  const [status, setStatus] = useState(briefing?.status || "rascunho");
  const [envioBusy, setEnvioBusy] = useState(false);
  const [envioMsg, setEnvioMsg] = useState(null);

  async function iniciar() {
    setEnvioBusy(true);
    setEnvioMsg(null);
    try {
      const res = await fetch("/api/carteira", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerId: ctx.ownerId, dia: ctx.dia }),
      });
      const d = await res.json().catch(() => ({}));
      // Sem isto o motivo da recusa sumiria e a pessoa clicaria de novo à toa.
      if (!res.ok) throw new Error(d.error || "Falha ao iniciar o dia.");
      setStatus("iniciado");
      // Diz o que chegou ao CRM. Um dia dado como iniciado sem nada ter sido
      // gravado é pior do que um erro na cara.
      setEnvioMsg({ ok: true, text: "Dia iniciado ✓ " + resumoDoHubspot(d.hubspot) });
    } catch (e) {
      setEnvioMsg({ ok: false, text: e.message });
    } finally {
      setEnvioBusy(false);
    }
  }

  if (itens.length === 0) {
    return (
      <div className="card">
        <div className="foco-vazio">
          <h3>Sem lista para hoje</h3>
          <p>
            A lista é montada a partir das empresas em que você é proprietário no HubSpot.
            Se ela veio vazia, quase sempre é proprietário errado no CRM: corrigir lá corrige
            aqui no dia seguinte.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="planbar">
        <div className="planbar-info">
          <span className="plan-week">{ctx.diaLabel}</span>
          <span className="plan-badge">
            {doCompromisso.length} empresas{extras.length ? ` + ${extras.length} extras` : ""}
          </span>
          <span className="plan-badge">{STATUS_LABEL[status]}</span>
          {/* Selo, não frase solta: a barra é uma fileira de selos e um texto
              miúdo no meio deles parece sobra de outra tela. */}
          {faltam > 0 ? (
            <span className="plan-badge alerta">{faltam} sem estratégia</span>
          ) : (
            <span className="plan-badge ok">todas mapeadas</span>
          )}
          {/* O resultado do mês, o mesmo número que a gestão vê na Agenda do
              dia. Some quando a contagem falha, em vez de virar zero: zero
              aqui seria lido como mês sem nenhuma demanda levantada. */}
          {demandas && (
            <>
              <span className="plan-badge demanda">
                {demandas.demandas} {demandas.demandas === 1 ? "demanda" : "demandas"} no mês
              </span>
              <span className="plan-badge demanda">
                {demandas.reunioes} {demandas.reunioes === 1 ? "reunião" : "reuniões"}
              </span>
            </>
          )}
          {/* O que o líder escreveu sobre este dia. É leitura, não trava
              nada: o farmer já começou. */}
          {briefing?.comentario && (
            <span className="plan-obs-gestor">
              {briefing.comentadoPor ? `${briefing.comentadoPor}: ` : ""}
              {briefing.comentario}
            </span>
          )}
        </div>
        <div className="planbar-actions">
          {envioMsg && <span className={envioMsg.ok ? "saved" : "err"}>{envioMsg.text}</span>}
          {/* Iniciar vem antes de fechar: de manhã o farmer confirma o que vai
              fazer, e o fechamento é o que aconteceu à tarde.

              Depois de iniciado, "Dia iniciado" vira selo, não botão. Como
              botão desabilitado ele ficava laranja ao lado do fechamento de
              contorno, e a tela dizia o contrário do que valia: o morto
              chamava atenção e a ação viva parecia travada.

              Iniciado, nada entra no lugar dele: o selo já está na fileira da
              esquerda, e repetir ao lado do botão era a mesma informação duas
              vezes na mesma linha. */}
          {status === "iniciado" ? null : (
            <button
              className="btn-primary"
              onClick={iniciar}
              disabled={envioBusy || faltam > 0}
              title={faltam > 0 ? "Defina a estratégia de todas antes de iniciar" : undefined}
            >
              {envioBusy ? "Iniciando…" : "Iniciar o dia"}
            </button>
          )}
          {/* Link do Next, não âncora. Como âncora, ir para o fechamento
              recarregava a página inteira: HTML, scripts e estilos de novo.
              Era a navegação mais pesada do painel. */}
          {faltam > 0 ? (
            <span
              className="btn-ghost desativado"
              title="Defina a estratégia de todas antes de fechar o dia"
            >
              Ir para o fechamento
            </span>
          ) : (
            // Iniciado o dia, fechar é o que sobrou para fazer: a cor vai para
            // ele.
            <Link className={status === "iniciado" ? "btn-primary" : "btn-ghost"} href={ctx.urlFechamento}>
              Ir para o fechamento
            </Link>
          )}
        </div>
      </div>

      <Tabela itens={doCompromisso} ctx={ctx} estrategias={estrategias} contatos={contatos} tentativas={tentativas} historicoContato={historicoContato} onAbordagem={marcar} />

      {extras.length > 0 && (
        <>
          <div className="tab-secao">
            Extras. Clientes recentes, fora da conta das {doCompromisso.length}
          </div>
          <Tabela itens={extras} ctx={ctx} estrategias={estrategias} contatos={contatos} tentativas={tentativas} historicoContato={historicoContato} onAbordagem={marcar} />
        </>
      )}

      <IncluirEmpresa ctx={ctx} />
    </div>
  );
}

// Falou com uma empresa da carteira que o sorteio não trouxe? Ela entra no
// dia por aqui.
//
// A lista do dia era uma cerca: sem a empresa nela, não havia onde registrar
// e o trabalho sumia. Agora a lista é a sugestão do dia, não o limite dele.
//
// A carteira só é buscada quando a caixa abre. São centenas de empresas e a
// caixa quase nunca é usada; carregar junto com a página pesaria toda abertura
// por causa de um caso de exceção.
function IncluirEmpresa({ ctx }) {
  const [aberta, setAberta] = useState(false);
  const [empresas, setEmpresas] = useState(null);
  const [termo, setTermo] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function abrir() {
    setAberta(true);
    if (empresas) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/carteira?ownerId=${encodeURIComponent(ctx.ownerId)}`);
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Falha ao carregar a carteira.");
      setEmpresas(d.empresas || []);
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function incluir(empresa) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/carteira", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "incluir", ownerId: ctx.ownerId, dia: ctx.dia, companyId: empresa.id }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Falha ao incluir.");
      // Recarrega porque a lista vem do servidor: sem isto a empresa entrava
      // no banco e não aparecia na tela, que é pior do que não ter incluído.
      window.location.reload();
    } catch (e) {
      setMsg({ ok: false, text: e.message });
      setBusy(false);
    }
  }

  if (!aberta) {
    return (
      <div className="incluir-barra">
        <button className="btn-link" onClick={abrir}>
          Incluir outra empresa da minha carteira
        </button>
      </div>
    );
  }

  const busca = termo.trim().toLowerCase();
  const achadas = !empresas
    ? []
    : busca.length < 2
      ? []
      : empresas.filter((e) => String(e.nome || "").toLowerCase().includes(busca)).slice(0, 12);

  return (
    <div className="incluir-barra aberta">
      <div className="incluir-cab">
        <strong>Incluir empresa no dia</strong>
        <button className="btn-link" onClick={() => setAberta(false)}>Fechar</button>
      </div>
      <input
        className="incluir-busca"
        autoFocus
        placeholder={busy && !empresas ? "Carregando a carteira…" : "Digite o nome da empresa"}
        value={termo}
        onChange={(ev) => setTermo(ev.target.value)}
        disabled={busy && !empresas}
      />
      {msg && <span className={msg.ok ? "saved" : "err"}>{msg.text}</span>}
      {empresas && busca.length >= 2 && achadas.length === 0 && (
        <p className="incluir-nada">
          Nenhuma empresa da sua carteira com esse nome. Se ela é sua e não aparece aqui,
          o proprietário está errado no HubSpot.
        </p>
      )}
      {achadas.length > 0 && (
        <ul className="incluir-lista">
          {achadas.map((e) => (
            <li key={e.id}>
              <span>{e.nome}</span>
              <button className="btn-ghost" onClick={() => incluir(e)} disabled={busy}>
                {busy ? "Incluindo…" : "Incluir"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
