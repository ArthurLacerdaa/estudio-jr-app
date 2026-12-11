import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { exportarFotos } from "./fotos";

/*
  Cópia automática no celular
  ───────────────────────────
  Sempre que o app vai para o fundo (e houve mudança), grava uma cópia completa
  (dados + fotos) em Documentos/EstudioJR. A pasta Documentos NÃO é apagada
  quando o app é desinstalado, então a cópia sobrevive a uma reinstalação.
  Guarda também a cópia anterior, para o caso de a última sair com problema.
  Para restaurar: Ajustes → Restaurar → escolher o arquivo nessa pasta.
*/
const PASTA = "EstudioJR";
const CHAVE = "jr_copia_auto"; // quando foi a última cópia automática
// Cada instalação usa nomes próprios: depois de reinstalar, o Android não deixa
// mexer nos arquivos da instalação anterior (e assim eles ficam guardados).
function nomes() {
  let id = localStorage.getItem("jr_copia_id");
  if (!id) { id = new Date().toISOString().slice(0, 10) + "-" + Math.random().toString(36).slice(2, 6); localStorage.setItem("jr_copia_id", id); }
  const base = `${PASTA}/estudiojr-copia-automatica-${id}`;
  return { ATUAL: `${base}.json`, ANTERIOR: `${base}-anterior.json`, TEMP: `${base}-gravando.json` };
}

export const ultimaCopiaAuto = () => localStorage.getItem(CHAVE);
export const copiaAutoDisponivel = () => Capacitor.isNativePlatform();

async function permissao() {
  // Android 9 ou anterior pede permissão de armazenamento; nos mais novos já está liberado
  try {
    const p = await Filesystem.checkPermissions();
    if (p.publicStorage === "granted") return true;
    return (await Filesystem.requestPermissions()).publicStorage === "granted";
  } catch {
    return true;
  }
}

let rodando = false;
export async function fazerCopiaAuto(dados) {
  if (!copiaAutoDisponivel() || rodando) return false;
  if (!dados.ordens.length && !dados.lancamentos.length) return false;
  rodando = true;
  try {
    if (!(await permissao())) return false;
    const fotos = await exportarFotos(dados.ordens);
    const texto = JSON.stringify({ ...dados, fotos, copiaAutomaticaEm: new Date().toISOString() });
    const { ATUAL, ANTERIOR, TEMP } = nomes();
    const D = Directory.Documents;
    const existe = async path => { try { await Filesystem.stat({ path, directory: D }); return true; } catch { return false; } };
    // 1) grava num arquivo temporário; se falhar aqui, as cópias boas continuam intactas
    await Filesystem.writeFile({ path: TEMP, data: texto, directory: D, encoding: Encoding.UTF8, recursive: true });
    // 2) só depois de gravar: a atual vira a anterior e a nova vira a atual
    if (await existe(ATUAL)) {
      try { await Filesystem.deleteFile({ path: ANTERIOR, directory: D }); } catch { /* não existia */ }
      await Filesystem.rename({ from: ATUAL, to: ANTERIOR, directory: D, toDirectory: D });
    }
    await Filesystem.rename({ from: TEMP, to: ATUAL, directory: D, toDirectory: D });
    localStorage.setItem(CHAVE, new Date().toISOString());
    return true;
  } catch (e) {
    console.error("Falha na cópia automática", e);
    return false;
  } finally {
    rodando = false;
  }
}

// Acha a cópia automática mais nova que este app consegue ler. Serve quando os dados
// somem do app (ex.: "Limpar dados" nas configurações do Android).
export async function acharCopiaAuto() {
  if (!copiaAutoDisponivel()) return null;
  let arquivos = [];
  try { arquivos = (await Filesystem.readdir({ path: PASTA, directory: Directory.Documents })).files || []; } catch { return null; }
  const copias = arquivos
    .filter(f => /^estudiojr-copia-automatica-.*\.json$/.test(f.name) && !f.name.endsWith("-gravando.json"))
    .sort((a, b) => Number(b.mtime || 0) - Number(a.mtime || 0));
  for (const f of copias) {
    try {
      const r = await Filesystem.readFile({ path: `${PASTA}/${f.name}`, directory: Directory.Documents, encoding: Encoding.UTF8 });
      const texto = typeof r.data === "string" ? r.data : await r.data.text();
      const d = JSON.parse(texto);
      if (d?.versao === 5 && (d.ordens?.length || d.lancamentos?.length))
        return { texto, quando: d.copiaAutomaticaEm || null, servicos: d.ordens?.length || 0, lancamentos: d.lancamentos?.length || 0 };
    } catch { /* de outra instalação (sem permissão) ou arquivo ruim: tenta a próxima */ }
  }
  return null;
}
