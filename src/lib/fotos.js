import { useEffect, useState } from "react";

/*
  Fotos dos serviços
  ──────────────────
  As fotos ficam no IndexedDB, que aguenta centenas de megas. O localStorage
  (onde ficam os outros dados) tem só uns 5 MB e enchia com poucas fotos.
  No serviço fica só a lista: [{ id, etapa: "antes" | "durante" | "depois" }].
  Fotos antigas (campo "url" com a imagem dentro) continuam funcionando até
  serem migradas.
*/

export const ETAPAS = [
  { id: "antes", nome: "Antes" },
  { id: "durante", nome: "Durante" },
  { id: "depois", nome: "Depois" },
];

const BANCO = "estudiojr", LOJA = "fotos";
let conexao = null;

function abrir() {
  if (conexao) return conexao;
  conexao = new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { conexao = null; erro(r.error); };
  });
  return conexao;
}

async function operar(modo, fn) {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const tx = db.transaction(LOJA, modo);
    const req = fn(tx.objectStore(LOJA));
    tx.oncomplete = () => ok(req?.result);
    tx.onerror = () => erro(tx.error);
    tx.onabort = () => erro(tx.error);
  });
}

const cache = new Map();
let seq = 0;
const novoIdFoto = () => `f${Date.now().toString(36)}${(seq++ % 1000).toString(36)}`;

export async function guardarFoto(dataUrl, id = novoIdFoto()) {
  await operar("readwrite", s => s.put(dataUrl, id));
  cache.set(id, dataUrl);
  return id;
}

export async function lerFoto(id) {
  if (cache.has(id)) return cache.get(id);
  const v = await operar("readonly", s => s.get(id));
  if (v) cache.set(id, v);
  return v || null;
}

export async function apagarFotos(ids) {
  try {
    const guardado = JSON.parse(localStorage.getItem("jr_antes_restaurar") || "null");
    const usadas = new Set((guardado?.ordens || []).flatMap(o => (o.fotos || []).map(f => f.id)));
    ids = ids.filter(id => !usadas.has(id));
  } catch { /* sem dados guardados */ }
  if (!ids.length) return;
  await operar("readwrite", s => { ids.forEach(id => s.delete(id)); });
  ids.forEach(id => cache.delete(id));
}

// Todas as fotos usadas pelos serviços, para a cópia de segurança
export async function exportarFotos(ordens) {
  const out = {};
  for (const o of ordens) for (const f of o.fotos || []) if (f.id && !out[f.id]) out[f.id] = await lerFoto(f.id);
  return out;
}

export async function importarFotos(mapa = {}) {
  for (const [id, url] of Object.entries(mapa)) if (url) await guardarFoto(url, id);
}

// Leva para o IndexedDB as fotos que ainda estão dentro dos dados (versões antigas)
export async function migrarFotos(ordens) {
  let mudou = false;
  const novas = [];
  for (const o of ordens) {
    const lista = [...(o.fotos || [])];
    if (o.antes) lista.unshift({ url: o.antes, etapa: "antes" });
    if (o.depois) lista.push({ url: o.depois, etapa: "depois" });
    const fotos = [];
    for (const f of lista) {
      if (f.url) { fotos.push({ id: await guardarFoto(f.url), etapa: f.etapa }); mudou = true; }
      else fotos.push(f);
    }
    if (o.antes || o.depois) mudou = true;
    const { antes, depois, ...resto } = o;
    novas.push({ ...resto, fotos });
  }
  return mudou ? novas : null;
}

export function useFoto(f) {
  const [url, setUrl] = useState(() => f?.url || (f?.id && cache.get(f.id)) || null);
  useEffect(() => {
    let vivo = true;
    if (f?.url) setUrl(f.url);
    else if (f?.id) lerFoto(f.id).then(u => vivo && setUrl(u)).catch(() => {});
    else setUrl(null);
    return () => { vivo = false; };
  }, [f?.id, f?.url]);
  return url;
}

// Foto de capa: a primeira do "depois"; se não houver, a primeira de qualquer etapa
export const capaDe = o => {
  const fs = o.fotos || [];
  return fs.find(f => f.etapa === "depois") || fs.find(f => f.etapa === "antes") || fs[0] ||
    (o.depois ? { url: o.depois } : o.antes ? { url: o.antes } : null);
};

export function comprimirFoto(arquivo, max = 1280) {
  return new Promise((ok, erro) => {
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
}
