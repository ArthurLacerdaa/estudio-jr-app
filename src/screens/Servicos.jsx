import { useState } from "react";
import { Search, Car } from "lucide-react";
import { STATUS } from "../lib/store";
import { resumoOrdem } from "../lib/calc";
import { brl } from "../lib/format";
import { Etiqueta, FotoOrdem, Vazio } from "../components/ui";

const sem = s => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function Servicos({ dados, abrirOrdem }) {
  const [filtro, setFiltro] = useState("abertos");
  const [busca, setBusca] = useState("");
  const conta = id => dados.ordens.filter(o => (id === "abertos" ? o.status !== "entregue" : id === "todos" || o.status === id)).length;
  const filtros = [{ id: "abertos", nome: "Na oficina" }, ...STATUS, { id: "todos", nome: "Todos" }];

  const lista = dados.ordens
    .filter(o => (filtro === "abertos" ? o.status !== "entregue" : filtro === "todos" || o.status === filtro))
    .filter(o => !busca || sem(`${o.carro} ${o.cliente} ${o.descricao}`).includes(sem(busca)))
    .sort((a, b) => (b.entrada || "").localeCompare(a.entrada || "") || b.id - a.id);

  return (
    <div className="tela">
      <header className="topo"><h1>Serviços<span className="sub">{dados.ordens.length} carros registrados</span></h1></header>
      <div className="busca"><Search size={18} /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar carro ou cliente" /></div>
      <div className="chips">
        {filtros.map(f => (
          <button key={f.id} className={"chip" + (filtro === f.id ? " on" : "")} onClick={() => setFiltro(f.id)}>
            {f.nome}<span className="n">{conta(f.id)}</span>
          </button>
        ))}
      </div>

      {lista.length === 0 && <Vazio icone={Car} titulo="Nenhum serviço aqui" texto={busca ? "Tente buscar de outro jeito." : "Toque no + para registrar um carro."} />}
      {lista.map(o => {
        const r = resumoOrdem(o, dados.lancamentos);
        return (
          <button key={o.id} className="ordem" onClick={() => abrirOrdem(o.id)}>
            <div className="foto"><FotoOrdem ordem={o} /></div>
            <div className="info">
              <div className="carro">{o.carro}</div>
              <div className="cli">{[o.cliente, o.servicos?.join(", ")].filter(Boolean).join(" · ") || "Sem detalhes"}</div>
              <Etiqueta status={o.status} />
            </div>
            <div className="dir">
              <span className="num">{r.cobrado ? brl(r.cobrado) : "—"}</span>
              {r.aReceber > 0 ? <small className="ambar">falta {brl(r.aReceber)}</small> : r.quitado ? <small className="verde">pago</small> : null}
            </div>
          </button>
        );
      })}
    </div>
  );
}
