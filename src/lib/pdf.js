import { jsPDF } from "jspdf";
import logoUrl from "../assets/logo.png";
import { brl, fmtDataLonga, fmtData, fmtFone, hoje, somarDias } from "./format";
import { nomeForma, resumoOrdem } from "./calc";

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
  const data = c.toDataURL("image/jpeg", 0.9);
  // versão quase transparente para a marca d'água (funciona em qualquer leitor de PDF)
  // fundo transparente: fica por cima do texto sem cobrir nada
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.globalAlpha = 0.045; ctx.drawImage(img, 0, 0, c.width, c.height); ctx.globalAlpha = 1;
  logoCache = { data, fraca: c.toDataURL("image/png"), ratio: c.height / c.width };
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
  let ultimo = 0; // valor do último grupo (para decidir o "e")
  if (mi) { partes.push(mi === 1 ? "um milhão" : ate999(mi) + " milhões"); ultimo = mi; }
  if (mil) { partes.push(mil === 1 ? "mil" : ate999(mil) + " mil"); ultimo = mil; }
  if (resto) { partes.push(ate999(resto)); ultimo = resto; }
  // "mil e cem", "um milhão e quinhentos mil", mas "mil duzentos e trinta"
  if (partes.length > 1 && (ultimo < 100 || ultimo % 100 === 0)) return partes.slice(0, -1).join(" ") + " e " + partes.at(-1);
  return partes.join(" ");
}
export function porExtenso(valor) {
  const reais = Math.floor(valor + 1e-9), cent = Math.round((valor - reais) * 100);
  const p = [];
  if (reais) p.push(inteiro(reais) + (reais === 1 ? " real" : (reais % 1e6 === 0 ? " de reais" : " reais")));
  if (cent) p.push(inteiro(cent) + (cent === 1 ? " centavo" : " centavos"));
  return p.join(" e ") || "zero reais";
}

/* ---------- papel timbrado ---------- */
// A4: 210 x 297 mm. O conteúdo corre entre TOPO_CONT e LIMITE; o timbre é
// desenhado no fim em todas as páginas (cabeçalho, rodapé e marca d'água).
const M = 18, W = 174, DIR = M + W;
const TOPO_CONT = 52, LIMITE = 244, Y_ASSINA = 265;
const CLARO = [247, 246, 243];
const pdfTxt = s => String(s ?? "").replace(/ /g, " "); // jsPDF não desenha o espaço fixo

function timbre(doc, oficina, logo) {
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    // marca d'água com a logo, bem clara
    if (logo) {
      const lw = 120;
      doc.addImage(logo.fraca, "PNG", (210 - lw) / 2, 150 - (lw * logo.ratio) / 2, lw, lw * logo.ratio);
    }
    // faixa vermelha no topo
    doc.setFillColor(...VERMELHO); doc.rect(0, 0, 210, 3.2, "F");
    doc.setFillColor(...ESCURO); doc.rect(0, 3.2, 210, 0.8, "F");
    // logo + nome
    let xNome = M;
    if (logo) { doc.addImage(logo.data, "JPEG", M, 10, 28, 28 * logo.ratio); xNome = M + 33; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(17); doc.setTextColor(...ESCURO);
    doc.text(pdfTxt(doc.splitTextToSize(oficina.nome || "Estúdio JR", 95)[0]), xNome, 20);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...VERMELHO);
    doc.text(pdfTxt((oficina.subtitulo || "Pintura & Funilaria").toUpperCase()), xNome, 25.5, { charSpace: 0.6 });
    // contatos à direita
    doc.setFontSize(8.5); doc.setTextColor(...CINZA);
    const contatos = [
      oficina.telefone && `Tel./WhatsApp: ${fmtFone(oficina.telefone)}`,
      oficina.documento && `CNPJ/CPF: ${oficina.documento}`,
      ...(oficina.endereco ? doc.splitTextToSize(oficina.endereco, 72) : []),
    ].filter(Boolean);
    contatos.slice(0, 5).forEach((t, i) => doc.text(pdfTxt(t), DIR, 14 + i * 4.3, { align: "right" }));
    // linha do cabeçalho
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.line(M, 40, DIR, 40);
    doc.setDrawColor(...VERMELHO); doc.setLineWidth(1.1); doc.line(M, 40, M + 26, 40);
    // rodapé
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.line(M, 281, DIR, 281);
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.8); doc.setTextColor(...CINZA);
    const rod = [oficina.nome || "Estúdio JR", oficina.endereco, oficina.telefone && fmtFone(oficina.telefone)].filter(Boolean).join("  •  ");
    doc.text(pdfTxt(doc.splitTextToSize(rod, 140)[0]), M, 286);
    doc.text(`Página ${p} de ${total}`, DIR, 286, { align: "right" });
    doc.setFillColor(...ESCURO); doc.rect(0, 293, 210, 0.8, "F");
    doc.setFillColor(...VERMELHO); doc.rect(0, 293.8, 210, 3.2, "F");
  }
}

