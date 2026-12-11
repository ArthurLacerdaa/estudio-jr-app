import { useCallback, useEffect, useRef, useState } from "react";
import { House, Wrench, Wallet, ChartColumn, Plus, CircleCheck, TriangleAlert } from "lucide-react";
import { useDados, normalizar, novoId, gerarFixas } from "./lib/store";
import { resumoOrdem } from "./lib/calc";
import { hoje, fmtData } from "./lib/format";
import { compartilharArquivo } from "./lib/share";
import { tratarVoltar } from "./lib/voltar";
import { fazerCopiaAuto, acharCopiaAuto } from "./lib/copiaAuto";
import { App as AppNativo } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { migrarFotos, exportarFotos, importarFotos, apagarFotos } from "./lib/fotos";
import { dadosDemo } from "./lib/demo";
import { FolhaNovo, FolhaLancamento, FolhaOrdem, FolhaReceber, FolhaAjustes, FolhaCliente } from "./components/folhas";
import Inicio from "./screens/Inicio";
import Servicos from "./screens/Servicos";
import ServicoDetalhe from "./screens/ServicoDetalhe";
import Caixa from "./screens/Caixa";
import Resumo from "./screens/Resumo";

const ABAS = [
  { id: "inicio", nome: "Início", Icone: House },
  { id: "servicos", nome: "Serviços", Icone: Wrench },
  { id: "caixa", nome: "Caixa", Icone: Wallet },
  { id: "resumo", nome: "Resumo", Icone: ChartColumn },
];

