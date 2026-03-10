import { useState, useEffect, useRef, useCallback } from "react";
import {
  AreaChart, Area, BarChart, Bar,
  PieChart, Pie, Cell,
  XAxis, Tooltip, ResponsiveContainer,
} from "recharts";

/* ══════════════════════════════════════════════════════════════════
   DESIGN SYSTEM — Estudio JR · Pintura & Funilaria
   ──────────────────────────────────────────────────────────────────
   Princípios aplicados (UI/UX Cheat Sheet):
   ✓ 8px Grid — todos os espaços em múltiplos de 8 (ou 4 meia-unidade)
   ✓ Hierarquia visual — tamanho + peso + contraste definem importância
   ✓ Contraste WCAG AA — texto principal ≥ 4.5:1, grande ≥ 3:1
   ✓ Uma ação primária por tela — CTA vermelho único por tela
   ✓ Agrupamento (Gestalt) — proximidade define relação entre itens
   ✓ Consistência — mesmos componentes, mesmos tokens em todo app
   ✓ Feedback imediato — toast, animações, estados visuais
   ✓ Estado vazio — nunca deixar o usuário sem contexto
   ✓ Redução de carga cognitiva — linguagem direta, ícones apoiam texto
══════════════════════════════════════════════════════════════════ */

/* ── TOKENS ─────────────────────────────────────────────────────── */
const T = {
  /* Backgrounds — escurecendo camada a camada (+1 eleva) */
  bg0: "#0D0D0D",   // fundo do app
  bg1: "#161616",   // cards nível 1
  bg2: "#202020",   // cards nível 2 / inputs
  bg3: "#2A2A2A",   // hover states
  /* Bordas */
  line:   "rgba(255,255,255,0.07)",
  lineHi: "rgba(255,255,255,0.13)",
  lineR:  "rgba(227,30,36,0.30)",
  /* Texto — contraste verificado contra bg1 */
  t1: "#F2F2F2",  // ≥ 12:1  — títulos, valores
  t2: "#8C8C8C",  // ≥  4.7:1 — legendas, datas
  t3: "#4A4A4A",  // placeholder / desabilitado
  /* Semântica */
  red:   "#E31E24",  // brand — CTA único por tela
  redLo: "#B01519",
  redBg: "rgba(227,30,36,0.12)",
  redBo: "rgba(227,30,36,0.24)",
  grn:   "#22C55E",  // receita
  grnBg: "rgba(34,197,94,0.12)",
  grnBo: "rgba(34,197,94,0.22)",
  err:   "#F87171",  // despesa / erro
  errBg: "rgba(248,113,113,0.10)",
  errBo: "rgba(248,113,113,0.22)",
  /* Escala tipográfica — Major Third 1.25 */
  s10:10, s11:11, s12:12, s13:13, s14:14, s16:16, s18:18, s20:20, s24:24, s32:32,
  /* Espaçamento 8px grid */
  sp4:4, sp8:8, sp10:10, sp12:12, sp14:14, sp16:16, sp20:20, sp24:24, sp32:32, sp40:40, sp48:48,
  /* Raios */
  r8:8, r10:10, r12:12, r16:16, r20:20, r24:24,
};

/* ── DADOS ─────────────────────────────────────────────────────── */
const SEED = [
  { id:1,  data:"2026-01-05", tipo:"receita", cat:"Funilaria",          desc:"Funilaria completa — Civic 2022",        valor:2800 },
  { id:2,  data:"2026-01-08", tipo:"despesa", cat:"Materiais",          desc:"Massa plástica, lixa e primer",          valor:310  },
  { id:3,  data:"2026-01-15", tipo:"receita", cat:"Pintura",            desc:"Pintura total — HB20 branco perolado",   valor:3500 },
  { id:4,  data:"2026-01-20", tipo:"despesa", cat:"Aluguel",            desc:"Aluguel da oficina — Janeiro",           valor:2200 },
  { id:5,  data:"2026-02-02", tipo:"receita", cat:"Polimento",          desc:"Polimento e cristalização — Corolla",    valor:680  },
  { id:6,  data:"2026-02-06", tipo:"despesa", cat:"Materiais",          desc:"Tintas automotivas e verniz",            valor:940  },
  { id:7,  data:"2026-02-14", tipo:"receita", cat:"Funilaria",          desc:"Reparo de lataria — Gol batido",         valor:1950 },
  { id:8,  data:"2026-02-25", tipo:"despesa", cat:"Aluguel",            desc:"Aluguel da oficina — Fevereiro",         valor:2200 },
  { id:9,  data:"2026-03-01", tipo:"receita", cat:"Pintura",            desc:"Pintura parcial capô e portas — Strada", valor:1400 },
  { id:10, data:"2026-03-05", tipo:"despesa", cat:"Utilidades",         desc:"Energia elétrica e água",                valor:420  },
  { id:11, data:"2026-03-07", tipo:"receita", cat:"Funilaria",          desc:"Amassado traseiro — Onix",               valor:1100 },
  { id:12, data:"2026-03-10", tipo:"despesa", cat:"Equipamentos",       desc:"Revisão compressor de ar",               valor:560  },
];

const CAT_REC  = ["Funilaria","Pintura","Polimento","Peças e Acessórios","Outros"];
const CAT_DESP = ["Materiais","Aluguel","Utilidades","Equipamentos","Mão de Obra","Outros"];

const CAT = {
  "Funilaria":          { icon:"🔨", color:"#E31E24" },
  "Pintura":            { icon:"🎨", color:"#FB923C" },
  "Polimento":          { icon:"✨", color:"#FACC15" },
  "Peças e Acessórios": { icon:"⚙️", color:"#60A5FA" },
  "Materiais":          { icon:"🪣", color:"#FB923C" },
  "Aluguel":            { icon:"🏠", color:"#A78BFA" },
  "Utilidades":         { icon:"⚡", color:"#FCD34D" },
  "Equipamentos":       { icon:"🛠️", color:"#34D399" },
  "Mão de Obra":        { icon:"👷", color:"#93C5FD" },
  "Outros":             { icon:"📦", color:"#6B7280" },
};