// próxima linha não cabe: nova página
function caber(doc, y, altura) {
  if (y + altura <= LIMITE) return y;
  doc.addPage();
  return TOPO_CONT;
}

function rotulo(doc, txt, x, y, opts) {
  doc.setFont("helvetica", "bold"); doc.setFontSize(7.5); doc.setTextColor(...CINZA);
  doc.text(txt.toUpperCase(), x, y, { charSpace: 0.4, ...opts });
}
function valorTxt(doc, txt, x, y, larg, opts) {
  doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.setTextColor(...ESCURO);
  doc.text(pdfTxt(doc.splitTextToSize(String(txt || "—"), larg)[0]), x, y, opts);
}

// título do documento + quadro com número e datas
function titulo(doc, nome, linhas) {
  let y = 52;
  doc.setFont("helvetica", "bold"); doc.setFontSize(24); doc.setTextColor(...ESCURO);
  doc.text(nome, M, y + 9, { charSpace: 0.8 });
  const larg = 30 * linhas.length;
  const x0 = DIR - larg;
  doc.setDrawColor(...LINHA); doc.setLineWidth(0.3); doc.roundedRect(x0, y, larg, 14, 2, 2, "S");
  linhas.forEach(([r, v], i) => {
    const x = x0 + i * 30 + 4;
    if (i) doc.line(x - 4, y + 2.5, x - 4, y + 11.5);
    rotulo(doc, r, x, y + 5.2);
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...(i === 0 ? VERMELHO : ESCURO));
    doc.text(v, x, y + 10.8);
  });
  return y + 22;
}

function blocoCliente(doc, y, ordem) {
  doc.setFillColor(...CLARO); doc.roundedRect(M, y, W, 27, 2.5, 2.5, "F");
  doc.setFillColor(...VERMELHO); doc.rect(M, y, 1.4, 27, "F");
  const c1 = M + 7, c2 = M + 95;
  rotulo(doc, "Cliente", c1, y + 7); valorTxt(doc, ordem.cliente, c1, y + 12.5, 82);
  rotulo(doc, "Telefone", c2, y + 7); valorTxt(doc, fmtFone(ordem.fone), c2, y + 12.5, 70);
  rotulo(doc, "Veículo", c1, y + 19); valorTxt(doc, [ordem.carro, ordem.placa].filter(Boolean).join(" · "), c1, y + 24.2, 82);
  rotulo(doc, "Serviços", c2, y + 19);
  valorTxt(doc, ordem.servicos?.length ? new Intl.ListFormat("pt-BR").format(ordem.servicos) : "", c2, y + 24.2, 70);
  return y + 35;
}

function secao(doc, y, txt) {
  doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...VERMELHO);
  doc.text(txt.toUpperCase(), M, y, { charSpace: 0.6 });
  return y + 5.5;
}

