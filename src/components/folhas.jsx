import { useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Car, Download, Upload, Trash2 } from "lucide-react";
import { Folha, Campo, Opcoes, CampoValor, lerValor, mostrarValor } from "./ui";
import { CampoFotos } from "./fotos";
import { apagarFotos } from "../lib/fotos";
import { CAT_SERV, CAT_DESP, STATUS, novoId } from "../lib/store";
import { hoje, brl, fmtDataLonga } from "../lib/format";

/* ---------- escolher o que lançar (botão +) ---------- */
export function FolhaNovo({ onEscolher, onFechar }) {
  const itens = [
    { id: "ordem", Icone: Car, cor: "var(--ink)", fundo: "#ecebe8", titulo: "Novo serviço", texto: "Um carro que entrou na oficina" },
    { id: "receita", Icone: ArrowDownLeft, cor: "var(--green)", fundo: "var(--green-soft)", titulo: "Dinheiro que entrou", texto: "Pagamento de cliente ou outra receita" },
    { id: "despesa", Icone: ArrowUpRight, cor: "var(--red-ink)", fundo: "var(--red-soft)", titulo: "Gasto", texto: "Material, aluguel, colaborador…" },
  ];
  return (
    <Folha titulo="Adicionar" onFechar={onFechar}>
      {itens.map(({ id, Icone, cor, fundo, titulo, texto }) => (
        <button key={id} className="novo-item" onClick={() => onEscolher(id)}>
          <span className="ic" style={{ background: fundo, color: cor }}><Icone size={22} /></span>
          <span><b>{titulo}</b><small>{texto}</small></span>
        </button>
      ))}
    </Folha>
  );
}

/* ---------- lançamento (receita ou gasto) ---------- */
export function FolhaLancamento({ inicial, ordens, onSalvar, onExcluir, onFechar }) {
  const editando = !!inicial?.id;
  const [f, setF] = useState(() => ({
    tipo: "receita", status: "recebido", data: hoje(), desc: "", ordemId: null, cats: null,
    ...inicial, valor: mostrarValor(inicial?.valor),
  }));
  const set = (k, v) => setF(x => ({
    ...x, [k]: v,
    // marcou "Já recebi" num pagamento com data futura: o dinheiro entrou hoje
    ...(k === "status" && v === "recebido" && x.data > hoje() ? { data: hoje() } : {}),
  }));
  const rec = f.tipo === "receita";
  const ordem = ordens.find(o => o.id === f.ordemId);
  const cats = f.cats || (rec ? (ordem?.servicos?.length ? ordem.servicos : ["Pintura"]) : ["Materiais"]);
  const valor = lerValor(f.valor);

  const salvar = () => {
    onSalvar({
      id: f.id || novoId(), tipo: f.tipo, valor, data: f.data || hoje(), ordemId: f.ordemId || null, cats,
      status: rec ? f.status : "pago",
      desc: f.desc.trim() || (rec ? (ordem ? `Pagamento · ${ordem.carro}` : "Receita") : cats[0]),
    });
  };

  return (
    <Folha titulo={editando ? "Editar lançamento" : rec ? "Dinheiro que entrou" : "Novo gasto"} onFechar={onFechar}>
      {!editando && (
        <div className="tipo">
          <button className={rec ? "on" : ""} onClick={() => setF(x => ({ ...x, tipo: "receita", cats: null }))}>Entrada</button>
          <button className={!rec ? "on" : ""} onClick={() => setF(x => ({ ...x, tipo: "despesa", cats: null }))}>Gasto</button>
        </div>
      )}
      <Campo rotulo="Valor"><CampoValor valor={f.valor} onMudar={v => set("valor", v)} autoFocus={!editando} cor={rec ? "var(--green)" : "var(--red-ink)"} /></Campo>

      {rec && (
        <Campo rotulo="Situação">
          <Opcoes valor={f.status} onMudar={v => set("status", v)} opcoes={[{ id: "recebido", nome: "Já recebi" }, { id: "pendente", nome: "Vou receber" }]} />
        </Campo>
      )}

      <Campo rotulo={rec ? "Do serviço (opcional)" : "Gasto de algum serviço? (opcional)"}>
        <select className="entrada" value={f.ordemId || ""} onChange={e => set("ordemId", e.target.value ? Number(e.target.value) : null)}>
          <option value="">{rec ? "Nenhum, receita avulsa" : "Não, gasto geral da oficina"}</option>
          {ordens.map(o => <option key={o.id} value={o.id}>{o.carro}{o.cliente ? ` · ${o.cliente}` : ""}</option>)}
        </select>
      </Campo>

      <Campo rotulo={rec ? "Tipo de serviço" : "Categoria"}>
        <Opcoes multi={rec} valor={rec ? cats : cats[0]} opcoes={rec ? CAT_SERV : CAT_DESP} onMudar={v => set("cats", rec ? v : [v])} />
      </Campo>

      <Campo rotulo="Descrição (opcional)">
        <input className="entrada" value={f.desc} onChange={e => set("desc", e.target.value)} placeholder={rec ? "Ex.: Sinal do serviço" : "Ex.: Tinta e verniz"} />
      </Campo>
      <Campo rotulo={rec && f.status === "pendente" ? "Quando vai receber" : "Data"}>
        <input className="entrada" type="date" value={f.data} onChange={e => set("data", e.target.value)} />
      </Campo>

      <button className="btn prim" disabled={!valor} onClick={salvar}>Salvar</button>
      {editando && <button className="btn perigo" style={{ marginTop: 10 }} onClick={() => onExcluir(f)}><Trash2 size={18} />Excluir lançamento</button>}
    </Folha>
  );
}

