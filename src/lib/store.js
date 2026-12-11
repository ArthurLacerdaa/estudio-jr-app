import { useEffect, useRef, useState } from "react";
import { hoje } from "./format";

/*
  Dados do app (versão 5)
  ─────────────────────────
  ordens:       cada carro que entra na oficina (ordem de serviço)
  lancamentos:  todo dinheiro que entra ou sai; pode estar ligado a uma ordem
  meta:         meta de faturamento do mês
  oficina:      dados que aparecem no orçamento e no recibo em PDF

  As chaves antigas (jr_trans_v4, jr_projs_v4, jr_meta_v4) NUNCA são apagadas:
  elas ficam como cópia de segurança da versão anterior.
*/

export const CHAVE = "jr_dados_v5";
const ANTIGAS = { trans: "jr_trans_v4", projs: "jr_projs_v4", meta: "jr_meta_v4" };

export const STATUS = [
  { id: "aguardando", nome: "Aguardando" },
  { id: "andamento", nome: "Em andamento", curto: "Andamento" },
  { id: "pronto", nome: "Pronto" },
  { id: "entregue", nome: "Entregue" },
];
export const nomeStatus = id => STATUS.find(s => s.id === id)?.nome || id;

export const CAT_SERV = ["Lanternagem", "Pintura", "Polimento", "Soldagem", "Outros"];
export const CAT_DESP = ["Materiais", "Colaboradores", "Aluguel", "Utilidades", "Equipamentos", "Mão de Obra", "Outros"];

const vazio = () => ({
  versao: 5,
  ordens: [],
  lancamentos: [],
  meta: 15000,
  proxNumero: 1,
  oficina: { nome: "Estúdio JR", subtitulo: "Pintura & Funilaria", telefone: "", documento: "", endereco: "", assinatura: "", pix: "", garantia: "" },
  ultimoBackup: null,
});

const lerJSON = chave => {
  try { const v = localStorage.getItem(chave); return v ? JSON.parse(v) : null; } catch { return null; }
};

// Os dados de teste que vinham na versão antiga não devem virar dados reais
const ehSemente = (trans, projs) =>
  trans.length <= 2 && trans.every(t => t.desc === "teste") &&
  projs.length <= 1 && projs.every(p => p.cliente === "TESTE");

const STATUS_ANTIGO = { "PENDENTE": "aguardando", "EM EXECUÇÃO": "andamento", "FINALIZADO": "entregue" };

const normalizarLanc = ({ cat, projetoId, ...t }) => ({
  ...t, // mantém campos novos (forma de pagamento etc.)
  id: t.id,
  data: t.data || hoje(),
  tipo: t.tipo === "despesa" ? "despesa" : "receita",
  cats: Array.isArray(t.cats) && t.cats.length ? t.cats : [cat || "Outros"],
  desc: t.desc || "",
  // valor salvo como texto ("420,50") por versões antigas: recupera em vez de zerar
  valor: typeof t.valor === "number" ? t.valor : Number(String(t.valor ?? "").replace(/\./g, "").replace(",", ".")) || 0,
  status: t.tipo === "despesa" ? "pago" : (t.status === "pendente" ? "pendente" : "recebido"),
  ordemId: t.ordemId ?? projetoId ?? null,
  forma: t.forma ?? null,
});

// Converte o formato antigo (transações + projetos da galeria) para o novo
export function migrarV4({ transacoes = [], projetos = [], meta }) {
  const base = vazio();
  const lancamentos = transacoes.map(normalizarLanc);
  const ordens = projetos.map(p => {
    const ligados = lancamentos.filter(l => l.ordemId === p.id);
    const receitas = ligados.filter(l => l.tipo === "receita");
    const servicos = [...new Set(receitas.flatMap(l => l.cats))];
    const datas = ligados.map(l => l.data).sort();
    return {
      id: p.id,
      carro: p.cliente || "Sem nome",   // na versão antiga o campo "cliente" guardava o nome do carro
      cliente: "",
      fone: p.fone || "",
      descricao: p.desc && p.desc !== "Sem descrição" ? p.desc : "",
      servicos,
      valor: receitas.length ? receitas.reduce((s, l) => s + l.valor, 0) : null,
      status: STATUS_ANTIGO[p.status] || "andamento",
      entrada: datas[0] || hoje(),
      entrega: null,
      entregueEm: STATUS_ANTIGO[p.status] === "entregue" ? (datas.at(-1) || hoje()) : null,
      fotos: [],
      antes: p.antes || null,   // vão para o IndexedDB em migrarFotos (lib/fotos.js)
      depois: p.depois || null,
    };
  });
  return { ...base, ordens, lancamentos, meta: Number(meta) || base.meta };
}

export function normalizar(d) {
  if (!d || typeof d !== "object") return vazio();
  if (d.versao !== 5) return normalizar(migrarV4(d)); // backup antigo { transacoes, projetos, meta }
  const base = vazio();
  // número sequencial de cada serviço (OS), na ordem de entrada
  const numeros = new Map([...(d.ordens || [])].sort((a, b) => (a.entrada || "").localeCompare(b.entrada || "") || a.id - b.id)
    .map(o => [o.id, o.numero || 0]));
  let prox = Math.max(0, ...numeros.values());
  for (const [id, num] of numeros) if (!num) numeros.set(id, ++prox);
  return {
    ...base, ...d,
    proxNumero: Math.max(d.proxNumero || 1, Math.max(0, ...numeros.values()) + 1),
    oficina: { ...base.oficina, ...(d.oficina || {}), ...(d.oficina?.nome === "Estudio JR" ? { nome: "Estúdio JR" } : {}) },
    ordens: (d.ordens || []).map(o => ({
      servicos: [], valor: null, fotos: [], itens: [], ...o, numero: numeros.get(o.id),
      // "entrega" é a previsão; "entregueEm" é o dia em que o carro saiu de verdade
      entregueEm: o.entregueEm ?? (o.status === "entregue" ? o.entrega || o.entrada || null : null),
    })),
    lancamentos: (d.lancamentos || []).map(normalizarLanc),
  };
}

export function carregar() {
  const atual = lerJSON(CHAVE);
  if (atual) return normalizar(atual);
  // existe mas não dá para ler: guarda uma cópia antes que qualquer gravação passe por cima
  const bruto = localStorage.getItem(CHAVE);
  if (bruto && !localStorage.getItem(CHAVE + "_corrompido")) {
    try { localStorage.setItem(CHAVE + "_corrompido", bruto); } catch { /* sem espaço */ }
  }

  const trans = lerJSON(ANTIGAS.trans);
  const projs = lerJSON(ANTIGAS.projs);
  if (trans || projs) {
    const t = trans || [], p = projs || [];
    if (ehSemente(t, p)) return { ...vazio(), meta: Number(localStorage.getItem(ANTIGAS.meta)) || 15000 };
    return normalizar(migrarV4({ transacoes: t, projetos: p, meta: localStorage.getItem(ANTIGAS.meta) }));
  }
  return vazio();
}

function salvar(d) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(d));
    return true;
  } catch {
    return false; // memória cheia (normalmente por excesso de fotos)
  }
}

let seq = 0;
export const novoId = () => Date.now() * 100 + (seq++ % 100);

export function useDados(onErroSalvar) {
  const [dados, setDados] = useState(carregar);
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) { primeira.current = false; if (!salvar(dados)) onErroSalvar?.(); return; }
    if (!salvar(dados)) onErroSalvar?.();
  }, [dados]);
  return [dados, setDados];
}