// tabela: colunas [{ titulo, larg, alinhar }]; linhas: arrays de texto
function tabela(doc, y, colunas, linhas) {
  const cab = () => {
    doc.setFillColor(...ESCURO); doc.rect(M, y, W, 8, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(255, 255, 255);
    let x = M;
    colunas.forEach(c => {
      doc.text(c.titulo.toUpperCase(), c.alinhar === "right" ? x + c.larg - 3 : x + 3, y + 5.3, { align: c.alinhar || "left", charSpace: 0.4 });
      x += c.larg;
    });
    y += 8;
  };
  cab();
  doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  linhas.forEach((ln, i) => {
    const partes = ln.map((t, j) => doc.splitTextToSize(pdfTxt(t), colunas[j].larg - 6));
    const alt = Math.max(...partes.map(p => p.length)) * 4.6 + 3.6;
    const ny = caber(doc, y, alt);
    if (ny !== y) { y = ny; cab(); doc.setFont("helvetica", "normal"); doc.setFontSize(10); }
    if (i % 2) { doc.setFillColor(...CLARO); doc.rect(M, y, W, alt, "F"); }
    let x = M;
    partes.forEach((p, j) => {
      const c = colunas[j];
      doc.setTextColor(...(c.suave ? CINZA : ESCURO));
      doc.text(p, c.alinhar === "right" ? x + c.larg - 3 : x + 3, y + 5.2, { align: c.alinhar || "left" });
      x += c.larg;
    });
    y += alt;
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.2); doc.line(M, y, DIR, y);
  });
  return y;
}

// faixa escura com o total + valor por extenso
function total(doc, y, rot, valor) {
  y = caber(doc, y, 22);
  const x0 = M + W / 2;
  doc.setFillColor(...ESCURO); doc.roundedRect(x0, y, W / 2, 13, 2, 2, "F");
  doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(255, 255, 255);
  doc.text(rot.toUpperCase(), x0 + 5, y + 8.2, { charSpace: 0.5 });
  doc.setFontSize(15); doc.text(pdfTxt(brl(valor)), DIR - 5, y + 8.8, { align: "right" });
  doc.setFont("helvetica", "italic"); doc.setFontSize(8.5); doc.setTextColor(...CINZA);
  const ext = doc.splitTextToSize(`(${porExtenso(valor)})`, W / 2);
  doc.text(ext, DIR, y + 18, { align: "right" });
  return y + 18 + ext.length * 4 + 4;
}

async function imagemAssinatura(url) {
  if (!url) return null;
  const img = new Image(); img.src = url;
  await img.decode().catch(() => null);
  return img.width ? { data: url, ratio: img.height / img.width } : null;
}

// nomes: [nome, legenda, assinatura?]
function assinaturas(doc, y, nomes) {
  if (y > Y_ASSINA - 14) doc.addPage();
  const larg = nomes.length === 1 ? 80 : 70;
  const xs = nomes.length === 1 ? [105] : [M + 40, DIR - 40];
  nomes.forEach(([nome, sub, ass], i) => {
    if (ass) {
      // assinatura cadastrada nos ajustes, apoiada na linha
      let w = Math.min(larg - 10, 58), h = w * ass.ratio;
      if (h > 20) { h = 20; w = h / ass.ratio; }
      doc.addImage(ass.data, "PNG", xs[i] - w / 2, Y_ASSINA - h + 2.5, w, h);
    }
    doc.setDrawColor(...ESCURO); doc.setLineWidth(0.3);
    doc.line(xs[i] - larg / 2, Y_ASSINA, xs[i] + larg / 2, Y_ASSINA);
    doc.setFont("helvetica", "bold"); doc.setFontSize(9.5); doc.setTextColor(...ESCURO);
    doc.text(pdfTxt(nome), xs[i], Y_ASSINA + 5, { align: "center" });
    if (sub) { doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...CINZA); doc.text(pdfTxt(sub), xs[i], Y_ASSINA + 9.5, { align: "center" }); }
  });
}

const numeroDe = ordem => (ordem.numero ? String(ordem.numero).padStart(4, "0") : String(ordem.id).slice(-6));
const nomeArquivo = (tipo, ordem) =>
  `${tipo}-${(ordem.carro || "servico").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.pdf`;

