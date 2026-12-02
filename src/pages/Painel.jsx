import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Receipt, FileUp, PiggyBank, TrendingUp, Plus } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { usePreferencias } from '../contexts/PreferenciasContext'
import { useLayout } from '../components/Layout'
import { Barra, Carregando, Dinheiro, Rosca, Vazio, corDoUso } from '../components/ui'
import { ItemConta } from './Contas'
import { categoria } from '../lib/categorias'
import { somar, useContasDoMes, useContasIntervalo } from '../lib/contas'
import { calcularProjecao } from '../lib/projecao'
import { arred, competenciaAtual, nomeMes, primeiroNome, somarMeses } from '../lib/formato'

export default function Painel() {
  const { usuario, perfil, financeiro } = useAuth()
  const { mes } = usePreferencias()
  const { abrirConta } = useLayout()
  const { contas, carregando } = useContasDoMes(usuario.uid, mes)

  const salario = financeiro?.salarioLiquido || 0
  const metaMensal = financeiro?.metaReservaMensal || 0
  const limites = financeiro?.limites || {}
  const gastos = somar(contas)
  const disponivel = arred(salario - gastos)
  const uso = salario > 0 ? gastos / salario : 0
  const pagas = somar(contas.filter((c) => c.pago))

  // Gastos por categoria, com % do salário (ou do limite, se definido)
  const categorias = useMemo(() => {
    const mapa = {}
    for (const c of contas) mapa[c.categoria] = (mapa[c.categoria] || 0) + c.valor
    for (const id of Object.keys(limites)) if (limites[id] > 0 && !(id in mapa)) mapa[id] = 0
    return Object.entries(mapa)
      .map(([id, valor]) => {
        const limite = limites[id] || 0
        return {
          ...categoria(id),
          valor: arred(valor),
          limite,
          doSalario: salario > 0 ? valor / salario : 0,
          doLimite: limite > 0 ? valor / limite : null
        }
      })
      .sort((a, b) => b.valor - a.valor)
  }, [contas, limites, salario])

  // Resumo da projeção anual
  const compAtual = competenciaAtual()
  const intervalo = useContasIntervalo(usuario.uid, somarMeses(compAtual, -3), somarMeses(compAtual, 11))
  const projecao = useMemo(
    () =>
      calcularProjecao({
        salario,
        metaMensal,
        metaAnual: financeiro?.metaAnual,
        contas: intervalo.contas,
        compAtual
      }),
    [salario, metaMensal, financeiro?.metaAnual, intervalo.contas, compAtual]
  )

  const reservaOk = disponivel >= metaMensal
  const corStatus = { viavel: 'var(--sucesso)', ajustes: 'var(--alerta)', inviavel: 'var(--perigo)' }[projecao.status]
  const textoStatus = { viavel: 'Meta anual viável', ajustes: 'Meta anual pede ajustes', inviavel: 'Meta anual em risco' }[projecao.status]

  return (
    <div className="space-y-4">
      <p className="text-sm text-suave lg:hidden">Olá, {primeiroNome(perfil?.nome)}</p>

      {/* Resumo do mês: % do salário usado */}
      <section className="cartao p-5" aria-label="Resumo do mês">
        <div className="flex flex-col items-center gap-5 sm:flex-row">
          <Rosca progresso={uso} cor={corDoUso(uso)} tamanho={148} espessura={15}>
            <span className="text-3xl font-bold tabular-nums">{Math.round(uso * 100)}%</span>
            <span className="text-xs text-suave">do salário</span>
          </Rosca>
          <div className="w-full flex-1 space-y-3">
            <div>
              <p className="text-sm text-suave">Disponível em {nomeMes(mes, { ano: false })}</p>
              <p className={`text-3xl font-bold ${disponivel < 0 ? 'text-perigo' : ''}`}>
                <Dinheiro valor={disponivel} />
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-elevado p-3">
                <p className="text-xs text-suave">Salário líquido</p>
                <p className="font-semibold"><Dinheiro valor={salario} /></p>
              </div>
              <div className="rounded-xl bg-elevado p-3">
                <p className="text-xs text-suave">Gastos do mês</p>
                <p className="font-semibold text-perigo"><Dinheiro valor={gastos} /></p>
              </div>
            </div>
            {gastos > 0 && (
              <p className="text-xs text-suave">
                <Dinheiro valor={pagas} /> já pagos · <Dinheiro valor={arred(gastos - pagas)} /> a pagar
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Meta do mês */}
        <section className="cartao" aria-label="Meta de reserva do mês">
          <div className="mb-3 flex items-center gap-2">
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primaria-clara text-primaria">
              <PiggyBank className="size-4" aria-hidden />
            </span>
            <h2 className="font-semibold">Reserva do mês</h2>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm text-suave">Sobra prevista</p>
            <p className="font-semibold"><Dinheiro valor={Math.max(0, disponivel)} /> <span className="text-sm font-normal text-suave">de <Dinheiro valor={metaMensal} /></span></p>
          </div>
          <div className="mt-2">
            <Barra progresso={metaMensal > 0 ? disponivel / metaMensal : 0} cor={reservaOk ? 'var(--sucesso)' : 'var(--alerta)'} />
          </div>
          <p className={`mt-2 text-sm ${reservaOk ? 'text-sucesso' : 'text-alerta'}`}>
            {reservaOk ? 'Dentro da meta — continue assim.' : <>Faltam <Dinheiro valor={arred(metaMensal - disponivel)} /> para a meta deste mês.</>}
          </p>
        </section>

        {/* Projeção anual */}
        <Link to="/metas" className="cartao block transition hover:border-primaria" aria-label="Ver projeção anual">
          <div className="mb-3 flex items-center gap-2">
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primaria-clara text-primaria">
              <TrendingUp className="size-4" aria-hidden />
            </span>
            <h2 className="flex-1 font-semibold">Projeção de 12 meses</h2>
            <ChevronRight className="size-5 text-suave" aria-hidden />
          </div>
          {intervalo.carregando ? (
            <Carregando className="py-3" />
          ) : (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-medium" style={{ color: corStatus }}>{textoStatus}</p>
                <p className="font-semibold tabular-nums">{Math.round(projecao.progresso * 100)}%</p>
              </div>
              <div className="mt-2">
                <Barra progresso={projecao.progresso} cor={corStatus} />
              </div>
              <p className="mt-2 text-sm text-suave">
                Previsão: <Dinheiro valor={projecao.total} /> de <Dinheiro valor={projecao.metaAnual} />
              </p>
            </>
          )}
        </Link>
      </div>

      {/* Gastos por categoria (envelopes) */}
      <section className="cartao" aria-label="Gastos por categoria">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Para onde vai seu salário</h2>
          <Link to="/configuracoes#limites" className="text-sm font-medium text-primaria hover:underline">Limites</Link>
        </div>
        {carregando ? (
          <Carregando />
        ) : categorias.length === 0 ? (
          <Vazio icone={Receipt} titulo="Nenhuma conta neste mês" texto="Adicione suas contas para ver quanto cada categoria pesa no salário.">
            <div className="flex flex-wrap justify-center gap-2">
              <button className="btn-primario" onClick={() => abrirConta()}><Plus className="size-4" aria-hidden /> Adicionar conta</button>
              <Link to="/importar" className="btn"><FileUp className="size-4" aria-hidden /> Importar PDF</Link>
            </div>
          </Vazio>
        ) : (
          <ul className="space-y-3.5">
            {categorias.map((c) => {
              const p = c.doLimite ?? c.doSalario
              const cor = c.doLimite != null ? corDoUso(c.doLimite) : c.cor
              return (
                <li key={c.id}>
                  <div className="mb-1.5 flex items-center gap-3">
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `${c.cor}1f`, color: c.cor }}>
                      <c.icone className="size-[18px]" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-medium">{c.nome}</p>
                        <p className="text-sm font-semibold"><Dinheiro valor={c.valor} /></p>
                      </div>
                      <p className="text-xs text-suave">
                        {c.limite > 0 ? (
                          <>
                            {Math.round(c.doLimite * 100)}% do limite de <Dinheiro valor={c.limite} />
                            {c.valor > c.limite && <span className="font-medium text-perigo"> · estourou</span>}
                          </>
                        ) : (
                          <>{(c.doSalario * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% do salário</>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="pl-12">
                    <Barra progresso={p} cor={cor} altura="h-1.5" />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Últimas contas */}
      {contas.length > 0 && (
        <section className="cartao" aria-label="Últimas contas">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="font-semibold">Últimas contas</h2>
            <Link to="/contas" className="text-sm font-medium text-primaria hover:underline">Ver todas ({contas.length})</Link>
          </div>
          <ul className="divide-y divide-borda">
            {contas.slice(0, 5).map((c) => (
              <ItemConta key={c.id} conta={c} aoAbrir={() => abrirConta(c)} />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
