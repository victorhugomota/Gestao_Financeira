/**
 * Cálculo das metas (funções puras, sem Firebase: dá para testar no Node).
 *
 * Regras:
 * - Salário de cada mês = o valor que o usuário informou para aquele mês. Sem informar, é R$ 0.
 * - Renda do mês = salário do mês + entradas extras do mês.
 * - Reserva do mês = renda do mês − gastos do mês.
 * - Meta do mês = valor fixo OU porcentagem da renda daquele mês.
 * - Meta do ano = soma das metas dos meses do ano, a partir do mês em que a conta foi criada.
 * - Guardado no ano = soma das reservas reais dos meses que já passaram (meses fechados).
 * - Previsão até dezembro = guardado + previsão do mês atual e dos meses que faltam:
 *     mês com salário já informado → renda − gastos previstos (fixos/parcelas lançados + média dos variáveis)
 *     mês sem salário informado   → seu ritmo: a média do que você guardou nos últimos meses fechados
 *   (nenhum salário é inventado: meses futuros sem salário entram só pelo ritmo de reserva)
 */
import { arred, somarMeses } from './formato'

/** Gasto "variável" = não é conta fixa mensal nem parcela criada manualmente */
export const ehVariavel = (c) => !c.recorrente && !(c.origem === 'manual' && c.parcela)

/** Configuração da meta mensal a partir do documento financeiro */
export function configMeta(financeiro) {
  const tipo = financeiro?.metaTipo === 'percentual' ? 'percentual' : 'valor'
  return {
    tipo,
    valor: Number(financeiro?.metaReservaMensal) || 0,
    percentual: Number(financeiro?.metaPercentual) || 0
  }
}

/** Meta de um mês. Na meta percentual, sem renda informada a meta do mês é R$ 0 (ou estimada, se `rendaEstimada`) */
export function metaDoMes(config, renda, rendaEstimada = 0) {
  if (config.tipo === 'percentual') {
    const base = renda > 0 ? renda : rendaEstimada
    return arred((base * config.percentual) / 100)
  }
  return config.valor
}

export function rendaDoMes(entradas) {
  const salario = typeof entradas?.salario === 'number' ? entradas.salario : 0
  const extras = (entradas?.extras || []).reduce((t, e) => t + (Number(e.valor) || 0), 0)
  return arred(salario + extras)
}

const media = (lista) => (lista.length ? lista.reduce((t, v) => t + v, 0) / lista.length : 0)

/**
 * @param ano         ex.: 2026
 * @param compAtual   'AAAA-MM' de hoje
 * @param inicioConta 'AAAA-MM' do mês em que a conta foi criada (meses antes dele não contam na meta)
 * @param contas      contas de (compAtual − 6 meses) até dezembro do ano
 * @param entradasPorMes { 'AAAA-MM': { salario, extras } }
 * @param config      { tipo: 'valor' | 'percentual', valor, percentual }
 */
