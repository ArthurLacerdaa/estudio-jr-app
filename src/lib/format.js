export const brl = v =>
  Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\s/g, "\u00a0"); // "R$" e o número nunca se separam na quebra de linha

export const brlCurto = v => {
  const n = Number(v || 0);
  if (Math.abs(n) >= 1000) return "R$ " + (n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil";
  return brl(n);
};

const pad = n => String(n).padStart(2, "0");
export const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const somarDias = (iso, dias) => {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const dt = s => new Date(s + "T12:00:00");
export const fmtData = s => (s ? dt(s).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "") : "");
export const fmtDataLonga = s => (s ? dt(s).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }) : "");
export const fmtDia = s => {
  if (s === hoje()) return "Hoje";
  if (s === somarDias(hoje(), -1)) return "Ontem";
  return dt(s).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
};

// mês no formato "2026-12"
export const mesDe = iso => iso.slice(0, 7);
export const mesAtual = () => hoje().slice(0, 7);
export const mudarMes = (mes, delta) => {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(a, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
export const nomeMes = (mes, curto = false) => {
  const [a, m] = mes.split("-").map(Number);
  const s = new Date(a, m - 1, 1).toLocaleDateString("pt-BR", curto ? { month: "short" } : { month: "long", year: "numeric" });
  return (s.charAt(0).toUpperCase() + s.slice(1)).replace(".", "").replace(" de ", " ");
};

export const soDigitos = s => String(s || "").replace(/\D/g, "");
export const fmtFone = s => {
  const d = soDigitos(s);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return s || "";
};

export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
