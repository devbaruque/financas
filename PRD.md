# PRD — Gestor de Finanças Pessoal

| Campo | Valor |
|---|---|
| Versão do documento | 1.0 |
| Data | 10/11/2026 |
| Status | Rascunho para validação |
| Plataformas-alvo | iPhone (Safari / app na Tela de Início) e macOS (Safari / Chrome) |
| Tipo de produto | Página web estática instalável (PWA), uso pessoal, sem banco de dados |

---

## 1. Visão geral

### 1.1 Problema
Controlar o dinheiro no dia a dia costuma falhar por dois motivos opostos: ou o controle é **trabalhoso demais** (apps cheios de telas, gráficos, cadastros e login), ou é **informal demais** (memória, notas soltas), e aí as parcelas e contas fixas "somem da cabeça" e o mês aperta sem aviso.

### 1.2 Proposta de valor
> **"Saber em 5 segundos quanto eu ainda posso gastar neste mês — e nos próximos."**

Uma página simples onde eu:
- lanço um gasto do dia em poucos toques;
- cadastro uma única vez meus gastos fixos e parcelados (ex.: carro em 60x) e o app projeta todos os meses;
- cadastro meu salário e vejo, mês a mês, quanto sobra;
- guardo tudo **no meu próprio aparelho**, sem conta, sem servidor, com um botão para **exportar/importar** os dados quando trocar de dispositivo.

### 1.3 Público
Uso pessoal (uma pessoa), que usa principalmente iPhone e Mac e quer algo prático, rápido e privado.

---

## 2. Dores do usuário que o produto resolve

| # | Dor | Como o produto resolve |
|---|---|---|
| D1 | "Apps de finanças são complexos, desisto em uma semana." | Uma tela principal, um botão "+", poucos campos obrigatórios (só o valor). |
| D2 | "Esqueço das parcelas e o mês que vem aperta." | Parcelados e fixos são lançados uma vez e aparecem automaticamente em todos os meses futuros. |
| D3 | "Não sei quanto ainda posso gastar até o fim do mês." | Card principal "Disponível" + "Você pode gastar R$ X por dia". |
| D4 | "A parcela mudou (juros, renegociação) e tenho que corrigir mês a mês." | Editar a parcela de um mês e escolher aplicar **a este e aos seguintes**. |
| D5 | "Tenho medo de perder tudo ao trocar de celular." | Exportar/importar em arquivo, com lembrete de backup. |
| D6 | "Não quero meus dados financeiros em servidores de terceiros." | Nenhum dado sai do aparelho, exceto quando eu exporto. Sem login. |
| D7 | "Preciso que funcione mesmo sem internet (no mercado, no metrô)." | Funciona offline após a primeira abertura. |

---

## 3. Objetivos e não-objetivos

### 3.1 Objetivos
- **O1** — Lançar um gasto diário em **menos de 10 segundos**.
- **O2** — Ver o **disponível do mês atual** imediatamente ao abrir o app.
- **O3** — Ver a **projeção dos próximos meses** considerando parcelas e fixos.
- **O4** — Funcionar **offline** e sem cadastro/login.
- **O5** — Fazer **backup e restauração em até 2 toques** cada.

### 3.2 Não-objetivos (fora da v1)
- Sincronização automática entre aparelhos (nuvem).
- Integração com bancos, Open Finance ou leitura de extratos/notificações.
- Múltiplos usuários ou contas compartilhadas.
- Controle de investimentos, metas, orçamentos por categoria.
- Gráficos e relatórios avançados.
- Controle detalhado de fatura de cartão de crédito (fechamento/vencimento).

---

## 4. Conceitos (glossário)

