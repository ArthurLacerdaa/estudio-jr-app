import { jsPDF } from "jspdf";
import logoUrl from "../assets/logo.png";
import { brl, fmtDataLonga, fmtData, fmtFone, hoje } from "./format";
import { resumoOrdem } from "./calc";

const VERMELHO = [225, 6, 0];
const ESCURO = [20, 20, 20];
const CINZA = [110, 110, 110];
const LINHA = [225, 225, 225];

let logoCache = null;
async function logoJpeg() {
  if (logoCache) return logoCache;
  const img = new Image();
  img.src = logoUrl;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = 320; c.height = Math.round(320 * img.height / img.width);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  logoCache = { data: c.toDataURL("image/jpeg", 0.9), ratio: c.height / c.width };
  return logoCache;
}

/* ---------- valor por extenso (para o recibo) ---------- */
const U = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const D = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const C = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
function ate999(n) {
  if (n === 100) return "cem";
  const c = Math.floor(n / 100), r = n % 100, partes = [];
  if (c) partes.push(C[c]);
  if (r < 20) { if (r) partes.push(U[r]); }
  else { partes.push(D[Math.floor(r / 10)] + (r % 10 ? " e " + U[r % 10] : "")); }
  return partes.join(" e ");
}
function inteiro(n) {
  if (n === 0) return "zero";
  const mi = Math.floor(n / 1e6), mil = Math.floor((n % 1e6) / 1000), resto = n % 1000, partes = [];
  if (mi) partes.push(mi === 1 ? "um milhão" : ate999(mi) + " milhões");
  if (mil) partes.push(mil === 1 ? "mil" : ate999(mil) + " mil");
  if (resto) partes.push(ate999(resto));
  // "mil e cem", "mil e vinte", mas "mil duzentos e trinta"
  if (partes.length > 1 && resto && (resto < 100 || resto % 100 === 0)) return partes.slice(0, -1).join(" ") + " e " + partes.at(-1);
  return partes.join(" ");
}
export function porExtenso(valor) {
  const reais = Math.floor(valor + 1e-9), cent = Math.round((valor - reais) * 100);
  const p = [];
  if (reais) p.push(inteiro(reais) + (reais === 1 ? " real" : (reais % 1e6 === 0 ? " de reais" : " reais")));
  if (cent) p.push(inteiro(cent) + (cent === 1 ? " centavo" : " centavos"));
  return p.join(" e ") || "zero reais";
}

/* ---------- layout ---------- */
async function cabecalho(doc, oficina, titulo, numero) {
  const L = 18, W = 210 - 36;
  const logo = await logoJpeg().catch(() => null);
  if (logo) doc.addImage(logo.data, "JPEG", L, 14, 34, 34 * logo.ratio);
  // o nome já está na logo; ao lado ficam só os contatos preenchidos nos ajustes
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...CINZA);
  const linhas = [oficina.telefone && fmtFone(oficina.telefone), oficina.documento, oficina.endereco].filter(Boolean);
  if (!logo) linhas.unshift(oficina.nome || "Estudio JR");
  linhas.forEach((t, i) => doc.text(doc.splitTextToSize(t, 70)[0], L + 40, 22 + i * 5));

  doc.setTextColor(...VERMELHO); doc.setFont("helvetica", "bold"); doc.setFontSize(20);
  doc.text(titulo, L + W, 23, { align: "right" });
  doc.setTextColor(...CINZA); doc.setFont("helvetica", "normal"); doc.setFontSize(9.5);
  doc.text(`Nº ${numero}`, L + W, 29, { align: "right" });
  doc.text(fmtDataLonga(hoje()), L + W, 34, { align: "right" });

  doc.setDrawColor(...VERMELHO); doc.setLineWidth(0.8);
  doc.line(L, 52, L + W, 52);
  return 62;
}

function blocoCliente(doc, y, ordem) {
  const L = 18, W = 174;
  doc.setFillColor(247, 246, 244); doc.roundedRect(L, y, W, 24, 3, 3, "F");
  const col = (rot, val, x) => {
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...CINZA);
    doc.text(rot.toUpperCase(), x, y + 8);
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...ESCURO);
    doc.text(doc.splitTextToSize(val || "—", 52)[0], x, y + 15);
  };
  col("Cliente", ordem.cliente, L + 6);
  col("Telefone", fmtFone(ordem.fone), L + 64);
  col("Veículo", ordem.carro, L + 118);
  return y + 34;
}

function rodape(doc, oficina, texto) {
  doc.setDrawColor(...LINHA); doc.setLineWidth(0.3);
  doc.line(18, 280, 192, 280);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...CINZA);
  doc.text(texto, 18, 286);
  doc.text(oficina.nome || "Estudio JR", 192, 286, { align: "right" });
}

