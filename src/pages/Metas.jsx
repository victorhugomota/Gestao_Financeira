import { useEffect, useState } from 'react'
import { Target, TrendingUp, CircleCheck, CircleAlert, Info } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { Aviso, Barra, CampoMoeda, Carregando, Dinheiro, Rosca } from '../components/ui'
import { salvarFinanceiro } from '../lib/contas'
import { useProjecao } from '../lib/projecao'
import { categoria } from '../lib/categorias'
import { arred, capitalizar, mensagemErro, nomeMes, pctFino } from '../lib/formato'

const STATUS = {
  viavel: { cor: 'var(--sucesso)', fundo: 'bg-sucesso-claro', icone: CircleCheck, titulo: 'Meta garantida', texto: 'Mantendo o ritmo atual, você alcança a meta em 12 meses.' },
  ajustes: { cor: 'var(--alerta)', fundo: 'bg-alerta-claro', icone: CircleAlert, titulo: 'Quase lá: pede ajustes', texto: 'Com pequenos cortes por mês, a meta fica possível.' },
  inviavel: { cor: 'var(--perigo)', fundo: 'bg-perigo-claro', icone: CircleAlert, titulo: 'Meta difícil no ritmo atual', texto: 'Os gastos previstos não deixam sobra suficiente.' }
}

