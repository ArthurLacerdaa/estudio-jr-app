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
const ATUAL = `${PASTA}/estudiojr-copia-automatica.json`;
const ANTERIOR = `${PASTA}/estudiojr-copia-automatica-anterior.json`;
const CHAVE = "jr_copia_auto"; // quando foi a última cópia automática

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
    // a cópia atual vira a anterior
    try { await Filesystem.deleteFile({ path: ANTERIOR, directory: Directory.Documents }); } catch { /* não existia */ }
    try { await Filesystem.rename({ from: ATUAL, to: ANTERIOR, directory: Directory.Documents, toDirectory: Directory.Documents }); } catch { /* primeira vez */ }
    await Filesystem.writeFile({ path: ATUAL, data: texto, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true });
    localStorage.setItem(CHAVE, new Date().toISOString());
    return true;
  } catch (e) {
    console.error("Falha na cópia automática", e);
    return false;
  } finally {
    rodando = false;
  }
}
