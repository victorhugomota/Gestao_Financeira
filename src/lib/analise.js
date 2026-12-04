/**
 * Análise de gastos (funções puras, sem Firebase).
 * Baseada nas análises do site "Controle de Gastos Victor e Maria", sem a parte de mercado.
 *
 * Um "lançamento" é cada gasto individual: uma conta comum, ou cada item de uma fatura
 * de cartão lançada como conta única (conta.itens).
 */
import { arred, somarMeses } from './formato'
import { rendaDoMes } from './calculoMetas'

/** Nome do estabelecimento sem parcela, asteriscos e espaços extras ("UBER *TRIP 02/10" → "UBER TRIP") */
export function normalizarEstabelecimento(desc = '') {
  let s = String(desc)
    .replace(/\(\s*\d{1,2}\s*\/\s*\d{1,2}\s*\)/g, ' ')
    .replace(/\bparc(?:ela)?\.?\s*\d{1,2}\s*(?:\/|de)\s*\d{1,2}\b/gi, ' ')
    .replace(/\b\d{1,2}\s*\/\s*\d{1,2}\b/g, ' ')
    .replace(/\b\d{1,2}x\b/gi, ' ')
    .replace(/[*_#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
  return s || 'DIVERSOS'
}

/** Transforma contas em lançamentos individuais (abre as faturas lançadas como conta única) */
export function lancamentosDe(contas = []) {
  const lista = []
  for (const c of contas) {
    if (Array.isArray(c.itens) && c.itens.length) {
      c.itens.forEach((i, idx) => {
        lista.push({
          id: `${c.id}#${idx}`,
          contaId: c.id,
          comp: c.competencia,
          data: i.data || c.data,
          descricao: i.descricao || '',
          valor: Number(i.valor) || 0,
          categoria: i.categoria || 'outros',
          parcela: i.parcela || null,
          recorrente: false,
          daFatura: true,
          fatura: c.descricao
        })
      })
      // Diferença entre o total da conta e a soma dos itens (ex.: valor editado à mão)
      const soma = c.itens.reduce((t, i) => t + (Number(i.valor) || 0), 0)
      const resto = arred((Number(c.valor) || 0) - soma)
      if (Math.abs(resto) >= 0.01) {
        lista.push({ id: `${c.id}#resto`, contaId: c.id, comp: c.competencia, data: c.data, descricao: c.descricao, valor: resto, categoria: c.categoria || 'cartao', parcela: null, recorrente: false, daFatura: true, fatura: c.descricao })
      }
    } else {
      lista.push({
        id: c.id,
        contaId: c.id,
        comp: c.competencia,
        data: c.data,
        descricao: c.descricao || '',
        valor: Number(c.valor) || 0,
        categoria: c.categoria || 'outros',
        parcela: c.parcela || null,
        recorrente: !!c.recorrente,
        daFatura: false
      })
    }
  }
  return lista
}

/** Gasto por categoria (usado no Painel e na análise), abrindo as faturas em conta única */
export function gastosPorCategoria(contas) {
  const mapa = {}
  for (const l of lancamentosDe(contas)) mapa[l.categoria] = arred((mapa[l.categoria] || 0) + l.valor)
  return mapa
}

const somaValores = (lista) => arred(lista.reduce((t, l) => t + l.valor, 0))
/** Parcela 2/10 em diante não é uma compra nova: não conta como "ida" a um lugar nem como assinatura */
const ehParcelaContinuada = (l) => l.parcela && l.parcela.atual > 1
const mediana = (v) => {
  const s = [...v].sort((a, b) => a - b)
  return s.length ? s[Math.floor(s.length / 2)] : 0
}

/** Categorias que são contas (não "lugares" onde se compra): ficam fora dos rankings de lugares */
const CATEGORIAS_DE_CONTA = new Set(['contas', 'moradia', 'impostos', 'assinaturas', 'cartao'])
/** Categorias de compras do dia a dia: não entram em "contas que mudaram de valor" */
const CATEGORIAS_DE_COMPRA = new Set(['mercado', 'alimentacao', 'transporte', 'compras', 'lazer'])

/** Estabelecimentos: total, quantidade de compras e lista de compras */
export function agruparLugares(lancamentos) {
  const mapa = {}
  for (const l of lancamentos) {
    if (l.valor <= 0 || ehParcelaContinuada(l) || l.recorrente || CATEGORIAS_DE_CONTA.has(l.categoria)) continue
    const nome = normalizarEstabelecimento(l.descricao)
    const e = (mapa[nome] ||= { nome, valor: 0, qtd: 0, compras: [], categoria: l.categoria })
    e.valor = arred(e.valor + l.valor)
    e.qtd += 1
    e.compras.push(l)
  }
  for (const e of Object.values(mapa)) e.compras.sort((a, b) => (b.data || '').localeCompare(a.data || ''))
  return Object.values(mapa)
}

/**
 * Análise completa.
 * @param contas          contas de (mesFoco − 11) até (mesFoco + 6)
 * @param entradasPorMes  { 'AAAA-MM': { salario, extras } }
 * @param mesFoco         'AAAA-MM'
 * @param meses           tamanho do período (3, 6 ou 12), terminando no mês em foco
 */
export function analisarGastos({ contas = [], entradasPorMes = {}, mesFoco, meses = 6 }) {
  const periodo = Array.from({ length: meses }, (_, i) => somarMeses(mesFoco, i - (meses - 1)))
  const anterior = somarMeses(mesFoco, -1)
  const todos = lancamentosDe(contas)
  const doMes = (m) => todos.filter((l) => l.comp === m)
  const noPeriodo = todos.filter((l) => periodo.includes(l.comp))

  // ── Resumo por mês ──
  const resumoMes = (m) => {
    const lanc = doMes(m)
    const entradas = rendaDoMes(entradasPorMes[m])
    const gastos = somaValores(lanc)
    return {
      comp: m,
      entradas,
      gastos,
      saldo: arred(entradas - gastos),
      comprometido: entradas > 0 ? gastos / entradas : null,
      qtd: lanc.length,
      temDados: entradas > 0 || lanc.length > 0
    }
  }
  const mesAMes = periodo.map(resumoMes)
  const foco = resumoMes(mesFoco)
  const ant = resumoMes(anterior)

  // ── Categorias do mês em foco × mês anterior × média do período ──
  const mesesComDados = mesAMes.filter((r) => r.qtd > 0 && r.comp !== mesFoco)
  const catMes = (m) => {
    const mapa = {}
    for (const l of doMes(m)) mapa[l.categoria] = (mapa[l.categoria] || 0) + l.valor
    return mapa
  }
  const catFoco = catMes(mesFoco)
  const catAnt = catMes(anterior)
  const catMedia = {}
  for (const r of mesesComDados) {
    for (const [k, v] of Object.entries(catMes(r.comp))) catMedia[k] = (catMedia[k] || 0) + v / mesesComDados.length
  }
  const nomesCat = new Set([...Object.keys(catFoco), ...Object.keys(catAnt)])
  const categorias = [...nomesCat]
    .map((id) => ({
      id,
      valor: arred(catFoco[id] || 0),
      anterior: arred(catAnt[id] || 0),
      media: arred(catMedia[id] || 0),
      dif: arred((catFoco[id] || 0) - (catAnt[id] || 0)),
      parte: foco.gastos > 0 ? (catFoco[id] || 0) / foco.gastos : 0
    }))
    .filter((c) => c.valor > 0 || c.anterior > 0)
    .sort((a, b) => b.valor - a.valor)
  // Alerta: subiu pelo menos R$ 50 e 10% em relação ao mês anterior
  const aumentos = categorias
    .filter((c) => c.dif >= 50 && (c.anterior === 0 || c.dif / c.anterior >= 0.1))
    .sort((a, b) => b.dif - a.dif)

  // ── Lugares (período e mês em foco) ──
  const lugaresPeriodo = agruparLugares(noPeriodo)
  const lugaresFoco = agruparLugares(doMes(mesFoco))
  const totalPeriodo = somaValores(noPeriodo.filter((l) => l.valor > 0))
  const topLugares = (lista, total) =>
    [...lista].sort((a, b) => b.valor - a.valor).slice(0, 5).map((e) => ({ ...e, parte: total > 0 ? e.valor / total : 0 }))
  const frequentes = (lista) => lista.filter((e) => e.qtd >= 2).sort((a, b) => b.qtd - a.qtd || b.valor - a.valor)

  // ── Contas que mudaram de valor (mês em foco × anterior) ──
  // Agrupa por nome normalizado; ignora parcelas (valor fixo por natureza) e compras soltas
  const porNomeMes = {}
  for (const l of todos) {
    if (l.valor <= 0 || l.parcela) continue
    const nome = normalizarEstabelecimento(l.descricao)
    const e = (porNomeMes[nome] ||= { nome, categoria: l.categoria, porMes: {}, qtdPorMes: {} })
    e.porMes[l.comp] = arred((e.porMes[l.comp] || 0) + l.valor)
    e.qtdPorMes[l.comp] = (e.qtdPorMes[l.comp] || 0) + 1
  }
  const comparaveis = Object.values(porNomeMes).filter(
    (e) => !CATEGORIAS_DE_COMPRA.has(e.categoria) && e.porMes[mesFoco] != null && e.porMes[anterior] != null && e.qtdPorMes[mesFoco] === 1 && e.qtdPorMes[anterior] === 1
  )
  const mudaram = comparaveis
    .map((e) => {
      const atual = e.porMes[mesFoco]
      const antes = e.porMes[anterior]
      return { nome: e.nome, categoria: e.categoria, atual, antes, dif: arred(atual - antes), pct: antes > 0 ? (atual - antes) / antes : 0 }
    })
    .filter((e) => Math.abs(e.dif) >= 1)
    .sort((a, b) => Math.abs(b.dif) - Math.abs(a.dif))
  const estaveis = comparaveis.length - mudaram.length

  // ── Assinaturas: mesmo lugar, uma vez por mês, valor parecido, em 3+ meses ──
  const assinaturas = Object.values(porNomeMes)
    .map((e) => {
      const ms = Object.keys(e.porMes).filter((m) => m <= mesFoco).sort()
      const vals = ms.map((m) => e.porMes[m])
      const med = mediana(vals)
      const parecidos = vals.filter((v) => Math.abs(v - med) <= med * 0.03).length
      const umaPorMes = ms.every((m) => e.qtdPorMes[m] === 1)
      return { nome: e.nome, categoria: e.categoria, meses: ms.length, valor: med, ultimo: ms[ms.length - 1], parecidos, umaPorMes }
    })
    .filter((e) => e.categoria !== 'moradia' && e.meses >= 3 && e.umaPorMes && e.parecidos / e.meses >= 0.75 && e.ultimo >= anterior)
    .sort((a, b) => b.valor - a.valor)
  const totalAssinaturas = arred(assinaturas.reduce((t, a) => t + a.valor, 0))

  // ── Parcelas já comprometidas nos próximos 6 meses ──
  const proximos = Array.from({ length: 6 }, (_, i) => somarMeses(mesFoco, i + 1))
  const comprometido = Object.fromEntries(proximos.map((m) => [m, 0]))
  const parcelamentos = {}
  // (a) parcelas lançadas manualmente: já existem como contas nos meses futuros
  for (const l of todos) {
    if (!l.parcela || l.daFatura || !proximos.includes(l.comp)) continue
    comprometido[l.comp] = arred(comprometido[l.comp] + l.valor)
    const nome = normalizarEstabelecimento(l.descricao)
    const p = (parcelamentos[nome] ||= { nome, valor: l.valor, total: l.parcela.total, restante: 0, termina: l.comp })
    p.restante = arred(p.restante + l.valor)
    if (l.comp > p.termina) p.termina = l.comp
  }
  // (b) parcelas de faturas: a partir da fatura mais recente (até o mês em foco), projeta as que faltam
  const mesesFatura = [...new Set(todos.filter((l) => l.daFatura && l.comp <= mesFoco).map((l) => l.comp))].sort()
  const ultimaFatura = mesesFatura[mesesFatura.length - 1]
  if (ultimaFatura) {
    for (const l of todos) {
      if (!l.daFatura || l.comp !== ultimaFatura || !l.parcela || l.parcela.atual >= l.parcela.total) continue
      const faltam = l.parcela.total - l.parcela.atual
      const nome = normalizarEstabelecimento(l.descricao)
      let termina = ultimaFatura
      for (let j = 1; j <= faltam; j++) {
        const m = somarMeses(ultimaFatura, j)
        termina = m
        if (m in comprometido) comprometido[m] = arred(comprometido[m] + l.valor)
      }
      const p = (parcelamentos[nome] ||= { nome, valor: l.valor, total: l.parcela.total, restante: 0, termina })
      p.restante = arred(p.restante + l.valor * faltam)
      if (termina > p.termina) p.termina = termina
    }
  }
  const listaParcelamentos = Object.values(parcelamentos).sort((a, b) => b.restante - a.restante)

  return {
    periodo,
    mesFoco,
    anterior,
    foco,
    ant,
    mesAMes,
    categorias,
    aumentos,
    lugares: {
      periodo: { top: topLugares(lugaresPeriodo, totalPeriodo), frequentes: frequentes(lugaresPeriodo), total: totalPeriodo },
      foco: { top: topLugares(lugaresFoco, foco.gastos), frequentes: frequentes(lugaresFoco), total: foco.gastos }
    },
    mudaram,
    estaveis,
    assinaturas,
    totalAssinaturas,
    comprometido: proximos.map((m) => ({ comp: m, valor: comprometido[m] })),
    parcelamentos: listaParcelamentos,
    totalParcelasRestantes: arred(listaParcelamentos.reduce((t, p) => t + p.restante, 0))
  }
}

/** Variação percentual para os indicadores (▲ 12%) */
export function variacao(atual, anterior) {
  if (!anterior && !atual) return null
  if (!anterior) return { novo: true }
  const pct = (atual - anterior) / Math.abs(anterior)
  return { pct, igual: Math.abs(pct) < 0.005 }
}
