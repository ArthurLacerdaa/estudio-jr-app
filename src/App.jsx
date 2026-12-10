import { useState, useEffect, useRef, useCallback } from "react";
import {
  AreaChart, Area, BarChart, Bar,
  PieChart, Pie, Cell,
  XAxis, Tooltip, ResponsiveContainer,
} from "recharts";
import { Share } from '@capacitor/share';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';

/* ══════════════════════════════════════════════════════════════════
   DESIGN SYSTEM — Estudio JR · Pintura & Funilaria
   ──────────────────────────────────────────────────────────────────
   Fidelidade visual extrema às fotos fornecidas (v4.7)
══════════════════════════════════════════════════════════════════ */

const T = {
  bg0: "#000000",   // preto puro
  bg1: "#0C0C0C",   // cards nível 1
  bg2: "#151515",   // cards nível 2 / inputs
  bg3: "#1F1F1F",   // hover states
  line:   "rgba(255,255,255,0.06)",
  lineHi: "rgba(255,255,255,0.12)",
  lineR:  "rgba(255,0,0,0.25)",
  t1: "#FFFFFF",  // branco puro (como na logo)
  t2: "#A0A0A0",  // cinza médio
  t3: "#505050",  // placeholder
  red:   "#FF0000",  // vermelho vibrante racing
  redLo: "#CC0000",
  redBg: "rgba(255,0,0,0.12)",
  redBo: "rgba(255,0,0,0.30)",
  grn:   "#22C55E",  // receita
  grnBg: "rgba(34,197,94,0.08)",
  grnBo: "rgba(34,197,94,0.20)",
  err:   "#FF3B30",  // despesa (mais puxado pro vermelho vibrante)
  errBg: "rgba(255,59,48,0.08)",
  errBo: "rgba(255,59,48,0.20)",
  s10:10, s11:11, s12:12, s13:13, s14:14, s16:16, s18:18, s20:20, s24:24, s32:32,
  sp4:4, sp8:8, sp10:10, sp12:12, sp14:14, sp16:16, sp20:20, sp24:24, sp32:32, sp40:40,
  r8:8, r10:10, r12:12, r16:16, r20:20, r24:24,
};

const SEED = [
  { id:1,  data:"2026-03-10", tipo:"receita", cat:"Pintura",    desc:"teste", valor:20 },
  { id:2,  data:"2026-03-10", tipo:"despesa", cat:"Materiais",  desc:"teste", valor:50 },
];

const SEED_PROJETOS = [
  { id: 101, cliente: "TESTE", status: "EM EXECUÇÃO", desc: "Sem descrição", antes: null, depois: null, fone: "" },
];

const CAT_REC  = ["Lanternagem","Pintura","Polimento","Soldagem","Outros"];
const CAT_DESP = ["Materiais","Colaboradores","Aluguel","Utilidades","Equipamentos","Mão de Obra","Outros"];

const CAT = {
  "Lanternagem": { icon:"🔨", color:"#FF0000" },
  "Pintura":     { icon:"🎨", color:"#FF8000" },
  "Polimento":   { icon:"✨", color:"#FFFF00" },
  "Soldagem":    { icon:"👨‍🏭", color:"#0080FF" },
  "Materiais":   { icon:"🪣", color:"#FF8000" },
  "Colaboradores": { icon:"👥", color:"#0080FF" },
  "Aluguel":     { icon:"🏠", color:"#BF00FF" },
  "Utilidades":  { icon:"⚡", color:"#FFFF00" },
  "Equipamentos":{ icon:"🛠️", color:"#00FF80" },
  "Mão de Obra": { icon:"👷", color:"#00BFFF" },
  "Outros":      { icon:"📦", color:"#808080" },
};

// brl corrigido para não usar \u00a0 que buga a animação
const brl  = v => "R$ " + Number(v).toFixed(2).replace(".",",").replace(/\B(?=(\d{3})+(?!\d))/g,".");
const pct  = v => Number(v).toFixed(1) + "%";
const hoje = () => new Date().toISOString().split("T")[0];
const fmtD = s => new Date(s+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short"});
const fmtM = s => new Date(s+"T12:00:00").toLocaleDateString("pt-BR",{month:"short"});

function AnimNum({ value, duration=800, size=T.s32, weight=900, color=T.t1, style={}, formatter=brl }) {
  const [display, setDisplay] = useState(0);
  const prevValue = useRef(0);

  useEffect(() => {
    let start = null;
    const initial = prevValue.current;
    const end = Number(value);
    const step = (ts) => {
      if (!start) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      const current = initial + progress * (end - initial);
      setDisplay(current);
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        prevValue.current = end;
      }
    };
    requestAnimationFrame(step);
  }, [value]);

  return <Txt size={size} weight={weight} color={color} style={{ fontFamily:"'Barlow Condensed',sans-serif", letterSpacing:"-1.5px", ...style }}>{formatter(display)}</Txt>;
}

/* ═══════════════════════════════════════════════════════════════
   PRIMITIVOS
═══════════════════════════════════════════════════════════════ */
function Txt({ size=T.s14, weight=400, color=T.t1, style={}, children }) {
  return <span style={{ fontSize:size, fontWeight:weight, color, lineHeight:1.4, ...style }}>{children}</span>;
}

function Gap({ h=0, w=0 }) { return <div style={{ minHeight:h||undefined, minWidth:w||undefined, flexShrink:0 }}/>; }

function Card({ children, style={}, pad=T.sp16 }) {
  return <div style={{ background:T.bg1, border:`1px solid ${T.line}`, borderLeft:`4px solid ${T.red}`, borderRadius:T.r16, padding:pad, ...style }}>{children}</div>;
}

function SecLabel({ label, right }) {
  return (
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:T.sp12 }}>
      <div style={{ display:"flex", alignItems:"center", gap:T.sp8 }}>
        <div style={{ width:3, height:14, background:T.red, borderRadius:99 }}/>
        <Txt size={T.s10} weight={800} color={T.t2} style={{ letterSpacing:1.5, textTransform:"uppercase" }}>{label}</Txt>
      </div>
      {right}
    </div>
  );
}