export function calcularMetasAno({ ano, compAtual, inicioConta, contas = [], entradasPorMes = {}, config }) {
  const contasPorMes = {}
  for (const c of contas) (contasPorMes[c.competencia] ||= []).push(c)

  const resumoMes = (comp) => {
    const lista = contasPorMes[comp] || []
    const entradas = entradasPorMes[comp]
    const salarioInformado = typeof entradas?.salario === 'number'
    const renda = rendaDoMes(entradas)
    const gastos = arred(lista.reduce((t, c) => t + c.valor, 0))
    const fixos = arred(lista.filter((c) => !ehVariavel(c)).reduce((t, c) => t + c.valor, 0))
    const variaveis = arred(gastos - fixos)
    return { comp, salarioInformado, salario: salarioInformado ? entradas.salario : null, renda, gastos, fixos, variaveis, registrado: renda > 0 || gastos > 0 }
  }

  // Histórico para o ritmo: até 6 meses fechados (antes do mês atual) com salário informado
  const historico = []
  for (let i = 1; i <= 24 && historico.length < 6; i++) {
    const comp = somarMeses(compAtual, -i)
    if (inicioConta && comp < inicioConta) break
    const r = resumoMes(comp)
    if (r.renda > 0) historico.push(r)
  }
  const atual = resumoMes(compAtual)
  const poucosDados = historico.length === 0
  const baseRitmo = poucosDados ? (atual.renda > 0 ? [atual] : []) : historico
  const ritmo = arred(media(baseRitmo.map((r) => r.renda - r.gastos)))
  const mediaVariavel = arred(media(baseRitmo.map((r) => r.variaveis)))
  const rendaMedia = arred(media(baseRitmo.map((r) => r.renda)))

  // Categoria variável com maior média (para sugerir onde cortar)
  const porCategoria = {}
  for (const r of baseRitmo) {
    for (const c of (contasPorMes[r.comp] || []).filter(ehVariavel)) porCategoria[c.categoria] = (porCategoria[c.categoria] || 0) + c.valor
  }
  const maiorCategoria = Object.entries(porCategoria)
    .map(([id, v]) => ({ id, media: arred(v / Math.max(1, baseRitmo.length)) }))
    .sort((a, b) => b.media - a.media)[0] || null

  const meses = []
  for (let m = 1; m <= 12; m++) {
    const comp = `${ano}-${String(m).padStart(2, '0')}`
    const r = resumoMes(comp)
    const situacao = comp < compAtual ? 'fechado' : comp === compAtual ? 'atual' : 'futuro'
    const ativo = !inicioConta || comp >= inicioConta
    const metaEstimada = config.tipo === 'percentual' && r.renda <= 0
    const meta = ativo ? metaDoMes(config, r.renda, rendaMedia) : 0

    let reserva = null // reserva real: meses fechados (no mês atual, o parcial até agora)
    let previsto = null // previsão: mês atual (o mês ainda não acabou) e meses futuros
    let origemPrevisao = null
    if (situacao !== 'futuro') {
      reserva = r.registrado ? arred(r.renda - r.gastos) : null
    }
    if (situacao !== 'fechado' && ativo) {
      if (r.renda > 0) {
        previsto = arred(r.renda - Math.max(r.gastos, r.fixos + mediaVariavel))
        origemPrevisao = 'renda'
      } else {
        previsto = arred(ritmo - Math.max(0, r.fixos - media(baseRitmo.map((b) => b.fixos))))
        origemPrevisao = 'ritmo'
      }
    }
    const valorMes = situacao === 'fechado' ? reserva : previsto
    meses.push({
      ...r,
      situacao,
      ativo,
      meta,
      metaEstimada,
      reserva,
      previsto,
      origemPrevisao,
      atingiu: valorMes == null ? null : valorMes >= meta
    })
  }

  const ativos = meses.filter((m) => m.ativo)
  const metaAno = arred(ativos.reduce((t, m) => t + m.meta, 0))
  const guardado = arred(ativos.filter((m) => m.situacao === 'fechado' && m.reserva != null).reduce((t, m) => t + m.reserva, 0))
  const restantes = ativos.filter((m) => m.situacao !== 'fechado') // mês atual + futuros
  const previsaoRestantes = arred(restantes.reduce((t, m) => t + (m.previsto || 0), 0))
  const previsaoAno = arred(guardado + previsaoRestantes)
  const faltam = arred(Math.max(0, metaAno - guardado))
  const mesesRestantes = restantes.length
  const necessarioPorMes = arred(mesesRestantes > 0 ? faltam / mesesRestantes : faltam)
  const semDados = !ativos.some((m) => m.registrado) && baseRitmo.length === 0

  const progressoGuardado = metaAno > 0 ? guardado / metaAno : 0
  const progressoPrevisto = metaAno > 0 ? previsaoAno / metaAno : 0
  const status = semDados ? 'sem-dados' : progressoPrevisto >= 1 ? 'viavel' : progressoPrevisto >= 0.8 ? 'ajustes' : 'inviavel'

  return {
    ano,
    meses,
    metaAno,
    guardado,
    previsaoAno,
    faltam,
    mesesRestantes,
    necessarioPorMes,
    ritmo,
    mediaVariavel,
    rendaMedia,
    maiorCategoria,
    poucosDados,
    semDados,
    status,
    progressoGuardado,
    progressoPrevisto,
    excedente: arred(Math.max(0, previsaoAno - metaAno)),
    atual: meses.find((m) => m.situacao === 'atual') || null,
    mesesSemSalario: ativos.filter((m) => m.situacao !== 'futuro' && !m.salarioInformado).length,
    temMetaEstimada: ativos.some((m) => m.metaEstimada && m.ativo),
    mesesAtivos: ativos.length
  }
}