| Termo | Definição |
|---|---|
| **Gasto diário** | Lançamento único, com data. Ex.: lanche, Uber, farmácia. |
| **Gasto fixo parcelado** | Série mensal com número definido de parcelas. Ex.: carro 60x, celular 12x. |
| **Gasto fixo recorrente** | Série mensal sem fim definido. Ex.: aluguel, internet, streaming, academia. |
| **Receita recorrente** | Entrada mensal, normalmente o salário. |
| **Receita extra** | Entrada pontual. Ex.: 13º, freela, reembolso. |
| **Ocorrência** | O valor de uma série em um mês específico (ex.: "parcela 3/60 do carro"). |
| **Disponível do mês** | `Receitas do mês − Fixos do mês − Diários do mês`. |

---

## 5. Requisitos funcionais

Prioridades: **P0** = obrigatório na v1 · **P1** = logo após a v1 · **P2** = futuro.

### RF01 — Lançamento rápido de gasto diário (P0)
- Botão **"+"** sempre visível na tela principal.
- Ao tocar, abre uma folha inferior com o **teclado numérico já ativo no campo de valor**.
- Campos: **valor** (obrigatório), descrição (opcional), categoria (opcional), data (padrão = hoje).
- Botão "Salvar" grande; após salvar, volta à tela do mês com o disponível já atualizado.
- Sugestão de descrições recentes (autocompletar com os últimos lançamentos) — P1.

### RF02 — Cadastro de gasto parcelado (P0)
- No mesmo formulário, alternar o tipo: **Diário · Parcelado · Fixo mensal**.
- Campos do parcelado: descrição, **valor da parcela**, **número de parcelas**, **mês da 1ª parcela** (padrão = mês atual), categoria (opcional).
- Opcional: informar o **valor total** e o app calcula a parcela (total ÷ parcelas).
- Cria **uma única série**; o app calcula as ocorrências mês a mês (não grava 60 registros).
- Na lista do mês, cada ocorrência aparece como **"Carro · parcela 3/60"**.

### RF03 — Edição de uma ocorrência com propagação (P0)
Ao tocar em uma ocorrência (ex.: parcela 3/60) e alterar o valor, o app pergunta:

- **"Este mês e os seguintes"** *(padrão)* — o novo valor passa a valer do mês editado em diante. As parcelas anteriores permanecem como estavam.
- **"Somente este mês"** — altera apenas aquela ocorrência; o mês seguinte volta ao valor vigente.

Exemplo: carro 60x de R$ 1.500,00 a partir de jan/2026. Edito a parcela 3 (mar/2026) para R$ 1.620,00 com "este e os seguintes" → jan e fev = R$ 1.500,00; mar/2026 até a parcela 60 = R$ 1.620,00.

Edições sucessivas se acumulam: se depois eu editar a parcela 10 para R$ 1.580,00 ("este e os seguintes"), então parcelas 3–9 = R$ 1.620,00 e 10–60 = R$ 1.580,00.

### RF04 — Gasto fixo recorrente sem fim (P0)
- Campos: descrição, valor mensal, mês de início, categoria (opcional).
- Mesma lógica de edição do RF03 (reajuste do aluguel a partir de um mês).
- Ação **"Encerrar a partir de [mês]"** (ex.: cancelei a academia) — o histórico anterior é mantido.

### RF05 — Receitas (P0)
- **Receita recorrente** (salário): valor, mês de início; mesma lógica de "a partir de" do RF03 para aumentos/reduções e "somente este mês" para variações (ex.: hora extra).
- **Receita extra**: valor e data, lançamento único.
- Permitir mais de uma receita recorrente (ex.: salário + aluguel recebido).

### RF06 — Tela do mês / Home (P0)
- Navegação **‹ mês anterior · Nov/2026 · próximo mês ›**, com toque no nome do mês para voltar ao mês atual.
- **Card principal: "Disponível"** em destaque (verde se positivo, vermelho se negativo).
- Resumo em uma linha: **Receitas · Fixos · Diários**.
- Lista de lançamentos do mês, agrupada em **Fixos** (parcelados + recorrentes) e **Diários** (ordenados por data, mais recente primeiro).
- Tocar em um item abre a edição; deslizar para a esquerda (ou botão) para excluir.