/* ── UTILS ─────────────────────────────────────────────────────── */
const brl  = v => "R$\u00a0" + Number(v).toFixed(2).replace(".",",").replace(/\B(?=(\d{3})+(?!\d))/g,".");
const hoje = () => new Date().toISOString().split("T")[0];
const fmtD = s => new Date(s+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short"});
const fmtM = s => new Date(s+"T12:00:00").toLocaleDateString("pt-BR",{month:"short"});

function agruparMes(list) {
  const m = {};
  list.forEach(t => {
    const k = t.data.slice(0,7);
    if (!m[k]) m[k] = { label: fmtM(k+"-01"), receita:0, despesa:0 };
    m[k][t.tipo==="receita"?"receita":"despesa"] += t.valor;
  });
  return Object.values(m).sort((a,b) => a.label < b.label ? -1 : 1).slice(-6);
}

/* ═══════════════════════════════════════════════════════════════
   PRIMITIVOS DE DESIGN SYSTEM
═══════════════════════════════════════════════════════════════ */

/* Texto com hierarquia explícita */
function Txt({ size=T.s14, weight=400, color=T.t1, style={}, children }) {
  return <span style={{ fontSize:size, fontWeight:weight, color, lineHeight:1.4, ...style }}>{children}</span>;
}

/* Espaçador semântico (grid 8px) */
function Gap({ h=0, w=0 }) {
  return <div style={{ minHeight:h||undefined, minWidth:w||undefined, flexShrink:0 }}/>;
}

/* Divisor visual sutil */
function Divider({ my=0 }) {
  return <div style={{ height:1, background:T.line, margin:`${my}px 0` }}/>;
}

/* Tag de categoria — pequena pílula */
function CatTag({ cat }) {
  const m = CAT[cat] || CAT["Outros"];
  return (
    <span style={{
      display:"inline-flex", alignItems:"center", gap:4,
      padding:"2px 8px", borderRadius:T.r8,
      background: m.color+"18", border:`1px solid ${m.color}30`,
      fontSize:T.s10, fontWeight:700, color: m.color,
      letterSpacing:.4, whiteSpace:"nowrap",
    }}>
      {m.icon} {cat}
    </span>
  );
}

/* Ícone quadrado de categoria — tamanho fixo 40×40 */
function CatIcon({ cat, size=40 }) {
  const m = CAT[cat] || CAT["Outros"];
  return (
    <div style={{
      width:size, height:size, borderRadius:T.r12,
      background: m.color+"18", border:`1.5px solid ${m.color}28`,
      display:"flex", alignItems:"center", justifyContent:"center",
      fontSize:size * .44, flexShrink:0,
    }}>{m.icon}</div>
  );
}

/* Badge de tipo */
function TipoBadge({ tipo }) {
  const rec = tipo === "receita";
  return (
    <span style={{
      padding:"2px 8px", borderRadius:T.r8,
      fontSize:T.s10, fontWeight:700, letterSpacing:.5,
      background: rec ? T.grnBg : T.errBg,
      color: rec ? T.grn : T.err,
    }}>{rec ? "RECEITA" : "DESPESA"}</span>
  );
}

/* Valor monetário com sinal */
function ValorMoney({ valor, tipo, size=T.s16 }) {
  const rec = tipo === "receita";
  return (
    <Txt size={size} weight={700} color={rec ? T.grn : T.err} style={{ letterSpacing:"-0.3px", whiteSpace:"nowrap" }}>
      {rec ? "+" : "−"}{brl(valor)}
    </Txt>
  );
}

/* Barra de progresso */
function ProgressBar({ pct, color, height=5 }) {
  return (
    <div style={{ height, background:T.bg3, borderRadius:99, overflow:"hidden" }}>
      <div style={{
        height:"100%", width:`${Math.min(100,pct)}%`,
        background:`linear-gradient(90deg,${color},${color}99)`,
        borderRadius:99, transition:"width .6s cubic-bezier(.4,0,.2,1)",
      }}/>
    </div>
  );
}

/* Card container genérico */
function Card({ children, style={}, pad=T.sp16 }) {
  return (
    <div style={{
      background:T.bg1, border:`1px solid ${T.line}`,
      borderRadius:T.r16, padding:pad,
      ...style,
    }}>{children}</div>
  );
}

/* Botão primário — UMA CTA por tela, sempre vermelho */
function BtnPrimary({ label, onClick, full=false, size="md" }) {
  const [pressed, setPressed] = useState(false);
  const pad = size==="sm" ? "8px 16px" : "14px 24px";
  const fz  = size==="sm" ? T.s12 : T.s14;
  return (
    <button
      onMouseDown={()=>setPressed(true)}
      onMouseUp={()=>setPressed(false)}
      onTouchStart={()=>setPressed(true)}
      onTouchEnd={()=>setPressed(false)}
      onClick={onClick}
      style={{
        width: full?"100%":undefined,
        padding: pad, border:"none",
        borderRadius:T.r12, cursor:"pointer", fontFamily:"inherit",
        background: pressed
          ? `linear-gradient(135deg,${T.redLo},#8B1013)`
          : `linear-gradient(135deg,${T.red},${T.redLo})`,
        color:"#fff", fontSize:fz, fontWeight:800,
        letterSpacing:.8, fontFamily:"'Barlow Condensed',sans-serif",
        boxShadow: pressed ? "none" : `0 4px 20px ${T.redBg}`,
        transform: pressed ? "scale(0.97)" : "scale(1)",
        transition:"all .12s",
      }}
    >{label}</button>
  );
}

/* Botão secundário — ação secundária, sem destaque */
function BtnSecondary({ label, onClick, danger=false }) {
  return (
    <button onClick={onClick} style={{
      padding:"10px 16px", border:`1px solid ${danger ? T.errBo : T.lineHi}`,
      borderRadius:T.r12, cursor:"pointer", fontFamily:"inherit",
      background: danger ? T.errBg : T.bg2,
      color: danger ? T.err : T.t2,
      fontSize:T.s13, fontWeight:600,
      transition:"all .15s",
    }}>{label}</button>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SISTEMA DE FEEDBACK — Toast + Modal Confirmação
═══════════════════════════════════════════════════════════════ */
function Toast({ msg, ok, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 2800); return () => clearTimeout(t); }, []);
  return (
    <div style={{
      position:"absolute", top:72, left:T.sp16, right:T.sp16, zIndex:900,
      background: ok ? "#052e16" : "#450a0a",
      border:`1px solid ${ok?"#16a34a":"#dc2626"}`,
      borderRadius:T.r12, padding:`${T.sp12}px ${T.sp16}px`,
      display:"flex", alignItems:"center", gap:T.sp12,
      boxShadow:"0 16px 40px rgba(0,0,0,.7)",
      animation:"slideDown .3s cubic-bezier(.34,1.56,.64,1)",
    }}>
      <div style={{
        width:24, height:24, borderRadius:99, flexShrink:0,
        background: ok ? "#16a34a" : "#dc2626",
        display:"flex", alignItems:"center", justifyContent:"center",
        fontSize:12, color:"#fff", fontWeight:900,
      }}>{ok?"✓":"✕"}</div>
      <Txt size={T.s13} weight={600}>{msg}</Txt>
    </div>
  );
}

/* Modal de confirmação de exclusão */
function ModalConfirm({ item, onConfirm, onCancel }) {
  return (
    <div style={{
      position:"absolute", inset:0, zIndex:800,
      background:"rgba(0,0,0,.75)", backdropFilter:"blur(8px)",
      display:"flex", alignItems:"center", justifyContent:"center", padding:T.sp24,
    }}>
      <div style={{
        background:T.bg1, borderRadius:T.r20, padding:T.sp24,
        border:`1px solid ${T.lineHi}`, width:"100%",
        animation:"zoomIn .22s cubic-bezier(.34,1.56,.64,1)",
      }}>
        {/* Ícone de aviso */}
        <div style={{ textAlign:"center", marginBottom:T.sp16 }}>
          <div style={{
            width:52, height:52, borderRadius:T.r16, background:T.errBg,
            border:`1.5px solid ${T.errBo}`,
            display:"inline-flex", alignItems:"center", justifyContent:"center", fontSize:22,
          }}>🗑️</div>
        </div>
        <Txt size={T.s16} weight={800} style={{ display:"block", textAlign:"center", marginBottom:T.sp8 }}>
          Excluir lançamento?
        </Txt>
        <Txt size={T.s14} color={T.t2} style={{ display:"block", textAlign:"center", marginBottom:T.sp4 }}>
          {item.desc}
        </Txt>
        <Txt size={T.s12} color={T.t3} style={{ display:"block", textAlign:"center", marginBottom:T.sp24 }}>
          Esta ação não pode ser desfeita.
        </Txt>
        <div style={{ display:"flex", gap:T.sp8 }}>
          <button onClick={onCancel} style={{
            flex:1, padding:T.sp12+"px", border:`1px solid ${T.lineHi}`,
            borderRadius:T.r12, background:T.bg2, color:T.t2,
            fontSize:T.s13, fontWeight:700, cursor:"pointer", fontFamily:"inherit",
          }}>Cancelar</button>
          <button onClick={onConfirm} style={{
            flex:1, padding:T.sp12+"px", border:`1px solid ${T.errBo}`,
            borderRadius:T.r12, background:T.errBg, color:T.err,
            fontSize:T.s13, fontWeight:800, cursor:"pointer", fontFamily:"inherit",
          }}>Excluir</button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MODAL DE LANÇAMENTO
   UX: bottom sheet, campos com foco automático, validação inline
═══════════════════════════════════════════════════════════════ */
function ModalLancamento({ editData, onSave, onClose }) {
  const [form, setForm] = useState(
    editData || { data:hoje(), tipo:"receita", cat:"Funilaria", desc:"", valor:"" }
  );
  const [erros, setErros] = useState({});
  const valorRef = useRef(null);
  const cats = form.tipo === "receita" ? CAT_REC : CAT_DESP;

  useEffect(() => { setTimeout(() => valorRef.current?.focus(), 320); }, []);

  const set = (k, v) => {
    setForm(f => ({ ...f, [k]:v, ...(k==="tipo"?{cat:v==="receita"?"Funilaria":"Materiais"}:{}) }));
    if (erros[k]) setErros(e => ({ ...e, [k]:null }));
  };

  const salvar = () => {
    const e = {};
    if (!form.valor || +form.valor <= 0) e.valor = "Informe um valor válido";
    if (!form.desc.trim())               e.desc  = "Informe a descrição do serviço";
    if (Object.keys(e).length) { setErros(e); return; }
    onSave(form);
  };

  const isEdit = !!(editData?.id);

  return (
    <div style={{
      position:"absolute", inset:0, zIndex:500,
      background:"rgba(0,0,0,.82)", backdropFilter:"blur(14px)",
      display:"flex", flexDirection:"column", justifyContent:"flex-end",
    }}>
      <div style={{
        background:T.bg0,
        borderRadius:`${T.r24}px ${T.r24}px 0 0`,
        borderTop:`2px solid ${T.red}`,
        padding:`${T.sp8}px ${T.sp16}px ${T.sp40}px`,
        maxHeight:"92%", overflowY:"auto",
        animation:"slideUp .3s cubic-bezier(.34,1.56,.64,1)",
      }}>
        {/* Handle + fechar */}
        <div style={{ display:"flex", flexDirection:"column", alignItems:"center", marginBottom:T.sp16 }}>
          <div style={{ width:40, height:4, background:T.bg3, borderRadius:99, marginBottom:T.sp16 }}/>
          <div style={{ width:"100%", display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
            <div>
              <Txt size={T.s10} weight={800} color={T.red} style={{ letterSpacing:2, display:"block", marginBottom:4 }}>
                ESTUDIO JR
              </Txt>
              <Txt size={T.s20} weight={900} style={{ fontFamily:"'Barlow Condensed',sans-serif", letterSpacing:"-.3px" }}>
                {isEdit ? "EDITAR LANÇAMENTO" : "NOVO LANÇAMENTO"}
              </Txt>
            </div>
            <button onClick={onClose} style={{
              background:T.bg2, border:`1px solid ${T.line}`,
              width:36, height:36, borderRadius:99, cursor:"pointer",
              color:T.t2, fontSize:16,
              display:"flex", alignItems:"center", justifyContent:"center",
            }}>✕</button>
          </div>
        </div>

        {/* Toggle tipo — hierarquia: decisão principal primeiro */}
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:T.sp8, background:T.bg2, borderRadius:T.r12, padding:4, marginBottom:T.sp24 }}>
          {[["receita","💰 Receita",T.grn],["despesa","📤 Despesa",T.err]].map(([v,l,c])=>(
            <button key={v} onClick={()=>set("tipo",v)} style={{
              padding:T.sp12+"px", border:"none", borderRadius:T.r8,
              fontWeight:800, fontSize:T.s13, cursor:"pointer", fontFamily:"inherit",
              transition:"all .18s",
              background: form.tipo===v ? `${c}20` : "transparent",
              color: form.tipo===v ? c : T.t3,
              outline: form.tipo===v ? `1.5px solid ${c}50` : "1.5px solid transparent",
            }}>{l}</button>
          ))}
        </div>

        {/* Valor — maior destaque visual (mais importante) */}
        <div style={{ marginBottom:T.sp20 }}>
          <label style={{ fontSize:T.s10, fontWeight:800, color:T.t2, letterSpacing:1.5, textTransform:"uppercase", display:"block", marginBottom:T.sp8 }}>
            Valor
          </label>
          <div style={{ position:"relative" }}>
            <span style={{
              position:"absolute", left:T.sp16, top:"50%", transform:"translateY(-50%)",
              fontSize:T.s20, fontWeight:900, color:T.t3,
              fontFamily:"'Barlow Condensed',sans-serif",
            }}>R$</span>
            <input
              ref={valorRef}
              type="number" inputMode="decimal" placeholder="0,00"
              value={form.valor} onChange={e=>set("valor",e.target.value)}
              style={{
                width:"100%", boxSizing:"border-box",
                paddingLeft:52, paddingRight:T.sp16, paddingTop:T.sp16, paddingBottom:T.sp16,
                background:T.bg2,
                border:`1.5px solid ${erros.valor ? T.err : form.tipo==="receita" ? T.grnBo : T.errBo}`,
                borderRadius:T.r12, color: form.tipo==="receita" ? T.grn : T.err,
                fontSize:T.s32, fontWeight:900, outline:"none", fontFamily:"'Barlow Condensed',sans-serif",
                letterSpacing:"-1px",
              }}
            />
          </div>
          {erros.valor && <Txt size={T.s12} color={T.err} style={{ display:"block", marginTop:T.sp4 }}>⚠ {erros.valor}</Txt>}
        </div>

        {/* Categorias — grid 2 colunas, seleção visual clara */}
        <div style={{ marginBottom:T.sp20 }}>
          <label style={{ fontSize:T.s10, fontWeight:800, color:T.t2, letterSpacing:1.5, textTransform:"uppercase", display:"block", marginBottom:T.sp8 }}>
            Categoria
          </label>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:T.sp8 }}>
            {cats.map(c => {
              const m = CAT[c] || CAT["Outros"];
              const sel = form.cat === c;
              return (
                <button key={c} onClick={()=>set("cat",c)} style={{
                  display:"flex", alignItems:"center", gap:T.sp8,
                  padding:`${T.sp10}px ${T.sp12}px`, border:"none", borderRadius:T.r12,
                  cursor:"pointer", fontFamily:"inherit", textAlign:"left",
                  transition:"all .15s",
                  background: sel ? `${m.color}18` : T.bg2,
                  outline: sel ? `2px solid ${m.color}60` : `2px solid transparent`,
                }}>
                  <span style={{ fontSize:T.s16 }}>{m.icon}</span>
                  <Txt size={T.s12} weight={700} color={sel ? m.color : T.t2}>{c}</Txt>
                </button>
              );
            })}
          </div>
        </div>

        {/* Descrição */}
        <div style={{ marginBottom:T.sp16 }}>
          <label style={{ fontSize:T.s10, fontWeight:800, color:T.t2, letterSpacing:1.5, textTransform:"uppercase", display:"block", marginBottom:T.sp8 }}>
            Descrição do serviço
          </label>
          <input
            placeholder="Ex.: Funilaria completa — Civic 2022"
            value={form.desc} onChange={e=>set("desc",e.target.value)}
            style={{
              width:"100%", boxSizing:"border-box",
              padding:`${T.sp12}px ${T.sp16}px`,
              background:T.bg2,
              border:`1.5px solid ${erros.desc ? T.err : T.line}`,
              borderRadius:T.r12, color:T.t1, fontSize:T.s14, outline:"none", fontFamily:"inherit",
            }}
          />
          {erros.desc && <Txt size={T.s12} color={T.err} style={{ display:"block", marginTop:T.sp4 }}>⚠ {erros.desc}</Txt>}
        </div>

        {/* Data */}
        <div style={{ marginBottom:T.sp24 }}>
          <label style={{ fontSize:T.s10, fontWeight:800, color:T.t2, letterSpacing:1.5, textTransform:"uppercase", display:"block", marginBottom:T.sp8 }}>
            Data
          </label>
          <input type="date" value={form.data} onChange={e=>set("data",e.target.value)}
            style={{
              width:"100%", boxSizing:"border-box",
              padding:`${T.sp12}px ${T.sp16}px`,
              background:T.bg2, border:`1.5px solid ${T.line}`,
              borderRadius:T.r12, color:T.t1, fontSize:T.s14, outline:"none", fontFamily:"inherit",
            }}
          />
        </div>

        {/* CTA — única ação primária do formulário */}
        <BtnPrimary label={isEdit ? "SALVAR ALTERAÇÕES" : "ADICIONAR LANÇAMENTO"} onClick={salvar} full/>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   NAVEGAÇÃO INFERIOR
   UX: área de toque mínima 44×44px, label + ícone sempre
═══════════════════════════════════════════════════════════════ */
const NAV_TABS = [
  { id:"inicio",    label:"Início",
    Icon: a => <svg width="22" height="22" fill="none" stroke={a?T.red:"#555"} strokeWidth={a?2:1.6} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z"/><path d="M9 21v-8h6v8"/></svg> },
  { id:"extrato",   label:"Extrato",
    Icon: a => <svg width="22" height="22" fill="none" stroke={a?T.red:"#555"} strokeWidth={a?2:1.6} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M8 8h8M8 12h5M8 16h3"/></svg> },
  { id:"relatorio", label:"Relatório",
    Icon: a => <svg width="22" height="22" fill="none" stroke={a?T.red:"#555"} strokeWidth={a?2:1.6} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M18 20V10M12 20V4M6 20v-6"/></svg> },
];

function BottomNav({ aba, setAba }) {
  return (
    <div style={{
      position:"absolute", bottom:0, left:0, right:0, zIndex:100,
      background:`${T.bg0}F8`, backdropFilter:"blur(24px)",
      borderTop:`1px solid ${T.line}`,
      display:"flex", paddingBottom:24, paddingTop:T.sp8,
    }}>
      {NAV_TABS.map(tab => (
        <button key={tab.id} onClick={()=>setAba(tab.id)} style={{
          flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:T.sp4,
          background:"none", border:"none", cursor:"pointer",
          padding:`${T.sp8}px 0`, minHeight:44, /* touch target */
          fontFamily:"inherit",
        }}>
          <tab.Icon active={aba===tab.id}/>
          <Txt
            size={T.s10} weight={aba===tab.id?800:500}
            color={aba===tab.id?T.red:"#555"}
            style={{ letterSpacing:1, fontFamily:"'Barlow Condensed',sans-serif", transition:"color .2s" }}
          >{tab.label.toUpperCase()}</Txt>
          {aba===tab.id && <div style={{ position:"absolute", bottom:0, width:28, height:2.5, background:T.red, borderRadius:"2px 2px 0 0" }}/>}
        </button>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ITEM DE TRANSAÇÃO
   UX: toque para expandir ações → reduz poluição visual
       área de toque mínima 44px, feedback visual ao tocar
═══════════════════════════════════════════════════════════════ */
function TransacaoRow({ t, onEdit, onDelete, compact=false }) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);

  return (
    <div style={{
      background: hover && !compact ? T.bg2 : T.bg1,
      border:`1px solid ${open ? T.lineHi : T.line}`,
      borderRadius:T.r16, overflow:"hidden",
      transition:"border-color .2s, background .15s",
    }}
      onMouseEnter={()=>setHover(true)}
      onMouseLeave={()=>setHover(false)}
    >
      {/* Linha principal — toque mínimo 52px */}
      <div
        style={{ display:"flex", alignItems:"center", gap:T.sp12, padding:`${T.sp10}px ${T.sp14}px`, cursor:compact?"default":"pointer", minHeight:52 }}
        onClick={()=>!compact&&setOpen(v=>!v)}
      >
        <CatIcon cat={t.cat} size={40}/>

        {/* Info — hierarquia: desc > categoria/data */}
        <div style={{ flex:1, minWidth:0 }}>
          <Txt size={T.s14} weight={600} style={{ display:"block", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", marginBottom:T.sp4 }}>
            {t.desc}
          </Txt>
          <div style={{ display:"flex", alignItems:"center", gap:T.sp8 }}>
            <Txt size={T.s12} color={T.t2}>{fmtD(t.data)}</Txt>
            <span style={{ color:T.t3, fontSize:T.s10 }}>·</span>
            <CatTag cat={t.cat}/>
          </div>
        </div>

        {/* Valor — destaque maior */}
        <div style={{ textAlign:"right", flexShrink:0 }}>
          <ValorMoney valor={t.valor} tipo={t.tipo}/>
          {!compact && (
            <Txt size={T.s10} color={T.t3} style={{ display:"block", marginTop:T.sp4 }}>
              {open ? "▲ fechar" : "▼ ações"}
            </Txt>
          )}
        </div>
      </div>

      {/* Ações expandíveis — só aparecem quando necessário */}
      {open && !compact && (
        <div style={{
          padding:`${T.sp12}px ${T.sp16}px ${T.sp16}px`,
          borderTop:`1px solid ${T.line}`,
          display:"flex", gap:T.sp8,
          animation:"fadeIn .18s ease",
        }}>
          <button onClick={()=>onEdit(t)} style={{
            flex:1, padding:`${T.sp10}px`, border:`1px solid ${T.lineHi}`,
            borderRadius:T.r8, background:T.bg2, color:T.t2,
            fontSize:T.s13, fontWeight:700, cursor:"pointer", fontFamily:"inherit",
            minHeight:40,
          }}>✏️ Editar</button>
          <button onClick={()=>onDelete(t)} style={{
            flex:1, padding:`${T.sp10}px`, border:`1px solid ${T.errBo}`,
            borderRadius:T.r8, background:T.errBg, color:T.err,
            fontSize:T.s13, fontWeight:700, cursor:"pointer", fontFamily:"inherit",
            minHeight:40,
          }}>🗑️ Excluir</button>
        </div>
      )}
    </div>
  );
}

/* Estado vazio — nunca deixar o usuário sem orientação */
function EmptyState({ icon, title, sub, action, onAction }) {
  return (
    <div style={{ textAlign:"center", padding:`${T.sp40}px ${T.sp24}px` }}>
      <div style={{ fontSize:44, marginBottom:T.sp16, opacity:.6 }}>{icon}</div>
      <Txt size={T.s16} weight={700} style={{ display:"block", marginBottom:T.sp8 }}>{title}</Txt>
      <Txt size={T.s14} color={T.t2} style={{ display:"block", marginBottom:action ? T.sp24 : 0, lineHeight:1.6 }}>{sub}</Txt>
      {action && <BtnPrimary label={action} onClick={onAction} size="sm"/>}
    </div>
  );
}

/* Secção com label + barra lateral vermelha */
function SecLabel({ label, right }) {
  return (
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:T.sp10 }}>
      <div style={{ display:"flex", alignItems:"center", gap:T.sp8 }}>
        <div style={{ width:3, height:14, background:T.red, borderRadius:99 }}/>
        <Txt size={T.s10} weight={800} color={T.t2} style={{ letterSpacing:2, textTransform:"uppercase" }}>{label}</Txt>
      </div>
      {right}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   COMPONENTES DE RELATÓRIO
═══════════════════════════════════════════════════════════════ */
function SecaoOrigem({ title, itens, total, tipo }) {
  const rec = tipo === "receita";
  return (
    <Card>
      <SecLabel label={title}/>
      {itens.length === 0
        ? <Txt size={T.s13} color={T.t3} style={{ display:"block", textAlign:"center", padding:`${T.sp16}px 0` }}>Sem dados neste período.</Txt>
        : itens.map((item, i) => {
            const pct = total > 0 ? (item.value / total * 100) : 0;
            const m = CAT[item.name] || CAT["Outros"];
            return (
              <div key={item.name} style={{ marginBottom: i < itens.length-1 ? T.sp16 : 0 }}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:T.sp8, alignItems:"center" }}>
                  <div style={{ display:"flex", alignItems:"center", gap:T.sp8 }}>
                    <span style={{ fontSize:T.s16 }}>{m.icon}</span>
                    <Txt size={T.s13} weight={600}>{item.name}</Txt>
                  </div>
                  <div style={{ display:"flex", alignItems:"center", gap:T.sp12 }}>
                    <Txt size={T.s13} weight={700} color={rec ? T.grn : T.err}>{brl(item.value)}</Txt>
                    <Txt size={T.s12} color={T.t3} style={{ minWidth:28, textAlign:"right" }}>{pct.toFixed(0)}%</Txt>
                  </div>
                </div>
                <ProgressBar pct={pct} color={m.color}/>
              </div>
            );
          })
      }
    </Card>
  );
}

function GraficoPizza({ title, dados, total }) {
  return (
    <Card>
      <SecLabel label={title}/>
      <div style={{ display:"flex", alignItems:"center", gap:T.sp8 }}>
        <ResponsiveContainer width="50%" height={148}>
          <PieChart>
            <Pie data={dados} cx="50%" cy="50%" innerRadius={36} outerRadius={64} dataKey="value" paddingAngle={4}>
              {dados.map((e,i) => { const m=CAT[e.name]||CAT["Outros"]; return <Cell key={i} fill={m.color}/>; })}
            </Pie>
            <Tooltip
              contentStyle={{ background:T.bg2, border:`1px solid ${T.line}`, borderRadius:T.r8, fontSize:T.s12, color:T.t1 }}
              formatter={v=>[brl(v)]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div style={{ flex:1, display:"flex", flexDirection:"column", gap:T.sp8 }}>
          {dados.map(e => {
            const m = CAT[e.name]||CAT["Outros"];
            const pct = total > 0 ? ((e.value/total)*100).toFixed(0) : 0;
            return (
              <div key={e.name} style={{ display:"flex", alignItems:"center", gap:T.sp8 }}>
                <div style={{ width:8, height:8, borderRadius:2, background:m.color, flexShrink:0 }}/>
                <Txt size={T.s11} color={T.t2} style={{ flex:1, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                  {e.name}
                </Txt>
                <Txt size={T.s12} weight={800} style={{ whiteSpace:"nowrap" }}>{pct}%</Txt>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════════
   APP PRINCIPAL
═══════════════════════════════════════════════════════════════ */
export default function EstudioJR() {
  const [transacoes, setTransacoes] = useState(SEED);
  const [aba, setAba]               = useState("inicio");
  const [modal, setModal]           = useState(false);
  const [editItem, setEditItem]     = useState(null);
  const [confirmDel, setConfirmDel] = useState(null);
  const [filtro, setFiltro]         = useState("todos");
  const [saldoVis, setSaldoVis]     = useState(true);
  const [toast, setToast]           = useState(null);
  const scrollRef = useRef(null);

  /* Derivados */
  const recs    = transacoes.filter(t=>t.tipo==="receita");
  const desps   = transacoes.filter(t=>t.tipo==="despesa");
  const totRec  = recs.reduce((s,t)=>s+t.valor,0);
  const totDesp = desps.reduce((s,t)=>s+t.valor,0);
  const saldo   = totRec - totDesp;
  const margem  = totRec > 0 ? ((saldo/totRec)*100).toFixed(1) : "0.0";
  const dadosMes= agruparMes(transacoes);
  const recentes= [...transacoes].sort((a,b)=>new Date(b.data)-new Date(a.data));
  const filtradas = recentes.filter(t => filtro==="todos" ? true : t.tipo===filtro);
  const porCatRec = CAT_REC.map(c=>({name:c,value:recs.filter(t=>t.cat===c).reduce((s,t)=>s+t.valor,0)})).filter(e=>e.value>0);
  const porCatDesp= CAT_DESP.map(c=>({name:c,value:desps.filter(t=>t.cat===c).reduce((s,t)=>s+t.valor,0)})).filter(e=>e.value>0);

  /* Ações */
  const toast$ = (msg, ok=true) => setToast({msg,ok});

  const salvar = form => {
    if (editItem?.id) {
      setTransacoes(ts => ts.map(t => t.id===editItem.id ? {...form,id:t.id,valor:+form.valor} : t));
      toast$("Lançamento atualizado!");
    } else {
      setTransacoes(ts => [{ ...form, id:Date.now(), valor:+form.valor }, ...ts]);
      toast$("Lançamento adicionado!");
    }
    setModal(false); setEditItem(null);
  };

  const pedirExclusao = item => { setConfirmDel(item); };

  const confirmarExclusao = () => {
    setTransacoes(ts => ts.filter(t => t.id !== confirmDel.id));
    toast$("Lançamento removido.");
    setConfirmDel(null);
  };

  const abrirNovo   = useCallback(() => { setEditItem(null); setModal(true); }, []);
  const abrirEditar = useCallback(t => { setEditItem(t); setModal(true); }, []);

  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = 0; }, [aba]);

  /* ── RENDER ─────────────────────────────────────────────────── */
  return (
    <div style={{
      display:"flex", justifyContent:"center", alignItems:"center", minHeight:"100vh",
      background:`radial-gradient(ellipse 100% 50% at 50% -5%, #2a0000 0%, #050505 55%)`,
      fontFamily:"'Barlow','Barlow Condensed',sans-serif",
    }}>
      <link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700;800;900&family=Barlow+Condensed:wght@700;800;900&display=swap" rel="stylesheet"/>

      {/* ── Carcaça do celular ── */}
      <div style={{
        width:390, height:844,
        background:T.bg0, borderRadius:50,
        boxShadow:`0 0 0 10px #111,0 0 0 11px #1c1c1c,0 60px 120px rgba(0,0,0,.85)`,
        position:"relative", overflow:"hidden",
        display:"flex", flexDirection:"column",
      }}>
        {/* Notch */}
        <div style={{ position:"absolute",top:0,left:"50%",transform:"translateX(-50%)",width:120,height:30,background:T.bg0,borderRadius:"0 0 20px 20px",zIndex:200 }}/>

        {/* Status bar */}
        <div style={{ display:"flex", justifyContent:"space-between", padding:"12px 26px 4px", fontSize:T.s12, fontWeight:700, color:"rgba(255,255,255,.3)", zIndex:50 }}>
          <span>{new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</span>
          <span style={{ letterSpacing:2 }}>● ◉ ▮▮</span>
        </div>

        {/* Overlays */}
        {toast    && <Toast msg={toast.msg} ok={toast.ok} onDone={()=>setToast(null)}/>}
        {modal    && <ModalLancamento editData={editItem} onSave={salvar} onClose={()=>{setModal(false);setEditItem(null);}}/>}
        {confirmDel && <ModalConfirm item={confirmDel} onConfirm={confirmarExclusao} onCancel={()=>setConfirmDel(null)}/>}

        {/* Scroll principal */}
        <div ref={scrollRef} style={{ flex:1, overflowY:"auto", scrollbarWidth:"none", paddingBottom:88 }}>

          {/* ══════════════ TELA: INÍCIO ═══════════════════════ */}
          {aba==="inicio" && (
            <div style={{ padding:`0 ${T.sp16}px` }}>

              {/* Header — identificação da marca */}
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", paddingTop:T.sp8, paddingBottom:T.sp12 }}>
                <div style={{ display:"flex", alignItems:"center", gap:T.sp10 }}>
                  <div style={{ width:36, height:36, borderRadius:T.r8, background:T.redBg, border:`1.5px solid ${T.redBo}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                    <svg width="20" height="23" viewBox="0 0 24 28" fill="none">
                      <path d="M12 0L0 5v9c0 7 4.7 13.1 12 15 7.3-1.9 12-8 12-15V5L12 0z" fill={T.red} opacity={.2}/>
                      <path d="M12 3L3 7v7c0 5.3 3.6 10 9 11.5C17.4 24 21 19.3 21 14V7L12 3z" fill={T.red} opacity={.4}/>
                      <text x="12" y="17" textAnchor="middle" fill={T.red} fontSize="9" fontWeight="900" fontFamily="'Barlow Condensed',sans-serif">JR</text>
                    </svg>
                  </div>
                  <Txt size={T.s20} weight={900} style={{ fontFamily:"'Barlow Condensed',sans-serif", letterSpacing:"-.3px", lineHeight:1 }}>
                    ESTUDIO JR
                  </Txt>
                </div>
                <Txt size={T.s12} color={T.t3} weight={500}>
                  {new Date().toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit",month:"short"})}
                </Txt>
              </div>

              {/* Card saldo — info mais importante = maior destaque */}
              <div style={{
                borderRadius:T.r20,
                background:"linear-gradient(145deg,#1f0000 0%,#111111 55%,#1a0000 100%)",
                border:`1px solid ${T.lineR}`, padding:`${T.sp16}px ${T.sp16}px ${T.sp16}px`,
                position:"relative", overflow:"hidden", marginBottom:T.sp8,
              }}>
                <div style={{ position:"absolute",top:0,left:0,right:0,height:2,background:`linear-gradient(90deg,${T.red},transparent 70%)` }}/>
                <div style={{ position:"absolute",top:-40,right:-30,width:120,height:120,borderRadius:"50%",background:`radial-gradient(circle,${T.red}12,transparent 70%)`,pointerEvents:"none" }}/>

                {/* Label + toggle */}
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:T.sp4 }}>
                  <Txt size={T.s10} weight={800} color="rgba(255,255,255,.3)" style={{ letterSpacing:2 }}>SALDO DO PERÍODO</Txt>
                  <button onClick={()=>setSaldoVis(v=>!v)} style={{
                    background:"rgba(255,255,255,.06)", border:`1px solid ${T.line}`,
                    width:28, height:28, borderRadius:99, cursor:"pointer",
                    color:"rgba(255,255,255,.3)", fontSize:12,
                    display:"flex", alignItems:"center", justifyContent:"center",
                  }}>{saldoVis?"👁":"🙈"}</button>
                </div>

                {/* Valor principal */}
                <div style={{ fontFamily:"'Barlow Condensed',sans-serif", fontWeight:900, fontSize:36, color:"#fff", letterSpacing:"-2px", marginBottom:T.sp4, lineHeight:1 }}>
                  {saldoVis ? brl(saldo) : "R$\u00a0••••••"}
                </div>

                {/* Sub-info */}
                <div style={{ display:"flex", alignItems:"center", gap:T.sp8, marginBottom:T.sp12 }}>
                  <div style={{ width:6, height:6, borderRadius:99, background:saldo>=0?T.grn:T.err }}/>
                  <Txt size={T.s12} weight={700} color={saldo>=0?T.grn:T.err}>{saldo>=0?"Em lucro":"Em prejuízo"}</Txt>
                  <Txt size={T.s12} color={T.t3}>·</Txt>
                  <Txt size={T.s12} color={T.t2}>margem {margem}%</Txt>
                </div>

                {/* Grid receitas / despesas */}
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:T.sp8 }}>
                  {[
                    { label:"RECEITAS", val:totRec, cor:T.grn, bg:T.grnBg, bo:T.grnBo, seta:"↑" },
                    { label:"DESPESAS", val:totDesp, cor:T.err, bg:T.errBg, bo:T.errBo, seta:"↓" },
                  ].map(r => (
                    <div key={r.label} style={{ background:r.bg, borderRadius:T.r10, padding:`${T.sp10}px ${T.sp12}px`, border:`1px solid ${r.bo}` }}>
                      <Txt size={T.s10} weight={800} color={r.cor} style={{ display:"block", letterSpacing:1.5, marginBottom:T.sp4 }}>{r.seta} {r.label}</Txt>
                      <div style={{ fontFamily:"'Barlow Condensed',sans-serif", fontSize:T.s16, fontWeight:900, color:"#fff" }}>
                        {saldoVis ? brl(r.val) : "••••"}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Ações rápidas */}
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:T.sp8, marginBottom:T.sp8 }}>
                {[
                  { label:"Receita", icon:"💰", cor:T.grn, bg:T.grnBg, bo:T.grnBo,
                    fn:()=>{setEditItem({data:hoje(),tipo:"receita",cat:"Funilaria",desc:"",valor:""});setModal(true);} },
                  { label:"Despesa", icon:"📤", cor:T.err, bg:T.errBg, bo:T.errBo,
                    fn:()=>{setEditItem({data:hoje(),tipo:"despesa",cat:"Materiais",desc:"",valor:""});setModal(true);} },
                ].map(a => (
                  <button key={a.label} onClick={a.fn} style={{
                    display:"flex", alignItems:"center", gap:T.sp8,
                    padding:`${T.sp10}px ${T.sp12}px`, border:`1px solid ${a.bo}`,
                    borderRadius:T.r12, background:a.bg, cursor:"pointer", fontFamily:"inherit",
                    minHeight:48,
                  }}>
                    <div style={{ width:32,height:32,borderRadius:T.r8,background:`${a.cor}18`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,flexShrink:0 }}>{a.icon}</div>
                    <Txt size={T.s13} weight={800} color={a.cor} style={{ fontFamily:"'Barlow Condensed',sans-serif", letterSpacing:.3 }}>+ {a.label}</Txt>
                  </button>
                ))}
              </div>

              {/* Gráfico de receitas */}
              <Card style={{ marginBottom:T.sp8 }} pad={`${T.sp14}px ${T.sp12}px ${T.sp8}px`}>
                <SecLabel label="Receitas por mês" right={
                  <span style={{ fontSize:T.s10, fontWeight:800, color:T.red, letterSpacing:1, background:T.redBg, padding:"2px 8px", borderRadius:T.r8 }}>
                    {dadosMes.length} meses
                  </span>
                }/>
                <ResponsiveContainer width="100%" height={96}>
                  <AreaChart data={dadosMes} margin={{top:2,right:6,left:0,bottom:0}}>
                    <defs>
                      <linearGradient id="gA" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={T.red} stopOpacity={.28}/>
                        <stop offset="100%" stopColor={T.red} stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="label" tick={{fill:T.t3,fontSize:T.s10,fontWeight:700}} axisLine={false} tickLine={false}/>
                    <Tooltip contentStyle={{background:T.bg2,border:`1px solid ${T.line}`,borderRadius:T.r8,fontSize:T.s12,color:T.t1}} formatter={v=>[brl(v),"Receita"]}/>
                    <Area type="monotone" dataKey="receita" stroke={T.red} strokeWidth={2.5} fill="url(#gA)" dot={false}/>
                  </AreaChart>
                </ResponsiveContainer>
              </Card>

              {/* Últimas transações */}
              <SecLabel label="Últimos Serviços" right={
                <button onClick={()=>setAba("extrato")} style={{ background:"none", border:"none", color:T.red, fontSize:T.s11, fontWeight:800, cursor:"pointer", fontFamily:"'Barlow Condensed',sans-serif", letterSpacing:1 }}>
                  VER TUDO →
                </button>
              }/>
              <div style={{ display:"flex", flexDirection:"column", gap:T.sp8 }}>
                {recentes.length === 0
                  ? <EmptyState icon="🔧" title="Nenhum serviço registrado" sub="Adicione seu primeiro lançamento." action="LANÇAR AGORA" onAction={abrirNovo}/>
                  : recentes.slice(0,4).map(t => <TransacaoRow key={t.id} t={t} compact/>)
                }
              </div>
              <Gap h={T.sp8}/>
            </div>
          )}

          {/* ══════════════ TELA: EXTRATO ══════════════════════ */}
          {aba==="extrato" && (
            <div style={{ padding:`0 ${T.sp16}px` }}>

              {/* Header + CTA primário */}
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", paddingTop:T.sp8, paddingBottom:T.sp16 }}>
                <Txt size={T.s20} weight={900} style={{ fontFamily:"'Barlow Condensed',sans-serif", letterSpacing:"-.3px" }}>EXTRATO</Txt>
                <BtnPrimary label="+ LANÇAR" onClick={abrirNovo} size="sm"/>
              </div>

              {/* Filtros — chips horizontais rolantes */}
              <div style={{ display:"flex", gap:T.sp8, overflowX:"auto", scrollbarWidth:"none", marginBottom:T.sp12 }}>
                {[["todos","Todos"],["receita","💰 Receitas"],["despesa","📤 Despesas"]].map(([v,l])=>(
                  <button key={v} onClick={()=>setFiltro(v)} style={{
                    padding:`${T.sp8}px ${T.sp14}px`, borderRadius:T.r8,
                    border:`1px solid ${filtro===v ? T.red : T.line}`,
                    background: filtro===v ? T.redBg : T.bg1,
                    color: filtro===v ? T.red : T.t2,
                    fontSize:T.s12, fontWeight:700, cursor:"pointer", whiteSpace:"nowrap", fontFamily:"inherit",
                    minHeight:36, /* touch target */
                  }}>{l}</button>
                ))}
              </div>

              {/* Resumo de totais */}
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:T.sp8, marginBottom:T.sp16 }}>
                {[
                  { l:"Entradas", v:filtradas.filter(t=>t.tipo==="receita").reduce((s,t)=>s+t.valor,0), c:T.grn },
                  { l:"Saídas",   v:filtradas.filter(t=>t.tipo==="despesa").reduce((s,t)=>s+t.valor,0), c:T.err },
                ].map(r => (
                  <Card key={r.l} pad={`${T.sp12}px ${T.sp14}px`}>
                    <Txt size={T.s10} weight={800} color={T.t3} style={{ display:"block", letterSpacing:1.5, marginBottom:T.sp4 }}>{r.l.toUpperCase()}</Txt>
                    <div style={{ fontFamily:"'Barlow Condensed',sans-serif", fontSize:T.s18, fontWeight:900, color:r.c, letterSpacing:"-.3px" }}>
                      {brl(r.v)}
                    </div>
                  </Card>
                ))}
              </div>

              {/* Grupos de lista — seções bem definidas */}
              {(filtro==="todos"||filtro==="receita") && (
                <div style={{ marginBottom:T.sp16 }}>
                  <SecLabel label={`Receitas (${filtradas.filter(t=>t.tipo==="receita").length})`}/>
                  <div style={{ display:"flex", flexDirection:"column", gap:T.sp8 }}>
                    {filtradas.filter(t=>t.tipo==="receita").length === 0
                      ? <EmptyState icon="💰" title="Sem receitas" sub="Adicione um serviço realizado." action="LANÇAR RECEITA" onAction={()=>{setEditItem({data:hoje(),tipo:"receita",cat:"Funilaria",desc:"",valor:""});setModal(true);}}/>
                      : filtradas.filter(t=>t.tipo==="receita").map(t => (
                          <TransacaoRow key={t.id} t={t} onEdit={abrirEditar} onDelete={pedirExclusao}/>
                        ))
                    }
                  </div>
                </div>
              )}

              {(filtro==="todos"||filtro==="despesa") && (
                <div style={{ marginBottom:T.sp8 }}>
                  <SecLabel label={`Despesas (${filtradas.filter(t=>t.tipo==="despesa").length})`}/>
                  <div style={{ display:"flex", flexDirection:"column", gap:T.sp8 }}>
                    {filtradas.filter(t=>t.tipo==="despesa").length === 0
                      ? <EmptyState icon="📤" title="Sem despesas" sub="Nenhuma saída registrada." action="LANÇAR DESPESA" onAction={()=>{setEditItem({data:hoje(),tipo:"despesa",cat:"Materiais",desc:"",valor:""});setModal(true);}}/>
                      : filtradas.filter(t=>t.tipo==="despesa").map(t => (
                          <TransacaoRow key={t.id} t={t} onEdit={abrirEditar} onDelete={pedirExclusao}/>
                        ))
                    }
                  </div>
                </div>
              )}
              <Gap h={T.sp8}/>
            </div>
          )}

          {/* ══════════════ TELA: RELATÓRIO ════════════════════ */}
          {aba==="relatorio" && (
            <div style={{ padding:`0 ${T.sp16}px` }}>
              <div style={{ paddingTop:T.sp8, paddingBottom:T.sp12 }}>
                <Txt size={T.s20} weight={900} style={{ fontFamily:"'Barlow Condensed',sans-serif", letterSpacing:"-.3px", display:"block" }}>RELATÓRIO</Txt>
                <Txt size={T.s13} color={T.t2} style={{ display:"block", marginTop:T.sp4 }}>Visão financeira da oficina</Txt>
              </div>

              {/* KPIs */}
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:T.sp8, marginBottom:T.sp8 }}>
                {[
                  { l:"Receita", v:brl(totRec), c:T.grn,  i:"💰" },
                  { l:"Despesa", v:brl(totDesp), c:T.err,  i:"📤" },
                  { l:"Margem",  v:`${margem}%`, c:"#FACC15", i:"📊" },
                ].map(k => (
                  <Card key={k.l} pad={`${T.sp12}px ${T.sp10}px`} style={{ textAlign:"center" }}>
                    <div style={{ fontSize:T.s20, marginBottom:T.sp4 }}>{k.i}</div>
                    <div style={{ fontFamily:"'Barlow Condensed',sans-serif", fontSize:T.s14, fontWeight:900, color:k.c, letterSpacing:"-.2px", marginBottom:T.sp4 }}>{k.v}</div>
                    <Txt size={T.s10} weight={800} color={T.t3} style={{ letterSpacing:1 }}>{k.l.toUpperCase()}</Txt>
                  </Card>
                ))}
              </div>

              {/* Gráfico barras comparativo */}
              <Card style={{ marginBottom:T.sp8 }} pad={`${T.sp14}px ${T.sp10}px ${T.sp10}px`}>
                <SecLabel label="Receita vs Despesa — 6 meses"/>
                <ResponsiveContainer width="100%" height={152}>
                  <BarChart data={dadosMes} barGap={4} margin={{top:0,right:6,left:0,bottom:0}}>
                    <XAxis dataKey="label" tick={{fill:T.t3,fontSize:T.s10,fontWeight:700}} axisLine={false} tickLine={false}/>
                    <Tooltip contentStyle={{background:T.bg2,border:`1px solid ${T.line}`,borderRadius:T.r8,fontSize:T.s12,color:T.t1}} formatter={v=>[brl(v)]}/>
                    <Bar dataKey="receita" fill={T.grn} radius={[4,4,0,0]} name="Receita" maxBarSize={16}/>
                    <Bar dataKey="despesa" fill={T.red} radius={[4,4,0,0]} name="Despesa" maxBarSize={16}/>
                  </BarChart>
                </ResponsiveContainer>
              </Card>

              {/* Origem receitas */}
              <div style={{ marginBottom:T.sp8 }}>
                <SecaoOrigem title="Origem das Receitas" itens={porCatRec} total={totRec} tipo="receita"/>
              </div>

              {/* Destino despesas */}
              <div style={{ marginBottom:T.sp8 }}>
                <SecaoOrigem title="Destino das Despesas" itens={porCatDesp} total={totDesp} tipo="despesa"/>
              </div>

              {/* Gráficos pizza */}
              <div style={{ marginBottom:T.sp8 }}>
                <GraficoPizza title="Distribuição de Receitas" dados={porCatRec} total={totRec}/>
              </div>
              <div style={{ marginBottom:T.sp8 }}>
                <GraficoPizza title="Distribuição de Despesas" dados={porCatDesp} total={totDesp}/>
              </div>
              <Gap h={T.sp8}/>
            </div>
          )}
        </div>

        {/* FAB — ação principal flutuante, só aparece quando não há CTA primária */}
        {aba !== "extrato" && (
          <button onClick={abrirNovo} style={{
            position:"absolute", bottom:80, right:T.sp16, zIndex:80,
            width:52, height:52, borderRadius:T.r16, border:"none",
            background:`linear-gradient(135deg,${T.red},${T.redLo})`,
            color:"#fff", fontSize:24, cursor:"pointer",
            boxShadow:`0 6px 24px ${T.redBg}`,
            display:"flex", alignItems:"center", justifyContent:"center",
            fontWeight:900,
          }}>+</button>
        )}

        <BottomNav aba={aba} setAba={setAba}/>
      </div>

      <style>{`
        @keyframes slideUp   { from{opacity:0;transform:translateY(60px)}  to{opacity:1;transform:translateY(0)} }
        @keyframes slideDown { from{opacity:0;transform:translateY(-12px)} to{opacity:1;transform:translateY(0)} }
        @keyframes fadeIn    { from{opacity:0} to{opacity:1} }
        @keyframes zoomIn    { from{opacity:0;transform:scale(.88)} to{opacity:1;transform:scale(1)} }
        select option { background:${T.bg2}; color:${T.t1}; }
        input[type=date]::-webkit-calendar-picker-indicator { filter:invert(.35); }
        *::-webkit-scrollbar { display:none; }
        * { -webkit-tap-highlight-color: transparent; }
      `}</style>
    </div>
  );
}
