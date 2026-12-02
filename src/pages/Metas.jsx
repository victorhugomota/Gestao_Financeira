import { useEffect, useState } from 'react'
import { Target, CircleCheck, CircleAlert, CircleX, Info, ChevronLeft, ChevronRight, Clock } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useLayout } from '../components/Layout'
import CampoMeta from '../components/CampoMeta'
import { Aviso, Barra, Carregando, Dinheiro, Rosca } from '../components/ui'
import { salvarFinanceiro } from '../lib/contas'
import { useEntradasDoMes, rendaDoMes } from '../lib/entradas'
import { configMeta, metaDoMes } from '../lib/calculoMetas'
import { useMetasAno, inicioDaConta } from '../lib/metas'
import { categoria } from '../lib/categorias'
import { capitalizar, competenciaAtual, mensagemErro, nomeMes } from '../lib/formato'

const STATUS = {
  viavel: { cor: 'var(--sucesso)', fundo: 'bg-sucesso-claro', icone: CircleCheck, titulo: 'No caminho da meta' },
  ajustes: { cor: 'var(--alerta)', fundo: 'bg-alerta-claro', icone: CircleAlert, titulo: 'Quase lá: pede ajustes' },
  inviavel: { cor: 'var(--perigo)', fundo: 'bg-perigo-claro', icone: CircleAlert, titulo: 'Meta em risco no ritmo atual' },
  'sem-dados': { cor: 'var(--suave)', fundo: 'bg-elevado', icone: Info, titulo: 'Ainda sem dados' }
}

const iguais = (a, b) => a.tipo === b.tipo && (a.tipo === 'valor' ? a.valor === b.valor : a.percentual === b.percentual)

