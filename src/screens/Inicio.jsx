import { useState } from "react";
import { Eye, EyeOff, Settings, ChevronRight, ShieldCheck, Wrench, CircleCheck } from "lucide-react";
import logo from "../assets/logo.png";
import { aReceber, doMes } from "../lib/calc";
import { brl, mesAtual, nomeMes, fmtData, pct, hoje, somarDias } from "../lib/format";
import { Etiqueta } from "../components/ui";
import { CapaOrdem } from "../components/fotos";
import { SeloPrazo } from "./Servicos";

const saudacao = () => {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
};

export default function Inicio({ dados, abrirOrdem, irPara, onAjustes, onBackup }) {
  const [ver, setVer] = useState(() => localStorage.getItem("jr_ocultar") !== "1");
  const alternar = () => { localStorage.setItem("jr_ocultar", ver ? "1" : "0"); setVer(!ver); };
  const m = doMes(dados, mesAtual());
  const ar = aReceber(dados);
  // primeiro o que sai antes: prazo de entrega mais perto; sem prazo vai para o fim
  const naOficina = dados.ordens.filter(o => o.status !== "entregue")
    .sort((a, b) => (a.entrega || "9999").localeCompare(b.entrega || "9999") ||
      ["pronto", "andamento", "aguardando"].indexOf(a.status) - ["pronto", "andamento", "aguardando"].indexOf(b.status));
  const progresso = Math.min(100, pct(m.entrou, dados.meta));
  const v = x => (ver ? brl(x) : "R$ •••••");
  const semBackup = dados.lancamentos.length + dados.ordens.length > 0 &&
    (!dados.ultimoBackup || dados.ultimoBackup < somarDias(hoje(), -7));

  return (
    <div className="tela">
      <header className="topo">
        <div className="logo"><img src={logo} alt="Estúdio JR" /></div>
        <h1>{saudacao()}<span className="sub">{nomeMes(mesAtual())}</span></h1>
        <button className="icone-btn" onClick={onAjustes} aria-label="Ajustes"><Settings size={20} /></button>
      </header>

      <section className="caixa">
        <button className="olho" onClick={alternar} aria-label={ver ? "Esconder valores" : "Mostrar valores"}>{ver ? <Eye size={20} /> : <EyeOff size={20} />}</button>
        <span className="rot">Lucro do mês até hoje</span>
        <div className="num grande" style={m.lucro < 0 && ver ? { color: "#ff8a85" } : undefined}>{v(m.lucro)}</div>
        <div className="linha">
          <div className="mini"><span className="rot">Entrou</span><span className="num" style={{ color: "#7ee0a6" }}>{v(m.entrou)}</span></div>
          <div className="mini"><span className="rot">Saiu</span><span className="num" style={{ color: "#ff8a85" }}>{v(m.saiu)}</span></div>
        </div>
        <div className="meta-linha"><span>Meta {ver ? brl(dados.meta) : ""}</span><b>{progresso}%</b></div>
        <div className="barra"><i style={{ width: progresso + "%" }} /></div>
      </section>

      {semBackup && (
        <div className="aviso" style={{ marginTop: 12 }}>
          <ShieldCheck size={20} style={{ flexShrink: 0 }} />
          <span>{dados.ultimoBackup ? "Faz mais de uma semana da última cópia de segurança." : "Você ainda não fez nenhuma cópia de segurança."} <button onClick={onBackup}>Fazer agora</button></span>
        </div>
      )}

      <div className="secao"><h2>A receber</h2>{ar.itens.length > 0 && <button onClick={() => irPara("caixa", "receber")}>Ver tudo</button>}</div>
      <section className={"card receber" + (ar.itens.length ? "" : " zerado")}>
        <div className="topo-r">
          <div>
            {ar.itens.length ? <span className="rot">Para cobrar</span> : null}
            <div className={"num grande " + (ar.itens.length ? "ambar" : "verde")}>{v(ar.cobrar)}</div>
            <span className="previsto">
              {!ar.itens.length ? <span className="vazio-ok"><CircleCheck size={18} />Ninguém te devendo</span>
                : ar.previsto > 0 ? `+ ${v(ar.previsto)} previsto dos carros na oficina` : `${ar.itens.length} ${ar.itens.length === 1 ? "pagamento" : "pagamentos"} em aberto`}
            </span>
          </div>
          {ar.atrasado > 0 && <span className="tag atrasado">{v(ar.atrasado)} atrasado</span>}
        </div>
        {ar.itens.slice(0, 4).map(i => (
          <button key={i.ordem ? "o" + i.ordem.id : "l" + i.lanc.id} className="devedor" onClick={() => (i.ordem ? abrirOrdem(i.ordem.id) : irPara("caixa", "receber"))}>
            <span className="info">
              <b>{i.ordem ? i.ordem.carro : i.lanc.desc}</b>
              <small>{i.ordem?.cliente || "Sem cliente"}{i.vencimento ? ` · ${i.atrasado ? "venceu" : "vence"} ${fmtData(i.vencimento)}` : i.cobrar ? "" : " · previsto"}</small>
            </span>
            <span className={"num " + (i.atrasado ? "vermelho" : "")}>{v(i.valor)}</span>
            <ChevronRight size={18} className="suave" />
          </button>
        ))}
      </section>

      <div className="secao"><h2>Na oficina agora</h2><button onClick={() => irPara("servicos")}>Ver serviços</button></div>
      {naOficina.length ? (
        <div className="carrossel">
          {naOficina.map(o => (
            <button key={o.id} className="mini-ordem" onClick={() => abrirOrdem(o.id)}>
              <div className="foto"><CapaOrdem ordem={o} /></div>
              <div className="txt"><b>{o.carro}</b><Etiqueta status={o.status} /><SeloPrazo o={o} /></div>
            </button>
          ))}
        </div>
      ) : (
        <div className="card vazio-tela" style={{ padding: 24 }}><Wrench size={28} strokeWidth={1.5} /><b>Oficina vazia</b>Toque no + para registrar um carro.</div>
      )}
    </div>
  );
}