/* ---------- orçamento ---------- */
export async function gerarOrcamento(ordem, oficina) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const logo = await logoJpeg().catch(() => null);
  const nomeOf = oficina.nome || "Estúdio JR";
  let y = titulo(doc, "ORÇAMENTO", [["Nº OS", numeroDe(ordem)], ["Emissão", fmtData(hoje())], ["Válido até", fmtData(somarDias(hoje(), 15))]]);
  y = blocoCliente(doc, y, ordem);

  if (ordem.descricao) {
    y = secao(doc, y, "Descrição do serviço");
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...ESCURO);
    for (const l of doc.splitTextToSize(pdfTxt(ordem.descricao), W)) { y = caber(doc, y, 5); doc.text(l, M, y); y += 5; }
    y += 5;
  }

  const itens = (ordem.itens || []).filter(i => i.desc);
  y = caber(doc, y, 20);
  y = secao(doc, y, itens.length ? "Itens" : "Serviços");
  y = itens.length
    ? tabela(doc, y, [{ titulo: "Nº", larg: 14, suave: true }, { titulo: "Descrição", larg: W - 14 - 40 }, { titulo: "Valor", larg: 40, alinhar: "right" }],
      itens.map((i, k) => [String(k + 1).padStart(2, "0"), i.desc, i.valor ? brl(i.valor) : "incluso"]))
    : tabela(doc, y, [{ titulo: "Nº", larg: 14, suave: true }, { titulo: "Serviço", larg: W - 14 }],
      (ordem.servicos?.length ? ordem.servicos : ["Serviço"]).map((s, k) => [String(k + 1).padStart(2, "0"), s]));
  y += 6;

  const soma = itens.reduce((s, i) => s + (i.valor || 0), 0);
  if (soma > 0 && ordem.valor && Math.abs(soma - ordem.valor) > 0.009) {
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...CINZA);
    doc.text("Subtotal", DIR - 45, y); doc.text(pdfTxt(brl(soma)), DIR - 3, y, { align: "right" }); y += 5.5;
    const dif = ordem.valor - soma;
    doc.text(dif < 0 ? "Desconto" : "Acréscimo", DIR - 45, y);
    doc.setTextColor(...(dif < 0 ? [8, 119, 59] : ESCURO));
    doc.text(pdfTxt((dif < 0 ? "- " : "+ ") + brl(Math.abs(dif))), DIR - 3, y, { align: "right" }); y += 5;
  }
  const valorFinal = ordem.valor || soma;
  if (valorFinal) y = total(doc, y, "Valor total", valorFinal);
  else { doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...ESCURO); doc.text("Valor: a combinar", DIR, y + 6, { align: "right" }); y += 14; }

  y = caber(doc, y, 16);
  y = secao(doc, y, "Condições");
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...CINZA);
  const notas = [
    ordem.entrega && `Previsão de entrega: ${fmtDataLonga(ordem.entrega)}.`,
    `Orçamento válido por 15 dias, até ${fmtDataLonga(somarDias(hoje(), 15))}.`,
    "Valores sujeitos a alteração caso sejam encontrados danos ocultos durante o serviço.",
    "O serviço começa após a aprovação deste orçamento.",
    oficina.pix && `Pagamento via Pix: ${oficina.pix}.`,
  ].filter(Boolean);
  notas.forEach(n => {
    for (const l of doc.splitTextToSize(n, W - 5)) { y = caber(doc, y, 4.8); doc.setFillColor(...VERMELHO); doc.circle(M + 1, y - 1.2, 0.7, "F"); doc.text(l, M + 4, y); y += 4.8; }
  });

  const ass = await imagemAssinatura(oficina.assinatura);
  assinaturas(doc, y, [[nomeOf, oficina.documento ? `CNPJ/CPF ${oficina.documento}` : "Responsável", ass], [ordem.cliente || "Cliente", "De acordo — data: ___/___/______"]]);
  timbre(doc, oficina, logo);
  return { blob: doc.output("blob"), nome: nomeArquivo("orcamento", ordem) };
}