function ProgressBar({ pct, color, height=6 }) {
  return (
    <div style={{ height, background:T.bg2, borderRadius:99, overflow:"hidden" }}>
      <div style={{ height:"100%", width:`${Math.min(100,pct)}%`, background:color, borderRadius:99, transition:"width .6s ease" }}/>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   COMPONENTES VISUAIS EXCLUSIVOS (LOGO-BASED)
═══════════════════════════════════════════════════════════════ */
function ShieldHeader({ title, subtitle, onMenu }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:T.sp12, paddingTop:T.sp12, paddingBottom:T.sp20 }}>
      <button onClick={onMenu} style={{ background:T.bg2, border:`1px solid ${T.lineHi}`, width:44, height:44, borderRadius:T.r12, display:"flex", alignItems:"center", justifyContent:"center", boxShadow:`0 4px 12px rgba(0,0,0,0.5)` }}>
        <svg width="22" height="22" fill="none" stroke={T.t1} strokeWidth="2.5" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      </button>
      <div style={{ flex:1, display:"flex", alignItems:"center", gap:T.sp12 }}>
        <div style={{ width:3, height:32, background:T.red, borderRadius:2 }} />
        <div style={{ display:"flex", flexDirection:"column" }}>
          <Txt size={T.s20} weight={900} style={{ fontFamily:"'Barlow Condensed',sans-serif", display:"block", lineHeight:1, letterSpacing:"-0.5px" }}>{title.toUpperCase()}</Txt>
          {subtitle && <Txt size={10} weight={700} color={T.red} style={{ letterSpacing:1.2 }}>{subtitle.toUpperCase()}</Txt>}
        </div>
      </div>
      <div style={{ width:60, height:40, display:"flex", alignItems:"center", justifyContent:"flex-end" }}>
        <img src="/logo.png" alt="Logo" style={{ maxWidth:"100%", maxHeight:"100%", objectFit:"contain" }} onError={(e) => e.target.style.display='none'} />
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SIDEBAR (MENU DE SEGURANÇA)
═══════════════════════════════════════════════════════════════ */
function Sidebar({ open, onClose, onBackup, onRestore, meta, setMeta }) {
  return (
    <div style={{ position:"absolute", inset:0, zIndex:1500, background:"rgba(0,0,0,.6)", opacity: open ? 1 : 0, pointerEvents: open ? "all" : "none", transition:"opacity .3s", display:"flex" }} onClick={onClose}>
      <div style={{ width:320, height:"100%", background:T.bg0, borderRight:`1px solid ${T.lineHi}`, padding:T.sp24, transform: open ? "translateX(0)" : "translateX(-100%)", transition:"transform .3s cubic-bezier(.4,0,.2,1)" }} onClick={e=>e.stopPropagation()}>
        <div style={{ display:"flex", alignItems:"center", gap:T.sp16, marginBottom:T.sp40 }}>
          <div style={{ width:48, height:48, borderRadius:T.r12, background:T.redBg, border:`1px solid ${T.redBo}`, display:"flex", alignItems:"center", justifyContent:"center" }}>
            <span style={{ fontSize:24, color:T.red }}>🛠️</span>
          </div>
          <Txt size={T.s20} weight={900} style={{ fontFamily:"'Barlow Condensed',sans-serif" }}>ESTUDIO JR</Txt>
        </div>

        <Txt size={10} weight={800} color={T.t3} style={{ display:"block", marginBottom:T.sp12, letterSpacing:1.5 }}>META MENSAL ATUAL</Txt>
        <div style={{ background:T.bg2, borderRadius:T.r16, padding:T.sp12, border:`1px solid ${T.lineHi}`, marginBottom:T.sp32, display:"flex", alignItems:"center", gap:T.sp12 }}>
          <Txt size={T.s16} weight={900} color={T.red}>R$</Txt>
          <input 
            type="number" 
            value={meta} 
            onChange={e => setMeta(Number(e.target.value))}
            style={{ background:"none", border:"none", color:T.t1, fontSize:T.s20, fontWeight:900, outline:"none", width:"100%", fontFamily:"'Barlow Condensed',sans-serif" }}
          />
        </div>

        <Txt size={T.s10} weight={800} color={T.t3} style={{ display:"block", marginBottom:T.sp20, letterSpacing:1.5 }}>MENU DE SEGURANÇA</Txt>

        <div style={{ display:"flex", flexDirection:"column", gap:T.sp16 }}>
          <button onClick={onBackup} style={{ display:"flex", alignItems:"center", gap:T.sp16, padding:T.sp16, background:T.bg2, border:`1px solid ${T.lineHi}`, borderRadius:T.r16, color:T.t1, cursor:"pointer", textAlign:"left", fontFamily:"inherit" }}>
            <span style={{ fontSize:24 }}>💾</span>
            <div>
              <Txt size={T.s16} weight={800} style={{ display:"block" }}>Fazer Backup</Txt>
              <Txt size={T.s12} color={T.t3}>Salvar todos os dados</Txt>
            </div>
          </button>

          <label style={{ display:"flex", alignItems:"center", gap:T.sp16, padding:T.sp16, background:T.bg2, border:`1px solid ${T.lineHi}`, borderRadius:T.r16, color:T.t1, cursor:"pointer", textAlign:"left" }}>
            <span style={{ fontSize:24 }}>📥</span>
            <div>
              <Txt size={T.s16} weight={800} style={{ display:"block" }}>Restaurar Dados</Txt>
              <Txt size={T.s12} color={T.t3}>Carregar arquivo .json</Txt>
            </div>
            <input type="file" accept=".json" onChange={onRestore} style={{ display:"none" }} />
          </label>
        </div>

        <div style={{ position:"absolute", bottom:T.sp32, left:0, right:0, textAlign:"center" }}>
          <Txt size={T.s12} color={T.t3}>Versão 1.2.0 Professional</Txt>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MODAL LANÇAMENTO
═══════════════════════════════════════════════════════════════ */
function ModalLancamento({ editData, projetos, onSave, onClose }) {
  const [form, setForm] = useState(() => {
    const def = { data: hoje(), dataEntrega: hoje(), tipo: "receita", cats: ["Lanternagem"], desc: "", valor: "", projetoId: null, parcelado: false, status: "recebido" };
    // Migração: se editData tem 'cat' (antigo), converte para 'cats' (novo)
    if (editData && editData.cat && !editData.cats) {
      editData.cats = [editData.cat];
    }
    return (editData && Object.keys(editData).length > 0) ? { ...def, ...editData } : def;
  });
  const disponiveis = form.tipo === "receita" ? CAT_REC : CAT_DESP;

  const set = (k, v) => setForm(f => ({ ...f, [k]: v, ...(k === "tipo" ? { cats: [v === "receita" ? "Lanternagem" : "Materiais"] } : {}) }));

  const toggleCat = (c) => {
    setForm(f => {
      if (f.tipo === "despesa") {
        return { ...f, cats: [c] };
      }
      const jaTem = f.cats.includes(c);
      if (jaTem && f.cats.length > 1) return { ...f, cats: f.cats.filter(x => x !== c) };
      if (!jaTem) return { ...f, cats: [...f.cats, c] };
      return f;
    });
  };

  const handleSave = () => {
    if (form.parcelado && form.tipo === "receita") {
      const valorTotal = +form.valor;
      const valorParcela = valorTotal / 2;

      const p1 = { ...form, desc: `${form.desc} (Sinal 50%)`, valor: valorParcela, parcelado: false, status: "recebido" };
      const p2 = { ...form, desc: `${form.desc} (Saldo 50%)`, valor: valorParcela, data: form.dataEntrega, parcelado: false, status: "pendente" };
      onSave(p1, p2);
    } else {
      onSave(form);
    }
  };

  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 1600, background: "rgba(0,0,0,.8)", backdropFilter: "blur(12px)", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <div style={{ background: T.bg0, borderRadius: `${T.r24}px ${T.r24}px 0 0`, borderTop: `2px solid ${T.red}`, padding: `${T.sp16}px ${T.sp16}px ${T.sp40}px`, maxHeight: "94%", overflowY: "auto", animation: "slideUp .3s ease" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: T.sp24 }}>
          <div>
            <Txt size={T.s10} weight={800} color={T.red} style={{ display: "block", letterSpacing: 1.5 }}>ESTUDIO JR</Txt>
            <Txt size={T.s20} weight={900} style={{ fontFamily: "'Barlow Condensed',sans-serif" }}>{editData?.id ? "EDITAR LANÇAMENTO" : "NOVO LANÇAMENTO"}</Txt>
          </div>
          <button onClick={onClose} style={{ background: T.bg2, border: "none", width: 40, height: 40, borderRadius: 99, color: T.t2, fontSize: 20 }}>✕</button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: T.sp12, marginBottom: T.sp24 }}>
          {[["receita", "💰 Receita", T.grn], ["despesa", "📤 Despesa", T.err]].map(([v, l, c]) => (
            <button key={v} onClick={() => set("tipo", v)} style={{ padding: T.sp16, borderRadius: T.r12, border: `1px solid ${form.tipo === v ? c : T.lineHi}`, background: form.tipo === v ? `${c}15` : T.bg1, color: form.tipo === v ? c : T.t3, fontWeight: 800, fontSize: T.s14, cursor: "pointer", transition: ".2s" }}>{l}</button>
          ))}
        </div>

        <div style={{ marginBottom: T.sp24 }}>
          <Txt size={T.s10} weight={800} color={T.t2} style={{ display: "block", marginBottom: T.sp8, letterSpacing: 1 }}>VALOR TOTAL</Txt>
          <div style={{ background: T.bg2, border: `1px solid ${form.tipo === "receita" ? T.grnBo : T.errBo}`, borderRadius: T.r16, padding: T.sp16, display: "flex", alignItems: "center", gap: T.sp12 }}>
            <Txt size={T.s24} weight={900} color={T.t3} style={{ fontFamily: "'Barlow Condensed',sans-serif" }}>R$</Txt>
            <input type="number" inputMode="decimal" placeholder="0,00" value={form.valor} onChange={e => set("valor", e.target.value)} style={{ background: "none", border: "none", width: "100%", color: form.tipo === "receita" ? T.grn : T.err, fontSize: 32, fontWeight: 900, outline: "none", fontFamily: "'Barlow Condensed',sans-serif" }} />
          </div>
          {form.parcelado && form.valor > 0 && (
            <div style={{ marginTop: T.sp8, padding: T.sp8, background: T.grnBg, borderRadius: T.r8, border: `1px dashed ${T.grnBo}` }}>
              <Txt size={T.s12} weight={700} color={T.grn}>Sinal: {brl(form.valor / 2)} (Hoje) + Saldo: {brl(form.valor / 2)} (Entrega)</Txt>
            </div>
          )}
        </div>

        {form.tipo === "receita" && !editData?.id && (
          <div style={{ marginBottom: T.sp24 }}>
            <button
              onClick={() => set("parcelado", !form.parcelado)}
              style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: T.sp16, background: form.parcelado ? T.redBg : T.bg2, border: `1px solid ${form.parcelado ? T.red : T.lineHi}`, borderRadius: T.r16, cursor: "pointer" }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: T.sp12 }}>
                <span style={{ fontSize: 20 }}>🗓️</span>
                <div style={{ textAlign: "left" }}>
                  <Txt size={T.s14} weight={800} color={form.parcelado ? T.red : T.t1}>Regra 50% Entrada / 50% Entrega</Txt>
                  <Txt size={T.s11} color={T.t3} style={{ display: "block" }}>Sinal cai hoje. Saldo cai na entrega.</Txt>
                </div>
              </div>
              <div style={{ width: 24, height: 24, borderRadius: 99, border: `2px solid ${form.parcelado ? T.red : T.t3}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {form.parcelado && <div style={{ width: 12, height: 12, borderRadius: 99, background: T.red }} />}
              </div>
            </button>
          </div>
        )}

        <div style={{ marginBottom: T.sp24 }}>
          <Txt size={T.s10} weight={800} color={T.t2} style={{ display: "block", marginBottom: T.sp12, letterSpacing: 1 }}>{form.tipo === "receita" ? "CATEGORIAS (PODE SELECIONAR VÁRIAS)" : "CATEGORIA DA DESPESA"}</Txt>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: T.sp12 }}>
            {disponiveis.map(c => {
              const m = CAT[c] || CAT["Outros"];
              const sel = form.cats.includes(c);
              return (
                <button 
                  key={c} 
                  onClick={() => toggleCat(c)} 
                  style={{ 
                    display: "flex", 
                    alignItems: "center", 
                    gap: T.sp12, 
                    padding: T.sp14, 
                    borderRadius: T.r12, 
                    border: `1px solid ${sel ? m.color : T.lineHi}`, 
                    background: sel ? `${m.color}15` : T.bg2, 
                    cursor: "pointer", 
                    transition: ".2s",
                    position: "relative",
                    overflow: "hidden"
                  }}
                >
                  {sel && (
                    <div style={{ 
                      position: "absolute", 
                      top: 0, 
                      right: 0, 
                      width: 24, 
                      height: 24, 
                      background: m.color, 
                      borderRadius: "0 0 0 12px", 
                      display: "flex", 
                      alignItems: "center", 
                      justifyContent: "center",
                      boxShadow: "0 2px 4px rgba(0,0,0,0.3)"
                    }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                  )}
                  <span style={{ fontSize: 18, filter: sel ? "none" : "grayscale(100%)", opacity: sel ? 1 : 0.6 }}>{m.icon}</span>
                  <Txt size={T.s14} weight={sel ? 800 : 600} color={sel ? T.t1 : T.t3}>{c}</Txt>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ marginBottom: T.sp24 }}>
          <Txt size={T.s10} weight={800} color={T.t2} style={{ display: "block", marginBottom: T.sp8, letterSpacing: 1 }}>DESCRIÇÃO DO SERVIÇO</Txt>
          <input placeholder="Ex.: Funilaria completa — Civic 2022" value={form.desc} onChange={e => set("desc", e.target.value)} style={{ width: "100%", padding: T.sp16, background: T.bg2, border: `1px solid ${T.lineHi}`, borderRadius: T.r12, color: T.t1, fontSize: T.s16, outline: "none", boxSizing: "border-box" }} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: form.parcelado ? "1fr 1fr" : "1fr", gap: T.sp12, marginBottom: T.sp24 }}>
          <div>
            <Txt size={T.s10} weight={800} color={T.t2} style={{ display: "block", marginBottom: T.sp8, letterSpacing: 1 }}>{form.parcelado ? "DATA DO SINAL" : "DATA"}</Txt>
            <input type="date" value={form.data} onChange={e => set("data", e.target.value)} style={{ width: "100%", padding: T.sp16, background: T.bg2, border: `1px solid ${T.lineHi}`, borderRadius: T.r12, color: T.t1, fontSize: T.s16, outline: "none", boxSizing: "border-box" }} />
          </div>
          {form.parcelado && (
            <div>
              <Txt size={T.s10} weight={800} color={T.red} style={{ display: "block", marginBottom: T.sp8, letterSpacing: 1 }}>DATA DE ENTREGA</Txt>
              <input type="date" value={form.dataEntrega} onChange={e => set("dataEntrega", e.target.value)} style={{ width: "100%", padding: T.sp16, background: T.bg2, border: `1px solid ${T.redBo}`, borderRadius: T.r12, color: T.t1, fontSize: T.s16, outline: "none", boxSizing: "border-box" }} />
            </div>
          )}
        </div>

        {form.tipo === "receita" && !form.parcelado && (
          <div style={{ marginBottom: T.sp24 }}>
            <Txt size={T.s10} weight={800} color={T.t2} style={{ display: "block", marginBottom: T.sp8, letterSpacing: 1 }}>STATUS DO PAGAMENTO</Txt>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: T.sp12 }}>
              {[["recebido", "✅ Recebido"], ["pendente", "⏳ Pendente"]].map(([v, l]) => (
                <button key={v} onClick={() => set("status", v)} style={{ padding: T.sp12, borderRadius: T.r12, border: `1px solid ${form.status === v ? T.red : T.lineHi}`, background: form.status === v ? T.redBg : T.bg2, color: form.status === v ? T.red : T.t3, fontWeight: 800, fontSize: T.s12 }}>{l}</button>
              ))}
            </div>
          </div>
        )}

        <div style={{ marginBottom: T.sp32 }}>
          <Txt size={T.s10} weight={800} color={T.t2} style={{ display: "block", marginBottom: T.sp8, letterSpacing: 1 }}>VINCULAR A PROJETO DA GALERIA (OPCIONAL)</Txt>
          <select value={form.projetoId || ""} onChange={e => set("projetoId", e.target.value ? +e.target.value : null)} style={{ width: "100%", padding: T.sp16, background: T.bg2, border: `1px solid ${T.lineHi}`, borderRadius: T.r12, color: T.t1, fontSize: T.s16, outline: "none", appearance: "none" }}>
            <option value="">Nenhum projeto selecionado</option>
            {projetos.map(p => <option key={p.id} value={p.id}>{p.cliente}</option>)}
          </select>
        </div>

        <button onClick={handleSave} style={{ width: "100%", padding: T.sp16, borderRadius: T.r16, border: "none", background: T.red, color: "#fff", fontSize: T.s16, fontWeight: 900, cursor: "pointer", boxShadow: `0 8px 24px ${T.redBg}` }}>{form.parcelado ? "CRIAR 2 LANÇAMENTOS" : "SALVAR LANÇAMENTO"}</button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MODAL PROJETO (NOVO/EDITAR)
═══════════════════════════════════════════════════════════════ */
function ModalProjeto({ editData, onSave, onClose }) {
  const [form, setForm] = useState(() => {
    const def = { cliente: "", status: "PENDENTE", desc: "", fone: "", antes: null, depois: null };
    // Garante que o editData seja mesclado corretamente com o padrão
    if (editData && typeof editData === 'object') {
      return { ...def, ...editData };
    }
    return def;
  });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const compressImage = (base64Str, maxWidth = 1200, maxHeight = 1200) => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height *= maxWidth / width;
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width *= maxHeight / height;
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.7)); // JPEG com 70% de qualidade
      };
    });
  };

  const handleFoto = (campo, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      if (ev.target?.result) {
        // Removemos o limite de 2MB e aplicamos a compressão
        const optimized = await compressImage(ev.target.result);
        set(campo, optimized);
      }
    };
    reader.onerror = () => {
      console.error("Erro ao ler arquivo de imagem");
    };
    reader.readAsDataURL(file);
  };

  const handleSalvar = () => {
    if (!form.cliente.trim()) {
      alert("Por favor, informe o nome do veículo/projeto.");
      return;
    }
    onSave(form);
  };

  return (
    <div style={{ position:"absolute", inset:0, zIndex:1600, background:"rgba(0,0,0,.8)", backdropFilter:"blur(12px)", display:"flex", flexDirection:"column", justifyContent:"flex-end" }}>
      <div style={{ background:T.bg0, borderRadius:`${T.r24}px ${T.r24}px 0 0`, borderTop:`2px solid ${T.red}`, padding:`${T.sp16}px ${T.sp16}px ${T.sp40}px`, maxHeight:"94%", overflowY:"auto", animation:"slideUp .3s ease" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:T.sp24 }}>
          <div>
            <Txt size={T.s10} weight={800} color={T.red} style={{ display:"block", letterSpacing:1.5 }}>GALERIA</Txt>
            <Txt size={T.s20} weight={900} style={{ fontFamily:"'Barlow Condensed',sans-serif" }}>{editData ? "EDITAR PROJETO" : "NOVO PROJETO"}</Txt>
          </div>
          <button onClick={onClose} style={{ background:T.bg2, border:"none", width:40, height:40, borderRadius:99, color:T.t2, fontSize:20 }}>✕</button>
        </div>

        <div style={{ marginBottom:T.sp24 }}>
          <Txt size={T.s10} weight={800} color={T.t2} style={{ display:"block", marginBottom:T.sp12, letterSpacing:1 }}>STATUS DO TRABALHO</Txt>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:T.sp8 }}>
            {["PENDENTE","EM EXECUÇÃO","FINALIZADO"].map(s => (
              <button key={s} onClick={()=>set("status",s)} style={{ padding:T.sp12, borderRadius:T.r10, border:`1px solid ${form.status===s ? (s==="EM EXECUÇÃO"?"#FACC15":s==="FINALIZADO"?T.grn:T.t3) : T.lineHi}`, background:form.status===s ? (s==="EM EXECUÇÃO"?"rgba(250,204,21,0.1)":s==="FINALIZADO"?T.grnBg:T.bg2) : T.bg1, color:form.status===s ? (s==="EM EXECUÇÃO"?"#FACC15":s==="FINALIZADO"?T.grn:T.t1) : T.t3, fontSize:T.s10, fontWeight:900, cursor:"pointer" }}>{s}</button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom:T.sp24 }}>
          <Txt size={T.s10} weight={800} color={T.t2} style={{ display:"block", marginBottom:T.sp8, letterSpacing:1 }}>NOME DO VEÍCULO / PROJETO</Txt>
          <input placeholder="Ex.: Civic 2022 - Funilaria" value={form.cliente} onChange={e=>set("cliente",e.target.value)} style={{ width:"100%", padding:T.sp16, background:T.bg2, border:`1px solid ${T.lineHi}`, borderRadius:T.r12, color:T.t1, fontSize:T.s16, outline:"none", boxSizing:"border-box" }} />
        </div>

        <div style={{ marginBottom:T.sp24 }}>
          <Txt size={T.s10} weight={800} color={T.t2} style={{ display:"block", marginBottom:T.sp8, letterSpacing:1 }}>DESCRIÇÃO CURTA (OPCIONAL)</Txt>
          <input placeholder="Ex.: Reparo no capô e porta lateral" value={form.desc} onChange={e=>set("desc",e.target.value)} style={{ width:"100%", padding:T.sp16, background:T.bg2, border:`1px solid ${T.lineHi}`, borderRadius:T.r12, color:T.t1, fontSize:T.s16, outline:"none", boxSizing:"border-box" }} />
        </div>

        <div style={{ marginBottom:T.sp32 }}>
          <Txt size={T.s10} weight={800} color={T.t2} style={{ display:"block", marginBottom:T.sp12, letterSpacing:1 }}>CAPA DO PROJETO (ANTES E DEPOIS)</Txt>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:T.sp12 }}>
            <label style={{ height:140, background:T.bg2, borderRadius:T.r16, border:`1px solid ${T.lineHi}`, overflow:"hidden", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer" }}>
              {form.antes ? <img src={form.antes} style={{ width:"100%", height:"100%", objectFit:"cover" }} /> : <Txt size={T.s10} weight={800} color={T.t3}>FOTO ANTES</Txt>}
              <input type="file" accept="image/*" onChange={e=>handleFoto("antes",e)} style={{ display:"none" }} />
            </label>
            <label style={{ height:140, background:T.bg2, borderRadius:T.r16, border:`1px solid ${T.lineHi}`, overflow:"hidden", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer" }}>
              {form.depois ? <img src={form.depois} style={{ width:"100%", height:"100%", objectFit:"cover" }} /> : <Txt size={T.s10} weight={800} color={T.t3}>FOTO DEPOIS</Txt>}
              <input type="file" accept="image/*" onChange={e=>handleFoto("depois",e)} style={{ display:"none" }} />
            </label>
          </div>
        </div>

        <button onClick={handleSalvar} style={{ width: "100%", padding: T.sp16, borderRadius: T.r16, border: "none", background: T.red, color: "#fff", fontSize: T.s16, fontWeight: 900, cursor: "pointer", boxShadow: `0 8px 24px ${T.redBg}` }}>SALVAR PROJETO</button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   COMPONENTES DE TELA
═══════════════════════════════════════════════════════════════ */
function TransacaoRow({ t, onEdit, onDelete, onCheck, compact = false }) {
  const [open, setOpen] = useState(false);
  // Compatibilidade com transações antigas (que têm 'cat' em vez de 'cats')
  const listaCats = t.cats || [t.cat || "Outros"];
  const mPrincipal = CAT[listaCats[0]] || CAT["Outros"];
  
  const rec = t.tipo === "receita";
  const pendente = t.status === "pendente";
  
  // Lógica de atraso: data anterior a hoje e status pendente
  const isAtrasado = pendente && new Date(t.data + "T23:59:59") < new Date();

  return (
    <div style={{ background: T.bg1, border: `1px solid ${isAtrasado ? T.red : (pendente ? T.redBo : T.line)}`, borderLeft: isAtrasado ? `4px solid ${T.red}` : (pendente ? `4px dashed ${T.red}` : `4px solid ${rec ? T.grn : T.err}`), borderRadius: T.r20, overflow: "hidden", marginBottom: T.sp8, opacity: (pendente && !isAtrasado) ? 0.8 : 1, position: "relative" }}>
      <div style={{ display: "flex", alignItems: "center", gap: T.sp16, padding: T.sp14, cursor: "pointer" }} onClick={() => !compact && setOpen(!open)}>
        <div style={{ width: 44, height: 44, borderRadius: T.r12, background: isAtrasado ? T.redBg : (pendente ? T.bg2 : mPrincipal.color + "15"), border: `1px solid ${isAtrasado ? T.red : (pendente ? T.lineHi : mPrincipal.color + "25")}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
          {isAtrasado ? "⚠️" : (pendente ? "⏳" : mPrincipal.icon)}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Txt size={T.s16} weight={700} style={{ display: "block" }}>{t.desc}</Txt>
            {isAtrasado ? (
              <div style={{ background: T.red, padding: "1px 6px", borderRadius: 4 }}><Txt size={8} weight={900}>ATRASADO</Txt></div>
            ) : pendente && (
              <div style={{ background: T.bg3, padding: "1px 6px", borderRadius: 4 }}><Txt size={8} weight={900}>PENDENTE</Txt></div>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
            <Txt size={T.s12} color={isAtrasado ? T.red : T.t2}>{fmtD(t.data)}</Txt>
            <span style={{ width: 3, height: 3, borderRadius: 99, background: T.t3 }} />
            {listaCats.map(c => {
              const info = CAT[c] || CAT["Outros"];
              return (
                <Txt key={c} size={T.s9} weight={800} color={pendente ? T.t3 : info.color} style={{ background: pendente ? T.bg2 : info.color + "15", padding: "2px 6px", borderRadius: T.r4, border: `1px solid ${pendente ? T.lineHi : info.color + "20"}` }}>{c.toUpperCase()}</Txt>
              );
            })}
          </div>
        </div>
        <div style={{ textAlign: "right", display: "flex", alignItems: "center", gap: T.sp12 }}>
          <div>
            <AnimNum value={t.valor} size={T.s16} weight={800} color={isAtrasado ? T.red : (pendente ? T.t2 : (rec ? T.grn : T.err))} style={{ display: "block" }} />
            {!compact && <Txt size={T.s10} color={T.t3} style={{ display: "block" }}>▼ ações</Txt>}
          </div>
          {pendente && (
            <button 
              onClick={(e) => { e.stopPropagation(); onCheck(t); }} 
              style={{ width: 32, height: 32, borderRadius: 99, background: isAtrasado ? T.red : T.bg2, border: `1px solid ${isAtrasado ? T.red : T.lineHi}`, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", transition: "0.2s" }}
            >
              ✓
            </button>
          )}
        </div>
      </div>
      {open && (
        <div style={{ padding:`0 ${T.sp16}px ${T.sp16}px`, display:"flex", gap:T.sp8 }}>
          <button onClick={()=>onEdit(t)} style={{ flex:1, padding:T.sp10, borderRadius:T.r8, border:`1px solid ${T.lineHi}`, background:T.bg2, color:T.t2, fontSize:T.s12, fontWeight:700 }}>✏️ Editar</button>
          <button onClick={()=>onDelete(t)} style={{ flex:1, padding:T.sp10, borderRadius:T.r8, border:`1px solid ${T.errBo}`, background:T.errBg, color:T.err, fontSize:T.s12, fontWeight:700 }}>🗑️ Excluir</button>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   APP PRINCIPAL
═══════════════════════════════════════════════════════════════ */
export default function EstudioJR() {
  const [transacoes, setTransacoes] = useState(() => JSON.parse(localStorage.getItem("jr_trans_v4") || JSON.stringify(SEED)));
  const [projetos, setProjetos] = useState(() => JSON.parse(localStorage.getItem("jr_projs_v4") || JSON.stringify(SEED_PROJETOS)));
  const [meta, setMeta] = useState(() => +localStorage.getItem("jr_meta_v4") || 15000);

  const [aba, setAba] = useState("inicio");
  const [sidebar, setSidebar] = useState(false);
  const [modalLanc, setModalLanc] = useState(null); // {editData} ou null
  const [modalProj, setModalProj] = useState(null); // {editData} ou null
  const [toast, setToast] = useState(null);
  const [saldoVis, setSaldoVis] = useState(true);
  const [filtroExt, setFiltroExt] = useState("todos");
  const [filtroData, setFiltroData] = useState("mes"); // "mes" ou "tudo"
  const [busca, setBusca] = useState(""); // para Extrato e Galeria
  const [mensagensIA, setMensagensIA] = useState([
    { role: "bot", text: "Olá! Sou o Assistente do Estudio JR. Como posso ajudar você hoje? Posso responder sobre seus lucros, serviços pendentes ou buscar veículos específicos." }
  ]);
  const [perguntaIA, setPerguntaIA] = useState("");
  const chatEndRef = useRef(null);

  const handleCheck = (t) => {
    setTransacoes(ts => ts.map(x => x.id === t.id ? { ...x, status: "recebido" } : x));
    toast$("Pagamento confirmado!");
  };

  const processarIA = () => {
    if (!perguntaIA.trim()) return;
    const p = perguntaIA.toLowerCase();
    const novas = [...mensagensIA, { role: "user", text: perguntaIA }];
    setMensagensIA(novas);
    setPerguntaIA("");

    setTimeout(() => {
      let resp = "";
      
      const ultimaRespBot = mensagensIA.filter(m => m.role === "bot").slice(-1)[0]?.text || "";
      const contextoPendente = ultimaRespBot.includes("receber") || ultimaRespBot.includes("pendente");

      const hojeDt = new Date();
      const mesAtual = hojeDt.getMonth();
      const anoAtual = hojeDt.getFullYear();

      // Funções auxiliares para IA
      const getTransMes = (mes, ano) => transacoes.filter(t => {
        const dt = new Date(t.data + "T12:00:00");
        return dt.getMonth() === mes && dt.getFullYear() === ano;
      });

      const getDetalheProjetos = (listaTrans) => {
        const nomes = listaTrans.map(t => {
          const proj = projetos.find(proj => proj.id === t.projetoId);
          return proj ? proj.cliente : null;
        }).filter(n => n !== null);
        
        const unicos = [...new Set(nomes)];
        const temAvulso = listaTrans.some(t => !t.projetoId);
        
        let txt = "";
        if (unicos.length > 0) txt += ` provenientes dos projetos: ${unicos.join(", ")}.`;
        if (temAvulso) txt += unicos.length > 0 ? " Além de valores não vinculados a projetos." : " provenientes de lançamentos avulsos (sem projeto).";
        return txt || ".";
      };

      // 1. Identificação de Intenção (Prioridade para termos de tempo)
      const querEsteMes = p.includes("este mês") || p.includes("esse mês") || p.includes("neste mês");
      const querProxMes = p.includes("mês que vem") || p.includes("proximo mes") || p.includes("próximo mês");
      const querReceber = p.includes("receber") || p.includes("pendente") || p.includes("falta") || p.includes("atrasado");
      const querLucro = p.includes("lucro") || p.includes("ganhei") || p.includes("faturamento") || (p.includes("saldo") && !querReceber);
      const querDespesa = p.includes("despesa") || p.includes("gastei") || p.includes("custo") || p.includes("saída") || p.includes("pagamento") || p.includes("paguei");
      const querProjetos = p.includes("projeto") || p.includes("carro") || p.includes("veiculo") || p.includes("galeria");

      // 2. Lógica para buscar gastos por nome ou termo na descrição
      // Normalização: removemos termos de comando e artigos comuns para focar no nome/termo
      const stopWords = ["quanto", "gastei", "com", "o", "a", "os", "as", "paguei", "para", "de", "do", "da", "meu", "gasto", "pagamento", "pelo", "pela", "no", "na"];
      const tokens = p.split(/\s+/).filter(t => t.length > 1 && !stopWords.includes(t));
      
      // Tentativa de extração via Regex (padrões comuns)
      const matchCom = p.match(/(?:com|paguei|para|gastei com|pagamento do|pagamento da|sobre|pro|pra)\s+([a-zà-ú0-9]+)/i);
      const termoPrincipal = matchCom ? matchCom[1].toLowerCase() : (tokens.length > 0 ? tokens[tokens.length - 1] : "");

      if (querEsteMes && querReceber) {
        const transMes = getTransMes(mesAtual, anoAtual);
        const penMes = transMes.filter(t => t.tipo === "receita" && t.status === "pendente");
        const total = penMes.reduce((s,t) => s + t.valor, 0);
        resp = `Você ainda tem ${brl(total)} para receber até o final deste mês${getDetalheProjetos(penMes)}`;
      } else if (querEsteMes) {
        const transMes = getTransMes(mesAtual, anoAtual);
        const recMes = transMes.filter(t => t.tipo === "receita" && t.status === "recebido").reduce((s,t) => s + t.valor, 0);
        resp = `Neste mês, você já recebeu um total de ${brl(recMes)} em caixa.`;
      } else if (querProxMes && querReceber) {
        const proxMes = (mesAtual + 1) % 12;
        const proxAno = mesAtual === 11 ? anoAtual + 1 : anoAtual;
        const transProx = getTransMes(proxMes, proxAno);
        const penProx = transProx.filter(t => t.tipo === "receita" && t.status === "pendente");
        const total = penProx.reduce((s,t) => s + t.valor, 0);
        resp = `Para o mês que vem, você tem uma previsão de ${brl(total)} a receber${getDetalheProjetos(penProx)}`;
      } else if (querDespesa && termoPrincipal && termoPrincipal.length > 2 && !p.includes("maior") && !p.includes("mais")) {
        // BUSCA ULTRA-SENSÍVEL: Procura o termo em qualquer parte da descrição ou categoria
        const gastosBusca = transacoes.filter(t => 
          t.tipo === "despesa" && 
          (t.desc.toLowerCase().includes(termoPrincipal) || 
           (t.cats || [t.cat]).some(c => c?.toLowerCase().includes(termoPrincipal)))
        );
        
        const totalBusca = gastosBusca.reduce((s,t) => s + t.valor, 0);
        if (gastosBusca.length > 0) {
          resp = `Encontrei ${gastosBusca.length} despesas relacionadas a "${termoPrincipal.toUpperCase()}". Total: ${brl(totalBusca)}.`;
        } else {
          // Fallback: busca por tokens se o termo principal falhou
          const fallbackTermo = tokens.find(tk => transacoes.some(t => t.tipo === "despesa" && t.desc.toLowerCase().includes(tk)));
          if (fallbackTermo) {
            const gastosF = transacoes.filter(t => t.tipo === "despesa" && t.desc.toLowerCase().includes(fallbackTermo));
            resp = `Não achei nada específico para "${termoPrincipal.toUpperCase()}", mas encontrei ${gastosF.length} gastos com "${fallbackTermo.toUpperCase()}" totalizando ${brl(gastosF.reduce((s,t)=>s+t.valor,0))}.`;
          } else {
            resp = `Não encontrei nenhum registro de gasto relacionado a "${termoPrincipal.toUpperCase()}".`;
          }
        }
      } else if (querReceber || (contextoPendente && (p.includes("qual") || p.includes("quais") || p.includes("projeto") || p.includes("carro")))) {
        const itens = transacoes.filter(t => t.tipo === "receita" && t.status === "pendente");
        const atrasados = itens.filter(t => new Date(t.data + "T23:59:59") < hojeDt);
        const totPen = itens.reduce((s,t) => s + t.valor, 0);
        
        if (p.includes("atraso") || p.includes("atrasado")) {
          if (atrasados.length > 0) {
            const lista = atrasados.map(t => `• ${t.desc}: ${brl(t.valor)} (vencido em ${fmtD(t.data)})`).join("\n");
            resp = `Você tem ${brl(atrasados.reduce((s,t)=>s+t.valor,0))} em atraso atualmente. Detalhes:\n${lista}`;
          } else {
            resp = "Excelente notícia! Não há nenhum pagamento em atraso no momento.";
          }
        } else {
          if (itens.length > 0) {
            const lista = itens.map(t => {
              const proj = projetos.find(proj => proj.id === t.projetoId);
              const atraso = new Date(t.data + "T23:59:59") < hojeDt ? " (⚠️ ATRASADO)" : "";
              return `• ${proj ? proj.cliente : t.desc}: ${brl(t.valor)}${atraso}`;
            }).join("\n");
            resp = `Você tem um total de ${brl(totPen)} a receber. Detalhamento:\n${lista}`;
          } else {
            resp = "Não encontrei nenhum valor pendente de recebimento no momento.";
          }
        }
      } else if (querDespesa) {
        const porCat = porCatDesp.sort((a,b) => b.value - a.value);
        if (p.includes("colaborador")) {
          const valorFunc = transacoes.filter(t => t.tipo === "despesa" && (t.cats || [t.cat]).includes("Colaboradores")).reduce((s,t) => s + t.valor, 0);
          resp = `Seu gasto total com colaboradores é de ${brl(valorFunc)}.`;
        } else if (p.includes("mais") || p.includes("maior") || p.includes("ranking")) {
          const ranking = porCat.slice(0,3).map((c, i) => `${i+1}º ${c.name}: ${brl(c.value)}`).join("\n");
          resp = `Suas 3 maiores categorias de despesa são:\n${ranking}`;
        } else {
          resp = `Suas despesas totais somam ${brl(totDesp)}. A categoria que mais consome recursos é ${porCat[0]?.name || "Nenhuma"} (${brl(porCat[0]?.value || 0)}).`;
        }
      } else if (querLucro) {
        resp = `O faturamento que já entrou em caixa é ${brl(totRec)}. Após subtrair ${brl(totDesp)} de despesas, seu lucro real disponível hoje é ${brl(saldo)}.`;
      } else if (querProjetos) {
        const emExec = projetos.filter(x => x.status === "EM EXECUÇÃO");
        resp = `Você tem ${projetos.length} projetos cadastrados. ${emExec.length} estão "Em Execução" no momento: ${emExec.map(e => e.cliente).join(", ") || "nenhum"}.`;
      } else {
        const buscaProj = projetos.find(x => p.includes(x.cliente.toLowerCase()) || x.cliente.toLowerCase().includes(p));
        if (buscaProj) {
          const v = transacoes.filter(t => t.projetoId === buscaProj.id);
          const r = v.filter(t => t.tipo === "receita" && t.status === "recebido").reduce((s, t) => s + t.valor, 0);
          const rp = v.filter(t => t.tipo === "receita" && t.status === "pendente").reduce((s, t) => s + t.valor, 0);
          const d = v.filter(t => t.tipo === "despesa").reduce((s, t) => s + t.valor, 0);
          resp = `Ficha do veículo ${buscaProj.cliente}:\n• Status: ${buscaProj.status}\n• Valor já pago: ${brl(r)}\n• Valor pendente: ${brl(rp)}\n• Custos de materiais/obra: ${brl(d)}\n• Lucro Real deste carro: ${brl(r - d)}.`;
        } else {
          // Busca ultra-sensível genérica em descrições
          const buscaGen = transacoes.filter(t => t.desc.toLowerCase().includes(termoPrincipal) && termoPrincipal.length > 2);
          if (buscaGen.length > 0) {
            const totG = buscaGen.reduce((s,t) => s + t.valor, 0);
            resp = `Encontrei ${buscaGen.length} registros contendo "${termoPrincipal.toUpperCase()}". O total envolvido é ${brl(totG)}.`;
          } else {
            resp = "Ainda estou aprendendo a processar essa pergunta! Tente algo como 'quanto recebi este mês', 'quem está me devendo', 'maiores gastos' ou o nome de um veículo.";
          }
        }
      }

      setMensagensIA([...novas, { role: "bot", text: resp }]);
    }, 600);
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensagensIA]);

  const mudarAba = (nova) => {
    setAba(nova);
    setBusca("");
  };

  useEffect(() => { localStorage.setItem("jr_trans_v4", JSON.stringify(transacoes)); }, [transacoes]);
  useEffect(() => { localStorage.setItem("jr_projs_v4", JSON.stringify(projetos)); }, [projetos]);
  useEffect(() => { localStorage.setItem("jr_meta_v4", meta.toString()); }, [meta]);

  const toast$ = (msg, ok=true) => { setToast({msg,ok}); setTimeout(()=>setToast(null), 3000); };

  const totRec = transacoes.filter(t => t.tipo === "receita" && t.status !== "pendente").reduce((s, t) => s + t.valor, 0);
  const totDesp = transacoes.filter(t => t.tipo === "despesa").reduce((s, t) => s + t.valor, 0);
  const saldo = totRec - totDesp;
  const margem = totRec > 0 ? ((saldo / totRec) * 100).toFixed(1) : "0.0";
  const pctMeta = Math.min(100, (totRec / meta * 100)).toFixed(0);

  const totPendente = transacoes.filter(t => t.tipo === "receita" && t.status === "pendente").reduce((s, t) => s + t.valor, 0);

  const hojeMes = hoje().substring(0, 7); // "YYYY-MM"

  const recentes = [...transacoes]
    .filter(t => {
      const mes = t.data.substring(0, 7);
      const bateData = filtroData === "mes" ? mes === hojeMes : true;
      const cats = t.cats || [t.cat || "Outros"];
      const bateBusca = t.desc.toLowerCase().includes(busca.toLowerCase()) || 
                       cats.some(c => c.toLowerCase().includes(busca.toLowerCase()));
      return bateData && bateBusca;
    })
    .sort((a,b)=>new Date(b.data)-new Date(a.data));

  const filtradas = recentes.filter(t => filtroExt==="todos" ? true : t.tipo===filtroExt);
  const recList = filtradas.filter(t=>t.tipo==="receita");
  const despList = filtradas.filter(t=>t.tipo==="despesa");

  // Lógica de Agrupamento por Mês (Últimos 12 meses para Anual)
  const getDadosGrafico = (mesesCount = 6) => {
    const meses = [];
    const hoje = new Date();
    for (let i = mesesCount - 1; i >= 0; i--) {
      const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      const label = d.toLocaleDateString("pt-BR", { month: "short" }).replace(".","");
      const mesKey = d.getMonth();
      const anoKey = d.getFullYear();

      const transMes = transacoes.filter(t => {
        const dt = new Date(t.data + "T12:00:00");
        return dt.getMonth() === mesKey && dt.getFullYear() === anoKey;
      });

      meses.push({
        label,
        receita: transMes.filter(t => t.tipo === "receita").reduce((s, t) => s + t.valor, 0),
        despesa: transMes.filter(t => t.tipo === "despesa").reduce((s, t) => s + t.valor, 0),
      });
    }
    return meses;
  };

  const dadosGrafico = getDadosGrafico(6);
  const dadosGraficoAnual = getDadosGrafico(12);

  // Lógica de Ranking de Serviços Mais Rentáveis
  const getRankingRentabilidade = () => {
    return CAT_REC.map(c => {
      const rec = transacoes.filter(t => t.tipo === "receita" && (t.cats || [t.cat]).includes(c)).reduce((s, t) => s + t.valor, 0);
      const desp = transacoes.filter(t => t.tipo === "despesa" && (t.cats || [t.cat]).includes(c)).reduce((s, t) => s + t.valor, 0);
      return { name: c, lucro: rec - desp, receita: rec };
    })
    .filter(item => item.receita > 0)
    .sort((a, b) => b.lucro - a.lucro);
  };

  const rankingRentabilidade = getRankingRentabilidade();

  const porCatRec = CAT_REC.map(c=>({name:c,value:transacoes.filter(t=>t.tipo==="receita"&&(t.cats||[t.cat]).includes(c)).reduce((s,t)=>s+t.valor,0)})).filter(e=>e.value>0);
  const porCatDesp = CAT_DESP.map(c=>({name:c,value:transacoes.filter(t=>t.tipo==="despesa"&&(t.cats||[t.cat]).includes(c)).reduce((s,t)=>s+t.valor,0)})).filter(e=>e.value>0);

  const salvarLanc = (p1, p2) => {
    if (p2) {
      // Caso de parcelamento (p1 e p2 são os dois lançamentos)
      const idBase = Date.now();
      setTransacoes(ts => [
        { ...p1, id: idBase, valor: +p1.valor },
        { ...p2, id: idBase + 1, valor: +p2.valor },
        ...ts
      ]);
      toast$("2 parcelas criadas!");
    } else {
      // Caso normal ou edição
      if (modalLanc.editData?.id) {
        setTransacoes(ts => ts.map(t => t.id === modalLanc.editData.id ? { ...p1, id: t.id, valor: +p1.valor } : t));
        toast$("Lançamento atualizado!");
      } else {
        setTransacoes(ts => [{ ...p1, id: Date.now(), valor: +p1.valor }, ...ts]);
        toast$("Lançamento salvo!");
      }
    }
    setModalLanc(null);
  };

  const salvarProj = form => {
    if (modalProj.editData?.id) setProjetos(ps => ps.map(p => p.id===modalProj.editData.id ? {...form, id:p.id} : p));
    else setProjetos(ps => [{...form, id:Date.now()}, ...ps]);
    setModalProj(null); toast$("Projeto salvo!");
  };

  const doBackup = async () => {
    try {
      const data = { transacoes, projetos, meta };
      const jsonStr = JSON.stringify(data, null, 2);
      const fileName = `backup_estudiojr_${new Date().getTime()}.json`;

      const result = await Filesystem.writeFile({
        path: fileName,
        data: jsonStr,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });

      await Share.share({
        title: 'Backup Estudio JR',
        text: 'Arquivo de backup do aplicativo Estudio JR',
        url: result.uri,
        dialogTitle: 'Compartilhar Backup',
      });

      toast$("Backup pronto para salvar!");
      setSidebar(false);
    } catch (e) {
      console.error('Erro no backup:', e);
      toast$("Erro ao gerar backup.", false);
    }
  };

  const doRestore = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = JSON.parse(ev.target.result);
          if (data.transacoes) setTransacoes(data.transacoes);
          if (data.projetos) setProjetos(data.projetos);
          if (data.meta) setMeta(data.meta);
          toast$("Dados restaurados com sucesso!");
          setSidebar(false);
        } catch (err) {
          toast$("Erro ao ler o arquivo de backup.", false);
        }
      };
      reader.readAsText(file);
    }
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", height:"100vh", background:T.bg0, fontFamily:"'Barlow','Barlow Condensed',sans-serif", position:"relative", overflow:"hidden" }}>
      <link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700;800;900&family=Barlow+Condensed:wght@700;800;900&display=swap" rel="stylesheet"/>

      {/* Overlays */}
        <Sidebar open={sidebar} onClose={()=>setSidebar(false)} onBackup={doBackup} onRestore={doRestore} meta={meta} setMeta={setMeta} />
      {modalLanc && <ModalLancamento editData={modalLanc.editData} projetos={projetos} onSave={salvarLanc} onClose={()=>setModalLanc(null)} />}
      {modalProj && <ModalProjeto editData={modalProj.editData} onSave={salvarProj} onClose={()=>setModalProj(null)} />}
      {toast && <div style={{ position:"absolute", top:70, left:20, right:20, zIndex:2000, background:toast.ok?T.grn:T.err, padding:12, borderRadius:12, color:"#fff", fontWeight:700, textAlign:"center", animation:"slideDown .3s ease" }}>{toast.msg}</div>}

      {/* Fundo Gradiente Principal (fora do frame agora) */}
      <div style={{ position:"absolute", inset:0, background:`radial-gradient(circle at 50% -10%, #150202 0%, #050505 70%, #000 100%)`, zIndex:0, pointerEvents: "none" }} />

      <div style={{ flex:1, overflowY:"auto", scrollbarWidth:"none", paddingBottom:90, zIndex:1, position:"relative" }}>

          {/* ══════════════ TELA: INÍCIO ═══════════════════════ */}
          {aba==="inicio" && (
            <div style={{ padding:`0 ${T.sp16}px` }}>
              <ShieldHeader title="Estudio JR" subtitle="Pintura & Funilaria" onMenu={()=>setSidebar(true)} />

              {/* Card Saldo */}
              <div style={{ background: "linear-gradient(145deg, #2a0505 0%, #111111 100%)", borderRadius: T.r24, border: `1px solid ${T.lineR}`, padding: T.sp20, marginBottom: T.sp12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: T.sp4 }}>
                  <Txt size={T.s11} weight={800} color={T.t3} style={{ letterSpacing: 1.5 }}>SALDO EM CAIXA</Txt>
                  <button onClick={() => setSaldoVis(!saldoVis)} style={{ background: "none", border: "none", color: T.t3 }}>{saldoVis ? "👁" : "🙈"}</button>
                </div>
                <div style={{ marginBottom: T.sp8 }}>
                  <AnimNum value={saldoVis ? saldo : 0} />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: T.sp8, marginBottom: T.sp20 }}>
                  <div style={{ width: 8, height: 8, borderRadius: 99, background: saldo >= 0 ? T.grn : T.red }} />
                  <Txt size={T.s14} weight={800} color={saldo >= 0 ? T.grn : T.red}>{saldo >= 0 ? "No lucro" : "Em prejuízo"}</Txt>
                  <Txt size={T.s14} color={T.t3}>·</Txt>
                  <Txt size={T.s14} color={T.t2}>margem {margem}%</Txt>
                </div>

                {totPendente > 0 && (
                  <div style={{ background: "rgba(255,255,255,0.03)", borderRadius: T.r12, padding: T.sp10, marginBottom: T.sp20, border: `1px dashed ${T.lineHi}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 16 }}>⏳</span>
                      <Txt size={T.s12} weight={700} color={T.t2}>A RECEBER (SALDOS)</Txt>
                    </div>
                    <Txt size={T.s14} weight={900} color={T.t1}>{brl(totPendente)}</Txt>
                  </div>
                )}

                <div style={{ marginBottom:T.sp20 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", marginBottom:T.sp8 }}>
                    <Txt size={T.s11} weight={800} color={T.t2}>META MENSAL ({brl(meta)})</Txt>
                    <AnimNum value={pctMeta} size={T.s11} weight={900} color={T.t1} formatter={v => v.toFixed(0) + "%"} />
                  </div>
                  <ProgressBar pct={pctMeta} color={T.red} />
                </div>

                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:T.sp12 }}>
                  <div style={{ background:T.grnBg, border:`1px solid ${T.grnBo}`, borderRadius:T.r16, padding:T.sp12 }}>
                    <Txt size={T.s10} weight={800} color={T.grn} style={{ display:"block", marginBottom:4 }}>↑ RECEITAS</Txt>
                    <AnimNum value={saldoVis?totRec:0} size={T.s18} weight={900} />
                  </div>
                  <div style={{ background:T.errBg, border:`1px solid ${T.errBo}`, borderRadius:T.r16, padding:T.sp12 }}>
                    <Txt size={T.s10} weight={800} color={T.err} style={{ display:"block", marginBottom:4 }}>↓ DESPESAS</Txt>
                    <AnimNum value={saldoVis?totDesp:0} size={T.s18} weight={900} />
                  </div>
                </div>
              </div>

              {/* Ações rápidas */}
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:T.sp12, marginBottom:T.sp24 }}>
                <button onClick={()=>setModalLanc({ editData: { data:hoje(), tipo:"receita", cat:"Lanternagem", desc:"", valor:"", projetoId:null } })} style={{ display:"flex", alignItems:"center", gap:T.sp12, padding:T.sp16, background:T.grnBg, border:`1px solid ${T.grnBo}`, borderRadius:T.r16, cursor:"pointer" }}>
                  <div style={{ width:32, height:32, borderRadius:99, background:T.grn+"20", display:"flex", alignItems:"center", justifyContent:"center" }}>💰</div>
                  <Txt size={T.s14} weight={800} color={T.grn}>+ Receita</Txt>
                </button>
                <button onClick={()=>setModalLanc({ editData: { data:hoje(), tipo:"despesa", cat:"Materiais", desc:"", valor:"", projetoId:null } })} style={{ display:"flex", alignItems:"center", gap:T.sp12, padding:T.sp16, background:T.errBg, border:`1px solid ${T.errBo}`, borderRadius:T.r16, cursor:"pointer" }}>
                  <div style={{ width:32, height:32, borderRadius:99, background:T.err+"20", display:"flex", alignItems:"center", justifyContent:"center" }}>📤</div>
                  <Txt size={T.s14} weight={800} color={T.err}>+ Despesa</Txt>
                </button>
              </div>

              <SecLabel label="Receitas por mês" right={<Txt size={T.s10} color={T.red} weight={800}>6 MESES</Txt>} />
              <Card pad={0} style={{ overflow:"hidden", marginBottom:T.sp24 }}>
                <ResponsiveContainer width="100%" height={120}>
                  <AreaChart data={dadosGrafico}>
                    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={T.red} stopOpacity={0.4}/><stop offset="100%" stopColor={T.red} stopOpacity={0}/></linearGradient></defs>
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{fill:T.t3, fontSize:10}} />
                    <Area type="monotone" dataKey="receita" stroke={T.red} strokeWidth={3} fill="url(#g)" />
                  </AreaChart>
                </ResponsiveContainer>
              </Card>

              <SecLabel label="Últimos Serviços" right={<button onClick={()=>mudarAba("extrato")} style={{ background:"none", border:"none", color:T.red, fontSize:T.s11, fontWeight:800 }}>VER TUDO →</button>} />
              {recentes.slice(0, 3).map(t => <TransacaoRow key={t.id} t={t} onCheck={handleCheck} compact />)}
            </div>
          )}

          {/* ══════════════ TELA: EXTRATO ══════════════════════ */}
          {aba === "extrato" && (
            <div style={{ padding: `0 ${T.sp16}px` }}>
              <ShieldHeader title="Extrato" subtitle="Movimentações" onMenu={() => setSidebar(true)} />

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: T.sp20 }}>
                <Txt size={T.s14} weight={800} color={T.t3}>HISTÓRICO FINANCEIRO</Txt>
                <button onClick={() => setModalLanc({})} style={{ padding: "10px 20px", borderRadius: 99, background: T.red, border: "none", color: "#fff", fontWeight: 900, fontSize: T.s12, boxShadow: `0 4px 15px ${T.redBg}` }}>+ LANÇAR</button>
              </div>

              {/* Barra de Busca */}
              <div style={{ background: T.bg2, borderRadius: T.r12, padding: `0 ${T.sp16}px`, marginBottom: T.sp16, border: `1px solid ${T.lineHi}`, display: "flex", alignItems: "center", gap: T.sp12 }}>
                <span style={{ fontSize: 18 }}>🔍</span>
                <input
                  placeholder="Pesquisar serviço ou categoria..."
                  value={busca}
                  onChange={e => setBusca(e.target.value)}
                  style={{ background: "none", border: "none", width: "100%", height: 44, color: T.t1, outline: "none", fontSize: T.s14 }}
                />
              </div>

              {/* Filtros */}
              <div style={{ display: "flex", gap: T.sp8, marginBottom: T.sp12 }}>
                {["mes", "tudo"].map(f => (
                  <button key={f} onClick={() => setFiltroData(f)} style={{ padding: "8px 16px", borderRadius: T.r12, border: `1px solid ${filtroData === f ? T.red : T.lineHi}`, background: filtroData === f ? T.redBg : T.bg1, color: filtroData === f ? T.red : T.t2, fontSize: T.s12, fontWeight: 800 }}>{f === "mes" ? "Este Mês" : "Tudo"}</button>
                ))}
              </div>

              <div style={{ display: "flex", gap: T.sp8, marginBottom: T.sp24 }}>
                {["todos", "receita", "despesa"].map(f => (
                  <button key={f} onClick={() => setFiltroExt(f)} style={{ padding: "8px 16px", borderRadius: T.r12, border: `1px solid ${filtroExt === f ? T.red : T.lineHi}`, background: filtroExt === f ? T.redBg : T.bg1, color: filtroExt === f ? T.red : T.t2, fontSize: T.s12, fontWeight: 800, textTransform: "capitalize" }}>{f === "todos" ? "Todos" : f === "receita" ? "Receitas" : "Despesas"}</button>
                ))}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: T.sp12, marginBottom: T.sp32 }}>
                <div style={{ background: T.bg1, borderRadius: T.r20, padding: T.sp16, border: `1px solid ${T.line}` }}>
                  <Txt size={T.s10} weight={800} color={T.t3} style={{ display: "block", marginBottom: 8 }}>ENTRADAS</Txt>
                  <AnimNum value={recList.reduce((s, t) => s + (t.status === "recebido" ? t.valor : 0), 0)} size={T.s20} weight={900} color={T.grn} />
                </div>
                <div style={{ background: T.bg1, borderRadius: T.r20, padding: T.sp16, border: `1px solid ${T.line}` }}>
                  <Txt size={T.s10} weight={800} color={T.t3} style={{ display: "block", marginBottom: 8 }}>SAÍDAS</Txt>
                  <AnimNum value={despList.reduce((s, t) => s + t.valor, 0)} size={T.s20} weight={900} color={T.err} />
                </div>
              </div>

              {recList.length > 0 && (
                <div style={{ marginBottom: T.sp24 }}>
                  <SecLabel label={`Receitas (${recList.length})`} />
                  {recList.map(t => <TransacaoRow key={t.id} t={t} onEdit={t => setModalLanc({ editData: t })} onDelete={t => setTransacoes(ts => ts.filter(x => x.id !== t.id))} onCheck={handleCheck} />)}
                </div>
              )}

              {despList.length > 0 && (
                <div style={{ marginBottom: T.sp24 }}>
                  <SecLabel label={`Despesas (${despList.length})`} />
                  {despList.map(t => <TransacaoRow key={t.id} t={t} onEdit={t => setModalLanc({ editData: t })} onDelete={t => setTransacoes(ts => ts.filter(x => x.id !== t.id))} onCheck={handleCheck} />)}
                </div>
              )}
            </div>
          )}

          {/* ══════════════ TELA: GALERIA ══════════════════════ */}
          {aba==="galeria" && (
            <div style={{ padding:`0 ${T.sp16}px` }}>
              <ShieldHeader title="Galeria" subtitle="Portfólio de Serviços" onMenu={()=>setSidebar(true)} />

              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:T.sp20 }}>
                <Txt size={T.s14} weight={800} color={T.t3}>MEUS TRABALHOS</Txt>
                <button onClick={()=>setModalProj({})} style={{ padding:"10px 20px", borderRadius:99, background:T.red, border:"none", color:"#fff", fontWeight:900, fontSize:T.s12, boxShadow:`0 4px 15px ${T.redBg}` }}>+ NOVO</button>
              </div>

              {/* Barra de Busca Galeria */}
              <div style={{ background:T.bg2, borderRadius:T.r12, padding:`0 ${T.sp16}px`, marginBottom:T.sp16, border:`1px solid ${T.lineHi}`, display:"flex", alignItems:"center", gap:T.sp12 }}>
                <span style={{ fontSize:18 }}>🔍</span>
                <input 
                  placeholder="Pesquisar cliente ou veículo..." 
                  value={busca} 
                  onChange={e => setBusca(e.target.value)}
                  style={{ background:"none", border:"none", width:"100%", height:44, color:T.t1, outline:"none", fontSize:T.s14 }}
                />
              </div>

              {projetos.filter(p => p.cliente.toLowerCase().includes(busca.toLowerCase()) || p.desc.toLowerCase().includes(busca.toLowerCase())).map(p => {
                const vinc = transacoes.filter(t => t.projetoId === p.id);
                const r = vinc.filter(t => t.tipo === "receita" && t.status === "recebido").reduce((s, t) => s + t.valor, 0);
                const rPendente = vinc.filter(t => t.tipo === "receita" && t.status === "pendente").reduce((s, t) => s + t.valor, 0);
                const d = vinc.filter(t => t.tipo === "despesa").reduce((s, t) => s + t.valor, 0);
                const b = r - d;
                const statusColor = p.status === "EM EXECUÇÃO" ? "#FACC15" : p.status === "FINALIZADO" ? T.grn : T.t3;

                return (
                  <Card key={p.id} pad={T.sp16} style={{ marginBottom: T.sp16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: T.sp12 }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: T.sp8 }}>
                          <Txt size={T.s18} weight={900} style={{ fontFamily: "'Barlow Condensed',sans-serif" }}>{p.cliente.toUpperCase()}</Txt>
                          <span style={{ fontSize: T.s10, fontWeight: 900, color: statusColor, background: statusColor + "15", padding: "2px 8px", borderRadius: T.r8, border: `1px solid ${statusColor}30` }}>{p.status}</span>
                        </div>
                        <Txt size={T.s12} color={T.t3}>{p.desc}</Txt>
                      </div>
                      <div style={{ display: "flex", gap: T.sp8 }}>
                        <button onClick={() => setModalProj({ editData: p })} style={{ background: T.bg2, border: `1px solid ${T.lineHi}`, width: 32, height: 32, borderRadius: T.r8 }}>✏️</button>
                        <button onClick={() => setProjetos(ps => ps.filter(x => x.id !== p.id))} style={{ background: T.bg2, border: `1px solid ${T.lineHi}`, width: 32, height: 32, borderRadius: T.r8 }}>🗑️</button>
                      </div>
                    </div>

                    <div style={{ display: p.depois ? "grid" : "block", gridTemplateColumns: p.depois ? "1fr 1fr" : "1fr", gap: T.sp12, marginBottom: T.sp16 }}>
                      <div style={{ height: p.depois ? 120 : 180, background: T.bg2, borderRadius: T.r16, border: `1px solid ${T.lineHi}`, overflow: "hidden", position: "relative" }}>
                        {p.antes ? <img src={p.antes} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}><Txt size={T.s10} weight={900} color={T.t3}>ANTES</Txt></div>}
                        <div style={{ position: "absolute", bottom: 8, left: 8, background: "rgba(0,0,0,0.5)", padding: "2px 6px", borderRadius: 4 }}><Txt size={T.s8} weight={900}>ANTES</Txt></div>
                        {!p.depois && (
                          <div style={{ position: "absolute", top: 12, right: 12, background: T.red, padding: "4px 10px", borderRadius: T.r8, boxShadow: `0 4px 10px rgba(255,0,0,0.3)` }}>
                            <Txt size={T.s10} weight={900}>EM ANDAMENTO</Txt>
                          </div>
                        )}
                      </div>
                      {p.depois && (
                        <div style={{ height: 120, background: T.bg2, borderRadius: T.r16, border: `1px solid ${T.lineHi}`, overflow: "hidden", position: "relative" }}>
                          <img src={p.depois} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          <div style={{ position: "absolute", bottom: 8, right: 8, background: T.red, padding: "2px 6px", borderRadius: 4 }}><Txt size={T.s8} weight={900}>DEPOIS</Txt></div>
                        </div>
                      )}
                    </div>

                    <div style={{ background: T.bg2, borderRadius: T.r16, padding: T.sp12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <Txt size={T.s10} weight={800} color={T.t3} style={{ display: "block", marginBottom: 4 }}>LUCRO REAL EM MÃOS</Txt>
                        <AnimNum value={b} size={T.s20} weight={900} color={b >= 0 ? T.grn : T.red} />
                        {rPendente > 0 && (
                          <Txt size={T.s10} weight={800} color={T.red} style={{ display: "block", marginTop: 4 }}>+ {brl(rPendente)} A RECEBER</Txt>
                        )}
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <Txt size={T.s12} color={T.t2} style={{ display: "block" }}>Rec. Entrou: {brl(r)}</Txt>
                        <Txt size={T.s12} color={T.t2} style={{ display: "block" }}>Desp. Paga: {brl(d)}</Txt>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* ══════════════ TELA: RELATÓRIO ════════════════════ */}
          {aba==="relatorio" && (
            <div style={{ padding:`0 ${T.sp16}px` }}>
              <ShieldHeader title="Relatório" subtitle="Análise de Performance" onMenu={()=>setSidebar(true)} />

              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:T.sp10, marginBottom:T.sp24 }}>
                <div style={{ background:T.bg1, borderRadius:T.r16, padding:T.sp12, textAlign:"center", border:`1px solid ${T.line}` }}>
                  <div style={{ fontSize:16, marginBottom:4 }}>💰</div>
                  <AnimNum value={totRec} size={T.s12} weight={900} color={T.grn} style={{ display:"block" }} />
                  <Txt size={T.s10} weight={800} color={T.t3}>RECEITA</Txt>
                </div>
                <div style={{ background:T.bg1, borderRadius:T.r16, padding:T.sp12, textAlign:"center", border:`1px solid ${T.line}` }}>
                  <div style={{ fontSize:16, marginBottom:4 }}>📤</div>
                  <AnimNum value={totDesp} size={T.s12} weight={900} color={T.err} style={{ display:"block" }} />
                  <Txt size={T.s10} weight={800} color={T.t3}>DESPESA</Txt>
                </div>
                <div style={{ background:T.bg1, borderRadius:T.r16, padding:T.sp12, textAlign:"center", border:`1px solid ${T.line}` }}>
                  <div style={{ fontSize:16, marginBottom:4 }}>📊</div>
                  <AnimNum value={margem} size={T.s12} weight={900} color="#FACC15" style={{ display:"block" }} formatter={pct} />
                  <Txt size={T.s10} weight={800} color={T.t3}>MARGEM</Txt>
                </div>
              </div>

              <SecLabel label="Receita vs Despesa — 6 meses" />
              <Card pad={T.sp16} style={{ marginBottom:T.sp40 }}>
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={dadosGrafico}>
                    <XAxis dataKey="label" tick={{fill:T.t3,fontSize:10}} axisLine={false} tickLine={false} />
                    <Tooltip 
                      contentStyle={{background:T.bg2, border:`1px solid ${T.lineHi}`, borderRadius:T.r12}}
                      itemStyle={{fontSize:12, fontWeight:800}}
                      formatter={(v)=>brl(v)}
                    />
                    <Bar dataKey="receita" fill={T.grn} radius={[4,4,0,0]} barSize={15} />
                    <Bar dataKey="despesa" fill={T.red} radius={[4,4,0,0]} barSize={15} />
                  </BarChart>
                </ResponsiveContainer>
              </Card>

              <SecLabel label="Desempenho Anual (12 Meses)" />
              <Card pad={T.sp16} style={{ marginBottom:T.sp40 }}>
                <ResponsiveContainer width="100%" height={180}>
                  <AreaChart data={dadosGraficoAnual}>
                    <defs>
                      <linearGradient id="gAnualRec" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={T.grn} stopOpacity={0.2}/><stop offset="100%" stopColor={T.grn} stopOpacity={0}/></linearGradient>
                      <linearGradient id="gAnualDesp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={T.red} stopOpacity={0.1}/><stop offset="100%" stopColor={T.red} stopOpacity={0}/></linearGradient>
                    </defs>
                    <XAxis dataKey="label" tick={{fill:T.t3,fontSize:9}} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{background:T.bg2, border:`1px solid ${T.lineHi}`, borderRadius:T.r12}} formatter={(v)=>brl(v)} />
                    <Area type="monotone" dataKey="receita" stroke={T.grn} strokeWidth={2} fill="url(#gAnualRec)" />
                    <Area type="monotone" dataKey="despesa" stroke={T.red} strokeWidth={2} fill="url(#gAnualDesp)" />
                  </AreaChart>
                </ResponsiveContainer>
              </Card>

              <SecLabel label="Distribuição de Receitas" />
              <Card pad={T.sp16} style={{ marginBottom:T.sp24, display:"flex", alignItems:"center", gap:T.sp16 }}>
                <ResponsiveContainer width="50%" height={160}>
                  <PieChart>
                    <Pie data={porCatRec} dataKey="value" innerRadius={40} outerRadius={60} paddingAngle={5}>
                      {porCatRec.map((e,i) => <Cell key={i} fill={CAT[e.name]?.color || T.red} />)}
                    </Pie>
                    <Tooltip contentStyle={{background:T.bg2, border:"none", borderRadius:8}} formatter={v=>brl(v)} />
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ flex:1, display:"flex", flexDirection:"column", gap:8 }}>
                  {porCatRec.map(item => (
                    <div key={item.name} style={{ display:"flex", alignItems:"center", gap:8 }}>
                      <div style={{ width:8, height:8, borderRadius:2, background:CAT[item.name]?.color || T.red }} />
                      <Txt size={T.s11} weight={600} color={T.t2} style={{ flex:1 }}>{item.name}</Txt>
                      <Txt size={T.s11} weight={800} color={T.t1}>{(item.value / totRec * 100).toFixed(0)}%</Txt>
                    </div>
                  ))}
                </div>
              </Card>

              <SecLabel label="Distribuição de Despesas" />
              <Card pad={T.sp16} style={{ marginBottom:T.sp24, display:"flex", alignItems:"center", gap:T.sp16 }}>
                <ResponsiveContainer width="50%" height={160}>
                  <PieChart>
                    <Pie data={porCatDesp} dataKey="value" innerRadius={40} outerRadius={60} paddingAngle={5}>
                      {porCatDesp.map((e,i) => <Cell key={i} fill={CAT[e.name]?.color || T.red} />)}
                    </Pie>
                    <Tooltip contentStyle={{background:T.bg2, border:"none", borderRadius:8}} formatter={v=>brl(v)} />
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ flex:1, display:"flex", flexDirection:"column", gap:8 }}>
                  {porCatDesp.map(item => (
                    <div key={item.name} style={{ display:"flex", alignItems:"center", gap:8 }}>
                      <div style={{ width:8, height:8, borderRadius:2, background:CAT[item.name]?.color || T.red }} />
                      <Txt size={T.s11} weight={600} color={T.t2} style={{ flex:1 }}>{item.name}</Txt>
                      <Txt size={T.s11} weight={800} color={T.t1}>{(item.value / totDesp * 100).toFixed(0)}%</Txt>
                    </div>
                  ))}
                </div>
              </Card>

              <SecLabel label="Detalhamento de Receitas" />
              <Card pad={T.sp16} style={{ marginBottom:T.sp24 }}>
                {porCatRec.map(item => {
                  const m = CAT[item.name] || CAT["Outros"];
                  const pct = (item.value / totRec * 100).toFixed(0);
                  return (
                    <div key={item.name} style={{ marginBottom:16 }}>
                      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                        <div style={{ display:"flex", alignItems:"center", gap:8 }}><span style={{ fontSize:16 }}>{m.icon}</span><Txt size={T.s14} weight={700}>{item.name}</Txt></div>
                        <div style={{ display:"flex", gap:8 }}><Txt size={T.s14} weight={800} color={T.grn}>{brl(item.value)}</Txt><Txt size={T.s12} color={T.t3}>{pct}%</Txt></div>
                      </div>
                      <ProgressBar pct={pct} color={m.color} />
                    </div>
                  );
                })}
              </Card>

              <SecLabel label="Detalhamento de Despesas" />
              <Card pad={T.sp16} style={{ marginBottom:T.sp40 }}>
                {porCatDesp.map(item => {
                  const m = CAT[item.name] || CAT["Outros"];
                  const pct = (item.value / totDesp * 100).toFixed(0);
                  return (
                    <div key={item.name} style={{ marginBottom:16 }}>
                      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                        <div style={{ display:"flex", alignItems:"center", gap:8 }}><span style={{ fontSize:16 }}>{m.icon}</span><Txt size={T.s14} weight={700}>{item.name}</Txt></div>
                        <div style={{ display:"flex", gap:8 }}><Txt size={T.s14} weight={800} color={T.err}>{brl(item.value)}</Txt><Txt size={T.s12} color={T.t3}>{pct}%</Txt></div>
                      </div>
                      <ProgressBar pct={pct} color={m.color} />
                    </div>
                  );
                })}
              </Card>

              {/* Ranking de Rentabilidade */}
              <SecLabel label="Ranking de Lucratividade" />
              <Card pad={T.sp16} style={{ marginBottom:T.sp40 }}>
                <Txt size={T.s12} color={T.t3} style={{ display:"block", marginBottom:T.sp16 }}>Categorias que trazem mais lucro real (Receita - Despesa)</Txt>
                {rankingRentabilidade.map((item, idx) => {
                  const m = CAT[item.name] || CAT["Outros"];
                  return (
                    <div key={item.name} style={{ display:"flex", alignItems:"center", gap:T.sp12, marginBottom:T.sp16 }}>
                      <div style={{ width:24, height:24, borderRadius:99, background:idx===0?T.redBg:T.bg2, display:"flex", alignItems:"center", justifyContent:"center" }}>
                        <Txt size={T.s10} weight={900} color={idx===0?T.red:T.t3}>{idx+1}º</Txt>
                      </div>
                      <span style={{ fontSize:20 }}>{m.icon}</span>
                      <div style={{ flex:1 }}>
                        <Txt size={T.s14} weight={700} style={{ display:"block" }}>{item.name}</Txt>
                        <Txt size={T.s11} color={T.t3}>Total em serviços: {brl(item.receita)}</Txt>
                      </div>
                      <div style={{ textAlign:"right" }}>
                        <Txt size={T.s14} weight={900} color={T.grn} style={{ display:"block" }}>+{brl(item.lucro)}</Txt>
                        <Txt size={T.s10} weight={800} color={T.t3}>LUCRO LÍQUIDO</Txt>
                      </div>
                    </div>
                  );
                })}
              </Card>
            </div>
          )}
          {/* ══════════════ TELA: IA ASSISTENTE ═══════════════ */}
          {aba === "ia" && (
            <div style={{ padding: `0 ${T.sp16}px`, height: "100%", display: "flex", flexDirection: "column" }}>
              <ShieldHeader title="Assistente IA" subtitle="Inteligência de Gestão" onMenu={() => setSidebar(true)} />

              <div style={{ flex: 1, overflowY: "auto", background: T.bg1, borderRadius: T.r24, border: `1px solid ${T.line}`, padding: T.sp16, marginBottom: T.sp16, display: "flex", flexDirection: "column", gap: T.sp16, boxShadow: "inset 0 0 20px rgba(0,0,0,0.4)" }}>
                {mensagensIA.map((m, i) => (
                  <div key={i} style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: "85%", display: "flex", flexDirection: "column", alignItems: m.role === "user" ? "flex-end" : "flex-start" }}>
                    <div style={{ padding: "4px 10px", marginBottom: 4 }}><Txt size={8} weight={800} color={T.t3} style={{ letterSpacing: 1 }}>{m.role === "user" ? "VOCÊ" : "ASSISTENTE JR"}</Txt></div>
                    <div style={{ background: m.role === "user" ? T.red : T.bg2, padding: "14px 18px", borderRadius: m.role === "user" ? "20px 20px 4px 20px" : "20px 20px 20px 4px", border: m.role === "bot" ? `1px solid ${T.lineHi}` : "none", boxShadow: m.role === "user" ? `0 4px 15px ${T.redBg}` : "none", whiteSpace: "pre-wrap" }}>
                      <Txt size={T.s14} weight={m.role === "bot" ? 500 : 700} color={T.t1}>{m.text}</Txt>
                    </div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              <div style={{ background: T.bg2, borderRadius: T.r20, padding: T.sp8, display: "flex", alignItems: "center", gap: T.sp8, border: `2px solid ${T.lineHi}`, marginBottom: T.sp12, boxShadow: "0 4px 20px rgba(0,0,0,0.3)" }}>
                <input
                  placeholder="Pergunte algo..."
                  value={perguntaIA}
                  onChange={e => setPerguntaIA(e.target.value)}
                  onKeyPress={e => e.key === "Enter" && processarIA()}
                  style={{ background: "none", border: "none", flex: 1, height: 48, color: T.t1, padding: "0 16px", outline: "none", fontSize: T.s14 }}
                />
                <button onClick={processarIA} style={{ background: T.red, border: "none", width: 48, height: 48, borderRadius: T.r16, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", transition: "0.2s" }}>
                  <svg width="22" height="22" fill="none" stroke="#fff" strokeWidth="3" viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* FAB Principal */}
        <button onClick={()=>setModalLanc({})} style={{ position:"absolute", bottom:100, right:20, width:64, height:64, borderRadius:24, background:T.red, border:"none", color:"#fff", fontSize:32, fontWeight:900, boxShadow:`0 12px 32px ${T.redBg}`, zIndex:1000 }}>+</button>

        {/* Bottom Nav com Ícones Novos (Outline Vermelho) */}
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: T.bg0, borderTop: `1px solid ${T.lineHi}`, display: "flex", paddingBottom: 24, paddingTop: 12, zIndex: 1100 }}>
          {[
            {
              id: "inicio", label: "INÍCIO",
              Icon: ({ active }) => <svg width="20" height="20" fill="none" stroke={active ? T.red : T.t3} strokeWidth={2} viewBox="0 0 24 24"><path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z" /><path d="M9 21v-8h6v8" /></svg>
            },
            {
              id: "extrato", label: "EXTRATO",
              Icon: ({ active }) => <svg width="20" height="20" fill="none" stroke={active ? T.red : T.t3} strokeWidth={2} viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></svg>
            },
            {
              id: "galeria", label: "GALERIA",
              Icon: ({ active }) => <svg width="20" height="20" fill="none" stroke={active ? T.red : T.t3} strokeWidth={2} viewBox="0 0 24 24"><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" /><circle cx="12" cy="13" r="4" /></svg>
            },
            {
              id: "ia", label: "IA",
              Icon: ({ active }) => <svg width="20" height="20" fill="none" stroke={active ? T.red : T.t3} strokeWidth={2} viewBox="0 0 24 24"><path d="M12 2a10 10 0 100 20 10 10 0 000-20zM12 16v-4M12 8h.01" /><path d="M2 12h20M12 2v20" strokeOpacity="0.3" /></svg>
            },
            {
              id: "relatorio", label: "RELATÓRIO",
              Icon: ({ active }) => <svg width="20" height="20" fill="none" stroke={active ? T.red : T.t3} strokeWidth={2} viewBox="0 0 24 24"><path d="M18 20V10M12 20V4M6 20v-6" /></svg>
            }
          ].map(tab => (
            <button key={tab.id} onClick={() => mudarAba(tab.id)} style={{ flex: 1, background: "none", border: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, cursor: "pointer", position: "relative" }}>
              <tab.Icon active={aba === tab.id} />
              <Txt size={9} weight={aba === tab.id ? 900 : 600} color={aba === tab.id ? T.red : T.t3} style={{ letterSpacing: 0.5, fontFamily: "'Barlow Condensed',sans-serif" }}>{tab.label}</Txt>
              {aba === tab.id && <div style={{ position: "absolute", bottom: -12, width: 24, height: 2.5, background: T.red, borderRadius: "2px 2px 0 0" }} />}
            </button>
          ))}
        </div>

      <style>{`
        @keyframes slideUp { from{opacity:0;transform:translateY(100px)} to{opacity:1;transform:translateY(0)} }
        @keyframes slideDown { from{opacity:0;transform:translateY(-20px)} to{opacity:1;transform:translateY(0)} }
        *::-webkit-scrollbar { display:none; }
        body { margin:0; overflow:hidden; background:#000; }
      `}</style>
    </div>
  );
}