function assinatura(doc, y, nome) {
  doc.setDrawColor(...ESCURO); doc.setLineWidth(0.3);
  doc.line(65, y, 145, y);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...CINZA);
  doc.text(nome, 105, y + 5, { align: "center" });
}

const numeroDe = ordem => String(ordem.id).slice(-6);
const nomeArquivo = (tipo, ordem) =>
  `${tipo}-${(ordem.carro || "servico").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.pdf`;

export async function gerarOrcamento(ordem, oficina) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = await cabecalho(doc, oficina, "ORÇAMENTO", numeroDe(ordem));
  y = blocoCliente(doc, y, ordem);

  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...ESCURO);
  doc.text("Serviços", 18, y); y += 7;
  const servicos = ordem.servicos?.length ? ordem.servicos : ["Serviço"];
  doc.setFont("helvetica", "normal"); doc.setFontSize(11);
  servicos.forEach(s => {
    doc.setFillColor(...VERMELHO); doc.circle(20, y - 1.3, 0.9, "F");
    doc.text(s, 24, y); y += 6.5;
  });
  if (ordem.descricao) {
    y += 2;
    doc.setFontSize(10); doc.setTextColor(...CINZA);
    const linhas = doc.splitTextToSize(ordem.descricao, 174);
    doc.text(linhas, 18, y); y += linhas.length * 5;
  }
  y += 8;
  doc.setFillColor(...ESCURO); doc.roundedRect(18, y, 174, 20, 3, 3, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  doc.text("VALOR TOTAL", 24, y + 12.5);
  doc.setFont("helvetica", "bold"); doc.setFontSize(18);
  doc.text(ordem.valor ? brl(ordem.valor) : "A combinar", 186, y + 13, { align: "right" });
  y += 30;

  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...CINZA);
  const notas = ["Orçamento válido por 15 dias.", "Valores sujeitos a alteração caso sejam encontrados danos ocultos durante o serviço."];
  if (ordem.entrega) notas.unshift(`Previsão de entrega: ${fmtDataLonga(ordem.entrega)}.`);
  notas.forEach(n => { doc.text(n, 18, y); y += 5.5; });

  assinatura(doc, 250, oficina.nome || "Estudio JR");
  rodape(doc, oficina, "Obrigado pela preferência!");
  return { blob: doc.output("blob"), nome: nomeArquivo("orcamento", ordem) };
}

export async function gerarRecibo(ordem, lancamentos, oficina) {
  const r = resumoOrdem(ordem, lancamentos);
  const pagos = r.ligados.filter(l => l.tipo === "receita" && l.status === "recebido").sort((a, b) => a.data.localeCompare(b.data));
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = await cabecalho(doc, oficina, "RECIBO", numeroDe(ordem));
  y = blocoCliente(doc, y, ordem);

  doc.setFillColor(...ESCURO); doc.roundedRect(18, y, 174, 20, 3, 3, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  doc.text("VALOR RECEBIDO", 24, y + 12.5);
  doc.setFont("helvetica", "bold"); doc.setFontSize(18);
  doc.text(brl(r.recebido), 186, y + 13, { align: "right" });
  y += 30;

  doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(...ESCURO);
  const servicos = (ordem.servicos?.length ? new Intl.ListFormat("pt-BR").format(ordem.servicos).toLowerCase() : "serviços de funilaria e pintura");
  const frase = `Recebi de ${ordem.cliente || "________________________"} a quantia de ${brl(r.recebido)} (${porExtenso(r.recebido)}), referente a ${servicos} no veículo ${ordem.carro}.`;
  const linhas = doc.splitTextToSize(frase, 174);
  doc.text(linhas, 18, y, { lineHeightFactor: 1.5 }); y += linhas.length * 6.5 + 8;

  if (pagos.length > 1) {
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.text("Pagamentos", 18, y); y += 6;
    doc.setFont("helvetica", "normal");
    pagos.forEach(p => {
      doc.setTextColor(...CINZA); doc.text(fmtData(p.data), 18, y);
      doc.setTextColor(...ESCURO); doc.text(p.desc || "Pagamento", 40, y);
      doc.text(brl(p.valor), 192, y, { align: "right" });
      doc.setDrawColor(...LINHA); doc.line(18, y + 2.5, 192, y + 2.5); y += 7.5;
    });
    y += 4;
  }
  if (r.aReceber > 0) {
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...VERMELHO);
    doc.text(`Saldo restante: ${brl(r.aReceber)}`, 18, y);
  }

  assinatura(doc, 250, oficina.nome || "Estudio JR");
  rodape(doc, oficina, "Este recibo comprova o pagamento dos valores acima.");
  return { blob: doc.output("blob"), nome: nomeArquivo("recibo", ordem) };
}
