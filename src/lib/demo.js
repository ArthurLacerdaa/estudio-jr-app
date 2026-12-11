// Dados fictícios só para testar e tirar prints (abrir com ?demo no modo de desenvolvimento)
import { hoje, somarDias } from "./format";

export function dadosDemo() {
  const d = n => somarDias(hoje(), n);
  let id = 1;
  const ordens = [
    { carro: "Civic prata 2019", cliente: "Marcos Vieira", fone: "11900000001", servicos: ["Lanternagem", "Pintura"], descricao: "Para-choque dianteiro e pintura do capô.", valor: 2800, status: "andamento", entrada: d(-6), entrega: d(3) },
    { carro: "Onix branco 2021", cliente: "Patrícia Lima", fone: "11900000002", servicos: ["Polimento"], descricao: "Polimento completo e cristalização.", valor: 650, status: "pronto", entrada: d(-3), entrega: d(0) },
    { carro: "Hilux preta 2017", cliente: "Rogério Santos", fone: "11900000003", servicos: ["Pintura"], descricao: "Pintura da tampa traseira.", valor: 1900, status: "aguardando", entrada: d(-1), entrega: d(8) },
    { carro: "Gol vermelho 2014", cliente: "Ana Ribeiro", fone: "11900000004", servicos: ["Lanternagem", "Pintura", "Soldagem"], descricao: "Porta traseira amassada.", valor: 3200, status: "entregue", entrada: d(-24), entrega: d(-12) },
    { carro: "HB20 cinza 2020", cliente: "Lucas Prado", fone: "", servicos: ["Pintura"], descricao: "Retoque no para-lama.", valor: 900, status: "entregue", entrada: d(-40), entrega: d(-33) },
  ].map(o => ({ ...o, id: id++, antes: null, depois: null }));

  const L = (data, tipo, valor, cats, desc, ordemId = null, status) =>
    ({ id: id++, data, tipo, valor, cats, desc, ordemId, status: status || (tipo === "despesa" ? "pago" : "recebido") });
  const lancamentos = [
    L(d(-6), "receita", 1400, ["Lanternagem", "Pintura"], "Sinal 50% · Civic", 1),
    L(d(-5), "despesa", 420, ["Materiais"], "Tinta e verniz · Civic", 1),
    L(d(-3), "receita", 325, ["Polimento"], "Sinal 50% · Onix", 2),
    L(d(-24), "receita", 1600, ["Lanternagem", "Pintura"], "Sinal 50% · Gol", 4),
    L(d(-12), "receita", 1000, ["Lanternagem", "Pintura"], "Parte do saldo · Gol", 4),
    L(d(-2), "receita", 600, ["Lanternagem", "Pintura"], "Resto do saldo · Gol", 4, "pendente"),
    L(d(-20), "despesa", 380, ["Materiais"], "Massa, lixa e primer · Gol", 4),
    L(d(-40), "receita", 900, ["Pintura"], "Pagamento · HB20", 5),
    L(d(-38), "despesa", 150, ["Materiais"], "Tinta · HB20", 5),
    L(d(-10), "despesa", 1200, ["Aluguel"], "Aluguel do galpão"),
    L(d(-40), "despesa", 1200, ["Aluguel"], "Aluguel do galpão"),
    L(d(-8), "despesa", 1500, ["Colaboradores"], "Ajudante"),
    L(d(-38), "despesa", 1500, ["Colaboradores"], "Ajudante"),
    L(d(-4), "despesa", 260, ["Utilidades"], "Energia"),
    { ...L(d(2), "despesa", 180, ["Utilidades"], "Internet", null, "pendente"), fixaId: 9001 },
    L(d(-1), "despesa", 640, ["Materiais"], "Boleto do fornecedor de tintas", null, "pendente"),
    L(d(9), "despesa", 1500, ["Colaboradores"], "Ajudante (2ª quinzena)", null, "pendente"),
    L(d(-15), "receita", 350, ["Outros"], "Retoque avulso"),
    L(d(-70), "receita", 4200, ["Pintura"], "Serviços do mês"),
    L(d(-70), "despesa", 2600, ["Aluguel", "Materiais"], "Despesas do mês"),
    L(d(-100), "receita", 3700, ["Lanternagem"], "Serviços do mês"),
    L(d(-100), "despesa", 2300, ["Materiais"], "Despesas do mês"),
  ];
  const fixas = [{ id: 9001, desc: "Internet", valor: 180, cats: ["Utilidades"], dia: Number(d(2).slice(8, 10)), ultimoMes: d(2).slice(0, 7) }];
  return { versao: 5, ordens, lancamentos, fixas, meta: 12000, ultimoBackup: hoje(),
    oficina: { nome: "Estúdio JR", subtitulo: "Pintura & Funilaria", telefone: "", documento: "", endereco: "" } };
}
