import { useState } from "react";
import { Search, Car, List, LayoutGrid } from "lucide-react";
import { STATUS } from "../lib/store";
import { resumoOrdem, prazo } from "../lib/calc";
import { brl } from "../lib/format";
import { Etiqueta, Vazio } from "../components/ui";
import { CapaOrdem } from "../components/fotos";

const sem = s => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function Servicos({ dados, abrirOrdem }) {
  const [filtro, setFiltro] = useState("abertos");
  const [busca, setBusca] = useState("");
  const [modo, setModo] = useState(() => localStorage.getItem("jr_modo_servicos") || "lista");
  const trocarModo = m => { setModo(m); localStorage.setItem("jr_modo_servicos", m); };
  const conta = id => dados.ordens.filter(o => (id === "abertos" ? o.status !== "entregue" : id === "todos" || o.status === id)).length;
  const filtros = [{ id: "abertos", nome: "Na oficina" }, ...STATUS, { id: "todos", nome: "Todos" }];

  const lista = dados.ordens
    .filter(o => (filtro === "abertos" ? o.status !== "entregue" : filtro === "todos" || o.status === filtro))
    .filter(o => !busca || sem(`${o.carro} ${o.placa || ""} ${o.placa?.replace(/\W/g, "") || ""} ${o.cliente} ${o.descricao}`).includes(sem(busca)))
    .sort((a, b) => (b.entrada || "").localeCompare(a.entrada || "") || b.id - a.id);

  return (
    <div className="tela">
      <header className="topo">
        <h1>Serviços<span className="sub">{dados.ordens.length} carros registrados</span></h1>
        <div className="alternar" role="group" aria-label="Modo de exibição">
          <button className={modo === "lista" ? "on" : ""} onClick={() => trocarModo("lista")} aria-label="Lista" aria-pressed={modo === "lista"}><List size={19} /></button>
          <button className={modo === "galeria" ? "on" : ""} onClick={() => trocarModo("galeria")} aria-label="Galeria de fotos" aria-pressed={modo === "galeria"}><LayoutGrid size={19} /></button>
        </div>
      </header>
      <div className="busca"><Search size={18} /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar carro, placa ou cliente" /></div>
      <div className="chips quebra">
        {filtros.map(f => (
          <button key={f.id} className={"chip" + (filtro === f.id ? " on" : "")} onClick={() => setFiltro(f.id)}>
            {f.nome}<span className="n">{conta(f.id)}</span>
          </button>
        ))}
      </div>

      {lista.length === 0 && <Vazio icone={Car} titulo="Nenhum serviço aqui" texto={busca ? "Tente buscar de outro jeito." : "Toque no + para registrar um carro."} />}
      {modo === "galeria" && lista.length > 0 && (
        <div className="galeria-grade">
          {lista.map(o => (
            <button key={o.id} className="galeria-item" onClick={() => abrirOrdem(o.id)}>
              <div className="foto"><CapaOrdem ordem={o} size={30} />{(o.fotos?.length || 0) > 1 && <span className="qtd">{o.fotos.length} fotos</span>}</div>
              <b>{o.carro}</b>
              <div className="selos"><Etiqueta status={o.status} /><SeloPrazo o={o} /></div>
            </button>
          ))}
        </div>
      )}
      {modo === "lista" && lista.map(o => {
        const r = resumoOrdem(o, dados.lancamentos);
        return (
          <button key={o.id} className="ordem" onClick={() => abrirOrdem(o.id)}>
            <div className="foto"><CapaOrdem ordem={o} /></div>
            <div className="info">
              <div className="carro">{o.carro}</div>
              <div className="cli">{[o.placa, o.cliente, o.servicos?.join(", ")].filter(Boolean).join(" · ") || "Sem detalhes"}</div>
              <div className="selos"><Etiqueta status={o.status} /><SeloPrazo o={o} /></div>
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

export function SeloPrazo({ o }) {
  const p = prazo(o);
  return p ? <span className={"prazo " + p.tom}>{p.texto}</span> : null;
}
