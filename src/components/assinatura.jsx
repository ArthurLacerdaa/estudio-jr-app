import { useEffect, useRef, useState } from "react";
import { Eraser, Check, PenLine, Type, ImageUp } from "lucide-react";
import "@fontsource/great-vibes/400.css";

/*
  Assinatura da oficina, de três jeitos:
  - desenhar com o dedo
  - escrever o nome (vira letra de assinatura)
  - foto de uma assinatura no papel (o fundo branco some)
  O resultado é sempre um PNG transparente, cortado nas bordas (dataURL).
*/
const TINTA = "#1b2b5e";
const MODOS = [
  { id: "desenhar", nome: "Desenhar", Icone: PenLine },
  { id: "escrever", nome: "Escrever", Icone: Type },
  { id: "foto", nome: "Foto", Icone: ImageUp },
];

// corta as bordas vazias e exporta em PNG (no máximo 600px de largura)
function exportar(c) {
  const ctx = c.getContext("2d");
  const { data, width: w, height: h } = ctx.getImageData(0, 0, c.width, c.height);
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 10) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 <= x0) return null;
  const pad = 8, cw = x1 - x0 + pad * 2, ch = y1 - y0 + pad * 2;
  const esc = Math.min(1, 600 / cw);
  const out = document.createElement("canvas");
  out.width = Math.round(cw * esc); out.height = Math.round(ch * esc);
  out.getContext("2d").drawImage(c, x0 - pad, y0 - pad, cw, ch, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}

async function deTexto(texto) {
  await document.fonts.load('96px "Great Vibes"');
  const c = document.createElement("canvas");
  c.width = 1400; c.height = 240;
  const ctx = c.getContext("2d");
  ctx.font = '96px "Great Vibes"'; ctx.fillStyle = TINTA; ctx.textBaseline = "middle";
  ctx.fillText(texto, 30, 125, 1340);
  return exportar(c);
}

async function deFoto(arquivo) {
  const img = new Image();
  img.src = URL.createObjectURL(arquivo);
  await img.decode();
  const esc = Math.min(1, 1200 / img.width);
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  // papel claro vira transparente; o traço escuro fica na cor da tinta
  const d = ctx.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const lum = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    p[i] = 27; p[i + 1] = 43; p[i + 2] = 94; p[i + 3] = Math.max(0, Math.min(255, (175 - lum) * 3));
  }
  ctx.putImageData(d, 0, 0);
  return exportar(c);
}

export function CampoAssinatura({ valor, onMudar }) {
  const [editando, setEditando] = useState(!valor);
  const [modo, setModo] = useState("desenhar");

  if (!editando) {
    return (
      <div className="assinatura-ok">
        {valor ? <img src={valor} alt="Assinatura cadastrada" /> : <span className="suave">Nenhuma assinatura</span>}
        <div className="acoes">
          <button type="button" className="btn" onClick={() => setEditando(true)}><PenLine size={18} />{valor ? "Trocar" : "Cadastrar"}</button>
          {valor && <button type="button" className="btn" onClick={() => onMudar("")}><Eraser size={18} />Apagar</button>}
        </div>
      </div>
    );
  }
  const pronto = url => { if (url) { onMudar(url); setEditando(false); } };
  return (
    <div className="assinatura">
      <div className="tipo modos">
        {MODOS.map(({ id, nome, Icone }) => (
          <button key={id} type="button" className={modo === id ? "on" : ""} onClick={() => setModo(id)}><Icone size={16} />{nome}</button>
        ))}
      </div>
      {modo === "desenhar" && <Desenhar onPronto={pronto} />}
      {modo === "escrever" && <Escrever onPronto={pronto} />}
      {modo === "foto" && <Foto onPronto={pronto} />}
      {valor && <button type="button" className="btn-texto" onClick={() => setEditando(false)}>Cancelar e manter a atual</button>}
    </div>
  );
}

function Desenhar({ onPronto }) {
  const tela = useRef(null);
  const traco = useRef(null);
  const [vazio, setVazio] = useState(true);
  useEffect(() => {
    const c = tela.current, dpr = devicePixelRatio || 1;
    c.width = c.clientWidth * dpr; c.height = c.clientHeight * dpr;
    const ctx = c.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = TINTA; ctx.fillStyle = TINTA;
  }, []);
  const ponto = e => { const r = tela.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const inicio = e => {
    e.preventDefault(); tela.current.setPointerCapture?.(e.pointerId);
    traco.current = ponto(e);
    const ctx = tela.current.getContext("2d"); ctx.beginPath(); ctx.arc(...traco.current, 1.2, 0, Math.PI * 2); ctx.fill();
    setVazio(false);
  };
  const mover = e => {
    if (!traco.current) return;
    const p = ponto(e), ctx = tela.current.getContext("2d");
    ctx.beginPath(); ctx.moveTo(...traco.current); ctx.lineTo(...p); ctx.stroke();
    traco.current = p;
  };
  const fim = () => { traco.current = null; };
  const limpar = () => { const c = tela.current; c.getContext("2d").clearRect(0, 0, c.width, c.height); setVazio(true); };
  return (
    <>
      <div className="quadro">
        <canvas ref={tela} onPointerDown={inicio} onPointerMove={mover} onPointerUp={fim} onPointerCancel={fim} aria-label="Área para assinar" />
        <span className="linha" /><span className="dica">{vazio ? "Assine aqui com o dedo" : ""}</span>
      </div>
      <div className="acoes">
        <button type="button" className="btn" onClick={limpar} disabled={vazio}><Eraser size={18} />Limpar</button>
        <button type="button" className="btn escuro" onClick={() => onPronto(exportar(tela.current))} disabled={vazio}><Check size={18} />Usar esta</button>
      </div>
    </>
  );
}

function Escrever({ onPronto }) {
  const [texto, setTexto] = useState("");
  return (
    <>
      <input className="entrada" value={texto} onChange={e => setTexto(e.target.value)} placeholder="Escreva seu nome" maxLength={40} />
      <div className="quadro previa"><span className="cursiva">{texto || "Seu nome"}</span><span className="linha" /></div>
      <button type="button" className="btn escuro" disabled={!texto.trim()} onClick={async () => onPronto(await deTexto(texto.trim()))}><Check size={18} />Usar esta</button>
    </>
  );
}

function Foto({ onPronto }) {
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  return (
    <>
      <p className="medio" style={{ fontSize: 14, lineHeight: 1.45, marginBottom: 10 }}>
        Assine num papel branco com caneta escura e tire uma foto de perto. O fundo do papel some sozinho.
      </p>
      <label className={"btn escuro" + (ocupado ? " ocupado" : "")} style={{ cursor: "pointer" }}>
        <ImageUp size={18} />{ocupado ? "Preparando…" : "Escolher foto"}
        <input type="file" accept="image/*" hidden onChange={async e => {
          const a = e.target.files?.[0]; e.target.value = "";
          if (!a) return;
          setErro(""); setOcupado(true);
          try {
            const url = await deFoto(a);
            if (url) onPronto(url); else setErro("Não achei a assinatura na foto. Tente com mais luz e caneta escura.");
          } catch { setErro("Não foi possível abrir essa foto."); }
          setOcupado(false);
        }} />
      </label>
      {erro && <p className="vermelho" style={{ fontSize: 14, marginTop: 8 }}>{erro}</p>}
    </>
  );
}
