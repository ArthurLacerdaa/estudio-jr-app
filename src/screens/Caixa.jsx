import { useState } from "react";
import { ChevronLeft, ChevronRight, ArrowDownLeft, ArrowUpRight, Clock, Search, Receipt, MessageCircle } from "lucide-react";
import { aReceber, aPagar, doMes, resumoOrdem, nomeForma, grupoPrazo, GRUPOS_PRAZO, textoCobranca } from "../lib/calc";
import { abrirWhatsApp } from "../lib/share";
import { brl, fmtData, fmtDia, mesAtual, mudarMes, nomeMes, hoje } from "../lib/format";
import { Vazio } from "../components/ui";

export function LinhaLanc({ l, ordem, onClick, onReceber, onPagar, onCobrar }) {
  const rec = l.tipo === "receita", pend = l.status === "pendente";
  const atrasado = pend && l.data < hoje();
  const Icone = pend ? Clock : rec ? ArrowDownLeft : ArrowUpRight;
  return (
    <div className="lanc-linha">
    <button className="lanc" onClick={onClick}>
      <span className={"ic " + (pend ? "p" : rec ? "r" : "d")}><Icone size={19} /></span>
      <span className="info">
        <b>{l.desc}</b>
        <small>{[ordem?.carro, l.cats.join(", "), rec && !pend && nomeForma(l.forma), pend ? `${atrasado ? "venceu" : "vence"} ${fmtData(l.data)}` : null].filter(Boolean).join(" · ")}</small>
      </span>
      <span className="dir">
        <span className={"num " + (pend ? (atrasado ? "vermelho" : "ambar") : rec ? "verde" : "")}>{rec ? "+" : "−"}{brl(l.valor).replace(/^R\$\s/, "")}</span>
      </span>
    </button>
    {pend && rec && onCobrar && ordem?.fone && <button className="zap-btn" onClick={() => onCobrar(l, ordem)} aria-label={`Cobrar ${ordem.cliente || ordem.carro} no WhatsApp`}><MessageCircle size={19} /></button>}
    {pend && rec && onReceber && <button className="receber-btn" onClick={() => onReceber(l)} aria-label={`Marcar ${l.desc} como recebido`}>Recebi</button>}
    {pend && !rec && onPagar && <button className="receber-btn pagar" onClick={() => onPagar(l)} aria-label={`Marcar ${l.desc} como pago`}>Paguei</button>}
    </div>
  );
}

