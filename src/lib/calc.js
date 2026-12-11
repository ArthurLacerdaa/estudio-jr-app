import { hoje, mesDe, mudarMes, pct, brl, nomeMes, fmtData, somarDias } from "./format";
import { CAT_SERV, CAT_DESP } from "./store";

const cent = v => Math.round(v * 100) / 100; // evita sobra de 0,0000001 nas contas
const soma = (lista, f = l => l.valor) => cent(lista.reduce((s, l) => s + f(l), 0));

// Resumo financeiro de uma ordem de serviço
export function resumoOrdem(ordem, lancamentos) {
  const ligados = lancamentos.filter(l => l.ordemId === ordem.id);
  const receitas = ligados.filter(l => l.tipo === "receita");
  const recebido = soma(receitas.filter(l => l.status === "recebido"));
  const pendente = soma(receitas.filter(l => l.status === "pendente"));
  const lancado = cent(recebido + pendente);
  const naoLancado = ordem.valor ? Math.max(0, cent(ordem.valor - lancado)) : 0;
  const gastos = soma(ligados.filter(l => l.tipo === "despesa"));
  const cobrado = Math.max(ordem.valor || 0, lancado);
  return {
    ligados, recebido, gastos, cobrado,
    aReceber: cent(pendente + naoLancado),
    naoLancado,
    lucro: cent(cobrado - gastos),
    quitado: cobrado > 0 && pendente + naoLancado === 0,
  };
}

// Tudo que ainda falta receber, com quem deve e desde quando
export function aReceber(dados) {
  const hj = hoje();
  const itens = [];
  for (const o of dados.ordens) {
    const r = resumoOrdem(o, dados.lancamentos);
    if (r.aReceber <= 0) continue;
    const pend = r.ligados.filter(l => l.tipo === "receita" && l.status === "pendente");
    // data combinada na entrega vale mais que a das parcelas; sem ela, a parcela mais antiga ou o dia da entrega
    const vencimento = (o.status === "entregue" && o.pagarAte) || pend.map(l => l.data).sort()[0] || (o.status === "entregue" ? o.entregueEm || hj : null);
    const atrasado = !!vencimento && vencimento < hj;
    // "cobrar": carro pronto/entregue ou parcela vencida; "previsto": carro ainda sendo feito
    const cobrar = atrasado || o.status === "pronto" || o.status === "entregue" || (!!vencimento && vencimento <= hj);
    itens.push({ ordem: o, valor: r.aReceber, vencimento, atrasado, cobrar });
  }
  for (const l of dados.lancamentos) {
    if (l.tipo === "receita" && l.status === "pendente" && !l.ordemId)
      itens.push({ lanc: l, valor: l.valor, vencimento: l.data, atrasado: l.data < hj, cobrar: l.data <= hj });
  }
  itens.sort((a, b) => (b.atrasado - a.atrasado) || (b.cobrar - a.cobrar) || (a.vencimento || "9").localeCompare(b.vencimento || "9"));
  return {
    total: soma(itens), atrasado: soma(itens.filter(i => i.atrasado)),
    cobrar: soma(itens.filter(i => i.cobrar)), previsto: soma(itens.filter(i => !i.cobrar)), itens,
  };
}

// Números de um mês ("2026-12"); com ateDia ("11"), só até esse dia, para comparar meses pela metade
export function doMes(dados, mes, ateDia = null) {
  const doMes = dados.lancamentos.filter(l => mesDe(l.data) === mes && (!ateDia || l.data.slice(8, 10) <= ateDia));
  const entrou = soma(doMes.filter(l => l.tipo === "receita" && l.status === "recebido"));
  const saiu = soma(doMes.filter(l => l.tipo === "despesa" && l.status !== "pendente"));
  return { lancamentos: doMes, entrou, saiu, lucro: cent(entrou - saiu) };
}

// Contas a pagar (gastos "pendentes"), da mais antiga para a mais nova
export function aPagar(dados) {
  const hj = hoje();
  const itens = dados.lancamentos.filter(l => l.tipo === "despesa" && l.status === "pendente").sort((a, b) => a.data.localeCompare(b.data));
  return {
    itens, total: soma(itens), atrasado: soma(itens.filter(l => l.data < hj)),
    doMes: soma(itens.filter(l => mesDe(l.data) <= mesDe(hj))), // até o fim deste mês, com as atrasadas
  };
}

// Quanto ainda precisa entrar para pagar as contas do mês (as pagas + as que faltam pagar)
export function fechamento(dados) {
  const m = doMes(dados, mesDe(hoje()));
  const ap = aPagar(dados);
  const contas = cent(m.saiu + ap.doMes);
  return { contas, entrou: m.entrou, falta: cent(contas - m.entrou), aPagar: ap };
}

