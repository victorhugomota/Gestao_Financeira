import { useMemo } from 'react'
import { competenciaAtual, competenciaDe, dataISO, somarMeses } from './formato'
import { useContasIntervalo } from './contas'
import { useEntradasIntervalo } from './entradas'
import { calcularMetasAno, configMeta } from './calculoMetas'

/** Mês (AAAA-MM) em que a conta foi criada; meses anteriores não entram na meta */
export function inicioDaConta(perfil) {
  const d = perfil?.criadoEm?.toDate?.()
  return d ? competenciaDe(dataISO(d)) : null
}

/**
 * Busca contas e entradas e calcula as metas do ano.
 * `configSimulada` permite simular outra meta antes de salvar (tela de Metas).
 */
export function useMetasAno(uid, { financeiro, perfil, ano, configSimulada }) {
  const compAtual = competenciaAtual()
  const anoAtual = Number(compAtual.slice(0, 4))
  const anoAlvo = ano || anoAtual
  // 6 meses antes de hoje (histórico do ritmo) até dezembro do ano escolhido
  const historicoInicio = somarMeses(compAtual, -6)
  const inicio = `${anoAlvo}-01` < historicoInicio ? `${anoAlvo}-01` : historicoInicio
  const fimAno = `${anoAlvo}-12`
  const fim = fimAno > compAtual ? fimAno : compAtual
  const contas = useContasIntervalo(uid, inicio, fim)
  const entradas = useEntradasIntervalo(uid, inicio, fim)
  const config = configSimulada || configMeta(financeiro)
  const inicioConta = inicioDaConta(perfil)

  const metas = useMemo(
    () =>
      calcularMetasAno({
        ano: anoAlvo,
        compAtual,
        inicioConta,
        contas: contas.contas,
        entradasPorMes: entradas.porMes,
        config
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [anoAlvo, compAtual, inicioConta, contas.contas, entradas.porMes, config.tipo, config.valor, config.percentual]
  )

  return { metas, config, carregando: contas.carregando || entradas.carregando }
}