### RF07 — Excluir (P0)
- Gasto diário: exclui o lançamento (com confirmação).
- Ocorrência de série: perguntar **"Somente este mês"**, **"Este e os seguintes"** (encerra a série) ou **"Toda a série"**.

### RF08 — Exportar e importar dados (P0)
**Exportar**
- Botão **"Exportar backup"** em Ajustes (e atalho no aviso de backup).
- Gera um arquivo **`financas-AAAA-MM-DD.json`** com todos os dados.
- No iPhone/Mac, abre a **folha de compartilhamento nativa** (Web Share API), permitindo salvar em **Arquivos/iCloud Drive**, enviar por **AirDrop**, WhatsApp, e-mail etc.
- Se o navegador não suportar compartilhamento de arquivo: **download** do arquivo.
- Alternativa extra: **"Copiar dados"** (copia o conteúdo para a área de transferência, para colar em notas/mensagem).
- Registra a data do último backup.

**Importar**
- Botão **"Importar backup"** → seletor de arquivo (aceita `.json`); alternativa **"Colar dados"**.
- Valida o arquivo (formato e versão). Se inválido, mensagem clara e nada é alterado.
- Mostra um resumo antes de aplicar: *"Backup de 10/11/2026 com 312 lançamentos e 6 séries. Isso vai substituir os dados atuais deste aparelho."* → **Confirmar / Cancelar**.
- Antes de substituir, o app guarda uma cópia automática dos dados atuais para permitir **"Desfazer importação"** (P1).

### RF09 — Disponível por dia (P1)
- No mês atual: **"Você pode gastar R$ X por dia até o fim do mês"** = disponível ÷ dias restantes (incluindo hoje).
- Se o disponível for negativo, mostrar o valor excedido em vez da média diária.

### RF10 — Projeção dos próximos meses (P1)
- Tela/aba **"Próximos meses"**: lista dos próximos 12 meses com receitas, fixos e **disponível previsto** (sem diários futuros).
- Destaque visual para meses **negativos** ou **apertados** (ex.: disponível < 10% da receita).
- Indicar quando uma parcela termina ("Última parcela do celular em mar/2027").

### RF11 — Lembrete de backup (P1)
- Em Ajustes: **"Último backup: há N dias"**.
- Após **30 dias** sem backup (ou se nunca foi feito e há mais de 20 lançamentos), exibir um aviso discreto na home com botão "Fazer backup".

### RF12 — Categorias simples (P1)
- Lista pré-definida e editável: Alimentação, Transporte, Moradia, Saúde, Lazer, Compras, Contas, Outros.
- Na home, toque em "Diários" mostra o total por categoria no mês.

### RF13 — Futuro (P2)
- Marcar fixo como **pago** no mês.
- **Quitação/antecipação** de parcelado (encerrar a série e lançar o valor da quitação).
- Busca por descrição.
- Duplicar lançamento.
- Saldo acumulado (sobra de um mês somada ao seguinte).
- Proteção por Face ID/Touch ID (via WebAuthn) ou PIN.

---

## 6. Experiência e telas

Princípios: **mobile-first**, uma mão, poucos toques, fontes grandes, nenhuma informação que não ajude a decidir "posso gastar?".

### 6.1 Telas
1. **Mês (home)** — disponível, resumo, lista de lançamentos, botão "+".
2. **Novo/Editar lançamento** — folha inferior com tipo, valor, descrição, categoria, data/parcelas.
3. **Próximos meses** (P1) — projeção de 12 meses.
4. **Ajustes** — exportar, importar, último backup, categorias, receitas recorrentes, apagar todos os dados (com dupla confirmação).

### 6.2 Esboço da home

