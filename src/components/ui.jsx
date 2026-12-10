import { useEffect, useState } from "react";
import { X, Camera, Car } from "lucide-react";
import { nomeStatus } from "../lib/store";

export function Folha({ titulo, onFechar, children }) {
  useEffect(() => {
    const esc = e => e.key === "Escape" && onFechar();
    addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onFechar]);
  return (
    <div className="fundo" onClick={onFechar}>
      <div className="folha" role="dialog" aria-modal="true" aria-label={titulo} onClick={e => e.stopPropagation()}>
        <div className="alca" />
        <div className="folha-topo">
          <h3>{titulo}</h3>
          <button className="fechar" onClick={onFechar} aria-label="Fechar"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Campo = ({ rotulo, children }) => (
  <div className="campo"><span className="rot">{rotulo}</span>{children}</div>
);

export function Opcoes({ valor, opcoes, onMudar, multi = false }) {
  const on = o => (multi ? valor.includes(o) : valor === o);
  const clicar = o => {
    if (!multi) return onMudar(o);
    if (valor.includes(o)) { if (valor.length > 1) onMudar(valor.filter(x => x !== o)); }
    else onMudar([...valor, o]);
  };
  return (
    <div className="opcoes">
      {opcoes.map(o => (
        <button type="button" key={o.id ?? o} className={"opcao" + (on(o.id ?? o) ? " on" : "")} onClick={() => clicar(o.id ?? o)}>
          {o.nome ?? o}
        </button>
      ))}
    </div>
  );
}

// Campo de dinheiro que aceita "1.250,50" ou "1250.5"
export const lerValor = s => {
  const t = String(s ?? "").trim();
  if (!t) return 0;
  const n = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  return Math.round((parseFloat(n) || 0) * 100) / 100;
};
export const mostrarValor = v => (v ? String(v).replace(".", ",") : "");

export function CampoValor({ valor, onMudar, autoFocus, cor }) {
  return (
    <div className="valor-grande">
      <span>R$</span>
      <input inputMode="decimal" placeholder="0,00" value={valor} autoFocus={autoFocus}
        style={cor ? { color: cor } : undefined}
        onChange={e => onMudar(e.target.value.replace(/[^\d.,]/g, ""))} />
    </div>
  );
}

const comprimir = (arquivo, max = 1200) => new Promise((ok, erro) => {
  const leitor = new FileReader();
  leitor.onerror = erro;
  leitor.onload = () => {
    const img = new Image();
    img.onerror = erro;
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      ok(c.toDataURL("image/jpeg", 0.72));
    };
    img.src = leitor.result;
  };
  leitor.readAsDataURL(arquivo);
});

export function CampoFoto({ rotulo, valor, onMudar }) {
  const [carregando, setCarregando] = useState(false);
  return (
    <label className="foto-campo">
      {valor ? <img src={valor} alt={rotulo} /> : (
        <span className="vazio"><Camera size={24} />{carregando ? "Carregando…" : rotulo}</span>
      )}
      {valor && <button type="button" className="tirar" aria-label={"Remover " + rotulo} onClick={e => { e.preventDefault(); onMudar(null); }}><X size={16} /></button>}
      <input type="file" accept="image/*" hidden onChange={async e => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        setCarregando(true);
        try { onMudar(await comprimir(f)); } finally { setCarregando(false); }
      }} />
    </label>
  );
}

export const Etiqueta = ({ status }) => <span className={"tag " + status}>{nomeStatus(status)}</span>;

export const FotoOrdem = ({ ordem, size = 26 }) =>
  ordem.depois || ordem.antes ? <img src={ordem.depois || ordem.antes} alt="" loading="lazy" /> : <Car size={size} strokeWidth={1.6} />;

export const Vazio = ({ icone: Icone, titulo, texto }) => (
  <div className="vazio-tela">
    <Icone size={36} strokeWidth={1.5} />
    <b>{titulo}</b>
    {texto}
  </div>
);
