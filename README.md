# Finanças — gestor pessoal

Página simples para controlar gastos do dia, parcelas, fixos e salário.
Sem cadastro, sem servidor: **os dados ficam só no aparelho** e você leva para outro aparelho com o backup.

Detalhes do produto: [PRD.md](PRD.md).

## Arquivos

| Arquivo | Para quê |
|---|---|
| `index.html` | A página |
| `styles.css` | Visual (claro/escuro automático) |
| `core.js` | Cálculos: parcelas, reajustes, disponível do mês, backup |
| `app.js` | Telas e botões |
| `sw.js` | Faz funcionar sem internet |
| `manifest.webmanifest`, `icons/` | Nome e ícone ao instalar na Tela de Início |

## Testar no Mac

Na pasta do projeto, rode:

```bash
python3 -m http.server 8765
```

Depois abra http://localhost:8765 no navegador.

## Publicar grátis (GitHub Pages)

O iPhone precisa de um endereço **https** para instalar o app e funcionar offline.

1. Crie uma conta em github.com (se ainda não tiver).
2. Crie um repositório novo (ex.: `financas`). Pode ser **público**: o código não contém nenhum dado seu.
3. Clique em **Add file → Upload files** e envie: `index.html`, `styles.css`, `core.js`, `app.js`, `sw.js`, `manifest.webmanifest` e a pasta `icons`.
4. Vá em **Settings → Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)` e salve.
5. Em 1–2 minutos o app estará em `https://SEU-USUARIO.github.io/financas/`.

## Instalar no iPhone

1. Abra o endereço no **Safari**.
2. Toque em **Compartilhar** → **Adicionar à Tela de Início**.
3. Use sempre pelo ícone da Tela de Início. Os dados do ícone e os do Safari são **separados**, e o iOS pode apagar dados de sites abertos só no Safari que ficam alguns dias sem uso.

No Mac (Safari 17+): **Arquivo → Adicionar ao Dock**.

## Backup e troca de aparelho

- **Ajustes e backup → Exportar backup**: gera `financas-AAAA-MM-DD.json`. Salve no iCloud Drive ou mande por AirDrop.
- No outro aparelho: **Importar arquivo de backup**. Os dados atuais daquele aparelho são **substituídos** (dá para desfazer logo em seguida).
- O app avisa quando o último backup tiver mais de 30 dias.

## Publicar uma nova versão

Ao alterar qualquer arquivo, aumente o número em `sw.js` (`financas-v1` → `financas-v2`) e envie os arquivos de novo. O app atualiza na segunda vez que for aberto. Os dados não são afetados.
