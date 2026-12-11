import { useState } from "react";
import { FORMAS, textoCobranca } from "../lib/calc";
import { CampoValor, lerValor, mostrarValor } from "../components/ui";
import { ChevronLeft, Pencil, MessageCircle, FileText, Receipt, Plus, Minus, Camera, Trash2, ImagePlus } from "lucide-react";
import { STATUS } from "../lib/store";
import { ETAPAS } from "../lib/fotos";
import { resumoOrdem } from "../lib/calc";
import { brl, fmtData, fmtFone, hoje, somarDias } from "../lib/format";
import { abrirWhatsApp } from "../lib/share";
import { Foto, Comparar, Visualizador, BotaoAddFotos } from "../components/fotos";
import { LinhaLanc } from "./Caixa";

// etapa sugerida para a próxima foto, conforme a situação do carro
const ETAPA_DO_STATUS = { aguardando: "antes", andamento: "durante", pronto: "depois", entregue: "depois" };

export default function ServicoDetalhe({ ordem, dados, voltar, editar, mudarStatus, novoLanc, editarLanc, receber, pagar, excluir, pdf, addFotos, oficina, quitar, gerando, combinarPrazo, abrirCliente }) {
  const [ver, setVer] = useState(null); // índice da foto aberta em tela cheia
  const [perguntar, setPerguntar] = useState(false); // "recebeu agora?" ao marcar entregue
  const [outroValor, setOutroValor] = useState(null); // recebeu valor diferente (desconto)
  const [avisarPronto, setAvisarPronto] = useState(false);
  const [msgs, setMsgs] = useState(false);
  const [prazo, setPrazo] = useState(false); // "quando vai pagar?" depois de entregar sem receber
  const r = resumoOrdem(ordem, dados.lancamentos);
  const lancs = [...r.ligados].sort((a, b) => b.data.localeCompare(a.data));
  const atrasado = ordem.entrega && ordem.entrega < hoje() && ordem.status !== "entregue";
  const fotos = ETAPAS.flatMap(e => (ordem.fotos || []).filter(f => f.etapa === e.id));
  const antes = fotos.find(f => f.etapa === "antes"), depois = fotos.find(f => f.etapa === "depois");
  const [etapaNova, setEtapaNova] = useState(ETAPA_DO_STATUS[ordem.status] || "antes");
  const nomeEtapa = ETAPAS.find(e => e.id === etapaNova).nome.toLowerCase();
  const msgsProntas = mensagens(ordem, oficina, r);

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

      <div className="etapa-sel" role="group" aria-label="Etapa das próximas fotos">
        <span>Fotos de</span>
        {ETAPAS.map(e => <button key={e.id} className={etapaNova === e.id ? "on" : ""} onClick={() => setEtapaNova(e.id)} aria-pressed={etapaNova === e.id}>{e.nome}</button>)}
      </div>
      {fotos.length > 0 && (
        <div className="galeria-faixa">
          {fotos.map((f, i) => (
            <button key={f.id || i} className="mini-foto" onClick={() => setVer(i)} aria-label={`Ver foto ${i + 1}`}>
              <Foto f={f} alt="" />
              <span>{ETAPAS.find(e => e.id === f.etapa)?.nome}</span>
            </button>
          ))}
          <BotaoAddFotos etapa={etapaNova} camera onAdicionar={n => addFotos(n)}>
            <Camera size={22} /><span>Câmera</span>
          </BotaoAddFotos>
          <BotaoAddFotos etapa={etapaNova} onAdicionar={n => addFotos(n)}>
            <ImagePlus size={22} /><span>Galeria</span>
          </BotaoAddFotos>
        </div>
      )}

      <h2 className="titulo-ordem">{ordem.carro}</h2>
      {ordem.descricao && <p className="medio" style={{ marginTop: 6, lineHeight: 1.45 }}>{ordem.descricao}</p>}

      <div className="atalhos">
        <button onClick={() => pdf("orcamento", msgsProntas.find(m => m.titulo === "Orçamento")?.texto)} disabled={!!gerando}>
          {gerando === "orcamento" ? <span className="girando" /> : <FileText size={20} />}Orçamento
        </button>
        <button onClick={() => pdf("recibo")} disabled={!r.recebido || !!gerando}>
          {gerando === "recibo" ? <span className="girando" /> : <Receipt size={20} />}Recibo
        </button>
        <button onClick={() => setMsgs(!msgs)} disabled={!ordem.fone} aria-expanded={msgs}>
          <MessageCircle size={20} />WhatsApp
        </button>
      </div>
      {msgs && (
        <div className="msgs">
          {msgsProntas.map(m => (
            <button key={m.titulo} onClick={() => { setMsgs(false); abrirWhatsApp(ordem.fone, m.texto); }}>
              <MessageCircle size={20} /><span><b>{m.titulo}</b><small>{m.resumo}</small></span>
            </button>
          ))}
        </div>
      )}

      <div className="dados-ordem">
        <div><span className="rot">Cliente</span><b>{ordem.cliente ? <button className="link" onClick={() => abrirCliente(ordem.cliente)}>{ordem.cliente}</button> : "—"}</b></div>
        <div><span className="rot">WhatsApp</span><b>{fmtFone(ordem.fone) || "—"}</b></div>
        <div><span className="rot">Entrada</span><b>{fmtData(ordem.entrada)}</b></div>
        {ordem.status === "entregue"
          ? <div><span className="rot">Entregue em</span><b>{ordem.entregueEm ? fmtData(ordem.entregueEm) : "—"}</b></div>
          : <div><span className="rot">Previsão de entrega</span><b className={atrasado ? "vermelho" : ""}>{ordem.entrega ? fmtData(ordem.entrega) : "—"}{atrasado ? " · atrasado" : ""}</b></div>}
        {ordem.status === "entregue" && r.aReceber > 0 && (
          <div style={{ gridColumn: "1 / -1" }}><span className="rot">Pagamento combinado</span>
            <b className={ordem.pagarAte && ordem.pagarAte < hoje() ? "vermelho" : ""}>{ordem.pagarAte ? fmtData(ordem.pagarAte) + (ordem.pagarAte < hoje() ? " · atrasado" : "") : "sem data"}{" "}
              <button className="link" onClick={() => setPrazo(true)}>{ordem.pagarAte ? "mudar" : "combinar data"}</button></b></div>
        )}
        <div style={{ gridColumn: "1 / -1" }}><span className="rot">Serviços</span><b>{ordem.servicos?.join(", ") || "—"}</b></div>
      </div>

      <div className="secao"><h2>Situação</h2></div>
      <div className="etapas">
        {STATUS.map(s => (
          <button key={s.id} className={"etapa" + (ordem.status === s.id ? " on" : "")} onClick={() => {
            mudarStatus(s.id);
            setPerguntar(s.id === "entregue" && ordem.status !== "entregue" && r.aReceber > 0);
            setOutroValor(null);
            setAvisarPronto(s.id === "pronto" && ordem.status !== "pronto" && !!ordem.fone);
          }}>{s.curto || s.nome}</button>
        ))}
      </div>
      {perguntar && (
        <div className="pergunta" role="group" aria-label="Pagamento na entrega">
          <b>{outroValor === null ? `Recebeu os ${brl(r.aReceber)} agora?` : "Quanto recebeu? Escolha como pagou:"}</b>
          {outroValor !== null && <CampoValor valor={outroValor} onMudar={setOutroValor} autoFocus cor="var(--green)" />}
          <div className="opcoes-pag">
            {FORMAS.map(f => (
              <button key={f.id} disabled={outroValor !== null && !(lerValor(outroValor) > 0)} onClick={() => {
                setPerguntar(false);
                quitar(f.id, outroValor === null ? null : lerValor(outroValor));
                setOutroValor(null);
              }}>{f.nome}</button>
            ))}
            {outroValor === null && <button className="depois" onClick={() => setOutroValor(mostrarValor(r.aReceber))}>Recebeu outro valor (desconto)</button>}
            <button className="depois" onClick={() => { setPerguntar(false); setOutroValor(null); setPrazo(true); }}>Não, fica a receber</button>
          </div>
        </div>
      )}
      {prazo && (
        <div className="pergunta" role="group" aria-label="Quando vai pagar">
          <b>Quando {ordem.cliente ? ordem.cliente.split(" ")[0] : "o cliente"} vai pagar os {brl(r.aReceber)}?</b>
          <div className="opcoes-pag">
            {[[7, "Em 7 dias"], [15, "Em 15 dias"], [30, "Em 30 dias"]].map(([n, t]) => (
              <button key={n} onClick={() => { setPrazo(false); combinarPrazo(somarDias(hoje(), n)); }}>{t}</button>
            ))}
            <label className="outra-data">Outra data
              <input type="date" min={hoje()} onChange={e => { if (e.target.value) { setPrazo(false); combinarPrazo(e.target.value); } }} />
            </label>
            <button className="depois" onClick={() => { setPrazo(false); if (ordem.pagarAte) combinarPrazo(null); }}>Sem data, cobro depois</button>
          </div>
        </div>
      )}
      {avisarPronto && (
        <div className="pergunta" role="group" aria-label="Avisar o cliente">
          <b>Avisar {ordem.cliente ? ordem.cliente.split(" ")[0] : "o cliente"} que o carro está pronto?</b>
          <div className="opcoes-pag dois">
            <button onClick={() => { setAvisarPronto(false); abrirWhatsApp(ordem.fone, msgsProntas[0].texto); }}><MessageCircle size={18} />Mandar no WhatsApp</button>
            <button className="depois" onClick={() => setAvisarPronto(false)}>Agora não</button>
          </div>
        </div>
      )}

      <div className="secao"><h2>Dinheiro</h2></div>
      <div className="fin">
        <div><span className="rot">Valor do serviço</span><span className="num">{r.cobrado ? brl(r.cobrado) : "—"}</span></div>
        <div><span className="rot">Já recebido</span><span className="num verde">{brl(r.recebido)}</span></div>
        <div><span className="rot">Falta receber</span><span className={"num " + (r.aReceber ? "ambar" : "suave")}>{brl(r.aReceber)}</span></div>
        <div><span className="rot">Gastos</span><span className="num vermelho">{brl(r.gastos)}</span></div>
        <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="rot">{r.aReceber ? "Sobra prevista (tirando materiais)" : "Sobra depois dos materiais"}</span><span className={"num " + (r.lucro >= 0 ? "verde" : "vermelho")} style={{ fontSize: 26 }}>{brl(r.lucro)}</span>
        </div>
      </div>

      <div className="acoes" style={{ marginTop: 12 }}>
        <button className="btn verde" onClick={() => novoLanc({ tipo: "receita", ordemId: ordem.id, valor: r.naoLancado || "", cats: ordem.servicos })}><Plus size={18} />Recebimento</button>
        <button className="btn" onClick={() => novoLanc({ tipo: "despesa", ordemId: ordem.id, cats: ["Materiais"] })}><Minus size={18} />Gasto</button>
      </div>

      <div className="secao"><h2>Lançamentos</h2></div>
      {lancs.length ? (
        <div className="lista">{lancs.map(l => <LinhaLanc key={l.id} l={l} onClick={() => editarLanc(l)} onReceber={receber} onPagar={pagar} />)}</div>
      ) : <p className="suave" style={{ fontSize: 14, padding: "0 2px" }}>Nenhum dinheiro registrado neste serviço ainda.</p>}

      <button className="btn perigo" style={{ marginTop: 28 }} onClick={excluir}><Trash2 size={18} />Excluir serviço</button>

      {ver !== null && <Visualizador fotos={fotos} inicio={ver} onFechar={() => setVer(null)} />}
    </div>
  );
}

