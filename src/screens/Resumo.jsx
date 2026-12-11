import { useState } from "react";
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Info, ChartColumn } from "lucide-react";
import { ComposedChart, BarChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from "recharts";
import { doMes, serieMeses, porCategoria, porForma, resumosDoMes, faturamentoMeses, idadeAReceber } from "../lib/calc";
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
  const fat = faturamentoMeses(dados, mes, 6);
  const fatMes = fat.at(-1);
  const idade = idadeAReceber(dados);
  const eixo = v => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : String(v));

  return (
    <div className="tela">
      <header className="topo"><h1>Resumo<span className="sub">Como a oficina está indo</span></h1></header>
      <div className="mes-nav">
        <button onClick={() => setMes(mudarMes(mes, -1))} aria-label="Mês anterior"><ChevronLeft size={20} /></button>
        <span>{nomeMes(mes)}</span>
        <button onClick={() => setMes(mudarMes(mes, 1))} disabled={mes >= mesAtual()} aria-label="Próximo mês"><ChevronRight size={20} /></button>
      </div>

      <div className="totais resumo-totais">
        <div className="card"><span className="rot">Entrou</span><span className="num verde">{brlCurto(m.entrou)}</span></div>
        <div className="card"><span className="rot">Saiu</span><span className="num vermelho">{brlCurto(m.saiu)}</span></div>
        <div className="card"><span className="rot">Lucro</span><span className={"num " + (m.lucro < 0 ? "vermelho" : "")}>{brlCurto(m.lucro)}</span></div>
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
        <span className="verde">■</span> entrou &nbsp; <span className="vermelho">■</span> saiu &nbsp; <span style={{ color: "#1d1b18" }}>●</span> lucro</span></div>
      <div className="card">
        <div className="grafico">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={serie} barGap={3} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#57544f", fontSize: 12 }} />
              <YAxis width={42} axisLine={false} tickLine={false} tick={{ fill: "#57544f", fontSize: 11 }} tickCount={4}
                tickFormatter={eixo} />
              <ReferenceLine y={0} stroke="#d9d4cc" />
              <Tooltip cursor={{ fill: "rgba(0,0,0,.04)" }} formatter={(v, n) => [brl(v), { entrou: "Entrou", saiu: "Saiu", lucro: "Lucro" }[n]]}
                contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 6px 20px rgba(0,0,0,.12)", fontFamily: "Barlow" }} />
              <Bar dataKey="entrou" radius={[5, 5, 0, 0]} maxBarSize={18}>
                {serie.map(s => <Cell key={s.mes} fill={s.mes === mes ? "#08773b" : "#9fd6b5"} />)}
              </Bar>
              <Bar dataKey="saiu" radius={[5, 5, 0, 0]} maxBarSize={18}>
                {serie.map(s => <Cell key={s.mes} fill={s.mes === mes ? "#e10600" : "#f3aaa7"} />)}
              </Bar>
              <Line dataKey="lucro" type="linear" stroke="#1d1b18" strokeWidth={2} isAnimationActive={false}
                dot={p => <circle key={p.index} cx={p.cx} cy={p.cy} r={serie[p.index].mes === mes ? 5 : 3} fill={p.payload.lucro < 0 ? "#e10600" : "#1d1b18"} stroke="#fff" strokeWidth={1.5} />} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <p className="suave" style={{ fontSize: 13, margin: "8px 0 0" }}>Toque numa coluna para ver os valores do mês.</p>
      </div>

      <div className="secao"><h2>Serviços entregues</h2><span className="suave" style={{ fontSize: 13 }}>
        <span className="verde">■</span> já pago &nbsp; <span className="ambar">■</span> falta receber</span></div>
      <div className="card">
        <p style={{ margin: "0 0 4px", lineHeight: 1.4 }}>{fatMes.faturado > 0
          ? <>Em {nomeMes(mes).split(" ")[0].toLowerCase()}, os carros entregues somam <b>{brl(fatMes.faturado)}</b>{fatMes.falta > 0 ? <>, e ainda falta receber <b className="ambar">{brl(fatMes.falta)}</b>.</> : ", tudo já pago."}</>
          : "Nenhum carro entregue neste mês."}</p>
        <div className="grafico">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={fat} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#57544f", fontSize: 12 }} />
              <YAxis width={42} axisLine={false} tickLine={false} tick={{ fill: "#57544f", fontSize: 11 }} tickCount={4} tickFormatter={eixo} />
              <Tooltip cursor={{ fill: "rgba(0,0,0,.04)" }} formatter={(v, n) => [brl(v), n === "recebido" ? "Já pago" : "Falta receber"]}
                contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 6px 20px rgba(0,0,0,.12)", fontFamily: "Barlow" }} />
              <Bar dataKey="recebido" stackId="f" maxBarSize={26}>
                {fat.map(s => <Cell key={s.mes} fill={s.mes === mes ? "#08773b" : "#9fd6b5"} />)}
              </Bar>
              <Bar dataKey="falta" stackId="f" radius={[5, 5, 0, 0]} maxBarSize={26}>
                {fat.map(s => <Cell key={s.mes} fill={s.mes === mes ? "#d98b00" : "#f2d39a"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <Categorias titulo="Há quanto tempo estão te devendo" itens={idade} classe="a" />

      <Categorias titulo="De onde veio o dinheiro" itens={porCategoria(m.lancamentos, "receita")} classe="r" />
      <Categorias titulo="Como recebeu" itens={porForma(m.lancamentos)} classe="r" />
      <Categorias titulo="Para onde foi o dinheiro" itens={porCategoria(m.lancamentos, "despesa")} classe="d" />
    </div>
  );
}