// Separa por prazo: atrasado, hoje, próximos 7 dias, mais para frente
export const GRUPOS_PRAZO = [
  { id: "atrasado", nome: "Atrasados" }, { id: "hoje", nome: "Vencem hoje" },
  { id: "semana", nome: "Próximos 7 dias" }, { id: "depois", nome: "Mais para frente" },
];
export function grupoPrazo(data) {
  const hj = hoje();
  if (!data) return "depois";
  return data < hj ? "atrasado" : data === hj ? "hoje" : data <= somarDias(hj, 7) ? "semana" : "depois";
}

// Mensagem de cobrança para o WhatsApp
export function textoCobranca(ordem, oficina, valor, vencimento) {
  const nome = ordem?.cliente ? ", " + ordem.cliente.split(" ")[0] : "";
  const quem = oficina?.nome || "Estúdio JR";
  const pix = oficina?.pix ? ` Chave Pix: ${oficina.pix}.` : " Pode ser por Pix.";
  const quando = vencimento ? `, combinado para ${fmtData(vencimento)}` : "";
  return `Olá${nome}! Aqui é do ${quem}. Passando para lembrar do valor de ${brl(valor)} do serviço no ${ordem?.carro || "seu carro"}${quando}.${pix} Obrigado!`;
}

// Serviços entregues em cada mês: quanto já foi pago e quanto falta
export function faturamentoMeses(dados, mes, n = 6) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const m = mudarMes(mes, -i);
    let recebido = 0, falta = 0;
    for (const o of dados.ordens) {
      if (o.status !== "entregue" || mesDe(o.entregueEm || o.entrega || o.entrada) !== m) continue;
      const r = resumoOrdem(o, dados.lancamentos);
      recebido += Math.min(r.recebido, r.cobrado);
      falta += r.aReceber;
    }
    out.push({ mes: m, label: nomeMes(m, true), recebido: cent(recebido), falta: cent(falta), faturado: cent(recebido + falta) });
  }
  return out;
}

// Há quanto tempo o dinheiro a receber está atrasado
export function idadeAReceber(dados) {
  const hj = hoje();
  const faixas = [["Ainda não venceu", 0, 0], ["1 a 7 dias", 1, 7], ["8 a 30 dias", 8, 30], ["Mais de 30 dias", 31, Infinity]].map(([nome, de, ate]) => ({ nome, de, ate, valor: 0 }));
  const ar = aReceber(dados);
  for (const i of ar.itens) {
    const dias = i.vencimento && i.atrasado ? Math.round((new Date(hj + "T12:00") - new Date(i.vencimento + "T12:00")) / 864e5) : 0;
    faixas.find(f => dias >= f.de && dias <= f.ate).valor += i.valor;
  }
  return faixas.filter(f => f.valor > 0).map(f => ({ nome: f.nome, valor: cent(f.valor), pct: pct(f.valor, ar.total) }));
}

export function serieMeses(dados, mes, n = 6) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const m = mudarMes(mes, -i);
    const r = doMes(dados, m);
    out.push({ mes: m, label: nomeMes(m, true), entrou: r.entrou, saiu: r.saiu, lucro: r.lucro });
  }
  return out;
}

export function porCategoria(lancs, tipo) {
  const cats = tipo === "receita" ? CAT_SERV : CAT_DESP;
  const lista = lancs.filter(l => l.tipo === tipo && (tipo === "despesa" ? l.status !== "pendente" : l.status === "recebido"));
  // receita com várias categorias: divide o valor igualmente entre elas
  const mapa = Object.fromEntries(cats.map(c => [c, 0]));
  for (const l of lista) for (const c of l.cats) mapa[cats.includes(c) ? c : "Outros"] += l.valor / l.cats.length;
  const total = soma(lista);
  return cats.map(c => ({ nome: c, valor: mapa[c], pct: pct(mapa[c], total) })).filter(x => x.valor > 0).sort((a, b) => b.valor - a.valor);
}

