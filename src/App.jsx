import { useCallback, useEffect, useRef, useState } from "react";
import { House, Wrench, Wallet, ChartColumn, Plus, CircleCheck, TriangleAlert } from "lucide-react";
import { useDados, normalizar } from "./lib/store";
import { hoje } from "./lib/format";
import { compartilharArquivo } from "./lib/share";
import { dadosDemo } from "./lib/demo";
import { FolhaNovo, FolhaLancamento, FolhaOrdem, FolhaAjustes } from "./components/folhas";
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
  const avisar = useCallback((msg, erro = false) => {
    setToast({ msg, erro, k: Date.now() });
    setTimeout(() => setToast(t => (t && Date.now() - t.k >= 2900 ? null : t)), 3000);
  }, []);
  const [dados, setDados] = useDados(() => avisar("Memória cheia: não foi possível salvar. Remova algumas fotos.", true));

  const [aba, setAba] = useState("inicio");
  const [filtroCaixa, setFiltroCaixa] = useState("todos");
  const [ordemId, setOrdemId] = useState(null);
  const [folha, setFolha] = useState(null); // { tipo, inicial }

  // Botão "voltar" do Android fecha a folha aberta ou o serviço aberto
  const estado = useRef({});
  estado.current = { folha, ordemId };
  const depois = useRef(null); // o que fazer quando a folha terminar de fechar
  useEffect(() => {
    const voltar = () => {
      if (estado.current.folha) setFolha(null);
      else if (estado.current.ordemId) setOrdemId(null);
      const f = depois.current; depois.current = null; f?.();
    };
    addEventListener("popstate", voltar);
    return () => removeEventListener("popstate", voltar);
  }, []);
  const abrirFolha = (tipo, inicial) => { if (!folha) history.pushState({ f: 1 }, ""); setFolha({ tipo, inicial }); };
  const fecharFolha = () => history.back();
  const abrirOrdem = id => { history.pushState({ o: 1 }, ""); setOrdemId(id); scrollTo(0, 0); };
  const irPara = (nova, filtro = "todos") => {
    if (ordemId) history.back();
    setAba(nova); setFiltroCaixa(filtro); scrollTo(0, 0);
  };

  // Dados fictícios para testar no navegador (só em desenvolvimento)
  useEffect(() => {
    if (import.meta.env.DEV && location.search.includes("demo") && !dados.ordens.length) setDados(dadosDemo());
  }, []);

  /* ---------- ações ---------- */
  const salvarLanc = l => {
    setDados(d => ({ ...d, lancamentos: d.lancamentos.some(x => x.id === l.id) ? d.lancamentos.map(x => (x.id === l.id ? l : x)) : [l, ...d.lancamentos] }));
    fecharFolha(); avisar("Lançamento salvo");
  };
  const excluirLanc = l => {
    if (!confirm(`Excluir "${l.desc}"?`)) return;
    setDados(d => ({ ...d, lancamentos: d.lancamentos.filter(x => x.id !== l.id) }));
    fecharFolha(); avisar("Lançamento excluído");
  };
  const receber = l => {
    setDados(d => ({ ...d, lancamentos: d.lancamentos.map(x => (x.id === l.id ? { ...x, status: "recebido", data: hoje() } : x)) }));
    avisar("Pagamento recebido");
  };
  const salvarOrdem = (o, novos) => {
    setDados(d => ({
      ...d,
      ordens: d.ordens.some(x => x.id === o.id) ? d.ordens.map(x => (x.id === o.id ? o : x)) : [o, ...d.ordens],
      lancamentos: [...novos, ...d.lancamentos],
    }));
    const nova = !dados.ordens.some(x => x.id === o.id);
    if (nova) depois.current = () => abrirOrdem(o.id);
    fecharFolha(); avisar(nova ? "Serviço criado" : "Serviço salvo");
  };
  const mudarStatus = (id, status) => setDados(d => ({
    ...d, ordens: d.ordens.map(o => (o.id === id ? { ...o, status, ...(status === "entregue" && (!o.entrega || o.entrega > hoje()) ? { entrega: hoje() } : {}) } : o)),
  }));
  const excluirOrdem = o => {
    const n = dados.lancamentos.filter(l => l.ordemId === o.id).length;
    if (!confirm(`Excluir o serviço "${o.carro}"?${n ? `\n\nOs ${n} lançamentos dele continuam no caixa.` : ""}`)) return;
    setDados(d => ({ ...d, ordens: d.ordens.filter(x => x.id !== o.id), lancamentos: d.lancamentos.map(l => (l.ordemId === o.id ? { ...l, ordemId: null } : l)) }));
    history.back(); avisar("Serviço excluído");
  };
  const gerarPdf = async (tipo, o) => {
    try {
      avisar("Gerando PDF…");
      const { gerarOrcamento, gerarRecibo } = await import("./lib/pdf");
      const { blob, nome } = tipo === "orcamento" ? await gerarOrcamento(o, dados.oficina) : await gerarRecibo(o, dados.lancamentos, dados.oficina);
      await compartilharArquivo(nome, blob, tipo === "orcamento" ? "Orçamento" : "Recibo");
    } catch (e) {
      console.error(e); avisar("Não foi possível gerar o PDF", true);
    }
  };
  const backup = async () => {
    try {
      const blob = new Blob([JSON.stringify({ ...dados, ultimoBackup: hoje() })], { type: "application/json" });
      await compartilharArquivo(`backup-estudiojr-${hoje()}.json`, blob, "Cópia de segurança");
      setDados(d => ({ ...d, ultimoBackup: hoje() }));
      avisar("Cópia de segurança pronta");
    } catch (e) {
      console.error(e); avisar("Não foi possível fazer a cópia", true);
    }
  };
  const restaurar = async arquivo => {
    try {
      const novo = normalizar(JSON.parse(await arquivo.text()));
      if (!confirm(`Trocar os dados atuais por esta cópia?\n\n${novo.ordens.length} serviços e ${novo.lancamentos.length} lançamentos.`)) return;
      setDados(novo); fecharFolha(); avisar("Dados restaurados");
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
      novoLanc={ini => abrirFolha("lanc", ini)} editarLanc={editarLanc} receber={receber}
      excluir={() => excluirOrdem(ordem)} pdf={t => gerarPdf(t, ordem)} />;
  } else if (aba === "inicio") {
    tela = <Inicio dados={dados} abrirOrdem={abrirOrdem} irPara={irPara} onAjustes={() => abrirFolha("ajustes")} onBackup={backup} />;
  } else if (aba === "servicos") {
    tela = <Servicos dados={dados} abrirOrdem={abrirOrdem} />;
  } else if (aba === "caixa") {
    tela = <Caixa key={filtroCaixa} dados={dados} filtroInicial={filtroCaixa} abrirOrdem={abrirOrdem} editarLanc={editarLanc} receber={receber} />;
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
      {folha?.tipo === "lanc" && <FolhaLancamento key={folha.inicial?.id || "novo"} inicial={folha.inicial} ordens={dados.ordens} onSalvar={salvarLanc} onExcluir={excluirLanc} onFechar={fecharFolha} />}
      {folha?.tipo === "ordem" && <FolhaOrdem inicial={folha.inicial} onSalvar={salvarOrdem} onFechar={fecharFolha} />}
      {folha?.tipo === "ajustes" && <FolhaAjustes dados={dados} onMudar={p => { setDados(d => ({ ...d, ...p })); avisar("Ajustes salvos"); }} onBackup={backup} onRestaurar={restaurar} onFechar={fecharFolha} />}

      {toast && (
        <div className={"toast" + (toast.erro ? " erro" : "")} role="status">
          {toast.erro ? <TriangleAlert size={18} /> : <CircleCheck size={18} />}{toast.msg}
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