export default function Caixa({ dados, filtroInicial = "todos", abrirOrdem, editarLanc, receber, pagar }) {
  const [mes, setMes] = useState(mesAtual());
  const [filtro, setFiltro] = useState(filtroInicial);
  const [busca, setBusca] = useState("");
  const m = doMes(dados, mes);
  const ar = aReceber(dados);
  const ap = aPagar(dados);
  const prazos = filtro === "receber" || filtro === "pagar"; // listas por vencimento, sem mês
  const cobrar = (l, o) => abrirWhatsApp(o.fone, textoCobranca(o, dados.oficina, l.valor, l.data));
  const ordemDe = id => dados.ordens.find(o => o.id === id);
  const sem = s => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  const base = filtro === "receber"
    ? dados.lancamentos.filter(l => l.tipo === "receita" && l.status === "pendente")
    : filtro === "pagar" ? ap.itens
    : m.lancamentos.filter(l => filtro === "todos" || (filtro === "receita" ? l.tipo === "receita" : l.tipo === "despesa"));
  const lista = base
    .filter(l => !busca || sem(`${l.desc} ${l.cats.join(" ")} ${ordemDe(l.ordemId)?.carro || ""}`).includes(sem(busca)))
    .sort((a, b) => (prazos ? a.data.localeCompare(b.data) : b.data.localeCompare(a.data)) || b.id - a.id);

  const dias = [];
  if (prazos) {
    for (const g of GRUPOS_PRAZO) {
      const itens = lista.filter(l => grupoPrazo(l.data) === g.id);
      if (itens.length) dias.push({ dia: g.id, titulo: g.nome, itens });
    }
  } else for (const l of lista) {
    const ult = dias.at(-1);
    if (ult?.dia === l.data) ult.itens.push(l);
    else dias.push({ dia: l.data, itens: [l] });
  }
  // serviços com valor combinado ainda não lançado também aparecem em "a receber"
  const semLanc = filtro !== "receber" ? [] : ar.itens
    .filter(i => i.ordem)
    .map(i => ({ ...i, valor: resumoOrdem(i.ordem, dados.lancamentos).naoLancado }))
    .filter(i => i.valor > 0 && (!busca || sem(`${i.ordem.carro} ${i.ordem.cliente}`).includes(sem(busca))));

  return (
    <div className="tela">
      <header className="topo"><h1>Caixa<span className="sub">Tudo que entrou e saiu</span></h1></header>

      <div className="chips">
        {[["todos", "Tudo"], ["receita", "Entradas"], ["despesa", "Gastos"], ["receber", "Receber"], ["pagar", "Pagar"]].map(([id, n]) => (
          <button key={id} className={"chip" + (filtro === id ? " on" : "")} onClick={() => setFiltro(id)}>{n}</button>
        ))}
      </div>

      {filtro === "pagar" ? (
        <div className="totais">
          <div className="card"><span className="rot">Este mês</span><span className="num ambar">{brl(ap.doMes)}</span></div>
          <div className="card"><span className="rot">Atrasado</span><span className="num vermelho">{brl(ap.atrasado)}</span></div>
          <div className="card"><span className="rot">Tudo</span><span className="num">{brl(ap.total)}</span></div>
        </div>
      ) : filtro !== "receber" ? (
        <>
          <div className="mes-nav">
            <button onClick={() => setMes(mudarMes(mes, -1))} aria-label="Mês anterior"><ChevronLeft size={20} /></button>
            <span>{nomeMes(mes)}</span>
            <button onClick={() => setMes(mudarMes(mes, 1))} disabled={mes >= mesAtual()} aria-label="Próximo mês"><ChevronRight size={20} /></button>
          </div>
          <div className="totais">
            <div className="card"><span className="rot">Entrou</span><span className="num verde">{brl(m.entrou)}</span></div>
            <div className="card"><span className="rot">Saiu</span><span className="num vermelho">{brl(m.saiu)}</span></div>
            <div className="card"><span className="rot">Lucro</span><span className={"num" + (m.lucro < 0 ? " vermelho" : "")}>{brl(m.lucro)}</span></div>
          </div>
        </>
      ) : (
        <div className="totais">
          <div className="card"><span className="rot">Cobrar</span><span className="num ambar">{brl(ar.cobrar)}</span></div>
          <div className="card"><span className="rot">Atrasado</span><span className="num vermelho">{brl(ar.atrasado)}</span></div>
          <div className="card"><span className="rot">Previsto</span><span className="num">{brl(ar.previsto)}</span></div>
        </div>
      )}

      <div className="busca"><Search size={18} /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar lançamento" /></div>

      {semLanc.length > 0 && (
        <>
          <div className="dia">Valor combinado, ainda sem pagamento</div>
          <div className="lista">
            {semLanc.map(i => (
              <button key={i.ordem.id} className="lanc" onClick={() => abrirOrdem(i.ordem.id)}>
                <span className="ic p"><Clock size={19} /></span>
                <span className="info"><b>{i.ordem.carro}</b><small>{i.ordem.cliente || "Sem cliente"} · {i.ordem.status === "entregue" ? "já entregue" : i.ordem.status === "pronto" ? "pronto para entregar" : "previsto, ainda na oficina"}</small></span>
                <span className={"num " + (i.atrasado ? "vermelho" : "ambar")}>{brl(i.valor).replace(/^R\$\s/, "")}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {lista.length === 0 && semLanc.length === 0 && (
        <Vazio icone={Receipt} titulo={filtro === "receber" ? "Nada a receber" : filtro === "pagar" ? "Nenhuma conta a pagar" : "Nada neste mês"}
          texto={filtro === "receber" ? "Todos os pagamentos estão em dia." : filtro === "pagar" ? "Ao lançar um gasto, escolha \"Vou pagar\" para ele aparecer aqui." : "Toque no + para registrar."} />
      )}
      {dias.map(g => (
        <div key={g.dia}>
          <div className={"dia" + (g.dia === "atrasado" ? " vermelho" : "")}>{g.titulo || fmtDia(g.dia)}</div>
          <div className="lista">
            {g.itens.map(l => <LinhaLanc key={l.id} l={l} ordem={ordemDe(l.ordemId)} onClick={() => editarLanc(l)} onReceber={receber} onPagar={pagar} onCobrar={cobrar} />)}
          </div>
        </div>
      ))}
    </div>
  );
}