// Frases curtas sobre o mês, no lugar da antiga aba "IA"
export function resumosDoMes(dados, mes) {
  const atual = doMes(dados, mes);
  // mês em andamento: compara com o mesmo pedaço do mês anterior, senão o começo do mês sempre parece ruim
  const emAndamento = mes === mesDe(hoje());
  const dia = hoje().slice(8, 10);
  const ant = doMes(dados, mudarMes(mes, -1), emAndamento ? dia : null);
  const quando = emAndamento ? `no mês anterior até o dia ${Number(dia)}` : "no mês anterior";
  const frases = [];
  const variacao = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 100) : null);

  const vRec = variacao(atual.entrou, ant.entrou);
  if (atual.entrou > 0 && vRec !== null)
    frases.push({ tom: vRec >= 0 ? "bom" : "ruim", texto: `Entrou ${brl(atual.entrou)}, ${Math.abs(vRec)}% ${vRec >= 0 ? "a mais" : "a menos"} que ${quando}.` });
  else if (atual.entrou > 0) frases.push({ tom: "neutro", texto: `Entrou ${brl(atual.entrou)} no caixa este mês.` });

  const vDesp = variacao(atual.saiu, ant.saiu);
  if (atual.saiu > 0 && vDesp !== null && Math.abs(vDesp) >= 10)
    frases.push({ tom: vDesp <= 0 ? "bom" : "ruim", texto: `Os gastos ${vDesp > 0 ? "subiram" : "caíram"} ${Math.abs(vDesp)}% em relação ${emAndamento ? `ao mês anterior até o dia ${Number(dia)}` : "ao mês anterior"}.` });

  const desp = porCategoria(atual.lancamentos, "despesa");
  if (desp[0]) frases.push({ tom: "neutro", texto: `O maior gasto foi com ${desp[0].nome.toLowerCase()}: ${brl(desp[0].valor)} (${desp[0].pct}% das despesas).` });

  const rec = porCategoria(atual.lancamentos, "receita");
  if (rec[0]) frases.push({ tom: "bom", texto: `${rec[0].nome} foi o serviço que mais trouxe dinheiro: ${brl(rec[0].valor)}.` });

  const entregues = dados.ordens.filter(o => o.status === "entregue" && mesDe(o.entregueEm || o.entrega || o.entrada) === mes);
  if (entregues.length) {
    const lucros = entregues.map(o => ({ o, r: resumoOrdem(o, dados.lancamentos) }));
    const ticket = soma(lucros, x => x.r.cobrado) / entregues.length;
    frases.push({ tom: "neutro", texto: `${entregues.length} ${entregues.length === 1 ? "carro entregue" : "carros entregues"}, com valor médio de ${brl(ticket)} por serviço.` });
    const melhor = lucros.sort((a, b) => b.r.lucro - a.r.lucro)[0];
    if (melhor && melhor.r.lucro > 0) frases.push({ tom: "bom", texto: `O serviço que mais sobrou depois dos materiais foi ${melhor.o.carro}: ${brl(melhor.r.lucro)}.` });
  }

  const ar = aReceber(dados);
  if (ar.atrasado > 0) frases.push({ tom: "ruim", texto: `Tem ${brl(ar.atrasado)} em atraso para cobrar.` });
  if (emAndamento) {
    const f = fechamento(dados);
    if (f.aPagar.atrasado > 0) frases.push({ tom: "ruim", texto: `Tem ${brl(f.aPagar.atrasado)} em contas atrasadas para pagar.` });
    if (f.contas > 0 && f.falta > 0) frases.push({ tom: "neutro", texto: `Faltam ${brl(f.falta)} entrando para cobrir as contas do mês (${brl(f.contas)}).` });
    else if (f.contas > 0) frases.push({ tom: "bom", texto: `As contas do mês (${brl(f.contas)}) já estão cobertas pelo que entrou.` });
  }

  if (atual.entrou > 0 && atual.lucro < 0) frases.push(emAndamento
    ? { tom: "neutro", texto: `Até agora saiu ${brl(-atual.lucro)} a mais do que entrou. O mês ainda não acabou: contas fixas costumam vir no começo.` }
    : { tom: "ruim", texto: `Os gastos passaram do que entrou: prejuízo de ${brl(-atual.lucro)} no mês.` });
  else if (atual.entrou > 0) frases.push({ tom: "bom", texto: `Margem de ${pct(atual.lucro, atual.entrou)}%: de cada R$ 100 que entraram, sobraram R$ ${pct(atual.lucro, atual.entrou)}.` });

  return frases;
}

// Como o dinheiro entrou no mês (Pix, dinheiro, cartão)
export const FORMAS = [
  { id: "pix", nome: "Pix" }, { id: "dinheiro", nome: "Dinheiro" }, { id: "cartao", nome: "Cartão" }, { id: "outro", nome: "Outro" },
];
export const nomeForma = id => FORMAS.find(f => f.id === id)?.nome;
export function porForma(lancs) {
  const lista = lancs.filter(l => l.tipo === "receita" && l.status === "recebido");
  const total = soma(lista);
  const mapa = {};
  for (const l of lista) { const k = nomeForma(l.forma) || "Não informado"; mapa[k] = (mapa[k] || 0) + l.valor; }
  return Object.entries(mapa).map(([nome, valor]) => ({ nome, valor, pct: pct(valor, total) })).sort((a, b) => b.valor - a.valor);
}

// Selo de prazo: "entrega hoje", "atrasado 2 dias", "entrega 15 dez"
export function prazo(o) {
  if (o.status === "entregue" || !o.entrega) return null;
  const dias = Math.round((new Date(o.entrega + "T12:00") - new Date(hoje() + "T12:00")) / 864e5);
  if (dias < 0) return { texto: `atrasado ${-dias} ${dias === -1 ? "dia" : "dias"}`, tom: "atrasado" };
  if (dias === 0) return { texto: "entrega hoje", tom: "hoje" };
  if (dias === 1) return { texto: "entrega amanhã", tom: "hoje" };
  return { texto: `entrega ${new Date(o.entrega + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "")}`, tom: "" };
}
