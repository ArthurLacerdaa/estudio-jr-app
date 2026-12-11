import { useState } from "react";
import { ChevronLeft, ChevronRight, ArrowDownLeft, ArrowUpRight, Clock, Search, Receipt } from "lucide-react";
import { aReceber, doMes, resumoOrdem, nomeForma } from "../lib/calc";
import { brl, fmtData, fmtDia, mesAtual, mudarMes, nomeMes, hoje } from "../lib/format";
import { Vazio } from "../components/ui";

export function LinhaLanc({ l, ordem, onClick, onReceber }) {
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
    {pend && onReceber && <button className="receber-btn" onClick={() => onReceber(l)} aria-label={`Marcar ${l.desc} como recebido`}>Recebi</button>}
    </div>
  );
}

export default function Caixa({ dados, filtroInicial = "todos", abrirOrdem, editarLanc, receber }) {
  const [mes, setMes] = useState(mesAtual());
  const [filtro, setFiltro] = useState(filtroInicial);
  const [busca, setBusca] = useState("");
  const m = doMes(dados, mes);
  const ar = aReceber(dados);
  const ordemDe = id => dados.ordens.find(o => o.id === id);
  const sem = s => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  const base = filtro === "receber"
    ? dados.lancamentos.filter(l => l.tipo === "receita" && l.status === "pendente")
    : m.lancamentos.filter(l => filtro === "todos" || (filtro === "receita" ? l.tipo === "receita" : l.tipo === "despesa"));
  const lista = base
    .filter(l => !busca || sem(`${l.desc} ${l.cats.join(" ")} ${ordemDe(l.ordemId)?.carro || ""}`).includes(sem(busca)))
    .sort((a, b) => (filtro === "receber" ? a.data.localeCompare(b.data) : b.data.localeCompare(a.data)) || b.id - a.id);

  const dias = [];
  for (const l of lista) {
    const ult = dias.at(-1);
    if (filtro !== "receber" && ult?.dia === l.data) ult.itens.push(l);
    else if (filtro === "receber" && dias.length) dias[0].itens.push(l);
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
        {[["todos", "Tudo"], ["receita", "Entradas"], ["despesa", "Gastos"], ["receber", "A receber"]].map(([id, n]) => (
          <button key={id} className={"chip" + (filtro === id ? " on" : "")} onClick={() => setFiltro(id)}>{n}</button>
        ))}
      </div>

      {filtro !== "receber" ? (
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
        <Vazio icone={Receipt} titulo={filtro === "receber" ? "Nada a receber" : "Nada neste mês"} texto={filtro === "receber" ? "Todos os pagamentos estão em dia." : "Toque no + para registrar."} />
      )}
      {dias.map(g => (
        <div key={g.dia}>
          <div className="dia">{filtro === "receber" ? "Pagamentos combinados" : fmtDia(g.dia)}</div>
          <div className="lista">
            {g.itens.map(l => <LinhaLanc key={l.id} l={l} ordem={ordemDe(l.ordemId)} onClick={() => editarLanc(l)} onReceber={receber} />)}
          </div>
        </div>
      ))}
    </div>
  );
}
