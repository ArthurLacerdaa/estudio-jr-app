import { useState } from "react";
import { ChevronLeft, Pencil, MessageCircle, FileText, Receipt, Plus, Minus, Camera, Trash2, ImagePlus } from "lucide-react";
import { STATUS } from "../lib/store";
import { ETAPAS } from "../lib/fotos";
import { resumoOrdem } from "../lib/calc";
import { brl, fmtData, fmtFone, hoje } from "../lib/format";
import { abrirWhatsApp } from "../lib/share";
import { Foto, Comparar, Visualizador, BotaoAddFotos } from "../components/fotos";
import { LinhaLanc } from "./Caixa";

// etapa sugerida para a próxima foto, conforme a situação do carro
const ETAPA_DO_STATUS = { aguardando: "antes", andamento: "durante", pronto: "depois", entregue: "depois" };

export default function ServicoDetalhe({ ordem, dados, voltar, editar, mudarStatus, novoLanc, editarLanc, receber, excluir, pdf, addFotos, oficina }) {
  const [ver, setVer] = useState(null); // índice da foto aberta em tela cheia
  const r = resumoOrdem(ordem, dados.lancamentos);
  const lancs = [...r.ligados].sort((a, b) => b.data.localeCompare(a.data));
  const atrasado = ordem.entrega && ordem.entrega < hoje() && ordem.status !== "entregue";
  const fotos = ETAPAS.flatMap(e => (ordem.fotos || []).filter(f => f.etapa === e.id));
  const antes = fotos.find(f => f.etapa === "antes"), depois = fotos.find(f => f.etapa === "depois");
  const etapaNova = ETAPA_DO_STATUS[ordem.status] || "antes";
  const nomeEtapa = ETAPAS.find(e => e.id === etapaNova).nome.toLowerCase();

  return (
    <div className="tela">
      <header className="topo" style={{ paddingBottom: 10 }}>
        <button className="voltar" onClick={voltar}><ChevronLeft size={22} />Serviços</button>
        <span style={{ flex: 1 }} />
        <button className="icone-btn" onClick={editar} aria-label="Editar serviço"><Pencil size={19} /></button>
      </header>

      {antes && depois ? (
        <Comparar antes={antes} depois={depois} />
      ) : fotos.length ? (
        <button className="capa" onClick={() => setVer(0)}><Foto f={fotos[0]} alt={ordem.carro} /></button>
      ) : (
        <BotaoAddFotos etapa={etapaNova} onAdicionar={n => addFotos(n)} className="capa vazia">
          <Camera size={30} strokeWidth={1.6} /><b>Adicionar fotos</b><small>Fotos de {nomeEtapa} do serviço</small>
        </BotaoAddFotos>
      )}

      {fotos.length > 0 && (
        <div className="galeria-faixa">
          {fotos.map((f, i) => (
            <button key={f.id || i} className="mini-foto" onClick={() => setVer(i)} aria-label={`Ver foto ${i + 1}`}>
              <Foto f={f} alt="" />
              <span>{ETAPAS.find(e => e.id === f.etapa)?.nome}</span>
            </button>
          ))}
          <BotaoAddFotos etapa={etapaNova} onAdicionar={n => addFotos(n)}>
            <ImagePlus size={22} /><span>Foto de {nomeEtapa}</span>
          </BotaoAddFotos>
        </div>
      )}

      <h2 className="titulo-ordem">{ordem.carro}</h2>
      {ordem.descricao && <p className="medio" style={{ marginTop: 6, lineHeight: 1.45 }}>{ordem.descricao}</p>}

      <div className="atalhos">
        <button onClick={() => pdf("orcamento")}><FileText size={20} />Orçamento</button>
        <button onClick={() => pdf("recibo")} disabled={!r.recebido}><Receipt size={20} />Recibo</button>
        <button onClick={() => abrirWhatsApp(ordem.fone, `Olá${ordem.cliente ? ", " + ordem.cliente.split(" ")[0] : ""}! Aqui é do ${oficina?.nome || "Estudio JR"}, sobre o ${ordem.carro}.`)} disabled={!ordem.fone}>
          <MessageCircle size={20} />WhatsApp
        </button>
      </div>

      <div className="dados-ordem">
        <div><span className="rot">Cliente</span><b>{ordem.cliente || "—"}</b></div>
        <div><span className="rot">WhatsApp</span><b>{fmtFone(ordem.fone) || "—"}</b></div>
        <div><span className="rot">Entrada</span><b>{fmtData(ordem.entrada)}</b></div>
        {ordem.status === "entregue"
          ? <div><span className="rot">Entregue em</span><b>{ordem.entregueEm ? fmtData(ordem.entregueEm) : "—"}</b></div>
          : <div><span className="rot">Previsão de entrega</span><b className={atrasado ? "vermelho" : ""}>{ordem.entrega ? fmtData(ordem.entrega) : "—"}{atrasado ? " · atrasado" : ""}</b></div>}
        <div style={{ gridColumn: "1 / -1" }}><span className="rot">Serviços</span><b>{ordem.servicos?.join(", ") || "—"}</b></div>
      </div>

      <div className="secao"><h2>Situação</h2></div>
      <div className="etapas">
        {STATUS.map(s => <button key={s.id} className={"etapa" + (ordem.status === s.id ? " on" : "")} onClick={() => mudarStatus(s.id)}>{s.nome}</button>)}
      </div>

      <div className="secao"><h2>Dinheiro</h2></div>
      <div className="fin">
        <div><span className="rot">Valor do serviço</span><span className="num">{r.cobrado ? brl(r.cobrado) : "—"}</span></div>
        <div><span className="rot">Já recebido</span><span className="num verde">{brl(r.recebido)}</span></div>
        <div><span className="rot">Falta receber</span><span className={"num " + (r.aReceber ? "ambar" : "suave")}>{brl(r.aReceber)}</span></div>
        <div><span className="rot">Gastos</span><span className="num vermelho">{brl(r.gastos)}</span></div>
        <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="rot">{r.aReceber ? "Lucro previsto" : "Lucro do serviço"}</span><span className={"num " + (r.lucro >= 0 ? "verde" : "vermelho")} style={{ fontSize: 26 }}>{brl(r.lucro)}</span>
        </div>
      </div>

      <div className="acoes" style={{ marginTop: 12 }}>
        <button className="btn verde" onClick={() => novoLanc({ tipo: "receita", ordemId: ordem.id, valor: r.naoLancado || "", cats: ordem.servicos })}><Plus size={18} />Recebimento</button>
        <button className="btn" onClick={() => novoLanc({ tipo: "despesa", ordemId: ordem.id, cats: ["Materiais"] })}><Minus size={18} />Gasto</button>
      </div>

      <div className="secao"><h2>Lançamentos</h2></div>
      {lancs.length ? (
        <div className="lista">{lancs.map(l => <LinhaLanc key={l.id} l={l} onClick={() => editarLanc(l)} onReceber={receber} />)}</div>
      ) : <p className="suave" style={{ fontSize: 14, padding: "0 2px" }}>Nenhum dinheiro registrado neste serviço ainda.</p>}

      <button className="btn perigo" style={{ marginTop: 28 }} onClick={excluir}><Trash2 size={18} />Excluir serviço</button>

      {ver !== null && <Visualizador fotos={fotos} inicio={ver} onFechar={() => setVer(null)} />}
    </div>
  );
}