export default function Metas() {
  const { usuario, perfil, financeiro } = useAuth()
  const { abrirEntrada } = useLayout()
  const compAtual = competenciaAtual()
  const anoAtual = Number(compAtual.slice(0, 4))
  const [ano, setAno] = useState(anoAtual)
  const salvo = configMeta(financeiro)
  const [config, setConfig] = useState(salvo)
  const [msg, setMsg] = useState({ tipo: 'info', texto: '' })
  const [salvando, setSalvando] = useState(false)

  useEffect(() => setConfig(configMeta(financeiro)), [financeiro?.metaTipo, financeiro?.metaReservaMensal, financeiro?.metaPercentual]) // eslint-disable-line react-hooks/exhaustive-deps

  const { mes: entradasAtual } = useEntradasDoMes(usuario.uid, compAtual)
  const rendaAtual = rendaDoMes(entradasAtual)

  // A tela simula a meta digitada antes de salvar
  const { metas: m, carregando } = useMetasAno(usuario.uid, { financeiro, perfil, ano, configSimulada: config })
  const st = STATUS[m.status]
  const alterado = !iguais(config, salvo)
  const inicioConta = inicioDaConta(perfil)
  const anoMin = inicioConta ? Number(inicioConta.slice(0, 4)) : anoAtual

  async function salvar() {
    const valorMes = metaDoMes(config, rendaAtual)
    if (config.tipo === 'valor' && (!config.valor || config.valor <= 0)) return setMsg({ tipo: 'erro', texto: 'Informe o valor da meta mensal.' })
    if (config.tipo === 'percentual' && (!config.percentual || config.percentual <= 0)) return setMsg({ tipo: 'erro', texto: 'Informe a porcentagem da meta.' })
    setSalvando(true)
    try {
      await salvarFinanceiro(usuario.uid, {
        metaTipo: config.tipo,
        metaPercentual: config.tipo === 'percentual' ? config.percentual : null,
        metaReservaMensal: config.tipo === 'valor' ? config.valor : valorMes
      })
      setMsg({ tipo: 'sucesso', texto: 'Meta salva.' })
    } catch (e) {
      setMsg({ tipo: 'erro', texto: mensagemErro(e) })
    } finally {
      setSalvando(false)
    }
  }

  const ativos = m.meses.filter((x) => x.ativo)

  return (
    <div className="space-y-4">
      {/* Meta mensal */}
      <section className="cartao" aria-label="Meta mensal">
        <div className="mb-4 flex items-center gap-2">
          <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primaria-clara text-primaria">
            <Target className="size-4" aria-hidden />
          </span>
          <h2 className="font-semibold">Sua meta de reserva mensal</h2>
        </div>
        <CampoMeta config={config} aoMudar={setConfig} renda={rendaAtual} nomeMesExemplo={nomeMes(compAtual, { ano: false })} />
        <Aviso tipo={msg.tipo} className="mt-4">{msg.texto}</Aviso>
        {alterado && (
          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <span className="text-xs text-suave">Os números abaixo já mostram a simulação.</span>
            <button className="btn" onClick={() => setConfig(salvo)}>Desfazer</button>
            <button className="btn-primario" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar meta'}</button>
          </div>
        )}
      </section>

      {/* Seletor de ano */}
      <div className="flex items-center justify-center gap-2">
        <button className="btn-fantasma h-9 w-9 px-0" onClick={() => setAno(ano - 1)} disabled={ano <= anoMin} aria-label="Ano anterior">
          <ChevronLeft className="size-5" />
        </button>
        <h2 className="min-w-32 text-center text-lg font-semibold">Meta de {ano}</h2>
        <button className="btn-fantasma h-9 w-9 px-0" onClick={() => setAno(ano + 1)} disabled={ano >= anoAtual + 1} aria-label="Próximo ano">
          <ChevronRight className="size-5" />
        </button>
      </div>

      {carregando ? (
        <Carregando texto="Calculando metas…" />
      ) : m.mesesAtivos === 0 ? (
        <div className="cartao text-center text-sm text-suave">Sua conta começou depois de {ano}. Não há meta para este ano.</div>
      ) : (
        <>
          <section className={`cartao border-0 ${st.fundo}`} aria-label="Resultado da meta do ano">
            <div className="flex flex-col items-center gap-5 sm:flex-row">
              <Rosca progresso={m.progressoPrevisto} cor={st.cor} tamanho={136}>
                <span className="text-3xl font-bold tabular-nums" style={{ color: st.cor }}>
                  {Math.min(100, Math.max(0, Math.round(m.progressoPrevisto * 100)))}%
                </span>
                <span className="px-2 text-xs text-suave">{m.progressoPrevisto >= 1 ? 'meta coberta' : 'da meta (previsão)'}</span>
              </Rosca>
              <div className="w-full flex-1 space-y-3">
                <p className="flex items-center gap-2 text-lg font-semibold" style={{ color: st.cor }}>
                  <st.icone className="size-5" aria-hidden /> {st.titulo}
                </p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-cartao/70 p-2">
                    <p className="text-[11px] text-suave">Meta do ano</p>
                    <p className="text-sm font-semibold"><Dinheiro valor={m.metaAno} /></p>
                  </div>
                  <div className="rounded-xl bg-cartao/70 p-2">
                    <p className="text-[11px] text-suave">Já guardado</p>
                    <p className="text-sm font-semibold"><Dinheiro valor={m.guardado} /></p>
                  </div>
                  <div className="rounded-xl bg-cartao/70 p-2">
                    <p className="text-[11px] text-suave">Previsão até dez</p>
                    <p className="text-sm font-semibold"><Dinheiro valor={m.previsaoAno} /></p>
                  </div>
                </div>
                {m.status === 'sem-dados' ? (
                  <p className="text-sm">Informe o salário do mês e lance suas contas para o app calcular sua reserva.</p>
                ) : m.status === 'viavel' ? (
                  <p className="text-sm">
                    No seu ritmo, você fecha {ano} com <strong><Dinheiro valor={m.previsaoAno} /></strong> guardados
                    {m.excedente > 0 && <>, <Dinheiro valor={m.excedente} /> acima da meta</>}.
                  </p>
                ) : (
                  <p className="text-sm">
                    Para fechar a meta, guarde <strong><Dinheiro valor={m.necessarioPorMes} /></strong> por mês
                    {m.mesesRestantes === 1 ? ' neste último mês do ano' : m.mesesRestantes > 1 ? ` nos ${m.mesesRestantes} meses que faltam` : ''}.
                    {' '}Hoje você guarda em média <Dinheiro valor={m.ritmo} /> por mês
                    {m.maiorCategoria && <>; seu maior gasto variável é <strong>{categoria(m.maiorCategoria.id).nome}</strong> (<Dinheiro valor={m.maiorCategoria.media} />/mês)</>}.
                  </p>
                )}
                <div>
                  <p className="mb-1 text-xs text-suave">Guardado: {Math.round(Math.max(0, m.progressoGuardado) * 100)}% da meta</p>
                  <Barra progresso={m.progressoGuardado} cor={st.cor} />
                </div>
              </div>
            </div>
          </section>

          {m.atual && !m.atual.salarioInformado && ano === anoAtual && (
            <Aviso tipo="alerta">
              O salário de {nomeMes(compAtual)} ainda não foi informado e está contando como R$ 0.{' '}
              <button className="font-semibold underline" onClick={() => abrirEntrada({ tipo: 'salario', comp: compAtual })}>Informar agora</button>
            </Aviso>
          )}
          {m.poucosDados && m.status !== 'sem-dados' && (
            <Aviso tipo="info">
              Ainda não há um mês fechado com salário informado. Por enquanto, o ritmo usa o mês atual e fica mais preciso a cada mês.
            </Aviso>
          )}

          {/* Mês a mês */}
          <section className="cartao" aria-label="Meta mês a mês">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-semibold">Mês a mês</h2>
              <span className="text-xs text-suave">reserva / meta do mês</span>
            </div>
            <ul className="divide-y divide-borda">
              {ativos.map((x) => {
                const valor = x.situacao === 'fechado' ? x.reserva : x.previsto
                const fechado = x.situacao === 'fechado'
                const Icone = fechado ? (x.atingiu ? CircleCheck : x.atingiu === false ? CircleX : Clock) : Clock
                const corIcone = fechado ? (x.atingiu ? 'text-sucesso' : x.atingiu === false ? 'text-perigo' : 'text-suave') : 'text-suave'
                return (
                  <li key={x.comp} className="flex items-center gap-3 py-2.5">
                    <Icone className={`size-5 shrink-0 ${corIcone}`} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        {capitalizar(nomeMes(x.comp, { curto: true }))}
                        {x.situacao === 'atual' && <span className="selo ml-2 bg-primaria-clara text-primaria">mês atual</span>}
                      </p>
                      <p className="truncate text-xs text-suave">
                        {x.renda > 0 ? <>Renda <Dinheiro valor={x.renda} /></> : x.situacao === 'futuro' ? 'Salário ainda não informado' : 'Sem salário informado (R$ 0)'}
                        {x.gastos > 0 && <> · gastos <Dinheiro valor={x.gastos} /></>}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-semibold ${valor != null && valor < 0 ? 'text-perigo' : ''} ${fechado ? '' : 'italic text-suave'}`}>
                        {valor == null ? '—' : <Dinheiro valor={valor} />}
                      </p>
                      <p className="text-[11px] text-suave">
                        {fechado ? '' : 'prev. · '}meta {x.metaEstimada ? '~' : ''}<Dinheiro valor={x.meta} />
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
            <p className="mt-2 text-xs text-suave">
              Verde: meta atingida · vermelho: não atingida · relógio: previsão (mês em andamento ou futuro)
              {m.temMetaEstimada && ' · ~: meta estimada pela renda média, porque o salário do mês ainda não foi informado'}
            </p>
          </section>

          <section className="cartao text-sm text-suave" aria-label="Como a meta é calculada">
            <p className="mb-2 flex items-center gap-2 font-medium text-texto"><Info className="size-4" aria-hidden /> Como calculamos</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Salário de cada mês: só o valor que você informou para aquele mês. Sem informar, conta como R$ 0.</li>
              <li>Reserva do mês = salário + entradas extras − gastos do mês.</li>
              <li>
                Meta do mês: {config.tipo === 'percentual' ? `${config.percentual}% da renda daquele mês` : <>valor fixo de <Dinheiro valor={config.valor} /></>}.
                {' '}A meta do ano soma as metas dos meses{inicioConta && inicioConta > `${ano}-01` ? ` desde ${nomeMes(inicioConta)}, quando você começou` : ''}.
              </li>
              <li>"Já guardado" soma só os meses que já terminaram.</li>
              <li>
                Previsão: o mês atual e os meses com salário informado usam a renda menos os gastos previstos (contas fixas e parcelas lançadas + média dos gastos variáveis,{' '}
                <Dinheiro valor={m.mediaVariavel} />/mês). Meses sem salário entram com o seu ritmo: a média que você guardou nos últimos meses (<Dinheiro valor={m.ritmo} />/mês).
              </li>
            </ul>
          </section>
        </>
      )}
    </div>
  )
}
