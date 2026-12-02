import { arred, somarMeses } from './formato'

/** Gasto "variável" = não é conta fixa mensal nem parcela criada manualmente */
export const ehVariavel = (c) => !c.recorrente && !(c.origem === 'manual' && c.parcela)

/**
 * Projeta a reserva dos próximos 12 meses (mês atual + 11).
 *
 * Para cada mês: gasto previsto = maior valor entre
 *   (a) o que já está lançado no mês e
 *   (b) contas fixas/parcelas já lançadas + média dos gastos variáveis dos últimos 3 meses.
 * Reserva prevista do mês = salário − gasto previsto.
 */
export function calcularProjecao({ salario = 0, metaMensal = 0, metaAnual, contas = [], compAtual }) {
  const meta12 = metaAnual ?? metaMensal * 12
  const porMes = {}
  for (const c of contas) (porMes[c.competencia] ||= []).push(c)

  // Média de gastos variáveis nos últimos 3 meses que tiveram lançamentos
  const historico = [1, 2, 3].map((i) => somarMeses(compAtual, -i)).filter((m) => porMes[m]?.length)
  const variavelDe = (m) => (porMes[m] || []).filter(ehVariavel).reduce((t, c) => t + c.valor, 0)
  const poucosDados = historico.length === 0
  const mediaVariavel = poucosDados
    ? variavelDe(compAtual)
    : historico.reduce((t, m) => t + variavelDe(m), 0) / historico.length

  // Categoria variável com maior média (para sugerir onde cortar)
  const porCategoria = {}
  for (const m of poucosDados ? [compAtual] : historico) {
    for (const c of (porMes[m] || []).filter(ehVariavel)) {
      porCategoria[c.categoria] = (porCategoria[c.categoria] || 0) + c.valor
    }
  }
  const divisor = poucosDados ? 1 : historico.length
  const maiorCategoria = Object.entries(porCategoria)
    .map(([id, v]) => ({ id, media: arred(v / divisor) }))
    .sort((a, b) => b.media - a.media)[0] || null

  const meses = Array.from({ length: 12 }, (_, i) => {
    const comp = somarMeses(compAtual, i)
    const lista = porMes[comp] || []
    const lancado = lista.reduce((t, c) => t + c.valor, 0)
    const fixos = lista.filter((c) => !ehVariavel(c)).reduce((t, c) => t + c.valor, 0)
    const estimado = fixos + mediaVariavel
    const gasto = Math.max(lancado, estimado)
    const reserva = salario - gasto
    return {
      comp,
      lancado: arred(lancado),
      fixos: arred(fixos),
      gasto: arred(gasto),
      reserva: arred(reserva),
      atingeMeta: reserva >= metaMensal
    }
  })

  const total = arred(meses.reduce((t, m) => t + m.reserva, 0))
  const progresso = meta12 > 0 ? total / meta12 : 0
  const status = progresso >= 1 ? 'viavel' : progresso >= 0.8 ? 'ajustes' : 'inviavel'
  const corteMensal = arred(Math.max(0, (meta12 - total) / 12))

  return {
    meses,
    total,
    metaAnual: meta12,
    progresso,
    status,
    corteMensal,
    mediaVariavel: arred(mediaVariavel),
    maiorCategoria,
    poucosDados,
    mesesAtingidos: meses.filter((m) => m.atingeMeta).length
  }
}