// Mensagens prontas para o cliente
function mensagens(ordem, oficina, r) {
  const nome = ordem.cliente ? ", " + ordem.cliente.split(" ")[0] : "";
  const quem = oficina?.nome || "Estúdio JR";
  const pix = oficina?.pix ? ` Chave Pix: ${oficina.pix}` : "";
  const lista = [];
  if (ordem.status === "pronto" || ordem.status === "entregue")
    lista.push({ titulo: "Carro pronto", resumo: "Avisa que pode buscar",
      texto: `Olá${nome}! Aqui é do ${quem}. O ${ordem.carro} está pronto, pode vir buscar quando quiser.${r.aReceber > 0 ? ` O valor que falta é ${brl(r.aReceber)}.${pix}` : ""}` });
  if (r.aReceber > 0)
    lista.push({ titulo: "Lembrete de pagamento", resumo: `Falta ${brl(r.aReceber)}`,
      texto: textoCobranca(ordem, oficina, r.aReceber) });
  lista.push({ titulo: "Orçamento", resumo: ordem.valor ? `Valor de ${brl(ordem.valor)}` : "Para mandar junto com o PDF",
    texto: `Olá${nome}! Aqui é do ${quem}. Segue o orçamento do ${ordem.carro}${ordem.valor ? `: ${brl(ordem.valor)}` : ""}. Qualquer dúvida, é só chamar.` });
  if (ordem.status === "andamento")
    lista.push({ titulo: "Atualização do serviço", resumo: "Avisa que já está sendo feito",
      texto: `Olá${nome}! Aqui é do ${quem}. O serviço no ${ordem.carro} já está em andamento.${ordem.entrega ? ` A previsão de entrega é ${fmtData(ordem.entrega)}.` : ""}` });
  lista.push({ titulo: "Mensagem livre", resumo: "Só abre a conversa", texto: `Olá${nome}! Aqui é do ${quem}, sobre o ${ordem.carro}.` });
  return lista;
}