/* ---------- recibo (do total recebido, ou de um pagamento só) ---------- */
export async function gerarRecibo(ordem, lancamentos, oficina, lanc = null) {
  const r0 = resumoOrdem(ordem, lancamentos);
  const r = lanc ? { ...r0, recebido: lanc.valor } : r0;
  const pagos = lanc ? [lanc] : r.ligados.filter(l => l.tipo === "receita" && l.status === "recebido").sort((a, b) => a.data.localeCompare(b.data));
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const logo = await logoJpeg().catch(() => null);
  const nomeOf = oficina.nome || "Estúdio JR";
  // recibo de um pagamento: "0012-2" = 2º pagamento recebido do serviço
  const ordemPag = lanc ? r0.ligados.filter(l => l.tipo === "receita" && l.status === "recebido").sort((a, b) => a.data.localeCompare(b.data) || a.id - b.id).findIndex(l => l.id === lanc.id) + 1 : 0;
  const numero = numeroDe(ordem) + (ordemPag ? "-" + ordemPag : "");
  let y = titulo(doc, "RECIBO", [["Nº", numero], ["Emissão", fmtData(hoje())]]);
  y = blocoCliente(doc, y, ordem);

  // valor em destaque
  doc.setFillColor(...ESCURO); doc.roundedRect(M, y, W, 16, 2, 2, "F");
  doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(255, 255, 255);
  doc.text("VALOR RECEBIDO", M + 6, y + 9.8, { charSpace: 0.6 });
  doc.setFontSize(18); doc.text(pdfTxt(brl(r.recebido)), DIR - 6, y + 10.5, { align: "right" });
  y += 26;

  doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(...ESCURO);
  const servicos = ordem.servicos?.length ? new Intl.ListFormat("pt-BR").format(ordem.servicos).toLowerCase() : "serviços de funilaria e pintura";
  const ref = lanc ? `${(lanc.desc || "pagamento").split(" · ")[0].toLowerCase()} de ` : "";
  const frase = `Recebi de ${ordem.cliente || "________________________________"} a importância de ${brl(r.recebido)} (${porExtenso(r.recebido)}), referente a ${ref}${servicos} no veículo ${ordem.carro}${lanc ? `, pago em ${fmtData(lanc.data)}` : ""}. Para clareza, firmo o presente recibo.`;
  for (const l of doc.splitTextToSize(pdfTxt(frase), W)) { y = caber(doc, y, 6.5); doc.text(l, M, y); y += 6.5; }
  y += 6;

  if (pagos.length) {
    y = caber(doc, y, 20);
    y = secao(doc, y, lanc ? "Pagamento" : "Pagamentos");
    y = tabela(doc, y, [{ titulo: "Data", larg: 26, suave: true }, { titulo: "Descrição", larg: W - 26 - 28 - 36 }, { titulo: "Forma", larg: 28 }, { titulo: "Valor", larg: 36, alinhar: "right" }],
      pagos.map(p => [fmtData(p.data), p.desc || "Pagamento", nomeForma(p.forma) || "—", brl(p.valor)]));
    y += 7;
  }
  if (!lanc && r.aReceber > 0) {
    y = caber(doc, y, 8);
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...VERMELHO);
    doc.text(pdfTxt(`Saldo restante: ${brl(r.aReceber)}`), DIR, y, { align: "right" }); y += 5;
    if (oficina.pix) { doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...CINZA); doc.text(pdfTxt(`Pix: ${oficina.pix}`), DIR, y, { align: "right" }); }
    y += 6;
  }
  if (oficina.garantia) {
    y = caber(doc, y, 14);
    y = secao(doc, y, "Garantia");
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...ESCURO);
    for (const l of doc.splitTextToSize(pdfTxt(oficina.garantia), W)) { y = caber(doc, y, 5); doc.text(l, M, y); y += 5; }
  }

  const ass = await imagemAssinatura(oficina.assinatura);
  assinaturas(doc, y, [[nomeOf, oficina.documento ? `CNPJ/CPF ${oficina.documento}` : "Responsável", ass]]);
  timbre(doc, oficina, logo);
  return { blob: doc.output("blob"), nome: nomeArquivo(lanc ? "recibo-pagamento" : "recibo", ordem) };
}