export default function Metas() {
  const { usuario, financeiro } = useAuth()
  const [metaMensal, setMetaMensal] = useState(financeiro?.metaReservaMensal || 0)
  const [metaAnual, setMetaAnual] = useState(financeiro?.metaAnual || 0)
  const [anualPersonalizada, setAnualPersonalizada] = useState(
    !!financeiro?.metaAnual && financeiro.metaAnual !== arred((financeiro?.metaReservaMensal || 0) * 12)
  )
  const [msg, setMsg] = useState({ tipo: 'info', texto: '' })
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!anualPersonalizada) setMetaAnual(arred(metaMensal * 12))
  }, [metaMensal, anualPersonalizada])

  // A projeção usa os valores digitados (simulação ao vivo, antes de salvar)
  const { projecao: p, carregando } = useProjecao(usuario.uid, financeiro, { metaMensal, metaAnual })
  const salario = p.salarioPadrao
  const st = STATUS[p.status]
  const alterado = metaMensal !== financeiro?.metaReservaMensal || metaAnual !== financeiro?.metaAnual
  const maiorReserva = Math.max(metaMensal, ...p.meses.map((m) => Math.abs(m.reserva)), 1)

  async function salvar() {
    if (!metaMensal || metaMensal <= 0) return setMsg({ tipo: 'erro', texto: 'Informe a meta mensal.' })
    setSalvando(true)
    try {
      await salvarFinanceiro(usuario.uid, { metaReservaMensal: metaMensal, metaAnual })
      setMsg({ tipo: 'sucesso', texto: 'Metas salvas.' })
    } catch (e) {
      setMsg({ tipo: 'erro', texto: mensagemErro(e) })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="space-y-4">
      <section className="cartao" aria-label="Definir metas">
        <div className="mb-4 flex items-center gap-2">
          <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primaria-clara text-primaria">
            <Target className="size-4" aria-hidden />
          </span>
          <h2 className="font-semibold">Suas metas</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="meta-mensal" className="rotulo">Reserva mensal</label>
            <CampoMoeda id="meta-mensal" valor={metaMensal} aoMudar={setMetaMensal} />
            {salario > 0 && (
              <p className="mt-1 text-xs text-suave">
                {pctFino(metaMensal / salario)} do salário · regra 50/30/20 sugere <Dinheiro valor={arred(salario * 0.2)} />
              </p>
            )}
          </div>
          <div>
            <label htmlFor="meta-anual" className="rotulo">Meta anual (12 meses)</label>
            <CampoMoeda
              id="meta-anual"
              valor={metaAnual}
              aoMudar={(v) => {
                setAnualPersonalizada(true)
                setMetaAnual(v)
              }}
            />
            {anualPersonalizada ? (
              <button className="mt-1 text-xs font-medium text-primaria hover:underline" onClick={() => setAnualPersonalizada(false)}>
                Usar 12 × meta mensal
              </button>
            ) : (
              <p className="mt-1 text-xs text-suave">Calculada como 12 × a meta mensal.</p>
            )}
          </div>
        </div>
        <Aviso tipo={msg.tipo} className="mt-4">{msg.texto}</Aviso>
        {alterado && (
          <div className="mt-4 flex justify-end">
            <button className="btn-primario" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar metas'}</button>
          </div>
        )}
      </section>

      {carregando ? (
        <Carregando texto="Calculando projeção…" />
      ) : (
        <>
          <section className={`cartao border-0 ${st.fundo}`} aria-label="Resultado da projeção">
            <div className="flex flex-col items-center gap-5 sm:flex-row">
              {/* O anel vai até 100%: o que passar da meta aparece em reais ao lado */}
              <Rosca progresso={p.progresso} cor={st.cor} tamanho={140}>
                <span className="text-3xl font-bold tabular-nums" style={{ color: st.cor }}>{Math.min(100, Math.max(0, Math.round(p.progresso * 100)))}%</span>
                <span className="text-xs text-suave">{p.progresso >= 1 ? 'meta garantida' : 'da meta'}</span>
              </Rosca>
              <div className="flex-1 space-y-2">
                <p className="flex items-center gap-2 text-lg font-semibold" style={{ color: st.cor }}>
                  <st.icone className="size-5" aria-hidden /> {st.titulo}
                </p>
                <p className="text-sm">{st.texto}</p>
                <p className="text-sm">
                  Reserva prevista em 12 meses: <strong><Dinheiro valor={p.total} /></strong> de <Dinheiro valor={p.metaAnual} />.
                </p>
                {p.excedente > 0 && (
                  <p className="text-sm">
                    Sobram <strong><Dinheiro valor={p.excedente} /></strong> além da meta
                    {p.progresso >= 2 && <> ({Math.floor(p.progresso).toLocaleString('pt-BR')} vezes a meta). Que tal aumentar a reserva mensal?</>}
                    {p.progresso < 2 && '.'}
                  </p>
                )}
                {p.status !== 'viavel' && (
                  <p className="text-sm">
                    Para chegar lá, reduza cerca de <strong><Dinheiro valor={p.corteMensal} /></strong> por mês
                    {p.maiorCategoria && (
                      <>
                        {' '}— seu maior gasto variável é <strong>{categoria(p.maiorCategoria.id).nome}</strong> (média de{' '}
                        <Dinheiro valor={p.maiorCategoria.media} />/mês)
                      </>
                    )}
                    .
                  </p>
                )}
              </div>
            </div>
          </section>

          {p.semGastos ? (
            <Aviso tipo="alerta">
              Você ainda não lançou nenhum gasto, então a projeção considera que toda a renda sobra. Adicione suas contas ou importe uma fatura para uma previsão realista.
            </Aviso>
          ) : p.poucosDados ? (
            <Aviso tipo="info">
              Ainda há pouco histórico. Por enquanto, a projeção usa os gastos variáveis deste mês como média. Ela fica mais precisa a cada mês lançado.
            </Aviso>
          ) : null}

          <section className="cartao" aria-label="Projeção mês a mês">
            <div className="mb-3 flex items-center gap-2">
              <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primaria-clara text-primaria">
                <TrendingUp className="size-4" aria-hidden />
              </span>
              <h2 className="flex-1 font-semibold">Mês a mês</h2>
              <span className="text-xs text-suave">{p.mesesAtingidos} de 12 meses na meta</span>
            </div>
            <ul className="space-y-2.5">
              {p.meses.map((m) => (
                <li key={m.comp} className="grid grid-cols-[4.5rem_1fr_6.5rem] items-center gap-3 text-sm">
                  <span className="text-suave">{capitalizar(nomeMes(m.comp, { curto: true }))}</span>
                  <div className="relative">
                    <Barra
                      progresso={Math.abs(m.reserva) / maiorReserva}
                      cor={m.reserva < 0 ? 'var(--perigo)' : m.atingeMeta ? 'var(--sucesso)' : 'var(--alerta)'}
                      altura="h-2.5"
                    />
                    {metaMensal > 0 && (
                      <span
                        className="absolute -top-1 h-[18px] w-0.5 rounded bg-texto/40"
                        style={{ left: `${Math.min(100, (metaMensal / maiorReserva) * 100)}%` }}
                        title="Meta mensal"
                      />
                    )}
                  </div>
                  <span className={`text-right font-medium ${m.reserva < 0 ? 'text-perigo' : ''}`}>
                    <Dinheiro valor={m.reserva} />
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-suave">
              <span className="inline-block h-3 w-0.5 rounded bg-texto/40" /> linha = meta mensal
            </p>
          </section>

          <section className="cartao text-sm text-suave" aria-label="Como a projeção é calculada">
            <p className="mb-2 flex items-center gap-2 font-medium text-texto"><Info className="size-4" aria-hidden /> Como calculamos</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Renda de cada mês: o salário informado naquele mês mais as entradas extras lançadas nele.</li>
              {p.mesesSemSalario > 0 && (
                <li>
                  Meses ainda sem salário informado ({p.mesesSemSalario}) usam o último salário informado: <Dinheiro valor={salario} />.
                </li>
              )}
              <li>Contas fixas e parcelas já lançadas entram no mês em que vencem.</li>
              <li>Gastos variáveis previstos: média dos últimos 3 meses (<Dinheiro valor={p.mediaVariavel} />/mês).</li>
              <li>Se um mês já tiver mais gastos lançados do que o previsto, vale o valor lançado.</li>
            </ul>
          </section>
        </>
      )}
    </div>
  )
}
