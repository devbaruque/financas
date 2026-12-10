/*
 * Regras de negócio do Gestor de Finanças (sem interface).
 * Valores sempre em centavos (inteiros). Meses no formato 'AAAA-MM'. Datas 'AAAA-MM-DD'.
 */
(function (raiz) {
  'use strict';

  const APP_ID = 'gestor-financas';
  const VERSAO = 1;

  const CATEGORIAS_PADRAO = [
    { id: 'alimentacao', nome: 'Alimentação' },
    { id: 'transporte', nome: 'Transporte' },
    { id: 'moradia', nome: 'Moradia' },
    { id: 'saude', nome: 'Saúde' },
    { id: 'lazer', nome: 'Lazer' },
    { id: 'compras', nome: 'Compras' },
    { id: 'contas', nome: 'Contas' },
    { id: 'outros', nome: 'Outros' },
  ];

  function dadosVazios() {
    return {
      app: APP_ID,
      versao: VERSAO,
      categorias: CATEGORIAS_PADRAO.map((c) => ({ ...c })),
      lancamentos: [],
      series: [],
      ajustes: { ultimoBackup: null },
    };
  }

  function novoId(prefixo) {
    const aleatorio =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    return `${prefixo}_${Date.now().toString(36)}${aleatorio}`;
  }

  // ---------- Datas e meses ----------

  const pad = (n) => String(n).padStart(2, '0');

  function mesIndex(m) {
    const [a, mm] = m.split('-').map(Number);
    return a * 12 + (mm - 1);
  }

  function mesDeIndex(i) {
    const a = Math.floor(i / 12);
    return `${a}-${pad(i - a * 12 + 1)}`;
  }

  const somarMeses = (m, n) => mesDeIndex(mesIndex(m) + n);
  const mesesEntre = (de, ate) => mesIndex(ate) - mesIndex(de);
  const mesDeData = (iso) => iso.slice(0, 7);

  function hojeISO(d = new Date()) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function diasNoMes(m) {
    const [a, mm] = m.split('-').map(Number);
    return new Date(a, mm, 0).getDate();
  }

  /** Dias restantes no mês, contando o próprio dia. */
  function diasRestantes(iso) {
    return diasNoMes(mesDeData(iso)) - Number(iso.slice(8, 10)) + 1;
  }

  function diasEntre(isoA, isoB) {
    const [a1, m1, d1] = isoA.split('-').map(Number);
    const [a2, m2, d2] = isoB.split('-').map(Number);
    return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86400000);
  }

  // ---------- Séries (parcelados, fixos e receitas mensais) ----------

  /** Último mês com ocorrência, ou null se a série não tem fim. */
  function ultimoMes(s) {
    let fim = s.modo === 'parcelado' ? somarMeses(s.inicio, s.parcelas - 1) : null;
    if (s.fim && (!fim || s.fim < fim)) fim = s.fim;
    return fim;
  }

  /** Valor que vale no mês m, ignorando exceções pontuais. */
  function valorVigente(s, m) {
    let valor = s.valorBase;
    let melhor = null;
    for (const a of s.alteracoes || []) {
      if (a.aPartirDe <= m && (melhor === null || a.aPartirDe >= melhor)) {
        melhor = a.aPartirDe;
        valor = a.valor;
      }
    }
    return valor;
  }

  /** Ocorrência da série no mês m: { valor, parcela, excecao } ou null. */
  function ocorrencia(s, m) {
    const idx = mesesEntre(s.inicio, m);
    if (idx < 0) return null;
    const fim = ultimoMes(s);
    if (fim && m > fim) return null;
    const exc = s.excecoes || {};
    if (Object.prototype.hasOwnProperty.call(exc, m)) {
      if (exc[m] === null) return null; // ocorrência excluída só neste mês
      return { valor: exc[m], parcela: idx + 1, excecao: true };
    }
    return { valor: valorVigente(s, m), parcela: idx + 1, excecao: false };
  }

  /** Próximo reajuste programado depois do mês m (ou null). */
  function proximaAlteracao(s, m) {
    return (
      (s.alteracoes || [])
        .filter((a) => a.aPartirDe > m)
        .sort((x, y) => (x.aPartirDe < y.aPartirDe ? -1 : 1))[0] || null
    );
  }

  /**
   * Altera o valor de uma série no mês m.
   * escopo 'somente'   → só aquele mês (exceção).
   * escopo 'seguintes' → daquele mês em diante (reajustes posteriores continuam valendo).
   */
  function editarValorSerie(s, m, valor, escopo) {
    s.excecoes = s.excecoes || {};
    s.alteracoes = s.alteracoes || [];

    if (escopo === 'somente') {
      if (valor === valorVigente(s, m)) delete s.excecoes[m];
      else s.excecoes[m] = valor;
      return;
    }

    // Remove ajustes pontuais de m em diante (mantém meses excluídos).
    for (const k of Object.keys(s.excecoes)) {
      if (k >= m && s.excecoes[k] !== null) delete s.excecoes[k];
    }
    if (m <= s.inicio) {
      s.valorBase = valor;
      s.alteracoes = s.alteracoes.filter((a) => a.aPartirDe > m);
    } else {
      s.alteracoes = s.alteracoes.filter((a) => a.aPartirDe !== m);
      s.alteracoes.push({ aPartirDe: m, valor });
      s.alteracoes.sort((x, y) => (x.aPartirDe < y.aPartirDe ? -1 : 1));
    }
  }

  /**
   * Exclui ocorrências de uma série.
   * 'somente' → só o mês m; 'seguintes' → encerra antes de m; 'toda' → remove a série.
   */
  function excluirSerie(dados, s, m, escopo) {
    const remover = () => {
      dados.series = dados.series.filter((x) => x.id !== s.id);
    };
    if (escopo === 'toda') return remover();
    if (escopo === 'somente') {
      s.excecoes = s.excecoes || {};
      s.excecoes[m] = null;
      return;
    }
    if (m <= s.inicio) return remover();
    s.fim = somarMeses(m, -1);
  }

  function novaSerie({ tipo, modo, descricao, categoria, inicio, parcelas, valorBase, excecoes }) {
    return {
      id: novoId('s'),
      tipo, // 'gasto' | 'receita'
      modo, // 'parcelado' | 'recorrente'
      descricao,
      categoria: categoria || null,
      inicio,
      parcelas: modo === 'parcelado' ? parcelas : null,
      valorBase,
      alteracoes: [],
      excecoes: excecoes || {},
      fim: null,
      criadoEm: Date.now(),
    };
  }

  /**
   * Cria um parcelado. `mes` é o mês da parcela `parcelaAtual`
   * (ex.: "estou na parcela 11 em nov/2026" → início em jan/2026).
   * Se `ehTotal`, `valor` é o total da compra e a sobra de centavos vai para a 1ª parcela.
   */
  function novoParcelado({ descricao, categoria, valor, ehTotal, parcelas, parcelaAtual, mes }) {
    const inicio = somarMeses(mes, -((parcelaAtual || 1) - 1));
    let valorBase = valor;
    const excecoes = {};
    if (ehTotal) {
      valorBase = Math.floor(valor / parcelas);
      const resto = valor - valorBase * parcelas;
      if (resto > 0) excecoes[inicio] = valorBase + resto;
    }
    return novaSerie({ tipo: 'gasto', modo: 'parcelado', descricao, categoria, inicio, parcelas, valorBase, excecoes });
  }

  // ---------- Resumo do mês ----------

  function resumoMes(dados, m) {
    const fixos = [];
    const receitas = [];
    const diarios = [];
    const pausados = []; // despesas pausadas: aparecem à parte e não entram nos totais

    for (const s of dados.series) {
      const oc = ocorrencia(s, m);
      if (!oc) continue;
      const item = { origem: 'serie', serie: s, mes: m, ...oc };
      if (s.pausado) pausados.push(item);
      else (s.tipo === 'receita' ? receitas : fixos).push(item);
    }
    for (const l of dados.lancamentos) {
      if (mesDeData(l.data) !== m) continue;
      const item = { origem: 'lancamento', lancamento: l, valor: l.valor };
      if (l.pausado) pausados.push(item);
      else (l.tipo === 'receita' ? receitas : diarios).push(item);
    }

    const porValor = (a, b) => b.valor - a.valor;
    fixos.sort(porValor);
    receitas.sort(porValor);
    pausados.sort(porValor);
    diarios.sort((a, b) => {
      const da = a.lancamento.data;
      const db = b.lancamento.data;
      if (da !== db) return da < db ? 1 : -1;
      return (b.lancamento.criadoEm || 0) - (a.lancamento.criadoEm || 0);
    });

    const soma = (lista) => lista.reduce((t, i) => t + i.valor, 0);
    const totalReceitas = soma(receitas);
    const totalFixos = soma(fixos);
    const totalDiarios = soma(diarios);

    return {
      mes: m,
      receitas: totalReceitas,
      fixos: totalFixos,
      diarios: totalDiarios,
      disponivel: totalReceitas - totalFixos - totalDiarios,
      itens: { receitas, fixos, diarios, pausados },
    };
  }

  // ---------- Backup (exportar / importar) ----------

  function gerarBackup(dados, agora = new Date()) {
    return JSON.stringify(
      {
        ...dados,
        exportadoEm: agora.toISOString(),
        ajustes: { ...dados.ajustes, ultimoBackup: hojeISO(agora) },
      },
      null,
      2
    );
  }

  /** Migra backups de versões antigas para a atual. */
  function migrar(obj) {
    const d = JSON.parse(JSON.stringify(obj));
    // versao 1 é a atual. Futuras migrações entram aqui: if (d.versao === 1) { ...; d.versao = 2; }
    d.versao = VERSAO;
    return d;
  }

  const RE_DATA = /^\d{4}-\d{2}-\d{2}$/;
  const RE_MES = /^\d{4}-\d{2}$/;
  const ehCentavos = (v) => Number.isInteger(v) && v >= 0;

  /** Valida e normaliza dados vindos de um backup ou do armazenamento local. Lança Error com mensagem amigável. */
  function validarDados(obj) {
    const invalido = (detalhe) =>
      new Error('O arquivo de backup está incompleto ou corrompido' + (detalhe ? ` (${detalhe}).` : '.'));

    if (!obj || typeof obj !== 'object' || obj.app !== APP_ID) {
      throw new Error('Este arquivo não é um backup do Gestor de Finanças.');
    }
    if (typeof obj.versao !== 'number') throw invalido('sem versão');
    if (obj.versao > VERSAO) {
      throw new Error('Este backup foi feito por uma versão mais nova do app. Atualize a página e tente de novo.');
    }

    const d = migrar(obj);
    if (!Array.isArray(d.lancamentos) || !Array.isArray(d.series)) throw invalido();

    d.lancamentos.forEach((l, i) => {
      if (
        !l ||
        typeof l.id !== 'string' ||
        (l.tipo !== 'gasto' && l.tipo !== 'receita') ||
        !RE_DATA.test(l.data) ||
        !ehCentavos(l.valor)
      ) {
        throw invalido(`lançamento ${i + 1}`);
      }
      l.descricao = String(l.descricao || '');
      l.categoria = l.categoria || null;
      if (l.pausado === true && l.tipo === 'gasto') l.pausado = true;
      else delete l.pausado;
    });

    d.series.forEach((s, i) => {
      const ok =
        s &&
        typeof s.id === 'string' &&
        (s.tipo === 'gasto' || s.tipo === 'receita') &&
        (s.modo === 'parcelado' || s.modo === 'recorrente') &&
        RE_MES.test(s.inicio) &&
        ehCentavos(s.valorBase) &&
        (s.modo !== 'parcelado' || (Number.isInteger(s.parcelas) && s.parcelas > 0));
      if (!ok) throw invalido(`item fixo ${i + 1}`);
      s.descricao = String(s.descricao || '');
      s.categoria = s.categoria || null;
      s.alteracoes = Array.isArray(s.alteracoes)
        ? s.alteracoes.filter((a) => a && RE_MES.test(a.aPartirDe) && ehCentavos(a.valor))
        : [];
      s.excecoes = s.excecoes && typeof s.excecoes === 'object' ? s.excecoes : {};
      for (const [k, v] of Object.entries(s.excecoes)) {
        if (!RE_MES.test(k) || (v !== null && !ehCentavos(v))) delete s.excecoes[k];
      }
      s.fim = s.fim && RE_MES.test(s.fim) ? s.fim : null;
      if (s.modo !== 'parcelado') s.parcelas = null;
      if (s.pausado === true && s.tipo === 'gasto') s.pausado = true;
      else delete s.pausado;
    });

    if (!Array.isArray(d.categorias) || d.categorias.length === 0) {
      d.categorias = CATEGORIAS_PADRAO.map((c) => ({ ...c }));
    }
    d.ajustes = d.ajustes && typeof d.ajustes === 'object' ? d.ajustes : {};
    if (!d.ajustes.ultimoBackup || !RE_DATA.test(d.ajustes.ultimoBackup)) d.ajustes.ultimoBackup = null;
    return d;
  }

  /** Lê o texto de um arquivo de backup. Retorna { dados, exportadoEm }. */
  function lerBackup(texto) {
    let obj;
    try {
      obj = JSON.parse(String(texto).trim());
    } catch (e) {
      throw new Error('Este arquivo não é um backup do Gestor de Finanças.');
    }
    const exportadoEm = obj && typeof obj.exportadoEm === 'string' ? obj.exportadoEm : null;
    const dados = validarDados(obj);
    delete dados.exportadoEm;
    return { dados, exportadoEm };
  }

  const Core = {
    APP_ID,
    VERSAO,
    dadosVazios,
    novoId,
    mesIndex,
    somarMeses,
    mesesEntre,
    mesDeData,
    hojeISO,
    diasNoMes,
    diasRestantes,
    diasEntre,
    ultimoMes,
    valorVigente,
    ocorrencia,
    proximaAlteracao,
    editarValorSerie,
    excluirSerie,
    novaSerie,
    novoParcelado,
    resumoMes,
    gerarBackup,
    validarDados,
    lerBackup,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else raiz.Core = Core;
})(typeof self !== 'undefined' ? self : this);