export default function App() {
  const [toast, setToast] = useState(null);
  const avisar = useCallback((msg, erro = false, acao = null, carregando = false) => {
    const ms = acao ? 7000 : carregando ? 15000 : 3000;
    setToast({ msg, erro, acao, carregando, k: Date.now() });
    setTimeout(() => setToast(t => (t && Date.now() - t.k >= ms - 100 ? null : t)), ms);
  }, []);
  const [dados, setDados] = useDados(() => avisar("Memória cheia: não foi possível salvar. Remova algumas fotos.", true));

  const [aba, setAba] = useState("inicio");
  const [filtroCaixa, setFiltroCaixa] = useState("todos");
  const [ordemId, setOrdemId] = useState(null);
  const [folha, setFolha] = useState(null); // { tipo, inicial }

  // Contas fixas: ao abrir o app e ao voltar para ele, cria as contas do mês que virou
  useEffect(() => {
    const gerar = () => document.visibilityState === "visible" && setDados(gerarFixas);
    gerar();
    document.addEventListener("visibilitychange", gerar);
    return () => document.removeEventListener("visibilitychange", gerar);
  }, []);

  // Botão "voltar" do Android fecha a folha aberta ou o serviço aberto
  const estado = useRef({});
  estado.current = { folha, ordemId, aba };
  const depois = useRef(null); // o que fazer quando a folha terminar de fechar
  useEffect(() => {
    const voltar = () => {
      if (tratarVoltar()) return;
      if (estado.current.folha) setFolha(null);
      else if (estado.current.ordemId) setOrdemId(null);
      const f = depois.current; depois.current = null; f?.();
    };
    addEventListener("popstate", voltar);
    // No app Android, o botão físico de voltar: volta o histórico; na tela inicial, sai do app
    let ouvinte;
    if (Capacitor.isNativePlatform()) {
      AppNativo.addListener("backButton", () => {
        if (history.state?.jr || estado.current.folha || estado.current.ordemId) history.back();
        else if (estado.current.aba !== "inicio") { setAba("inicio"); scrollTo(0, 0); }
        else AppNativo.exitApp();
      }).then(h => { ouvinte = h; });
    }
    return () => { removeEventListener("popstate", voltar); ouvinte?.remove(); };
  }, []);
  const abrirFolha = (tipo, inicial) => { if (!folha) history.pushState({ jr: "f" }, ""); setFolha({ tipo, inicial }); };
  const fecharFolha = () => history.back();
  const abrirOrdem = id => { history.pushState({ jr: "o" }, ""); setOrdemId(id); scrollTo(0, 0); };
  const irPara = (nova, filtro = "todos") => {
    if (ordemId) history.back();
    setAba(nova); setFiltroCaixa(filtro); scrollTo(0, 0);
  };

  // Cópia automática em Documentos/EstudioJR quando o app vai para o fundo (só se mudou algo)
  const dadosRef = useRef(dados);
  const mudou = useRef(false);
  useEffect(() => { if (dadosRef.current !== dados) mudou.current = true; dadosRef.current = dados; }, [dados]);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let h;
    AppNativo.addListener("appStateChange", ({ isActive }) => {
      if (isActive || !mudou.current) return;
      mudou.current = false;
      fazerCopiaAuto(dadosRef.current).then(ok => { if (!ok) mudou.current = true; });
    }).then(x => { h = x; });
    return () => h?.remove();
  }, []);

  // Proteção dos dados: pede ao sistema para não apagar o armazenamento do app quando faltar espaço,
  // e, se o app abrir vazio, procura a cópia automática para oferecer a restauração
  const [copiaAchada, setCopiaAchada] = useState(null);
  useEffect(() => {
    navigator.storage?.persist?.().catch(() => {});
    if (!dados.ordens.length && !dados.lancamentos.length) acharCopiaAuto().then(setCopiaAchada).catch(() => {});
  }, []);

  // Dados fictícios para testar no navegador (só em desenvolvimento)
  useEffect(() => {
    if (import.meta.env.DEV && location.search.includes("demo") && !dados.ordens.length) setDados(normalizar(dadosDemo()));
  }, []);

  // Fotos que ainda estão dentro dos dados (versões antigas) vão para o IndexedDB
  useEffect(() => {
    migrarFotos(dados.ordens).then(novas => {
      if (!novas) return;
      const porId = new Map(novas.map(o => [o.id, o.fotos]));
      setDados(d => ({ ...d, ordens: d.ordens.map(({ antes, depois, ...o }) => ({ ...o, fotos: porId.get(o.id) ?? o.fotos ?? [] })) }));
    }).catch(e => console.error("Falha ao migrar fotos", e));
  }, []);

  /* ---------- ações ---------- */
  const salvarLanc = (l, repetir = false) => {
    let fixa = null;
    if (repetir && !l.fixaId) {
      fixa = { id: novoId(), desc: l.desc, valor: l.valor, cats: l.cats, dia: Number(l.data.slice(8, 10)), ultimoMes: l.data.slice(0, 7) };
      l = { ...l, fixaId: fixa.id };
    }
    setDados(d => ({
      ...d, fixas: fixa ? [...(d.fixas || []), fixa] : d.fixas,
      lancamentos: d.lancamentos.some(x => x.id === l.id) ? d.lancamentos.map(x => (x.id === l.id ? l : x)) : [l, ...d.lancamentos],
    }));
    fecharFolha(); avisar(fixa ? "Conta fixa salva: aparece todo mês" : "Lançamento salvo");
  };
  const pararFixa = id => {
    setDados(d => ({ ...d, fixas: (d.fixas || []).filter(f => f.id !== id), lancamentos: d.lancamentos.map(l => (l.fixaId === id ? { ...l, fixaId: null } : l)) }));
    fecharFolha(); avisar("Essa conta não vai mais repetir");
  };
  const pagar = l => {
    setDados(d => ({ ...d, lancamentos: d.lancamentos.map(x => (x.id === l.id ? { ...x, status: "pago", data: hoje() } : x)) }));
    avisar("Conta paga", false, { nome: "Desfazer", fn: () => setDados(d => ({ ...d, lancamentos: d.lancamentos.map(x => (x.id === l.id ? l : x)) })) });
  };
  const excluirLanc = l => {
    setDados(d => ({ ...d, lancamentos: d.lancamentos.filter(x => x.id !== l.id) }));
    fecharFolha(); avisar("Lançamento excluído", false, { nome: "Desfazer", fn: () => setDados(d => ({ ...d, lancamentos: [l, ...d.lancamentos.filter(x => x.id !== l.id)] })) });
  };
  const receber = l => abrirFolha("receber", l);
  const confirmarRecebido = (l, forma) => {
    fecharFolha();
    setDados(d => ({ ...d, lancamentos: d.lancamentos.map(x => (x.id === l.id ? { ...x, status: "recebido", data: hoje(), forma } : x)) }));
    avisar("Pagamento recebido", false, {
      nome: "Desfazer",
      fn: () => setDados(d => ({ ...d, lancamentos: d.lancamentos.map(x => (x.id === l.id ? l : x)) })),
    });
  };
  const salvarOrdem = (o, novos) => {
    const criando = !dados.ordens.some(x => x.id === o.id);
    if (criando) o = { ...o, numero: dados.proxNumero };
    setDados(d => ({
      ...d, proxNumero: criando ? d.proxNumero + 1 : d.proxNumero,
      ordens: d.ordens.some(x => x.id === o.id) ? d.ordens.map(x => (x.id === o.id ? o : x)) : [o, ...d.ordens],
      lancamentos: [...novos, ...d.lancamentos],
    }));
    const nova = criando;
    if (nova) depois.current = () => abrirOrdem(o.id);
    fecharFolha(); avisar(nova ? "Serviço criado" : "Serviço salvo");
  };
  // Recebeu tudo que faltava de um serviço (ao entregar o carro)
  // valorPago: quando o cliente pagou outro valor (desconto); o valor do serviço é acertado
  const quitar = (o, forma, valorPago = null) => {
    // para o Desfazer: só o que esta ação mexe (lançamentos pendentes do serviço e o valor dele)
    const pendentes = dados.lancamentos.filter(l => l.ordemId === o.id && l.tipo === "receita" && l.status === "pendente");
    const valorAntes = dados.ordens.find(x => x.id === o.id)?.valor ?? null;
    const novo = novoId();
    setDados(d => {
      const r = resumoOrdem(o, d.lancamentos);
      const cats = o.servicos?.length ? o.servicos : ["Pintura"];
      if (valorPago !== null && Math.abs(valorPago - r.aReceber) > 0.009) {
        // tira as parcelas pendentes e lança só o que entrou; o valor final do serviço vira recebido + pago agora
        const lancs = d.lancamentos.filter(l => !(l.ordemId === o.id && l.tipo === "receita" && l.status === "pendente"));
        lancs.unshift({ id: novo, tipo: "receita", status: "recebido", data: hoje(), valor: valorPago, forma, cats, ordemId: o.id,
          desc: `Pagamento na entrega · ${o.carro}` });
        const final = Math.round((r.recebido + valorPago) * 100) / 100;
        return { ...d, lancamentos: lancs, ordens: d.ordens.map(x => (x.id === o.id ? { ...x, valor: final } : x)) };
      }
      const lancs = d.lancamentos.map(l => (l.ordemId === o.id && l.tipo === "receita" && l.status === "pendente" ? { ...l, status: "recebido", data: hoje(), forma } : l));
      if (r.naoLancado > 0) lancs.unshift({ id: novo, tipo: "receita", status: "recebido", data: hoje(), valor: r.naoLancado, forma,
        cats, ordemId: o.id, desc: `Pagamento na entrega · ${o.carro}` });
      return { ...d, lancamentos: lancs };
    });
    avisar("Pagamento recebido", false, { nome: "Desfazer", fn: () => setDados(d => {
      const ids = new Set(pendentes.map(l => l.id));
      const resto = d.lancamentos.filter(l => l.id !== novo && !ids.has(l.id));
      return { ...d, lancamentos: [...pendentes, ...resto], ordens: d.ordens.map(x => (x.id === o.id ? { ...x, valor: valorAntes } : x)) };
    }) });
  };
  const mudarStatus = (id, status) => setDados(d => ({
    ...d, ordens: d.ordens.map(o => (o.id === id ? { ...o, status, entregueEm: status === "entregue" ? (o.entregueEm || hoje()) : null } : o)),
  }));
  const excluirOrdem = o => {
    const n = dados.lancamentos.filter(l => l.ordemId === o.id).length;
    const ligados = new Set(dados.lancamentos.filter(l => l.ordemId === o.id).map(l => l.id));
    let desfeito = false;
    setDados(d => ({ ...d, ordens: d.ordens.filter(x => x.id !== o.id), lancamentos: d.lancamentos.map(l => (l.ordemId === o.id ? { ...l, ordemId: null } : l)) }));
    // as fotos só são apagadas depois que o "Desfazer" some
    setTimeout(() => { if (!desfeito) apagarFotos((o.fotos || []).map(f => f.id).filter(Boolean)).catch(() => {}); }, 8000);
    history.back();
    avisar(`Serviço excluído${n ? ` (os ${n} lançamentos ficam no caixa)` : ""}`, false, { nome: "Desfazer", fn: () => { desfeito = true; setDados(d => ({
      ...d, ordens: [o, ...d.ordens.filter(x => x.id !== o.id)],
      lancamentos: d.lancamentos.map(l => (ligados.has(l.id) ? { ...l, ordemId: o.id } : l)),
    })); } });
  };
  const [gerando, setGerando] = useState(null);
  const gerarPdf = async (tipo, o, lanc = null, texto = "") => {
    if (gerando) return;
    setGerando(tipo);
    try {
      avisar("Gerando PDF…", false, null, true);
      const { gerarOrcamento, gerarRecibo } = await import("./lib/pdf");
      const { blob, nome } = tipo === "orcamento" ? await gerarOrcamento(o, dados.oficina) : await gerarRecibo(o, dados.lancamentos, dados.oficina, lanc);
      setToast(null);
      await compartilharArquivo(nome, blob, tipo === "orcamento" ? "Orçamento" : "Recibo", texto);
    } catch (e) {
      console.error(e); avisar("Não foi possível gerar o PDF", true);
    } finally {
      setGerando(null);
    }
  };
  const backup = async () => {
    try {
      const fotos = await exportarFotos(dados.ordens);
      const blob = new Blob([JSON.stringify({ ...dados, ultimoBackup: hoje(), fotos })], { type: "application/json" });
      if (!(await compartilharArquivo(`backup-estudiojr-${hoje()}.json`, blob, "Cópia de segurança"))) return; // cancelou
      setDados(d => ({ ...d, ultimoBackup: hoje() }));
      avisar("Cópia de segurança pronta");
    } catch (e) {
      console.error(e); avisar("Não foi possível fazer a cópia", true);
    }
  };
  const restaurar = async arquivo => {
    try {
      const bruto = JSON.parse(await arquivo.text());
      if (!bruto || (bruto.versao !== 5 && !bruto.transacoes && !bruto.projetos)) throw new Error("não é cópia");
      const novo = normalizar(bruto);
      const maisVelha = novo.ultimoBackup && dados.ultimoBackup && novo.ultimoBackup < dados.ultimoBackup;
      if (!confirm(`Trocar os dados atuais por esta cópia?\n\n${novo.ordens.length} serviços e ${novo.lancamentos.length} lançamentos.` +
        (maisVelha ? `\n\nAtenção: esta cópia é de ${fmtData(novo.ultimoBackup)}, mais antiga que a última que você fez.` : "") +
        "\n\nOs dados de agora ficam guardados e dá para desfazer em Ajustes.")) return;
      localStorage.setItem("jr_antes_restaurar", JSON.stringify(dados)); // as fotos atuais continuam no aparelho
      await importarFotos(bruto.fotos);
      const { fotos, ...semFotos } = novo;
      const migradas = await migrarFotos(semFotos.ordens); // cópias antigas têm as fotos dentro
      setDados({ ...semFotos, ordens: migradas || semFotos.ordens }); setCopiaAchada(null); if (folha) fecharFolha(); avisar("Dados restaurados");
    } catch {
      avisar("Arquivo de cópia inválido", true);
    }
  };
  const restaurarCopiaAuto = async () => {
    const c = copiaAchada || await acharCopiaAuto();
    if (!c) return avisar("Nenhuma cópia automática encontrada neste celular", true);
    restaurar({ text: async () => c.texto });
  };
  const combinarPrazo = (id, data) => {
    setDados(d => ({ ...d, ordens: d.ordens.map(o => (o.id === id ? { ...o, pagarAte: data } : o)) }));
    avisar(data ? `Pagamento combinado para ${fmtData(data)}` : "Pagamento sem data combinada");
  };
  const abrirCliente = nome => abrirFolha("cliente", nome);
  const desfazerRestauracao = () => {
    try {
      const antigo = normalizar(JSON.parse(localStorage.getItem("jr_antes_restaurar")));
      if (!confirm(`Voltar para os dados de antes da restauração?\n\n${antigo.ordens.length} serviços e ${antigo.lancamentos.length} lançamentos.`)) return;
      setDados(antigo); localStorage.removeItem("jr_antes_restaurar"); fecharFolha(); avisar("Dados anteriores de volta");
    } catch {
      avisar("Arquivo de cópia inválido", true);
    }
  };

  /* ---------- tela ---------- */
  const ordem = ordemId && dados.ordens.find(o => o.id === ordemId);
  const editarLanc = l => abrirFolha("lanc", l);
  let tela;
  if (ordem) {
    tela = <ServicoDetalhe ordem={ordem} dados={dados} voltar={() => history.back()}
      editar={() => abrirFolha("ordem", ordem)} mudarStatus={s => mudarStatus(ordem.id, s)}
      novoLanc={ini => abrirFolha("lanc", ini)} editarLanc={editarLanc} receber={receber} pagar={pagar}
      combinarPrazo={data => combinarPrazo(ordem.id, data)} abrirCliente={abrirCliente}
      oficina={dados.oficina} quitar={(f, v) => quitar(ordem, f, v)} excluir={() => excluirOrdem(ordem)} pdf={(t, texto) => gerarPdf(t, ordem, null, texto)} gerando={gerando}
      addFotos={novas => { setDados(d => ({ ...d, ordens: d.ordens.map(o => (o.id === ordem.id ? { ...o, fotos: [...(o.fotos || []), ...novas] } : o)) })); avisar(novas.length > 1 ? `${novas.length} fotos adicionadas` : "Foto adicionada"); }} />;
  } else if (aba === "inicio") {
    tela = <Inicio dados={dados} abrirOrdem={abrirOrdem} irPara={irPara} pagar={pagar} copiaAchada={copiaAchada} onRestaurarCopia={restaurarCopiaAuto} onRestaurarArquivo={restaurar} nativo={Capacitor.isNativePlatform()} onAjustes={() => abrirFolha("ajustes")} onBackup={backup} />;
  } else if (aba === "servicos") {
    tela = <Servicos dados={dados} abrirOrdem={abrirOrdem} />;
  } else if (aba === "caixa") {
    tela = <Caixa key={filtroCaixa} dados={dados} filtroInicial={filtroCaixa} abrirOrdem={abrirOrdem} editarLanc={editarLanc} receber={receber} pagar={pagar} />;
  } else {
    tela = <Resumo dados={dados} />;
  }

  return (
    <div className="app">
      <main key={ordem ? "o" + ordem.id : aba}>{tela}</main>

      <nav className="nav" aria-label="Navegação">
        <div className="barra-nav">
          {ABAS.slice(0, 2).map(a => <ItemNav key={a.id} a={a} on={!ordem && aba === a.id} irPara={irPara} />)}
          <button className="mais" onClick={() => abrirFolha("novo")} aria-label="Adicionar"><Plus size={28} strokeWidth={2.4} /></button>
          {ABAS.slice(2).map(a => <ItemNav key={a.id} a={a} on={!ordem && aba === a.id} irPara={irPara} />)}
        </div>
      </nav>

      {folha?.tipo === "novo" && (
        <FolhaNovo onFechar={fecharFolha} onEscolher={t => setFolha(t === "ordem"
          ? { tipo: "ordem", inicial: null }
          : { tipo: "lanc", inicial: { tipo: t, ordemId: ordem?.id ?? null } })} />
      )}
      {folha?.tipo === "lanc" && <FolhaLancamento key={folha.inicial?.id || "novo"} inicial={folha.inicial} ordens={dados.ordens} lancamentos={dados.lancamentos}
        onRecibo={l => gerarPdf("recibo", dados.ordens.find(o => o.id === l.ordemId), l)} fixas={dados.fixas} onSalvar={salvarLanc} onExcluir={excluirLanc} onPararFixa={pararFixa} onFechar={fecharFolha} />}
      {folha?.tipo === "cliente" && <FolhaCliente nome={folha.inicial} dados={dados} onAbrirOrdem={id => { depois.current = () => abrirOrdem(id); fecharFolha(); }} onFechar={fecharFolha} />}
      {folha?.tipo === "receber" && <FolhaReceber lanc={folha.inicial} onEscolher={f => confirmarRecebido(folha.inicial, f)} onFechar={fecharFolha} />}
      {folha?.tipo === "ordem" && <FolhaOrdem inicial={folha.inicial} ordens={dados.ordens} onSalvar={salvarOrdem} onFechar={fecharFolha} />}
      {folha?.tipo === "ajustes" && <FolhaAjustes dados={dados} onMudar={p => { setDados(d => ({ ...d, ...p })); avisar("Ajustes salvos"); }} onBackup={backup} onRestaurar={restaurar} onRestaurarAuto={restaurarCopiaAuto} onDesfazer={desfazerRestauracao} onFechar={fecharFolha} />}

      {toast && (
        <div className={"toast" + (toast.erro ? " erro" : "")} role="status">
          {toast.erro ? <TriangleAlert size={18} /> : toast.carregando ? <span className="girando claro" /> : <CircleCheck size={18} />}{toast.msg}
          {toast.acao && <button onClick={() => { toast.acao.fn(); setToast(null); }}>{toast.acao.nome}</button>}
        </div>
      )}
    </div>
  );
}

function ItemNav({ a: { id, nome, Icone }, on, irPara }) {
  return (
    <button className={"item" + (on ? " on" : "")} onClick={() => irPara(id)} aria-current={on ? "page" : undefined}>
      <Icone size={22} strokeWidth={on ? 2.3 : 1.9} />{nome}
    </button>
  );
}