/* ---------- ordem de serviço (um carro) ---------- */
export function FolhaOrdem({ inicial, onSalvar, onFechar }) {
  const editando = !!inicial?.id;
  const [f, setF] = useState(() => ({
    carro: "", cliente: "", fone: "", descricao: "", servicos: ["Pintura"], status: "aguardando",
    entrada: hoje(), entrega: "", fotos: [],
    ...inicial, valor: mostrarValor(inicial?.valor),
  }));
  const [pagamento, setPagamento] = useState("entrega");
  const originais = useRef(new Set((inicial?.fotos || []).map(x => x.id)));
  // fechar sem salvar: apaga as fotos novas; salvar: apaga as que foram tiradas
  const cancelar = () => { apagarFotos(f.fotos.filter(x => x.id && !originais.current.has(x.id)).map(x => x.id)).catch(() => {}); onFechar(); };
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const valor = lerValor(f.valor);

  const salvar = () => {
    const ficam = new Set(f.fotos.map(x => x.id));
    apagarFotos([...originais.current].filter(id => id && !ficam.has(id))).catch(() => {});
    const ordem = { ...f, id: f.id || novoId(), carro: f.carro.trim(), cliente: f.cliente.trim(), valor: valor || null, entrega: f.entrega || null,
      entregueEm: f.status === "entregue" ? (f.entregueEm || hoje()) : null };
    const novos = [];
    if (!editando && valor && pagamento !== "entrega") {
      const v = pagamento === "sinal" ? Math.round(valor * 50) / 100 : valor;
      novos.push({ id: novoId(), tipo: "receita", status: "recebido", data: hoje(), valor: v, cats: ordem.servicos, ordemId: ordem.id,
        desc: pagamento === "sinal" ? `Sinal 50% · ${ordem.carro}` : `Pagamento · ${ordem.carro}` });
    }
    onSalvar(ordem, novos);
  };

  return (
    <Folha titulo={editando ? "Editar serviço" : "Novo serviço"} onFechar={cancelar}>
      <Campo rotulo="Carro">
        <input className="entrada" value={f.carro} onChange={e => set("carro", e.target.value)} placeholder="Ex.: Civic prata 2019" autoFocus={!editando} />
      </Campo>
      <div className="duas">
        <Campo rotulo="Cliente"><input className="entrada" value={f.cliente} onChange={e => set("cliente", e.target.value)} placeholder="Nome" /></Campo>
        <Campo rotulo="WhatsApp"><input className="entrada" inputMode="tel" value={f.fone} onChange={e => set("fone", e.target.value)} placeholder="(00) 00000-0000" /></Campo>
      </div>
      <Campo rotulo="Serviços"><Opcoes multi valor={f.servicos} opcoes={CAT_SERV} onMudar={v => set("servicos", v)} /></Campo>
      <Campo rotulo="O que vai ser feito (opcional)">
        <textarea className="entrada" value={f.descricao} onChange={e => set("descricao", e.target.value)} placeholder="Ex.: Reparo no para-choque e pintura da porta" />
      </Campo>
      <Campo rotulo="Valor combinado (opcional)"><CampoValor valor={f.valor} onMudar={v => set("valor", v)} /></Campo>

      {!editando && valor > 0 && (
        <Campo rotulo="Pagamento">
          {[
            ["entrega", "Recebo na entrega", "Fica tudo em \"a receber\""],
            ["sinal", "Sinal de 50% agora", `Entra ${brl(valor / 2)} hoje, o resto fica a receber`],
            ["pago", "Já recebi tudo", `Entra ${brl(valor)} hoje`],
          ].map(([id, t, s]) => (
            <button key={id} type="button" className={"opcao-linha" + (pagamento === id ? " on" : "")} onClick={() => setPagamento(id)}>
              <span className="radio" /><span><b>{t}</b><small>{s}</small></span>
            </button>
          ))}
        </Campo>
      )}

      <div className="duas">
        <Campo rotulo="Entrada"><input className="entrada" type="date" value={f.entrada} onChange={e => set("entrada", e.target.value)} /></Campo>
        <Campo rotulo="Previsão de entrega"><input className="entrada" type="date" value={f.entrega || ""} onChange={e => set("entrega", e.target.value)} /></Campo>
      </div>
      {editando && <Campo rotulo="Situação"><Opcoes valor={f.status} opcoes={STATUS} onMudar={v => set("status", v)} /></Campo>}
      <Campo rotulo="Fotos"><CampoFotos fotos={f.fotos} onMudar={v => set("fotos", v)} /></Campo>

      <button className="btn prim" disabled={!f.carro.trim()} onClick={salvar}>{editando ? "Salvar" : "Criar serviço"}</button>
    </Folha>
  );
}

