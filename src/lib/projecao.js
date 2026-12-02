import { useMemo } from 'react'
import { arred, competenciaAtual, somarMeses } from './formato'
import { useContasIntervalo } from './contas'
import { rendaDoMes, useEntradasIntervalo } from './entradas'

/** Gasto "variável" = não é conta fixa mensal nem parcela criada manualmente */
export const ehVariavel = (c) => !c.recorrente && !(c.origem === 'manual' && c.parcela)

/**
 * Salário usado nos meses em que o usuário ainda não informou o salário:
 * o salário informado mais recente (até o mês atual) ou, sem nenhum, o salário de referência do cadastro.
 */
export function salarioPadraoDe(entradasPorMes, compAtual, salarioReferencia = 0) {
  const informados = Object.entries(entradasPorMes)
    .filter(([comp, m]) => comp <= compAtual && typeof m.salario === 'number')
    .sort(([a], [b]) => b.localeCompare(a))
  return informados.length ? informados[0][1].salario : salarioReferencia
}

/**
 * Projeta a reserva dos próximos 12 meses (mês atual + 11).
 *
 * Para cada mês:
 *   renda prevista = salário informado daquele mês (ou o salário padrão) + entradas extras lançadas no mês
 *   gasto previsto = maior valor entre (a) o que já está lançado e
 *                    (b) contas fixas/parcelas já lançadas + média dos gastos variáveis dos últimos 3 meses
 *   reserva prevista = renda − gasto
 */
export function calcularProjecao({ salarioPadrao = 0, entradasPorMes = {}, metaMensal = 0, metaAnual, contas = [], compAtual }) {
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
    const entradas = entradasPorMes[comp]
    const renda = rendaDoMes(entradas, salarioPadrao)
    const lancado = lista.reduce((t, c) => t + c.valor, 0)
    const fixos = lista.filter((c) => !ehVariavel(c)).reduce((t, c) => t + c.valor, 0)
    const estimado = fixos + mediaVariavel
    const gasto = Math.max(lancado, estimado)
    const reserva = renda - gasto
    return {
      comp,
      renda,
      salarioInformado: typeof entradas?.salario === 'number',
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
    excedente: arred(Math.max(0, total - meta12)),
    mediaVariavel: arred(mediaVariavel),
    maiorCategoria,
    poucosDados,
    semGastos: contas.length === 0,
    salarioPadrao,
    mesesSemSalario: meses.filter((m) => !m.salarioInformado).length,
    mesesAtingidos: meses.filter((m) => m.atingeMeta).length
  }
}

/** Busca contas e entradas (3 meses para trás + 12 para frente) e calcula a projeção */
export function useProjecao(uid, financeiro, metas = {}) {
  const compAtual = competenciaAtual()
  const inicio = somarMeses(compAtual, -3)
  const fim = somarMeses(compAtual, 11)
  const contas = useContasIntervalo(uid, inicio, fim)
  const entradas = useEntradasIntervalo(uid, inicio, fim)
  const metaMensal = metas.metaMensal ?? financeiro?.metaReservaMensal ?? 0
  const metaAnual = metas.metaAnual ?? financeiro?.metaAnual
  const referencia = financeiro?.salarioLiquido || 0

  const projecao = useMemo(() => {
    const salarioPadrao = salarioPadraoDe(entradas.porMes, compAtual, referencia)
    return calcularProjecao({ salarioPadrao, entradasPorMes: entradas.porMes, metaMensal, metaAnual, contas: contas.contas, compAtual })
  }, [entradas.porMes, contas.contas, compAtual, referencia, metaMensal, metaAnual])

  return { projecao, carregando: contas.carregando || entradas.carregando }
}
