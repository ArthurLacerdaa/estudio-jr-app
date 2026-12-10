import { useEffect, useRef, useState } from "react";
import { Camera, Car, ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react";
import { ETAPAS, useFoto, capaDe, comprimirFoto, guardarFoto } from "../lib/fotos";
import { empilharVoltar } from "../lib/voltar";

export function Foto({ f, alt = "", ...resto }) {
  const url = useFoto(f);
  return url ? <img src={url} alt={alt} loading="lazy" {...resto} /> : <span className="foto-carregando" />;
}

export function CapaOrdem({ ordem, size = 26 }) {
  const c = capaDe(ordem);
  return c ? <Foto f={c} alt="" /> : <Car size={size} strokeWidth={1.6} />;
}

// Botão que abre a câmera ou a galeria do celular e devolve as fotos já guardadas
export function BotaoAddFotos({ etapa, onAdicionar, children, className = "add-foto", camera = false }) {
  const [ocupado, setOcupado] = useState(false);
  return (
    <label className={className + (ocupado ? " ocupado" : "")}>
      {children || (ocupado ? <span className="girando" /> : <><ImagePlus size={22} /><span>Adicionar</span></>)}
      <input type="file" accept="image/*" multiple={!camera} capture={camera ? "environment" : undefined} hidden disabled={ocupado} onChange={async e => {
        const arquivos = [...(e.target.files || [])];
        e.target.value = "";
        if (!arquivos.length) return;
        setOcupado(true);
        const novas = [];
        let falhas = 0;
        for (const a of arquivos) {
          try { novas.push({ id: await guardarFoto(await comprimirFoto(a)), etapa }); } catch { falhas++; }
        }
        setOcupado(false);
        if (novas.length) onAdicionar(novas);
        if (falhas) alert(falhas === 1 ? "Não foi possível abrir uma das fotos." : `Não foi possível abrir ${falhas} fotos.`);
      }} />
    </label>
  );
}

// No formulário do serviço: uma faixa de fotos para cada etapa
export function CampoFotos({ fotos, onMudar }) {
  return (
    <div className="campo-fotos">
      {ETAPAS.map(e => {
        const daEtapa = fotos.filter(f => f.etapa === e.id);
        return (
          <div key={e.id} className="faixa">
            <span className="rot">{e.nome}{daEtapa.length ? ` · ${daEtapa.length}` : ""}</span>
            <div className="faixa-fotos">
              {daEtapa.map(f => (
                <div key={f.id || f.url} className="mini-foto">
                  <Foto f={f} alt={`Foto ${e.nome.toLowerCase()}`} />
                  <button type="button" className="tirar" aria-label="Remover foto" onClick={() => onMudar(fotos.filter(x => x !== f))}><X size={14} /></button>
                </div>
              ))}
              <BotaoAddFotos etapa={e.id} camera onAdicionar={novas => onMudar([...fotos, ...novas])}><Camera size={22} /><span>Câmera</span></BotaoAddFotos>
              <BotaoAddFotos etapa={e.id} onAdicionar={novas => onMudar([...fotos, ...novas])}><ImagePlus size={22} /><span>Galeria</span></BotaoAddFotos>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Antes e depois sobrepostos: arraste para comparar
export function Comparar({ antes, depois, onAbrir }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="comparar">
      <Foto f={depois} alt="Depois" />
      <div className="comparar-antes" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}><Foto f={antes} alt="Antes" /></div>
      <div className="comparar-linha" style={{ left: pos + "%" }}><span><ChevronLeft size={16} /><ChevronRight size={16} /></span></div>
      <span className="etq esq">ANTES</span><span className="etq dir">DEPOIS</span>
      <input type="range" min="0" max="100" value={pos} onChange={e => setPos(+e.target.value)} aria-label="Comparar antes e depois" />
      {onAbrir && <button className="comparar-abrir" onClick={onAbrir}>Ver fotos</button>}
    </div>
  );
}

// Tela cheia: passa as fotos com o dedo ou com as setas
export function Visualizador({ fotos, inicio = 0, onFechar }) {
  const [i, setI] = useState(inicio);
  const toque = useRef(null);
  const ir = d => setI(x => (x + d + fotos.length) % fotos.length);
  // o "voltar" do Android fecha só a tela cheia (sem sair do serviço)
  const fechar = () => history.back();
  useEffect(() => {
    const desempilhar = empilharVoltar(onFechar);
    const tecla = e => { if (e.key === "Escape") fechar(); if (e.key === "ArrowRight") ir(1); if (e.key === "ArrowLeft") ir(-1); };
    addEventListener("keydown", tecla);
    document.body.style.overflow = "hidden";
    return () => { desempilhar(); removeEventListener("keydown", tecla); document.body.style.overflow = ""; };
  }, []);
  const f = fotos[i];
  if (!f) return null;
  const etapa = ETAPAS.find(e => e.id === f.etapa)?.nome;
  return (
    <div className="visualizador" role="dialog" aria-modal="true" aria-label="Fotos"
      onTouchStart={e => { toque.current = e.touches[0].clientX; }}
      onTouchEnd={e => { const dx = e.changedTouches[0].clientX - (toque.current ?? 0); if (Math.abs(dx) > 50) ir(dx < 0 ? 1 : -1); }}>
      <div className="vis-topo">
        <span>{etapa && <b>{etapa}</b>} {i + 1} de {fotos.length}</span>
        <button onClick={fechar} aria-label="Fechar"><X size={24} /></button>
      </div>
      <div className="vis-foto"><Foto f={f} alt={`Foto ${i + 1}`} key={f.id || f.url} /></div>
      {fotos.length > 1 && <>
        <button className="vis-seta esq" onClick={() => ir(-1)} aria-label="Foto anterior"><ChevronLeft size={28} /></button>
        <button className="vis-seta dir" onClick={() => ir(1)} aria-label="Próxima foto"><ChevronRight size={28} /></button>
      </>}
    </div>
  );
}

export const IconeCamera = () => <Camera size={24} strokeWidth={1.6} />;