/* ---------- ajustes, backup e dados da oficina ---------- */
export function FolhaAjustes({ dados, onMudar, onBackup, onRestaurar, onFechar }) {
  const [of, setOf] = useState(dados.oficina);
  const [meta, setMeta] = useState(mostrarValor(dados.meta));
  const setO = (k, v) => setOf(x => ({ ...x, [k]: v }));
  const salvar = () => { onMudar({ oficina: of, meta: lerValor(meta) || dados.meta }); onFechar(); };

  return (
    <Folha titulo="Ajustes" onFechar={onFechar}>
      <Campo rotulo="Meta de faturamento do mês"><CampoValor valor={meta} onMudar={setMeta} /></Campo>

      <div className="secao" style={{ marginTop: 8 }}><h2>Dados no orçamento e no recibo</h2></div>
      <div className="duas">
        <Campo rotulo="Nome"><input className="entrada" value={of.nome} onChange={e => setO("nome", e.target.value)} /></Campo>
        <Campo rotulo="Telefone"><input className="entrada" inputMode="tel" value={of.telefone} onChange={e => setO("telefone", e.target.value)} placeholder="Opcional" /></Campo>
      </div>
      <Campo rotulo="CNPJ ou CPF"><input className="entrada" value={of.documento} onChange={e => setO("documento", e.target.value)} placeholder="Opcional" /></Campo>
      <Campo rotulo="Endereço"><input className="entrada" value={of.endereco} onChange={e => setO("endereco", e.target.value)} placeholder="Opcional" /></Campo>
      <button className="btn escuro" onClick={salvar}>Salvar ajustes</button>

      <div className="secao"><h2>Cópia de segurança</h2></div>
      <p className="medio" style={{ fontSize: 14, lineHeight: 1.45, marginBottom: 12 }}>
        Os dados ficam só neste celular. Faça uma cópia e guarde no Drive ou mande para você no WhatsApp.
        {dados.ultimoBackup ? ` Última cópia: ${fmtDataLonga(dados.ultimoBackup)}.` : " Nenhuma cópia feita ainda."}
      </p>
      <div className="acoes">
        <button className="btn" onClick={onBackup}><Upload size={18} />Fazer cópia</button>
        <label className="btn" style={{ cursor: "pointer" }}>
          <Download size={18} />Restaurar
          <input type="file" accept=".json,application/json" hidden onChange={e => { const a = e.target.files?.[0]; e.target.value = ""; if (a) onRestaurar(a); }} />
        </label>
      </div>
      <p className="suave" style={{ textAlign: "center", fontSize: 12.5, marginTop: 22 }}>Estudio JR · versão 2.0</p>
    </Folha>
  );
}
