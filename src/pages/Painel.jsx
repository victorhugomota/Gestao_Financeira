import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Receipt, FileUp, PiggyBank, TrendingUp, Plus, Wallet, Pencil, Banknote, CircleCheck } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { usePreferencias } from '../contexts/PreferenciasContext'
import { useLayout } from '../components/Layout'
import { Aviso, Barra, CampoMoeda, Carregando, Dinheiro, Rosca, Vazio, corDoUso } from '../components/ui'
import { ItemConta } from './Contas'
import { categoria } from '../lib/categorias'
import { gastosPorCategoria } from '../lib/analise'
import { somar, useContasDoMes } from '../lib/contas'
import { salvarSalario, totalExtras, useEntradasDoMes } from '../lib/entradas'
import { useMetasAno } from '../lib/metas'
import { configMeta, metaDoMes } from '../lib/calculoMetas'
import { arred, brl, competenciaAtual, formatarData, mensagemErro, nomeMes, pctFino, primeiroNome } from '../lib/formato'

/** Pede o salário do mês quando ele ainda não foi informado */
function InformarSalario({ comp }) {
  const { usuario, financeiro } = useAuth()
  const [valor, setValor] = useState(0)
  const ultimo = financeiro?.salarioLiquido || 0
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function confirmar(e) {
    e.preventDefault()
    if (!valor || valor <= 0) return setErro('Informe o salário do mês.')
    setSalvando(true)
    try {
      await salvarSalario(usuario.uid, comp, valor, { atualizarReferencia: comp >= competenciaAtual() })
    } catch (err) {
      setErro(mensagemErro(err))
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={confirmar} className="cartao border-primaria bg-primaria-clara/40" aria-label="Informar salário do mês">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-primaria text-sobre-primaria">
          <Banknote className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">Qual é o seu salário em {nomeMes(comp)}?</h2>
          <p className="text-sm text-suave">Enquanto não for informado, o salário deste mês conta como R$ 0 nos cálculos.</p>
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <CampoMoeda id="salario-mes" valor={valor} aoMudar={setValor} className="sm:max-w-56" />
        <button className="btn-primario" disabled={salvando}>
          <CircleCheck className="size-4" aria-hidden /> {salvando ? 'Salvando…' : 'Confirmar salário'}
        </button>
      </div>
      {ultimo > 0 && valor !== ultimo && (
        <button type="button" className="mt-2 text-xs font-medium text-primaria hover:underline" onClick={() => setValor(ultimo)}>
          Usar o último salário informado ({brl(ultimo)})
        </button>
      )}
      <Aviso tipo="erro" className="mt-2">{erro}</Aviso>
    </form>
  )
}

export default function Painel() {
  const { usuario, perfil, financeiro } = useAuth()
  const { mes } = usePreferencias()
  const { abrirConta, abrirEntrada } = useLayout()
  const { contas, carregando } = useContasDoMes(usuario.uid, mes)
  const { mes: entradasMes, carregando: carregandoEntradas } = useEntradasDoMes(usuario.uid, mes)

  const salarioMes = entradasMes.salario
  const extras = entradasMes.extras
  const somaExtras = totalExtras(entradasMes)
  const renda = arred((salarioMes || 0) + somaExtras)
  const config = configMeta(financeiro)
  const metaMensal = metaDoMes(config, renda)
  const limites = financeiro?.limites || {}
  const gastos = somar(contas)
  const disponivel = arred(renda - gastos)
  const uso = renda > 0 ? gastos / renda : gastos > 0 ? 1 : 0
  const pagas = somar(contas.filter((c) => c.pago))

  // Gastos por categoria, com % da renda do mês (ou do limite, se definido)
  const categorias = useMemo(() => {
    // Faturas lançadas como conta única entram pelas categorias de cada compra
    const mapa = gastosPorCategoria(contas)
    for (const id of Object.keys(limites)) if (limites[id] > 0 && !(id in mapa)) mapa[id] = 0
    return Object.entries(mapa)
      .map(([id, valor]) => {
        const limite = limites[id] || 0
        return {
          ...categoria(id),
          valor: arred(valor),
          limite,
          daRenda: renda > 0 ? valor / renda : 0,
          doLimite: limite > 0 ? valor / limite : null
        }
      })
      .sort((a, b) => b.valor - a.valor)
  }, [contas, limites, renda])

  const anoAtual = Number(competenciaAtual().slice(0, 4))
  const { metas, carregando: carregandoMetas } = useMetasAno(usuario.uid, { financeiro, perfil, ano: anoAtual })

  const reservaOk = disponivel >= metaMensal
  const corStatus = { viavel: 'var(--sucesso)', ajustes: 'var(--alerta)', inviavel: 'var(--perigo)', 'sem-dados': 'var(--suave)' }[metas.status]
  const textoStatus = { viavel: 'No caminho da meta', ajustes: 'Quase lá: pede ajustes', inviavel: 'Meta em risco', 'sem-dados': 'Informe o salário do mês' }[metas.status]

  return (
    <div className="space-y-4">
      <p className="text-sm text-suave lg:hidden">Olá, {primeiroNome(perfil?.nome)}</p>

      {!carregandoEntradas && salarioMes == null && <InformarSalario key={mes} comp={mes} />}

      {/* Resumo do mês: % da renda usada */}
      <section className="cartao p-5" aria-label="Resumo do mês">
        <div className="flex flex-col items-center gap-5 sm:flex-row">
          <Rosca progresso={uso} cor={corDoUso(uso)} tamanho={148} espessura={15}>
            {renda > 0 ? (
              <>
                <span className="text-3xl font-bold tabular-nums">{uso > 9.99 ? '999+' : Math.round(uso * 100)}%</span>
                <span className="text-xs text-suave">da renda</span>
              </>
            ) : (
              <span className="px-4 text-xs text-suave">Sem entradas neste mês</span>
            )}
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
                <p className="text-xs text-suave">Entradas do mês</p>
                <p className="font-semibold text-sucesso"><Dinheiro valor={renda} /></p>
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

      {/* Entradas do mês: salário + extras */}
      <section className="cartao" aria-label="Entradas do mês">
        <div className="mb-2 flex items-center gap-2">
          <span className="inline-flex size-8 items-center justify-center rounded-lg bg-sucesso-claro text-sucesso">
            <Wallet className="size-4" aria-hidden />
          </span>
          <h2 className="flex-1 font-semibold">Entradas de {nomeMes(mes, { ano: false })}</h2>
          <button className="btn h-9 text-sm" onClick={() => abrirEntrada({ tipo: 'extra', comp: mes })}>
            <Plus className="size-4" aria-hidden /> Entrada extra
          </button>
        </div>
        <ul className="divide-y divide-borda">
          <li>
            <button
              className="flex w-full items-center gap-3 py-2.5 text-left"
              onClick={() => abrirEntrada({ tipo: 'salario', comp: mes, valor: salarioMes ?? undefined })}
            >
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-sucesso-claro text-sucesso">
                <Banknote className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">Salário</span>
                <span className="text-xs text-suave">{salarioMes == null ? 'Ainda não informado' : 'Salário líquido do mês'}</span>
              </span>
              {salarioMes == null ? (
                <span className="text-sm font-medium text-primaria">Informar</span>
              ) : (
                <span className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-sucesso"><Dinheiro valor={salarioMes} /></span>
                  <Pencil className="size-4 text-suave" aria-label="Editar salário" />
                </span>
              )}
            </button>
          </li>
          {extras.map((x) => (
            <li key={x.id}>
              <button className="flex w-full items-center gap-3 py-2.5 text-left" onClick={() => abrirEntrada({ tipo: 'extra', comp: mes, ...x })}>
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-sucesso-claro text-sucesso">
                  <Plus className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{x.descricao}</span>
                  <span className="text-xs text-suave">Entrada extra · {formatarData(x.data, { ano: false })}</span>
                </span>
                <span className="text-sm font-semibold text-sucesso"><Dinheiro valor={x.valor} /></span>
              </button>
            </li>
          ))}
        </ul>
        {extras.length > 0 && (
          <p className="mt-1 text-right text-xs text-suave">Extras: <Dinheiro valor={somaExtras} /></p>
        )}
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
          <div className="text-xs text-suave">
            Meta do mês: {config.tipo === 'percentual' ? `${config.percentual}% da renda do mês` : 'valor fixo'}
          </div>
          <div className="mt-2">
            <Barra progresso={metaMensal > 0 ? disponivel / metaMensal : 0} cor={reservaOk ? 'var(--sucesso)' : 'var(--alerta)'} />
          </div>
          <p className={`mt-2 text-sm ${reservaOk ? 'text-sucesso' : 'text-alerta'}`}>
            {renda === 0
              ? 'Informe o salário do mês para calcular a reserva.'
              : reservaOk
                ? 'Dentro da meta. Continue assim.'
                : <>Faltam <Dinheiro valor={arred(metaMensal - disponivel)} /> para a meta deste mês.</>}
          </p>
        </section>

        {/* Meta do ano */}
        <Link to="/metas" className="cartao block transition hover:border-primaria" aria-label="Ver metas do ano">
          <div className="mb-3 flex items-center gap-2">
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primaria-clara text-primaria">
              <TrendingUp className="size-4" aria-hidden />
            </span>
            <h2 className="flex-1 font-semibold">Meta de {anoAtual}</h2>
            <ChevronRight className="size-5 text-suave" aria-hidden />
          </div>
          {carregandoMetas ? (
            <Carregando className="py-3" />
          ) : (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-medium" style={{ color: corStatus }}>{textoStatus}</p>
                <p className="text-sm text-suave">meta <Dinheiro valor={metas.metaAno} /></p>
              </div>
              <div className="mt-2">
                <Barra progresso={metas.progressoPrevisto} cor={corStatus} />
              </div>
              <p className="mt-2 text-sm text-suave">
                Previsão até dezembro: <strong className="text-texto"><Dinheiro valor={metas.previsaoAno} /></strong>
              </p>
              {metas.status !== 'viavel' && metas.status !== 'sem-dados' && metas.mesesRestantes > 0 && (
                <p className="mt-1 text-xs text-suave">Guarde <Dinheiro valor={metas.necessarioPorMes} /> por mês para fechar a meta.</p>
              )}
            </>
          )}
        </Link>
      </div>

      {/* Gastos por categoria (envelopes) */}
      <section className="cartao" aria-label="Gastos por categoria">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Para onde vai sua renda</h2>
          <Link to="/configuracoes#limites" className="text-sm font-medium text-primaria hover:underline">Limites</Link>
        </div>
        {carregando ? (
          <Carregando />
        ) : categorias.length === 0 ? (
          <Vazio icone={Receipt} titulo="Nenhuma conta neste mês" texto="Adicione suas contas para ver quanto cada categoria pesa na renda do mês.">
            <div className="flex flex-wrap justify-center gap-2">
              <button className="btn-primario" onClick={() => abrirConta()}><Plus className="size-4" aria-hidden /> Adicionar conta</button>
              <Link to="/importar" className="btn"><FileUp className="size-4" aria-hidden /> Importar PDF</Link>
            </div>
          </Vazio>
        ) : (
          <ul className="space-y-3.5">
            {categorias.map((c) => {
              const p = c.doLimite ?? c.daRenda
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
                            {pctFino(c.doLimite)} do limite de <Dinheiro valor={c.limite} />
                            {c.valor > c.limite && <span className="font-medium text-perigo"> · estourou</span>}
                          </>
                        ) : renda > 0 ? (
                          <>{pctFino(c.daRenda)} da renda do mês</>
                        ) : (
                          'Informe as entradas do mês para ver a porcentagem'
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
