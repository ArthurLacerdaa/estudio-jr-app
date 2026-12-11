# Estúdio JR

App de gestão para uma oficina de pintura e funilaria, feito para o dia a dia de quem trabalha na oficina e não quer planilha: cada carro que entra vira um serviço, o dinheiro que entra e sai fica no caixa, e o app mostra o que falta receber, o que falta pagar e como o mês está indo.

Funciona sem internet e sem servidor: os dados ficam no próprio celular. Roda como app Android (Capacitor) ou no navegador.

## O que o app faz

**Serviços (um por carro)**
- Carro, placa, cliente e WhatsApp; ao digitar a placa ou o nome, completa com os dados de serviços anteriores
- Itens do orçamento, valor combinado e situação: aguardando, em andamento, pronto, entregue
- Fotos de antes, durante e depois, com comparação antes × depois
- Orçamento e recibo em PDF com a logo e a assinatura da oficina, para mandar ao cliente
- Mensagens prontas de WhatsApp: orçamento, carro pronto, lembrete de pagamento
- Ficha do cliente: serviços, carros, quanto já pagou e quanto deve

**Dinheiro**
- Entradas com forma de pagamento (Pix, dinheiro, cartão) e gastos por categoria
- A receber, agrupado por prazo (atrasados, vencem hoje, próximos 7 dias), com cobrança pelo WhatsApp
- Ao entregar o carro sem receber, combina a data de pagamento (7, 15, 30 dias ou outra data)
- Contas a pagar com vencimento e contas fixas que se repetem todo mês (aluguel, energia, ajudante)
- "Contas do mês": quanto ainda falta entrar para pagar as contas
- Meta de faturamento do mês

**Resumo**
- Frases automáticas sobre o mês, comparando com o mesmo período do mês anterior
- Gráfico de 6 meses: entrou, saiu e linha de lucro
- Serviços entregues: quanto já foi pago e quanto falta receber
- Há quanto tempo estão devendo, por faixa de atraso
- De onde veio o dinheiro, como foi recebido e para onde foi

**Proteção dos dados**
- Cópia automática em `Documentos/EstudioJR` sempre que o app vai para o fundo (só no Android)
- Cópia manual para guardar no Drive ou mandar pelo WhatsApp, com lembrete semanal
- Restauração da cópia, com opção de desfazer
- Desfazer nas ações do dia a dia (excluir, receber, pagar)

## Tecnologias

- React 18 + Vite
- Capacitor 6 (Android): Filesystem, Share e App
- Recharts para os gráficos e jsPDF para os PDFs
- Dados em `localStorage`; fotos em IndexedDB

## Rodando no computador

```bash
npm install
npm run dev
```

Abra o endereço que o Vite mostrar. Para ver o app preenchido com dados fictícios, acrescente `?demo` ao endereço (só no modo de desenvolvimento). Para simular o celular, use o modo de dispositivo do navegador (F12 → ícone de celular).

## Gerando o APK

Requisitos: Node.js, Android Studio (SDK e Java 17).

```bash
npm run cap:sync
cd android
./gradlew assembleRelease
```

O APK sai em `android/app/build/outputs/apk/release/app-release.apk`.

**Assinatura:** a chave de release fica fora do projeto, em `~/.gradle/gradle.properties`:

```properties
ESTUDIOJR_STORE_FILE=C:/caminho/para/a/chave.jks
ESTUDIOJR_STORE_PASSWORD=...
ESTUDIOJR_KEY_ALIAS=...
ESTUDIOJR_KEY_PASSWORD=...
```

Sem essas linhas, o APK de release sai sem assinatura. Use sempre a mesma chave: só assim uma versão nova instala por cima da anterior sem perder os dados. A chave e as senhas nunca vão para o git.

## Onde ficam os dados

Tudo fica no celular, dentro do app. Os dados se perdem se o app for desinstalado ou se os dados dele forem apagados nas configurações do Android. Por isso:

- a cópia automática em `Documentos/EstudioJR` continua lá mesmo depois de desinstalar o app. Depois de reinstalar, use **Restaurar** e escolha o arquivo nessa pasta;
- para ter uma cópia fora do celular, use **Ajustes → Fazer cópia → Salvar no Drive**.

## Estrutura

```
src/
  App.jsx            navegação, folhas (formulários) e ações
  screens/           Início, Serviços, detalhe do serviço, Caixa, Resumo
  components/        formulários, fotos, assinatura, peças da interface
  lib/
    calc.js          contas: a receber, a pagar, resumo do mês, gráficos
    store.js         formato dos dados, migração de versões antigas, contas fixas
    copiaAuto.js     cópia automática em Documentos/EstudioJR
    pdf.js           orçamento e recibo
    demo.js          dados fictícios para testar
android/             projeto Android (Capacitor)
```