```
┌───────────────────────────────┐
│  ‹      Novembro 2026      ›  │
│                               │
│   Disponível                  │
│   R$ 1.284,50                 │
│   R$ 61,17 por dia até 30/11  │
│                               │
│  Receitas  Fixos     Diários  │
│  8.000,00  5.950,00  765,50   │
├───────────────────────────────┤
│  FIXOS                        │
│  Carro · 11/60      1.620,00  │
│  Aluguel            2.400,00  │
│  Celular · 5/12       350,00  │
│  ...                          │
│  DIÁRIOS                      │
│  10/11 Lanche          32,90  │
│  09/11 Mercado        214,30  │
│  ...                          │
│                               │
│                       ( + )   │
│  [ Mês ] [ Próximos ] [ ⚙︎ ]   │
└───────────────────────────────┘
```

### 6.3 Detalhes de UX
- Campo de valor com máscara de moeda (digitar `3290` → `R$ 32,90`).
- Tema claro/escuro seguindo o sistema.
- Feedback imediato ao salvar (o número do disponível se atualiza com animação curta).
- Textos em português, moeda **BRL**, datas no formato brasileiro.
- Ícone e nome próprios ao "Adicionar à Tela de Início" no iPhone, abrindo em tela cheia (sem barra do Safari).

---

## 7. Requisitos não funcionais

| # | Requisito |
|---|---|
| RNF01 | **Sem banco de dados e sem backend.** Página estática: HTML + CSS + JavaScript puro, sem etapa de build. |
| RNF02 | **Armazenamento local** no navegador (IndexedDB, com localStorage como alternativa simples). Solicitar armazenamento persistente (`navigator.storage.persist()`). |
| RNF03 | **PWA instalável** (manifest + service worker): funciona offline e pode ser adicionada à Tela de Início do iPhone e ao Dock do Mac. |
| RNF04 | **Privacidade:** nenhum dado é enviado pela rede. Sem analytics, sem rastreadores, sem cookies de terceiros. |
| RNF05 | **Precisão:** valores armazenados em **centavos (inteiros)** para evitar erros de arredondamento. |
| RNF06 | **Desempenho:** abrir e mostrar o disponível em < 1 s; suportar ao menos 10.000 lançamentos sem lentidão perceptível. |
| RNF07 | **Hospedagem gratuita com HTTPS** (GitHub Pages, Netlify ou Cloudflare Pages) — necessário para PWA/service worker no iPhone. O servidor apenas entrega os arquivos; não guarda dados. |
| RNF08 | **Compatibilidade:** Safari iOS 16.4+, Safari macOS 16+, Chrome atual. |
| RNF09 | **Acessibilidade:** contraste adequado, alvos de toque ≥ 44 px, suporte a tamanho de fonte do sistema. |

### 7.1 Atenção: armazenamento no iPhone
- O Safari pode **apagar dados de sites que não são abertos por cerca de 7 dias**. Quando a página é **adicionada à Tela de Início** e usada como app, esse risco é bem menor.
- Os dados do Safari e do app da Tela de Início ficam **separados**: deve-se usar sempre o mesmo (recomendado: o da Tela de Início).
- Apagar "Dados de sites" nos Ajustes do iPhone apaga os dados do app.
- **Mitigações no produto:** onboarding curto orientando a instalar na Tela de Início; pedido de armazenamento persistente; lembrete de backup (RF11); export fácil (RF08).

---

## 8. Modelo de dados

Arquivo de backup e estrutura interna usam o mesmo formato JSON:

```json
{
  "app": "gestor-financas",
  "versao": 1,
  "exportadoEm": "2026-11-10T08:30:00-03:00",
  "categorias": [
    { "id": "alimentacao", "nome": "Alimentação" }
  ],
  "lancamentos": [
    {
      "id": "l_8f2a",
      "tipo": "gasto",
      "data": "2026-11-10",
      "valor": 3290,
      "descricao": "Lanche",
      "categoria": "alimentacao"
    },
    {
      "id": "l_91bc",
      "tipo": "receita",
      "data": "2026-12-20",
      "valor": 400000,
      "descricao": "13º salário"
    }
  ],
  "series": [
    {
      "id": "s_carro",
      "tipo": "gasto",
      "modo": "parcelado",
      "descricao": "Carro",
      "categoria": "transporte",
      "inicio": "2026-01",
      "parcelas": 60,
      "valorBase": 150000,
      "alteracoes": [
        { "aPartirDe": "2026-03", "valor": 162000 }
      ],
      "excecoes": {
        "2026-07": 0
      },
      "fim": null
    },
    {
      "id": "s_salario",
      "tipo": "receita",
      "modo": "recorrente",
      "descricao": "Salário",
      "inicio": "2026-01",
      "parcelas": null,
      "valorBase": 800000,
      "alteracoes": [],
      "excecoes": {},
      "fim": null
    }
  ],
  "ajustes": {
    "ultimoBackup": "2026-11-10"
  }
}
```

