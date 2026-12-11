import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";

const blobParaBase64 = blob => new Promise((ok, erro) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(",")[1]);
  r.onerror = erro;
  r.readAsDataURL(blob);
});

// Compartilha um arquivo (WhatsApp, Drive, e-mail…). No navegador sem suporte, baixa o arquivo.
export async function compartilharArquivo(nome, blob, titulo, texto) {
  if (Capacitor.isNativePlatform()) {
    const ehTexto = blob.type.startsWith("application/json") || blob.type.startsWith("text/");
    const r = await Filesystem.writeFile({
      path: nome,
      data: ehTexto ? await blob.text() : await blobParaBase64(blob),
      directory: Directory.Cache,
      ...(ehTexto ? { encoding: Encoding.UTF8 } : {}),
    });
    try {
      await Share.share({ title: titulo, url: r.uri, dialogTitle: titulo, ...(texto ? { text: texto } : {}) });
    } catch (e) {
      if (/cancel/i.test(String(e?.message || e))) return false;
      throw e;
    }
    return true;
  }
  const arquivo = new File([blob], nome, { type: blob.type });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], title: titulo, ...(texto ? { text: texto } : {}) }); return true; }
    catch (e) { if (e.name === "AbortError") return false; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return true;
}

export function abrirWhatsApp(fone, texto = "") {
  let d = String(fone || "").replace(/\D/g, "").replace(/^0+/, ""); // "011 9…" → "11 9…"
  if (d.length <= 11) d = "55" + d;
  window.open(`https://wa.me/${d}${texto ? "?text=" + encodeURIComponent(texto) : ""}`, "_blank");
}
