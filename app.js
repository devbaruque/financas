/* Interface do Gestor de Finanças. Regras de cálculo ficam em core.js. */
(function () {
  'use strict';

  const C = window.Core;
  const CHAVE = 'gestor-financas:dados';
  const CHAVE_ANTERIOR = 'gestor-financas:antes-da-importacao';
  const CHAVE_DICA_INSTALAR = 'gestor-financas:dica-instalar-fechada';

  // ---------- Utilidades ----------

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const brl = (centavos) => formatador.format(centavos / 100);

  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const partesMes = (m) => m.split('-').map(Number);
  const nomeMes = (m) => {
    const [a, mm] = partesMes(m);
    const n = MESES[mm - 1];
    return `${n[0].toUpperCase()}${n.slice(1)} ${a}`;
  };
  const mesCurto = (m) => {
    const [a, mm] = partesMes(m);
    return `${MESES_CURTOS[mm - 1]}/${a}`;
  };
  const dataCurta = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  const dataLonga = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

  const hoje = () => C.hojeISO();
  const mesHoje = () => C.mesDeData(hoje());

  const ls = {
    get(k) {
      try { return localStorage.getItem(k); } catch (e) { return null; }
    },
    set(k, v) {
      try { localStorage.setItem(k, v); return true; } catch (e) { return false; }
    },
    del(k) {
      try { localStorage.removeItem(k); } catch (e) { /* ignora */ }
    },
  };

  const ehIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const ehInstalado = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

  // ---------- Estado ----------

  let dados = carregar();
  let mesVisto = mesHoje();
  let aba = 'mes';
  let form = null; // contexto da folha aberta

  function carregar() {
    const texto = ls.get(CHAVE);
    if (!texto) return C.dadosVazios();
    try {
      return C.validarDados(JSON.parse(texto));
    } catch (e) {
      ls.set(`${CHAVE}:ilegivel:${Date.now()}`, texto);
      setTimeout(() => toast('Não foi possível ler os dados salvos. Uma cópia foi guardada.'), 600);
      return C.dadosVazios();
    }
  }

  let pediuPersistencia = false;
  function salvar() {
    if (!ls.set(CHAVE, JSON.stringify(dados))) {
      toast('Não foi possível salvar neste aparelho. Faça um backup agora.');
    }
    if (!pediuPersistencia && navigator.storage && navigator.storage.persist) {
      pediuPersistencia = true;
      navigator.storage.persist().catch(() => {});
    }
  }

  // ---------- Renderização ----------

  function render() {
    $$('.abas button').forEach((b) => b.classList.toggle('ativa', b.dataset.aba === aba));
    $('#fab').hidden = aba !== 'mes';
    if (aba === 'mes') renderMes();
    else if (aba === 'proximos') renderProximos();
    else renderAjustes();
  }

  function linhaItem({ acao, attrs, nome, sub, valor, entrada }) {
    return `<button type="button" class="item" data-acao="${acao}" ${attrs}>
      <div class="principal"><div class="nome">${esc(nome)}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>
      <div class="quantia${entrada ? ' entrada' : ''}">${entrada ? '+ ' : ''}${brl(valor)}</div>
    </button>`;
  }

  function nomeCategoria(id) {
    const c = dados.categorias.find((x) => x.id === id);
    return c ? c.nome : '';
  }

  function subSerie(item) {
    const s = item.serie;
    const partes = [];
    if (s.modo === 'parcelado') partes.push(`Parcela ${item.parcela}/${s.parcelas}`);
    else partes.push(s.tipo === 'receita' ? 'Todo mês' : 'Fixo mensal');
    if (s.categoria) partes.push(esc(nomeCategoria(s.categoria)));
    let html = partes.join(' · ');
    if (item.excecao) html += ' <span class="etiqueta">só este mês</span>';
    return html;
  }

  function avisosHome() {
    let html = '';
    if (ehIOS && !ehInstalado() && !ls.get(CHAVE_DICA_INSTALAR)) {
      html += `<div class="aviso info"><div class="texto"><strong>Instale na Tela de Início</strong>
        Assim o app abre em tela cheia e o iPhone não apaga seus dados. Toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.</div>
        <button type="button" class="fechar" data-acao="fechar-dica-instalar" aria-label="Fechar aviso">×</button></div>`;
    }
    const total = dados.lancamentos.length + dados.series.length;
    const ultimo = dados.ajustes.ultimoBackup;
    const dias = ultimo ? C.diasEntre(ultimo, hoje()) : null;
    if ((ultimo && dias >= 30) || (!ultimo && total >= 20)) {
      const msg = ultimo ? `Seu último backup foi há ${dias} dias.` : 'Você ainda não fez nenhum backup.';
      html += `<div class="aviso"><div class="texto"><strong>Hora de fazer backup</strong>${msg} Guarde uma cópia para não perder seus dados.
        <br><button type="button" class="acao" data-acao="ir-ajustes">Fazer backup agora</button></div></div>`;
    }
    return html;
  }

  function renderMes() {
    const r = C.resumoMes(dados, mesVisto);
    const atual = mesHoje();
    const ehAtual = mesVisto === atual;

    $('#topo').innerHTML = `
      <button type="button" class="nav-mes" data-acao="mes-anterior" aria-label="Mês anterior">‹</button>
      <button type="button" class="titulo-mes" data-acao="mes-hoje">${nomeMes(mesVisto)}${ehAtual ? '' : '<small>voltar para hoje</small>'}</button>
      <button type="button" class="nav-mes" data-acao="mes-proximo" aria-label="Próximo mês">›</button>`;

    let linhaDia = '';
    if (ehAtual) {
      const restantes = C.diasRestantes(hoje());
      const ultimoDia = `${C.diasNoMes(atual)}/${atual.slice(5, 7)}`;
      linhaDia =
        r.disponivel >= 0
          ? `Você pode gastar <strong>${brl(Math.floor(r.disponivel / restantes))}</strong> por dia até ${ultimoDia}`
          : `Você passou <strong>${brl(-r.disponivel)}</strong> do que tinha para este mês`;
    } else if (mesVisto > atual) {
      linhaDia = 'Previsão: receitas menos fixos e parcelas';
    }

    const vazioTotal = dados.series.length === 0 && dados.lancamentos.length === 0;

    const lista = (itens, render) => (itens.length ? `<div class="lista">${itens.map(render).join('')}</div>` : '');
    const itemSerie = (i) =>
      linhaItem({
        acao: 'editar-serie',
        attrs: `data-id="${esc(i.serie.id)}" data-mes="${i.mes}"`,
        nome: i.serie.descricao,
        sub: subSerie(i),
        valor: i.valor,
        entrada: i.serie.tipo === 'receita',
      });
    const itemLanc = (i) => {
      const l = i.lancamento;
      const sub = [dataCurta(l.data), l.tipo === 'receita' ? 'Receita extra' : esc(nomeCategoria(l.categoria))].filter(Boolean).join(' · ');
      return linhaItem({
        acao: 'editar-lancamento',
        attrs: `data-id="${esc(l.id)}"`,
        nome: l.descricao,
        sub,
        valor: l.valor,
        entrada: l.tipo === 'receita',
      });
    };
    const itemReceita = (i) => (i.origem === 'serie' ? itemSerie(i) : itemLanc(i));

    const secao = (titulo, total, conteudo) =>
      conteudo ? `<section class="secao"><h2>${titulo}<span>${brl(total)}</span></h2>${conteudo}</section>` : '';

    $('#conteudo').innerHTML = `
      ${avisosHome()}
      <section class="destaque" style="margin-top:12px">
        <div class="rotulo">Disponível${ehAtual ? '' : ' no mês'}</div>
        <div class="valor ${r.disponivel < 0 ? 'negativo' : 'positivo'}">${brl(r.disponivel)}</div>
        ${linhaDia ? `<div class="por-dia">${linhaDia}</div>` : ''}
        <div class="resumo">
          <div><span>Receitas</span><strong>${brl(r.receitas)}</strong></div>
          <div><span>Fixos</span><strong>${brl(r.fixos)}</strong></div>
          <div><span>Do dia</span><strong>${brl(r.diarios)}</strong></div>
        </div>
      </section>
      ${
        vazioTotal
          ? `<section class="boas-vindas"><h2>Comece em 3 passos</h2><ol>
              <li>Toque em <strong>+</strong> → <strong>Receita</strong> → <strong>Todo mês</strong> e lance seu salário.</li>
              <li>Lance seus <strong>parcelados</strong> (carro, celular…) e <strong>fixos</strong> (aluguel, internet…).</li>
              <li>No dia a dia, toque em <strong>+</strong> e lance cada gasto. Pronto!</li>
            </ol></section>`
          : ''
      }
      ${secao('Fixos e parcelas', r.fixos, lista(r.itens.fixos, itemSerie))}
      ${secao('Gastos do dia', r.diarios, lista(r.itens.diarios, itemLanc))}
      ${secao('Receitas', r.receitas, lista(r.itens.receitas, itemReceita))}
      ${!vazioTotal && !r.itens.fixos.length && !r.itens.diarios.length && !r.itens.receitas.length ? '<p class="vazio">Nenhum lançamento neste mês.</p>' : ''}
      ${r.itens.pausados.length
        ? `<section class="secao pausadas"><h2>Pausadas<span>fora das contas</span></h2>${lista(r.itens.pausados, itemReceita)}</section>`
        : ''}
    `;
  }

  function renderProximos() {
    $('#topo').innerHTML = '<h1 class="titulo-pagina">Próximos meses</h1>';
    const inicio = mesHoje();
    let html = '<p class="explica">Quanto deve sobrar em cada mês, já descontando fixos, parcelas e gastos lançados. Toque em um mês para ver os detalhes.</p>';

    for (let i = 0; i < 12; i++) {
      const m = C.somarMeses(inicio, i);
      const r = C.resumoMes(dados, m);
      const apertado = r.disponivel >= 0 && r.receitas > 0 && r.disponivel < r.receitas * 0.1;
      const classe = r.disponivel < 0 ? 'no-vermelho' : apertado ? 'apertado' : '';
      const ultimas = dados.series.filter((s) => s.tipo === 'gasto' && s.modo === 'parcelado' && !s.pausado && C.ultimoMes(s) === m && C.ocorrencia(s, m));
      const nota = ultimas.length
        ? `<div class="nota">Última parcela: ${ultimas.map((s) => esc(s.descricao)).join(', ')}</div>`
        : '';
      const partes = [`Receitas ${brl(r.receitas)}`, `Fixos ${brl(r.fixos)}`];
      if (r.diarios) partes.push(`Do dia ${brl(r.diarios)}`);
      html += `<button type="button" class="mes-card ${classe}" data-acao="abrir-mes" data-mes="${m}">
        <div class="linha1"><span>${nomeMes(m)}${i === 0 ? ' (atual)' : ''}</span><span class="quantia ${r.disponivel < 0 ? 'negativo' : ''}">${brl(r.disponivel)}</span></div>
        <div class="linha2">${partes.join(' · ')}${apertado ? ' · <span class="alerta-txt">mês apertado</span>' : ''}</div>
        ${nota}
      </button>`;
    }
    $('#conteudo').innerHTML = html;
  }

  function renderAjustes() {
    $('#topo').innerHTML = '<h1 class="titulo-pagina">Ajustes e backup</h1>';
    const ultimo = dados.ajustes.ultimoBackup;
    const dias = ultimo ? C.diasEntre(ultimo, hoje()) : null;
    const textoUltimo = !ultimo
      ? 'Você ainda não fez nenhum backup.'
      : dias === 0
        ? 'Último backup: <strong>hoje</strong>.'
        : `Último backup: <strong>há ${dias} dia${dias === 1 ? '' : 's'}</strong> (${dataLonga(ultimo)}).`;
    const podeCompartilhar = !!(navigator.share && navigator.canShare);
    const temAnterior = !!ls.get(CHAVE_ANTERIOR);

    $('#conteudo').innerHTML = `
      <section class="painel">
        <h2>Backup dos dados</h2>
        <p>Seus dados ficam só neste aparelho. Exporte um arquivo de backup para guardar no iCloud Drive ou levar para outro aparelho. ${textoUltimo}</p>
        <div class="pilha">
          ${podeCompartilhar ? '<button type="button" class="btn primario" data-acao="compartilhar">Exportar backup (AirDrop, Arquivos…)</button>' : ''}
          <button type="button" class="btn ${podeCompartilhar ? '' : 'primario'}" data-acao="baixar">Baixar arquivo de backup</button>
          <button type="button" class="btn" data-acao="copiar">Copiar dados como texto</button>
        </div>
      </section>

      <section class="painel">
        <h2>Restaurar backup</h2>
        <p>Abra um arquivo <strong>financas-….json</strong> exportado em outro aparelho. Os dados atuais deste aparelho serão substituídos.</p>
        <div class="pilha">
          <button type="button" class="btn" data-acao="importar-arquivo">Importar arquivo de backup</button>
          <button type="button" class="btn" data-acao="colar">Colar dados copiados</button>
          ${temAnterior ? '<button type="button" class="btn sutil" data-acao="desfazer-importacao">Desfazer última importação</button>' : ''}
        </div>
      </section>

      <section class="painel">
        <h2>Neste aparelho</h2>
        <p>${dados.lancamentos.length} lançamento(s) do dia e ${dados.series.length} fixo(s), parcelado(s) ou receita(s) mensal(is).</p>
        <p id="status-armazenamento"></p>
        ${ehIOS && !ehInstalado() ? '<p>💡 Para o iPhone não apagar seus dados, use o app pela <strong>Tela de Início</strong> (Compartilhar → Adicionar à Tela de Início).</p>' : ''}
        <button type="button" class="btn perigo" data-acao="apagar-tudo">Apagar todos os dados</button>
      </section>
      <p class="rodape">Nada é enviado para a internet. Funciona sem conexão.</p>
    `;

    if (navigator.storage && navigator.storage.persisted) {
      navigator.storage.persisted().then((ok) => {
        const el = $('#status-armazenamento');
        if (el) el.innerHTML = ok ? 'Armazenamento protegido: <strong>sim</strong>.' : 'Armazenamento protegido: <strong>não</strong> — mantenha seus backups em dia.';
      }).catch(() => {});
    }
  }

  // ---------- Avisos e diálogos ----------

  let timerToast = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('visivel');
    clearTimeout(timerToast);
    timerToast = setTimeout(() => el.classList.remove('visivel'), 2600);
  }

  /** Mostra opções e devolve o `valor` escolhido (ou null se cancelar). */
  function perguntar({ titulo, mensagem, opcoes, cancelar = 'Cancelar' }) {
    return new Promise((resolve) => {
      const el = $('#dialogo');
      el.innerHTML = `<div class="dialogo-caixa" role="alertdialog" aria-modal="true" aria-labelledby="dlg-titulo">
        <h3 id="dlg-titulo">${esc(titulo)}</h3>
        ${mensagem ? `<p>${esc(mensagem).replace(/\n/g, '<br>')}</p>` : ''}
        <div class="dialogo-botoes">
          ${opcoes.map((o, i) => `<button type="button" class="btn ${o.estilo || ''}" data-i="${i}">${esc(o.rotulo)}</button>`).join('')}
          ${cancelar ? `<button type="button" class="btn sutil" data-i="-1">${esc(cancelar)}</button>` : ''}
        </div></div>`;
      el.classList.add('aberto');
      const fim = (v) => {
        el.classList.remove('aberto');
        el.onclick = null;
        document.removeEventListener('keydown', tecla);
        resolve(v);
      };
      const tecla = (e) => {
        if (e.key === 'Escape') fim(null);
      };
      document.addEventListener('keydown', tecla);
      el.onclick = (e) => {
        const b = e.target.closest('button[data-i]');
        if (b) {
          const i = Number(b.dataset.i);
          fim(i < 0 ? null : opcoes[i].valor);
        } else if (e.target === el && cancelar) fim(null);
      };
      const primeiro = el.querySelector('button');
      if (primeiro) primeiro.focus({ preventScroll: true });
    });
  }

  const avisar = (titulo, mensagem) => perguntar({ titulo, mensagem, opcoes: [{ rotulo: 'OK', valor: true, estilo: 'primario' }], cancelar: null });

  // ---------- Folha (formulário) ----------

  function abrirFolha(html) {
    const f = $('#folha');
    f.innerHTML = html;
    f.scrollTop = 0;
    f.classList.add('aberta');
    $('#folha-fundo').classList.add('aberto');
    document.body.classList.add('travado');
  }

  function fecharFolha() {
    $('#folha').classList.remove('aberta');
    $('#folha-fundo').classList.remove('aberto');
    document.body.classList.remove('travado');
    if (document.activeElement) document.activeElement.blur();
    form = null;
  }

  const TIPOS = {
    'gasto-dia': { grupo: 'gasto', rotulo: 'Do dia', exemplo: 'Ex.: Lanche' },
    'gasto-parcelado': { grupo: 'gasto', rotulo: 'Parcelado', exemplo: 'Ex.: Carro' },
    'gasto-fixo': { grupo: 'gasto', rotulo: 'Fixo mensal', exemplo: 'Ex.: Aluguel' },
    'receita-unica': { grupo: 'receita', rotulo: 'Uma vez', exemplo: 'Ex.: 13º, freela' },
    'receita-mensal': { grupo: 'receita', rotulo: 'Todo mês', exemplo: 'Ex.: Salário' },
  };

  function sugestoesDescricao() {
    const vistos = new Set();
    const lista = [];
    const todos = [...dados.lancamentos].sort((a, b) => (b.criadoEm || 0) - (a.criadoEm || 0));
    for (const l of todos) {
      const d = (l.descricao || '').trim();
      if (d && !vistos.has(d.toLowerCase())) {
        vistos.add(d.toLowerCase());
        lista.push(d);
      }
      if (lista.length >= 40) break;
    }
    return `<datalist id="sugestoes">${lista.map((d) => `<option value="${esc(d)}">`).join('')}</datalist>`;
  }

  function opcoesCategoria(sel) {
    return `<option value="">Sem categoria</option>${dados.categorias
      .map((c) => `<option value="${esc(c.id)}"${c.id === sel ? ' selected' : ''}>${esc(c.nome)}</option>`)
      .join('')}`;
  }

  function opcoesMesAno(m) {
    const [a, mm] = partesMes(m);
    const anoHoje = Number(hoje().slice(0, 4));
    const anos = [];
    for (let y = Math.min(a, anoHoje - 6); y <= Math.max(a, anoHoje + 6); y++) anos.push(y);
    return {
      meses: MESES_CURTOS.map((n, i) => `<option value="${i + 1}"${i + 1 === mm ? ' selected' : ''}>${n}</option>`).join(''),
      anos: anos.map((y) => `<option value="${y}"${y === a ? ' selected' : ''}>${y}</option>`).join(''),
    };
  }

  function htmlCampoValor(valor, rotulo = 'Valor') {
    return `<label class="campo-valor"><span id="rotulo-valor">${rotulo}</span>
      <input id="f-valor" type="text" inputmode="numeric" autocomplete="off" enterkeyhint="done" placeholder="R$ 0,00"
        value="${valor ? brl(valor) : ''}" data-centavos="${valor || 0}" aria-label="Valor"></label>`;
  }

  function cabecalhoFolha(titulo) {
    return `<div class="folha-cabeca">
      <button type="button" class="link" data-acao="fechar-folha">Cancelar</button>
      <h2>${titulo}</h2>
      <button type="button" class="link forte" data-acao="salvar-form">Salvar</button>
    </div>`;
  }

  /** Novo lançamento ou edição de lançamento único (gasto do dia / receita extra). */
  function abrirLancamento(lancamento) {
    const editando = !!lancamento;
    const tipo = editando ? (lancamento.tipo === 'receita' ? 'receita-unica' : 'gasto-dia') : 'gasto-dia';
    const dataPadrao = mesVisto === mesHoje() ? hoje() : `${mesVisto}-01`;
    const { meses, anos } = opcoesMesAno(mesVisto);
    form = { modo: editando ? 'editar-lancamento' : 'novo', tipo, id: editando ? lancamento.id : null };

    abrirFolha(`
      ${cabecalhoFolha(editando ? 'Editar' : 'Novo lançamento')}
      ${editando ? '' : `
        <div class="seg" id="seg-grupo">
          <button type="button" data-grupo="gasto">Gasto</button>
          <button type="button" data-grupo="receita">Receita</button>
        </div>
        <div class="seg" id="seg-tipo"></div>`}
      ${htmlCampoValor(editando ? lancamento.valor : 0)}
      <div class="grupo-campos">
        <label class="campo" data-para="gasto-parcelado"><span>Valor digitado é o total</span><input id="f-total" type="checkbox"></label>
        <label class="campo"><span>Descrição</span><input id="f-desc" type="text" list="sugestoes" autocomplete="off" maxlength="60" value="${editando ? esc(lancamento.descricao) : ''}"></label>
        <label class="campo" data-para="gasto-dia gasto-parcelado gasto-fixo"><span>Categoria</span><select id="f-cat">${opcoesCategoria(editando ? lancamento.categoria : '')}</select></label>
        <label class="campo" data-para="gasto-dia receita-unica"><span>Data</span><input id="f-data" type="date" value="${editando ? lancamento.data : dataPadrao}"></label>
        <div class="campo" data-para="gasto-parcelado"><span>Parcela</span>
          <div class="duplo"><input id="f-parc-atual" type="text" inputmode="numeric" value="1" aria-label="Parcela atual"> de
          <input id="f-parc-total" type="text" inputmode="numeric" placeholder="12" aria-label="Total de parcelas"></div></div>
        <div class="campo" data-para="gasto-parcelado gasto-fixo receita-mensal"><span id="rotulo-mes">A partir de</span>
          <div class="duplo"><select id="f-mes" aria-label="Mês">${meses}</select><select id="f-ano" aria-label="Ano">${anos}</select></div></div>
      </div>
      <p class="resumo-form" id="f-resumo"></p>
      <p class="erro-form" id="f-erro" hidden></p>
      ${sugestoesDescricao()}
      ${editando ? `<div class="pilha btn-excluir">
        ${lancamento.tipo === 'gasto' ? botaoPausar(lancamento) : ''}
        <button type="button" class="btn perigo" data-acao="excluir-form">Excluir lançamento</button></div>` : ''}
    `);
    ligarCampos();
    aplicarTipo();
    if (!editando) $('#f-valor').focus();
  }

  /** Edição de uma ocorrência de série (parcela, fixo ou receita mensal) em um mês. */
  function abrirOcorrencia(serieId, mes) {
    const s = dados.series.find((x) => x.id === serieId);
    if (!s) return;
    const oc = C.ocorrencia(s, mes);
    if (!oc) return;
    form = { modo: 'ocorrencia', tipo: s.tipo === 'gasto' ? 'ocorrencia-gasto' : 'ocorrencia-receita', serieId, mes, valorOriginal: oc.valor };

    const fim = C.ultimoMes(s);
    const info =
      s.modo === 'parcelado'
        ? `Parcela ${oc.parcela} de ${s.parcelas} · ${mesCurto(mes)}<br>de ${mesCurto(s.inicio)} a ${mesCurto(fim)}`
        : `${s.tipo === 'receita' ? 'Receita mensal' : 'Fixo mensal'} · ${mesCurto(mes)}<br>desde ${mesCurto(s.inicio)}${fim ? ` até ${mesCurto(fim)}` : ''}`;
    const infoPausa = s.pausado ? '<br><span class="etiqueta">pausada</span>' : '';

    abrirFolha(`
      ${cabecalhoFolha('Editar')}
      <p class="info-serie">${info}${infoPausa}</p>
      ${htmlCampoValor(oc.valor, s.modo === 'parcelado' ? 'Valor da parcela' : 'Valor neste mês')}
      <div class="grupo-campos">
        <label class="campo"><span>Descrição</span><input id="f-desc" type="text" autocomplete="off" maxlength="60" value="${esc(s.descricao)}"></label>
        ${s.tipo === 'gasto' ? `<label class="campo"><span>Categoria</span><select id="f-cat">${opcoesCategoria(s.categoria)}</select></label>` : ''}
      </div>
      <p class="resumo-form">Ao mudar o valor, você escolhe se vale só para este mês ou para este e os seguintes.</p>
      <p class="erro-form" id="f-erro" hidden></p>
      <div class="pilha btn-excluir">
        ${s.tipo === 'gasto' ? botaoPausar(s) : ''}
        <button type="button" class="btn perigo" data-acao="excluir-form">Excluir…</button>
      </div>
    `);
    ligarCampos();
  }

  const botaoPausar = (item) =>
    `<button type="button" class="btn" data-acao="pausar-form">${item.pausado ? 'Retomar despesa' : 'Pausar despesa'}</button>`;

  /** Pausa ou retoma a despesa aberta na folha (descarta edições não salvas). */
  function alternarPausa() {
    if (!form) return;
    const item =
      form.modo === 'ocorrencia'
        ? dados.series.find((x) => x.id === form.serieId)
        : dados.lancamentos.find((x) => x.id === form.id);
    if (!item) return fecharFolha();
    if (item.pausado) delete item.pausado;
    else item.pausado = true;
    salvar();
    fecharFolha();
    render();
    toast(item.pausado ? 'Despesa pausada' : 'Despesa retomada');
  }

  function ligarCampos() {
    const valor = $('#f-valor');
    valor.addEventListener('input', () => {
      const digitos = valor.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 11);
      valor.dataset.centavos = digitos || '0';
      valor.value = digitos ? brl(Number(digitos)) : '';
      atualizarResumo();
    });
    valor.addEventListener('focus', () => valor.select());
    $$('#folha input, #folha select').forEach((el) => {
      if (el !== valor) {
        el.addEventListener('input', atualizarResumo);
        el.addEventListener('change', atualizarResumo);
      }
    });
    $$('#f-parc-atual, #f-parc-total').forEach((el) =>
      el.addEventListener('input', () => {
        el.value = el.value.replace(/\D/g, '').slice(0, 3);
      })
    );
  }

  function aplicarTipo() {
    if (!form) return;
    const info = TIPOS[form.tipo];
    $$('#folha [data-para]').forEach((el) => {
      el.hidden = !el.dataset.para.split(' ').includes(form.tipo);
    });
    const segGrupo = $('#seg-grupo');
    if (segGrupo && info) {
      $$('button', segGrupo).forEach((b) => b.classList.toggle('ativo', b.dataset.grupo === info.grupo));
      $('#seg-tipo').innerHTML = Object.entries(TIPOS)
        .filter(([, t]) => t.grupo === info.grupo)
        .map(([k, t]) => `<button type="button" data-tipo="${k}" class="${k === form.tipo ? 'ativo' : ''}">${t.rotulo}</button>`)
        .join('');
    }
    if (info) $('#f-desc').placeholder = info.exemplo;
    const rotuloMes = $('#rotulo-mes');
    if (rotuloMes) rotuloMes.textContent = form.tipo === 'gasto-parcelado' ? 'Nesse mês de' : 'A partir de';
    atualizarResumo();
  }

  const lerValor = () => Number($('#f-valor').dataset.centavos || 0);
  const lerInteiro = (sel) => parseInt(($(sel) || {}).value, 10);
  const lerMes = () => `${$('#f-ano').value}-${String($('#f-mes').value).padStart(2, '0')}`;

  function atualizarResumo() {
    const el = $('#f-resumo');
    if (!el || !form || form.modo === 'ocorrencia') return;
    const total = $('#f-total');
    $('#rotulo-valor').textContent = form.tipo === 'gasto-parcelado' && total && total.checked ? 'Valor total da compra' : form.tipo === 'gasto-parcelado' ? 'Valor da parcela' : 'Valor';
    const v = lerValor();
    let texto = '';
    if (form.tipo === 'gasto-parcelado') {
      const n = lerInteiro('#f-parc-total');
      const p = lerInteiro('#f-parc-atual') || 1;
      if (v > 0 && n > 0 && p <= n) {
        const mes = lerMes();
        const inicio = C.somarMeses(mes, -(p - 1));
        const fim = C.somarMeses(inicio, n - 1);
        const parcela = total.checked ? Math.floor(v / n) : v;
        texto = `${n}x de ${brl(parcela)} · de ${mesCurto(inicio)} a ${mesCurto(fim)}`;
        if (total.checked && v % n) texto += ` (1ª parcela ${brl(parcela + (v - parcela * n))})`;
        if (!total.checked) texto += ` · total ${brl(v * n)}`;
      } else if (n > 0 && p > n) {
        texto = 'A parcela atual não pode ser maior que o total de parcelas.';
      } else {
        texto = 'Informe o valor e o número de parcelas.';
      }
    } else if (form.tipo === 'gasto-fixo' || form.tipo === 'receita-mensal') {
      if (v > 0) texto = `${brl(v)} todo mês a partir de ${mesCurto(lerMes())}, até você encerrar.`;
    }
    el.textContent = texto;
    el.hidden = !texto;
  }

  function mostrarErro(msg) {
    const el = $('#f-erro');
    el.textContent = msg;
    el.hidden = false;
  }

  async function salvarFormulario() {
    if (!form) return;
    if (form.modo === 'ocorrencia') return salvarOcorrencia();

    const v = lerValor();
    const descricao = $('#f-desc').value.trim();
    const categoria = $('#f-cat') ? $('#f-cat').value || null : null;
    if (v <= 0) return mostrarErro('Digite um valor.');

    if (form.tipo === 'gasto-dia' || form.tipo === 'receita-unica') {
      const data = $('#f-data').value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return mostrarErro('Escolha uma data.');
      const tipo = form.tipo === 'receita-unica' ? 'receita' : 'gasto';
      const campos = {
        tipo,
        data,
        valor: v,
        descricao: descricao || (tipo === 'receita' ? 'Receita extra' : 'Gasto'),
        categoria: tipo === 'gasto' ? categoria : null,
      };
      if (form.modo === 'editar-lancamento') {
        const l = dados.lancamentos.find((x) => x.id === form.id);
        if (l) Object.assign(l, campos);
      } else {
        dados.lancamentos.push({ id: C.novoId('l'), ...campos, criadoEm: Date.now() });
      }
      mesVisto = C.mesDeData(data);
    } else if (form.tipo === 'gasto-parcelado') {
      const n = lerInteiro('#f-parc-total');
      const p = lerInteiro('#f-parc-atual') || 1;
      if (!(n >= 1 && n <= 600)) return mostrarErro('Informe o número de parcelas (1 a 600).');
      if (p < 1 || p > n) return mostrarErro('A parcela atual deve estar entre 1 e o total.');
      if ($('#f-total').checked && v < n) return mostrarErro('O valor total é pequeno demais para tantas parcelas.');
      dados.series.push(
        C.novoParcelado({
          descricao: descricao || 'Parcelado',
          categoria,
          valor: v,
          ehTotal: $('#f-total').checked,
          parcelas: n,
          parcelaAtual: p,
          mes: lerMes(),
        })
      );
    } else {
      const receita = form.tipo === 'receita-mensal';
      dados.series.push(
        C.novaSerie({
          tipo: receita ? 'receita' : 'gasto',
          modo: 'recorrente',
          descricao: descricao || (receita ? 'Salário' : 'Fixo mensal'),
          categoria: receita ? null : categoria,
          inicio: lerMes(),
          valorBase: v,
        })
      );
    }
    salvar();
    fecharFolha();
    render();
    toast('Salvo');
  }

  async function salvarOcorrencia() {
    const s = dados.series.find((x) => x.id === form.serieId);
    if (!s) return fecharFolha();
    const { mes, valorOriginal } = form;
    const v = lerValor();
    const descricao = $('#f-desc').value.trim();
    let mensagem = 'Salvo';

    if (v !== valorOriginal) {
      let escopo = 'somente';
      if (v > 0) {
        const prox = C.proximaAlteracao(s, mes);
        const aviso = prox ? `\n\nJá existe uma mudança para ${brl(prox.valor)} a partir de ${mesCurto(prox.aPartirDe)}, que continuará valendo.` : '';
        escopo = await perguntar({
          titulo: `Mudar para ${brl(v)}`,
          mensagem: `Em quais meses vale o novo valor?${aviso}`,
          opcoes: [
            { rotulo: `${mesCurto(mes)} e os seguintes`, valor: 'seguintes', estilo: 'primario' },
            { rotulo: `Somente ${mesCurto(mes)}`, valor: 'somente' },
          ],
        });
        if (!escopo) return;
      } else {
        mensagem = `Valor zerado somente em ${mesCurto(mes)}`;
      }
      C.editarValorSerie(s, mes, v, escopo);
    }
    if (descricao) s.descricao = descricao;
    if ($('#f-cat')) s.categoria = $('#f-cat').value || null;
    salvar();
    fecharFolha();
    render();
    toast(mensagem);
  }

  async function excluirFormulario() {
    if (!form) return;
    if (form.modo === 'editar-lancamento') {
      const ok = await perguntar({
        titulo: 'Excluir lançamento?',
        opcoes: [{ rotulo: 'Excluir', valor: true, estilo: 'perigo' }],
      });
      if (!ok) return;
      dados.lancamentos = dados.lancamentos.filter((x) => x.id !== form.id);
    } else if (form.modo === 'ocorrencia') {
      const s = dados.series.find((x) => x.id === form.serieId);
      if (!s) return fecharFolha();
      const parcelado = s.modo === 'parcelado';
      const escopo = await perguntar({
        titulo: `Excluir “${s.descricao}”`,
        mensagem: 'O que você quer excluir?',
        opcoes: [
          { rotulo: `Somente ${mesCurto(form.mes)}`, valor: 'somente' },
          { rotulo: `${mesCurto(form.mes)} e os seguintes (encerrar)`, valor: 'seguintes', estilo: 'perigo' },
          { rotulo: parcelado ? 'Todas as parcelas' : 'Todos os meses', valor: 'toda', estilo: 'perigo' },
        ],
      });
      if (!escopo) return;
      C.excluirSerie(dados, s, form.mes, escopo);
    }
    salvar();
    fecharFolha();
    render();
    toast('Excluído');
  }

  // ---------- Backup ----------

  function arquivoBackup() {
    const texto = C.gerarBackup(dados);
    return { texto, arquivo: new File([texto], `financas-${hoje()}.json`, { type: 'application/json' }) };
  }

  function marcarBackup() {
    dados.ajustes.ultimoBackup = hoje();
    salvar();
    render();
  }

  async function compartilhar() {
    const { arquivo } = arquivoBackup();
    if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      try {
        await navigator.share({ files: [arquivo] });
        marcarBackup();
        toast('Backup exportado');
      } catch (e) {
        if (e && e.name === 'AbortError') return;
        baixar();
      }
    } else {
      baixar();
    }
  }

  function baixar() {
    const { arquivo } = arquivoBackup();
    const url = URL.createObjectURL(arquivo);
    const a = document.createElement('a');
    a.href = url;
    a.download = arquivo.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    marcarBackup();
    toast(`Arquivo ${arquivo.name} salvo`);
  }

  async function copiar() {
    const { texto } = arquivoBackup();
    try {
      await navigator.clipboard.writeText(texto);
      marcarBackup();
      toast('Dados copiados. Cole em Notas ou envie para você mesmo.');
    } catch (e) {
      abrirFolha(`
        <div class="folha-cabeca"><button type="button" class="link" data-acao="fechar-folha">Fechar</button><h2>Seus dados</h2><span></span></div>
        <p class="resumo-form">Selecione todo o texto abaixo e copie.</p>
        <textarea class="colar" readonly>${esc(texto)}</textarea>`);
      const t = $('#folha textarea');
      t.focus();
      t.select();
      marcarBackup();
    }
  }

  function abrirColar() {
    form = { modo: 'colar' };
    abrirFolha(`
      <div class="folha-cabeca">
        <button type="button" class="link" data-acao="fechar-folha">Cancelar</button>
        <h2>Colar dados</h2>
        <button type="button" class="link forte" data-acao="importar-colado">Importar</button>
      </div>
      <p class="resumo-form">Cole aqui o texto copiado em “Copiar dados como texto”.</p>
      <textarea class="colar" id="texto-colado" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>`);
  }

  async function importarTexto(texto) {
    let lido;
    try {
      lido = C.lerBackup(texto);
    } catch (e) {
      await avisar('Não foi possível importar', e.message);
      return;
    }
    const { dados: novos, exportadoEm } = lido;
    let quando = 'data desconhecida';
    if (exportadoEm) {
      const d = new Date(exportadoEm);
      if (!isNaN(d)) quando = `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    }
    const ok = await perguntar({
      titulo: 'Importar backup?',
      mensagem: `Backup de ${quando}, com ${novos.lancamentos.length} lançamento(s) do dia e ${novos.series.length} fixo(s)/parcelado(s)/receita(s) mensal(is).\n\nIsso vai substituir os dados atuais deste aparelho.`,
      opcoes: [{ rotulo: 'Substituir meus dados', valor: true, estilo: 'perigo' }],
    });
    if (!ok) return;
    ls.set(CHAVE_ANTERIOR, JSON.stringify(dados));
    dados = novos;
    salvar();
    if (form) fecharFolha();
    mesVisto = mesHoje();
    aba = 'mes';
    render();
    toast('Backup importado');
  }

  async function desfazerImportacao() {
    const texto = ls.get(CHAVE_ANTERIOR);
    if (!texto) return;
    const ok = await perguntar({
      titulo: 'Desfazer importação?',
      mensagem: 'Os dados voltarão a ser como estavam antes da última importação.',
      opcoes: [{ rotulo: 'Voltar aos dados anteriores', valor: true, estilo: 'perigo' }],
    });
    if (!ok) return;
    try {
      dados = C.validarDados(JSON.parse(texto));
    } catch (e) {
      await avisar('Não foi possível desfazer', 'A cópia anterior está ilegível.');
      return;
    }
    ls.del(CHAVE_ANTERIOR);
    salvar();
    render();
    toast('Importação desfeita');
  }

  async function apagarTudo() {
    const um = await perguntar({
      titulo: 'Apagar todos os dados?',
      mensagem: 'Recomendamos exportar um backup antes. Esta ação não pode ser desfeita.',
      opcoes: [{ rotulo: 'Continuar', valor: true, estilo: 'perigo' }],
    });
    if (!um) return;
    const dois = await perguntar({
      titulo: 'Tem certeza?',
      mensagem: 'Todos os lançamentos, parcelas e receitas deste aparelho serão apagados para sempre.',
      opcoes: [{ rotulo: 'Apagar tudo', valor: true, estilo: 'perigo' }],
    });
    if (!dois) return;
    dados = C.dadosVazios();
    ls.del(CHAVE_ANTERIOR);
    salvar();
    mesVisto = mesHoje();
    render();
    toast('Dados apagados');
  }

  // ---------- Eventos ----------

  const acoes = {
    'novo': () => abrirLancamento(null),
    'mes-anterior': () => { mesVisto = C.somarMeses(mesVisto, -1); render(); },
    'mes-proximo': () => { mesVisto = C.somarMeses(mesVisto, 1); render(); },
    'mes-hoje': () => { mesVisto = mesHoje(); render(); },
    'abrir-mes': (el) => { mesVisto = el.dataset.mes; aba = 'mes'; render(); window.scrollTo(0, 0); },
    'editar-serie': (el) => abrirOcorrencia(el.dataset.id, el.dataset.mes),
    'editar-lancamento': (el) => {
      const l = dados.lancamentos.find((x) => x.id === el.dataset.id);
      if (l) abrirLancamento(l);
    },
    'fechar-folha': () => fecharFolha(),
    'salvar-form': () => salvarFormulario(),
    'excluir-form': () => excluirFormulario(),
    'pausar-form': () => alternarPausa(),
    'fechar-dica-instalar': () => { ls.set(CHAVE_DICA_INSTALAR, '1'); render(); },
    'ir-ajustes': () => { aba = 'ajustes'; render(); window.scrollTo(0, 0); },
    'compartilhar': () => compartilhar(),
    'baixar': () => baixar(),
    'copiar': () => copiar(),
    'importar-arquivo': () => { const i = $('#arquivo-importar'); i.value = ''; i.click(); },
    'colar': () => abrirColar(),
    'importar-colado': () => importarTexto($('#texto-colado').value),
    'desfazer-importacao': () => desfazerImportacao(),
    'apagar-tudo': () => apagarTudo(),
  };

  document.addEventListener('click', (e) => {
    const abaBtn = e.target.closest('[data-aba]');
    if (abaBtn) {
      aba = abaBtn.dataset.aba;
      if (aba === 'mes') mesVisto = mesHoje();
      render();
      window.scrollTo(0, 0);
      return;
    }
    const grupoBtn = e.target.closest('#seg-grupo [data-grupo]');
    if (grupoBtn && form) {
      form.tipo = grupoBtn.dataset.grupo === 'gasto' ? 'gasto-dia' : 'receita-unica';
      aplicarTipo();
      return;
    }
    const tipoBtn = e.target.closest('#seg-tipo [data-tipo]');
    if (tipoBtn && form) {
      form.tipo = tipoBtn.dataset.tipo;
      aplicarTipo();
      return;
    }
    const el = e.target.closest('[data-acao]');
    if (el && acoes[el.dataset.acao]) acoes[el.dataset.acao](el);
  });

  document.addEventListener('keydown', (e) => {
    if ($('#dialogo').classList.contains('aberto')) return;
    if (e.key === 'Escape' && form) fecharFolha();
    if (e.key === 'Enter' && form && form.modo !== 'colar' && e.target.matches('#folha input')) {
      e.preventDefault();
      salvarFormulario();
    }
  });

  $('#arquivo-importar').addEventListener('change', async (e) => {
    const arquivo = e.target.files && e.target.files[0];
    if (!arquivo) return;
    if (arquivo.size > 20 * 1024 * 1024) return avisar('Arquivo grande demais', 'Escolha o arquivo financas-….json exportado pelo app.');
    importarTexto(await arquivo.text());
  });

  // Atualiza ao voltar para o app (ex.: virou o mês enquanto estava em segundo plano).
  let mesAoSair = mesHoje();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      mesAoSair = mesHoje();
    } else if (!form) {
      if (mesVisto === mesAoSair) mesVisto = mesHoje();
      render();
    }
  });

  // Outra aba alterou os dados.
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE && !form) {
      dados = carregar();
      render();
    }
  });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  render();
})();