### 8.1 Regra de cálculo do valor de uma série em um mês `M`
1. Se `M` < `inicio` → não há ocorrência.
2. Se parcelado e `M` > `inicio + parcelas − 1` → não há ocorrência.
3. Se `fim` definido e `M` > `fim` → não há ocorrência.
4. Se existe `excecoes[M]` → usar esse valor (exceção "somente este mês").
5. Senão → usar o valor da **última alteração com `aPartirDe` ≤ M**; se não houver, `valorBase`.
6. Número da parcela = meses entre `inicio` e `M` + 1.

Editar com **"este e os seguintes"** = adicionar/substituir uma entrada em `alteracoes` com `aPartirDe = M` e remover exceções de meses ≥ M.
Editar com **"somente este mês"** = gravar `excecoes[M]`.

### 8.2 Cálculo do mês
```
receitas  = Σ ocorrências de séries de receita em M + Σ receitas extras com data em M
fixos     = Σ ocorrências de séries de gasto em M
diarios   = Σ gastos diários com data em M
disponivel = receitas − fixos − diarios
porDia    = disponivel ÷ (dias restantes do mês, contando hoje)   // somente no mês atual
```

---

## 9. Regras de negócio e casos de borda

| Caso | Comportamento esperado |
|---|---|
| Parcelado que começou no passado (ex.: já paguei 10 de 60) | Permitir informar "mês da 1ª parcela" no passado **ou** "parcela atual = 11"; o app calcula o início. |
| Valor total não divisível pelas parcelas | Diferença de centavos vai para a 1ª parcela. |
| Editar parcela com "este e os seguintes" já havendo alteração posterior | A alteração posterior é mantida (vale a mais recente ≤ mês). Mostrar aviso: "Há outro reajuste a partir de [mês]". |
| Excluir "este e os seguintes" em série | Define `fim = M − 1`. |
| Mês sem receita | Disponível negativo, card vermelho; sem erro. |
| Dias restantes no mês | Usar o calendário real (28 a 31 dias); no último dia, dividir por 1. |
| Valor zero ou negativo | Não permitido em lançamentos; permitido zero como exceção "somente este mês" (ex.: parcela pulada). |
| Importar arquivo de outro app / corrompido | Rejeitar com mensagem; dados atuais intactos. |
| Importar arquivo de versão anterior | Migrar automaticamente para a versão atual. |
| Importar arquivo de versão mais nova que o app | Recusar e pedir para atualizar a página. |
| Dois aparelhos com dados diferentes | v1 não mescla: a importação **substitui**. Documentar e exibir claramente na confirmação. |

---

## 10. Critérios de aceite

**CA01 — Gasto diário**
- **Dado** que estou na home em novembro/2026 com disponível R$ 1.317,40
- **Quando** toco em "+", digito `3290`, descrição "Lanche" e salvo
- **Então** o lançamento aparece em Diários em 10/11 e o disponível passa a R$ 1.284,50.

**CA02 — Parcelado 60x**
- **Dado** que cadastro "Carro", parcela R$ 1.500,00, 60 parcelas, início jan/2026
- **Então** de jan/2026 a dez/2030 o item aparece como "Carro · n/60", e em jan/2031 não aparece mais.

