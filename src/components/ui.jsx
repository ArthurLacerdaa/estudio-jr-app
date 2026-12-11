import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { nomeStatus } from "../lib/store";

export function Folha({ titulo, onFechar, children }) {
  const fechar = useRef(onFechar);
  fechar.current = onFechar;
  useEffect(() => {
    const esc = e => e.key === "Escape" && fechar.current();
    addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, []);
  return (
    <div className="fundo">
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
  const extras = multi ? valor.filter(v => !opcoes.some(o => (o.id ?? o) === v)) : [];
  return (
    <div className="opcoes">
      {[...opcoes, ...extras].map(o => (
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
  let n;
  const ult = Math.max(t.lastIndexOf(","), t.lastIndexOf("."));
  if (t.includes(",") && t.includes(".")) n = t.slice(0, ult).replace(/[.,]/g, "") + "." + t.slice(ult + 1); // 1.250,50 ou 1,250.50
  else if ((t.match(/,/g) || []).length > 1) n = t.replace(/,/g, "");     // 1,250,000
  else if (t.includes(",")) n = t.replace(",", ".");                       // 1250,50
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) n = t.replace(/\./g, "");        // 1.250 ou 12.500 (milhar)
  else n = t;                                                                  // 1250 ou 1250.5
  return Math.round((parseFloat(n) || 0) * 100) / 100;
};
export const mostrarValor = v => (v ? (Number.isInteger(+v) ? String(+v) : (+v).toFixed(2)).replace(".", ",") : "");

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

export const Etiqueta = ({ status }) => <span className={"tag " + status}>{nomeStatus(status)}</span>;

export const Vazio = ({ icone: Icone, titulo, texto }) => (
  <div className="vazio-tela">
    <Icone size={36} strokeWidth={1.5} />
    <b>{titulo}</b>
    {texto}
  </div>
);
