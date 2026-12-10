/*
  Botão "voltar" (Android e navegador)
  ────────────────────────────────────
  Cada coisa aberta por cima (folha, serviço, foto em tela cheia) empilha uma
  entrada no histórico. O voltar desempilha e fecha só o que está por cima.
  Quem está no topo da pilha de "fechadores" tem prioridade sobre o App.
*/
const pilha = [];

export function empilharVoltar(fechar) {
  history.pushState({ jr: pilha.length + 1 }, "");
  pilha.push(fechar);
  return () => { const i = pilha.indexOf(fechar); if (i >= 0) pilha.splice(i, 1); };
}

// Chamado pelo App no popstate: devolve true se alguém da pilha tratou o voltar
export function tratarVoltar() {
  const fechar = pilha.pop();
  if (!fechar) return false;
  fechar();
  return true;
}
