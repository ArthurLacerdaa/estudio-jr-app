import { useState } from "react";
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Info, ChartColumn } from "lucide-react";
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { doMes, serieMeses, porCategoria, porForma, resumosDoMes } from "../lib/calc";
import { brl, brlCurto, mesAtual, mudarMes, nomeMes } from "../lib/format";
import { Vazio } from "../components/ui";

const ICONE = { bom: TrendingUp, ruim: TrendingDown, neutro: Info };

function Categorias({ titulo, itens, classe }) {
  if (!itens.length) return null;
  return (
    <>
      <div className="secao"><h2>{titulo}</h2></div>
      <div className="card" style={{ paddingTop: 8, paddingBottom: 8 }}>
        {itens.map(c => (
          <div key={c.nome} className={"cat-linha " + classe}>
            <div className="t"><span>{c.nome}</span><span>{brl(c.valor)} <span className="suave">· {c.pct}%</span></span></div>
            <div className="barra"><i style={{ width: c.pct + "%" }} /></div>
          </div>
        ))}
      </div>
    </>
  );
}

export default function Resumo({ dados }) {
  const [mes, setMes] = useState(mesAtual());
  const m = doMes(dados, mes);
  const serie = serieMeses(dados, mes, 6);
  const frases = resumosDoMes(dados, mes);

  return (
    <div className="tela">
      <header className="topo"><h1>Resumo<span className="sub">Como a oficina está indo</span></h1></header>
      <div className="mes-nav">
        <button onClick={() => setMes(mudarMes(mes, -1))} aria-label="Mês anterior"><ChevronLeft size={20} /></button>
        <span>{nomeMes(mes)}</span>
        <button onClick={() => setMes(mudarMes(mes, 1))} disabled={mes >= mesAtual()} aria-label="Próximo mês"><ChevronRight size={20} /></button>
      </div>

      {frases.length === 0 ? (
        <div className="card"><Vazio icone={ChartColumn} titulo="Sem movimento neste mês" texto="Quando houver entradas e gastos, o resumo aparece aqui." /></div>
      ) : (
        <div className="card">
          {frases.map((f, i) => {
            const Ic = ICONE[f.tom];
            return <div key={i} className={"frase " + f.tom}><span className="bola"><Ic size={17} /></span><span>{f.texto}</span></div>;
          })}
        </div>
      )}

      <div className="secao"><h2>Últimos 6 meses</h2><span className="suave" style={{ fontSize: 13 }}>
        <span className="verde">■</span> entrou &nbsp; <span className="vermelho">■</span> saiu</span></div>
      <div className="card">
        <div className="grafico">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={serie} barGap={3} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#6b6965", fontSize: 12 }} />
              <Tooltip cursor={{ fill: "rgba(0,0,0,.04)" }} formatter={(v, n) => [brl(v), n === "entrou" ? "Entrou" : "Saiu"]}
                contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 6px 20px rgba(0,0,0,.12)", fontFamily: "Barlow" }} />
              <Bar dataKey="entrou" radius={[5, 5, 0, 0]} maxBarSize={18}>
                {serie.map(s => <Cell key={s.mes} fill={s.mes === mes ? "#08773b" : "#9fd6b5"} />)}
              </Bar>
              <Bar dataKey="saiu" radius={[5, 5, 0, 0]} maxBarSize={18}>
                {serie.map(s => <Cell key={s.mes} fill={s.mes === mes ? "#e10600" : "#f3aaa7"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="totais" style={{ marginTop: 12, marginBottom: 0 }}>
          <div><span className="rot">Entrou</span><span className="num verde">{brlCurto(m.entrou)}</span></div>
          <div><span className="rot">Saiu</span><span className="num vermelho">{brlCurto(m.saiu)}</span></div>
          <div><span className="rot">Lucro</span><span className="num">{brlCurto(m.lucro)}</span></div>
        </div>
      </div>

      <Categorias titulo="De onde veio o dinheiro" itens={porCategoria(m.lancamentos, "receita")} classe="r" />
      <Categorias titulo="Como recebeu" itens={porForma(m.lancamentos)} classe="r" />
      <Categorias titulo="Para onde foi o dinheiro" itens={porCategoria(m.lancamentos, "despesa")} classe="d" />
    </div>
  );
}