**CA03 — Edição propagada da 3ª parcela**
- **Dado** o carro do CA02
- **Quando** edito a parcela 3/60 (mar/2026) para R$ 1.620,00 e escolho "Este mês e os seguintes"
- **Então** jan e fev/2026 continuam R$ 1.500,00 e mar/2026 até dez/2030 passam a R$ 1.620,00.

**CA04 — Edição pontual**
- **Quando** edito a parcela 7/60 para R$ 0,00 com "Somente este mês"
- **Então** apenas jul/2026 fica zerado; ago/2026 volta a R$ 1.620,00.

**CA05 — Salário com aumento**
- **Dado** salário R$ 8.000,00 desde jan/2026
- **Quando** edito o de mar/2027 para R$ 8.800,00 com "Este mês e os seguintes"
- **Então** a projeção mostra R$ 8.000,00 até fev/2027 e R$ 8.800,00 a partir de mar/2027.

**CA06 — Exportar no iPhone, importar no Mac**
- **Dado** dados no app do iPhone
- **Quando** toco em "Exportar backup" e envio por AirDrop/Arquivos ao Mac
- **E** no Mac toco em "Importar backup", seleciono o arquivo e confirmo
- **Então** o Mac mostra exatamente os mesmos lançamentos, séries e disponíveis.

**CA07 — Offline**
- **Dado** que o app já foi aberto uma vez
- **Quando** estou em modo avião
- **Então** consigo abrir, lançar e consultar normalmente.

**CA08 — Arquivo inválido**
- **Quando** importo um arquivo qualquer que não é backup do app
- **Então** vejo "Arquivo inválido" e meus dados não mudam.

---

## 11. Métricas de sucesso (uso pessoal)
- Usar o app **pelo menos 5 dias por semana** após o primeiro mês.
- Tempo médio para lançar um gasto diário **≤ 10 s**.
- **Zero** perda de dados (backup feito ao menos 1× por mês).
- Nenhum mês "surpresa": o disponível previsto no início do mês difere do real apenas pelos gastos diários.

---

## 12. Roadmap

| Fase | Escopo |
|---|---|
| **v1 (MVP)** | RF01–RF08: lançamento rápido, parcelados, fixos, receitas, edição com propagação, home do mês, exclusão, exportar/importar, PWA offline. |
| **v1.1** | RF09–RF12: disponível por dia, projeção de 12 meses, lembrete de backup, categorias, autocompletar descrições, desfazer importação. |
| **Futuro** | RF13 (pago, quitação, busca, saldo acumulado, Face ID) + ideias: backup automático em pasta do iCloud Drive escolhida pelo usuário (File System Access, onde suportado), mesclagem de dados entre aparelhos, exportar CSV para planilha, controle de cartão de crédito por fatura. |

---

## 13. Riscos e decisões em aberto

### 13.1 Riscos
| Risco | Impacto | Mitigação |
|---|---|---|
| iOS apagar dados do navegador | Alto | Instalar na Tela de Início, `storage.persist()`, lembrete de backup. |
| Usuário esquecer de fazer backup | Alto | Aviso após 30 dias; export em 2 toques. |
| Divergência entre iPhone e Mac (usar os dois ao mesmo tempo) | Médio | v1 assume um aparelho "principal"; importação substitui com confirmação clara. Mesclagem fica para o futuro. |
| Página hospedada fora do ar | Baixo | Dados não dependem do servidor; app instalado continua funcionando offline. |

### 13.2 Decisões em aberto
1. **Saldo acumulado:** a sobra de um mês deve somar ao disponível do mês seguinte? (Proposta v1: **não** — cada mês é independente, mais simples de entender.)
2. **Cartão de crédito:** compras no cartão entram no mês da compra ou no mês da fatura? (Proposta v1: mês da compra; parcelado no cartão = cadastrar como parcelado.)
3. **Onde hospedar:** GitHub Pages (recomendado, gratuito) ou outro.
4. **Proteção de acesso:** é necessário PIN/Face ID na v1? (Proposta: não; o aparelho já é protegido.)
5. **Arquivo de backup protegido por senha (criptografado)?** (Proposta: P2.)
