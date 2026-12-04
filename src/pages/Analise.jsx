import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  TrendingUp, TrendingDown, Trophy, Store, Repeat, CalendarClock, Lightbulb, PartyPopper, ArrowUpRight, ArrowDownRight, ChartPie, Receipt, Plus
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { usePreferencias } from '../contexts/PreferenciasContext'
import { useLayout } from '../components/Layout'
import { Barra, Carregando, Dinheiro, Modal, Vazio, corDoUso } from '../components/ui'
import { useContasIntervalo } from '../lib/contas'
import { useEntradasIntervalo } from '../lib/entradas'
import { analisarGastos, variacao } from '../lib/analise'
import { categoria } from '../lib/categorias'
import { capitalizar, formatarData, nomeMes, pctFino, somarMeses } from '../lib/formato'

const PERIODOS = [3, 6, 12]

/** ▲ 12% / ▼ 5% / novo / = 0%. `maiorEhMelhor` define a cor (entradas: subir é bom; gastos: subir é ruim) */
function Variacao({ atual, anterior, maiorEhMelhor }) {
  const v = variacao(atual, anterior)
  if (!v) return <span className="text-xs text-suave">—</span>
  if (v.novo) return <span className="selo bg-elevado text-suave">novo</span>
  if (v.igual) return <span className="selo bg-elevado text-suave">= 0%</span>
  const bom = v.pct > 0 === maiorEhMelhor
  const p = Math.abs(v.pct * 100)
  return (
    <span className={`selo ${bom ? 'bg-sucesso-claro text-sucesso' : 'bg-perigo-claro text-perigo'}`}>
      {v.pct > 0 ? '▲' : '▼'} {p.toLocaleString('pt-BR', { maximumFractionDigits: p < 10 ? 1 : 0 })}%
    </span>
  )
}

function Indicador({ rotulo, valor, anterior, maiorEhMelhor, sub, corValor }) {
  return (
    <div className="cartao p-3">
      <div className="flex items-start justify-between gap-1">
        <p className="text-xs text-suave">{rotulo}</p>
        {anterior !== null && <Variacao atual={valor} anterior={anterior} maiorEhMelhor={maiorEhMelhor} />}
      </div>
      <p className={`mt-1 text-lg font-bold ${corValor || ''}`}><Dinheiro valor={valor} /></p>
      <p className="truncate text-[11px] text-suave">{sub}</p>
    </div>
  )
}

function Secao({ icone: Icone, titulo, extra, children, className = '' }) {
  return (
    <section className={`cartao ${className}`} aria-label={titulo}>
      <div className="mb-3 flex items-center gap-2">
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-primaria-clara text-primaria">
          <Icone className="size-4" aria-hidden />
        </span>
        <h2 className="min-w-0 flex-1 font-semibold">{titulo}</h2>
        {extra}
      </div>
      {children}
    </section>
  )
}

function CategoriaIcone({ id, tamanho = 'size-9' }) {
  const c = categoria(id)
  return (
    <span className={`inline-flex ${tamanho} shrink-0 items-center justify-center rounded-xl`} style={{ background: `${c.cor}1f`, color: c.cor }}>
      <c.icone className="size-[18px]" aria-hidden />
    </span>
  )
}

export default function Analise() {
  const { usuario } = useAuth()
  const { mes, setMes } = usePreferencias()
  const { abrirConta } = useLayout()
  const [meses, setMeses] = useState(6)
  const [escopoLugares, setEscopoLugares] = useState('periodo') // periodo | foco
  const [lugarAberto, setLugarAberto] = useState(null)

  // 12 meses para trás (maior período) e 6 para frente (parcelas comprometidas)
  const inicio = somarMeses(mes, -11)
  const fim = somarMeses(mes, 6)
  const contas = useContasIntervalo(usuario.uid, inicio, fim)
  const entradas = useEntradasIntervalo(usuario.uid, inicio, fim)
  const carregando = contas.carregando || entradas.carregando

  const a = useMemo(
    () => analisarGastos({ contas: contas.contas, entradasPorMes: entradas.porMes, mesFoco: mes, meses }),
    [contas.contas, entradas.porMes, mes, meses]
  )

  if (carregando) return <Carregando texto="Analisando seus gastos…" />

  const semNada = !a.mesAMes.some((m) => m.temDados)
  const lugares = a.lugares[escopoLugares]
  const maiorGastoMes = Math.max(1, ...a.mesAMes.map((m) => m.gastos))
  const nomeFoco = nomeMes(mes)
  const nomeAnt = nomeMes(a.anterior)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-suave">
          Mês em foco: <strong className="text-texto">{capitalizar(nomeFoco)}</strong> · comparado com {nomeAnt}
        </p>
        <div className="flex gap-1 rounded-xl bg-elevado p-1" role="radiogroup" aria-label="Período da análise">
          {PERIODOS.map((p) => (
            <button
              key={p}
              role="radio"
              aria-checked={meses === p}
              onClick={() => setMeses(p)}
              className={`h-8 rounded-lg px-3 text-sm font-medium transition ${meses === p ? 'bg-primaria text-sobre-primaria' : 'text-suave hover:text-texto'}`}
            >
              {p} meses
            </button>
          ))}
        </div>
      </div>

      {semNada ? (
        <div className="cartao">
          <Vazio icone={ChartPie} titulo="Ainda não há o que analisar" texto="Lance contas, importe faturas e informe o salário de cada mês. A análise aparece aqui conforme os meses forem registrados.">
            <div className="flex flex-wrap justify-center gap-2">
              <button className="btn-primario" onClick={() => abrirConta()}><Plus className="size-4" aria-hidden /> Adicionar conta</button>
              <Link to="/importar" className="btn">Importar PDF</Link>
            </div>
          </Vazio>
        </div>
      ) : (
        <>
          {/* Indicadores do mês em foco × mês anterior */}
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Indicador rotulo="Entradas" valor={a.foco.entradas} anterior={a.ant.entradas} maiorEhMelhor sub={`${capitalizar(nomeMes(a.anterior, { curto: true }))}: ${a.ant.entradas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`} corValor="text-sucesso" />
            <Indicador rotulo="Gastos" valor={a.foco.gastos} anterior={a.ant.gastos} maiorEhMelhor={false} sub={`${a.foco.qtd} lançamento(s)`} corValor="text-perigo" />
            <Indicador rotulo="Saldo do mês" valor={a.foco.saldo} anterior={a.ant.saldo} maiorEhMelhor sub={a.foco.comprometido == null ? 'Sem entradas no mês' : `${pctFino(a.foco.comprometido)} da renda comprometida`} corValor={a.foco.saldo < 0 ? 'text-perigo' : ''} />
            <Indicador rotulo="Média de gastos" valor={mediaGastos(a.mesAMes)} anterior={null} maiorEhMelhor={false} sub={`nos últimos ${meses} meses`} />
          </div>

          {/* Mês a mês */}
          <Secao icone={ChartPie} titulo="Mês a mês" extra={<span className="text-xs text-suave">toque para focar o mês</span>}>
            <ul className="space-y-1">
              {[...a.mesAMes].reverse().map((m) => (
                <li key={m.comp}>
                  <button
                    onClick={() => setMes(m.comp)}
                    className={`grid w-full grid-cols-[4.5rem_1fr_auto] items-center gap-3 rounded-xl px-2 py-2 text-left transition ${m.comp === mes ? 'bg-primaria-clara' : 'hover:bg-elevado'}`}
                  >
                    <span className={`text-sm ${m.comp === mes ? 'font-semibold text-primaria' : 'text-suave'}`}>{capitalizar(nomeMes(m.comp, { curto: true }))}</span>
                    <span className="min-w-0">
                      <Barra progresso={m.gastos / maiorGastoMes} cor={m.comprometido != null ? corDoUso(m.comprometido) : 'var(--suave)'} altura="h-2" />
                      <span className="mt-0.5 block truncate text-[11px] text-suave">
                        {m.temDados ? (
                          <>
                            Entradas <Dinheiro valor={m.entradas} /> · saldo <span className={m.saldo < 0 ? 'text-perigo' : ''}><Dinheiro valor={m.saldo} /></span>
                            {m.comprometido != null && <> · {pctFino(m.comprometido)} da renda</>}
                          </>
                        ) : 'Sem lançamentos'}
                      </span>
                    </span>
                    <span className="text-right text-sm font-semibold"><Dinheiro valor={m.gastos} /></span>
                  </button>
                </li>
              ))}
            </ul>
          </Secao>

          {/* Para onde foi o dinheiro */}
          <Secao icone={Receipt} titulo={`Para onde foi o dinheiro em ${nomeMes(mes, { ano: false })}`}>
            {a.categorias.length === 0 ? (
              <p className="text-sm text-suave">Nenhum gasto lançado em {nomeFoco}.</p>
            ) : (
              <ul className="space-y-3">
                {a.categorias.map((c) => (
                  <li key={c.id} className="flex items-center gap-3">
                    <CategoriaIcone id={c.id} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-medium">{categoria(c.id).nome}</p>
                        <p className="text-sm font-semibold"><Dinheiro valor={c.valor} /></p>
                      </div>
                      <Barra progresso={c.parte} cor={categoria(c.id).cor} altura="h-1.5" />
                      <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-suave">
                        <span>{pctFino(c.parte)} dos gastos{c.media > 0 && <> · média <Dinheiro valor={c.media} />/mês</>}</span>
                        <Variacao atual={c.valor} anterior={c.anterior} maiorEhMelhor={false} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {a.ant.qtd > 0 && a.foco.qtd > 0 && (
              a.aumentos.length ? (
                <div className="mt-4 space-y-2 rounded-xl border border-dashed border-perigo/40 bg-perigo-claro/50 p-3">
                  <p className="flex items-center gap-2 text-sm font-semibold text-perigo"><Lightbulb className="size-4" aria-hidden /> Categorias que subiram em relação a {nomeAnt}</p>
                  {a.aumentos.map((c) => (
                    <p key={c.id} className="text-sm">
                      <strong>{categoria(c.id).nome}</strong>: subiu <strong className="text-perigo">+<Dinheiro valor={c.dif} /></strong>
                      {c.anterior > 0 && <> (+{Math.round((c.dif / c.anterior) * 100)}%)</>} — <Dinheiro valor={c.valor} /> agora, <Dinheiro valor={c.anterior} /> antes.
                      <span className="block text-xs text-suave">Sugestão: defina um limite para esta categoria em Configurações e acompanhe no Painel.</span>
                    </p>
                  ))}
                </div>
              ) : (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-dashed border-sucesso/40 bg-sucesso-claro/50 p-3 text-sm">
                  <PartyPopper className="size-4 shrink-0 text-sucesso" aria-hidden />
                  Nenhuma categoria subiu muito em relação a {nomeAnt}. Gastos sob controle.
                </div>
              )
            )}
          </Secao>

          {/* Lugares */}
          <div className="flex justify-end">
            <div className="flex gap-1 rounded-xl bg-elevado p-1" role="radiogroup" aria-label="Período dos lugares">
              {[{ id: 'periodo', nome: `Últimos ${meses} meses` }, { id: 'foco', nome: capitalizar(nomeMes(mes, { ano: false })) }].map((o) => (
                <button
                  key={o.id}
                  role="radio"
                  aria-checked={escopoLugares === o.id}
                  onClick={() => setEscopoLugares(o.id)}
                  className={`h-8 rounded-lg px-3 text-sm font-medium transition ${escopoLugares === o.id ? 'bg-primaria text-sobre-primaria' : 'text-suave hover:text-texto'}`}
                >
                  {o.nome}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Secao icone={Trophy} titulo="Onde você mais gastou">
              {lugares.top.length === 0 ? (
                <p className="text-sm text-suave">Sem compras neste período. Contas da casa, moradia e assinaturas não entram aqui.</p>
              ) : (
                <ol className="space-y-2">
                  {lugares.top.map((l, idx) => (
                    <li key={l.nome}>
                      <button onClick={() => setLugarAberto(l)} className="flex w-full items-center gap-3 rounded-xl bg-elevado px-3 py-2 text-left hover:ring-1 hover:ring-primaria">
                        <span className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${idx === 0 ? 'bg-alerta text-white' : idx < 3 ? 'bg-primaria-clara text-primaria' : 'bg-cartao text-suave'}`}>{idx + 1}º</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{l.nome}</span>
                          <span className="text-[11px] text-suave">{l.qtd} compra{l.qtd > 1 ? 's' : ''} · {pctFino(l.parte)} das compras</span>
                        </span>
                        <span className="text-sm font-semibold text-perigo"><Dinheiro valor={l.valor} /></span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </Secao>

            <Secao icone={Store} titulo="Lugares que você mais frequenta" extra={lugares.frequentes.length > 0 && <span className="selo bg-elevado text-suave">2+ compras</span>}>
              {lugares.frequentes.length === 0 ? (
                <p className="text-sm text-suave">Nenhum lugar com 2 compras ou mais neste período.</p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  {lugares.frequentes.slice(0, 12).map((l) => (
                    <li key={l.nome}>
                      <button onClick={() => setLugarAberto(l)} className="flex w-full items-center gap-2 rounded-xl border border-borda px-3 py-2 text-left hover:border-primaria">
                        <CategoriaIcone id={l.categoria} tamanho="size-8" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{l.nome}</span>
                          <span className="text-[11px] text-suave">{l.qtd} compras</span>
                        </span>
                        <span className="text-sm font-semibold"><Dinheiro valor={l.valor} /></span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Secao>
          </div>

          {/* Contas que mudaram de valor */}
          <Secao
            icone={TrendingUp}
            titulo="Contas que mudaram de valor"
            extra={<span className="text-xs text-suave">{capitalizar(nomeMes(a.anterior, { curto: true }))} → {capitalizar(nomeMes(mes, { curto: true }))}</span>}
          >
            {a.mudaram.length === 0 ? (
              <p className="text-sm text-suave">
                {a.estaveis > 0
                  ? `As ${a.estaveis} contas que aparecem nos dois meses ficaram com o mesmo valor.`
                  : `Nenhuma conta com o mesmo nome em ${nomeAnt} e ${nomeFoco} para comparar.`}
              </p>
            ) : (
              <>
                <ul className="divide-y divide-borda">
                  {a.mudaram.map((m) => {
                    const subiu = m.dif > 0
                    return (
                      <li key={m.nome} className="flex items-center gap-3 py-2.5">
                        <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-lg ${subiu ? 'bg-perigo-claro text-perigo' : 'bg-sucesso-claro text-sucesso'}`}>
                          {subiu ? <ArrowUpRight className="size-4" aria-hidden /> : <ArrowDownRight className="size-4" aria-hidden />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{m.nome}</span>
                          <span className="text-[11px] text-suave"><Dinheiro valor={m.antes} /> → <Dinheiro valor={m.atual} /></span>
                        </span>
                        <span className={`text-right text-sm font-semibold ${subiu ? 'text-perigo' : 'text-sucesso'}`}>
                          {subiu ? '+' : '−'}<Dinheiro valor={Math.abs(m.dif)} />
                          <span className="block text-[11px] font-normal">{subiu ? '+' : '−'}{Math.abs(Math.round(m.pct * 100))}%</span>
                        </span>
                      </li>
                    )
                  })}
                </ul>
                {a.estaveis > 0 && <p className="mt-2 text-xs text-suave">{a.estaveis} conta(s) ficaram com o mesmo valor.</p>}
              </>
            )}
          </Secao>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Assinaturas */}
            <Secao icone={Repeat} titulo="Assinaturas e cobranças mensais">
              {a.assinaturas.length === 0 ? (
                <p className="text-sm text-suave">Nenhuma cobrança com o mesmo valor em 3 meses seguidos ou mais.</p>
              ) : (
                <>
                  <p className="mb-2 text-sm">
                    ≈ <strong><Dinheiro valor={a.totalAssinaturas} />/mês</strong> · <Dinheiro valor={a.totalAssinaturas * 12} /> por ano
                  </p>
                  <ul className="divide-y divide-borda">
                    {a.assinaturas.slice(0, 10).map((s) => (
                      <li key={s.nome} className="flex items-center justify-between gap-2 py-2 text-sm">
                        <span className="min-w-0 truncate">{s.nome} <span className="text-xs text-suave">({s.meses} meses)</span></span>
                        <strong><Dinheiro valor={s.valor} /></strong>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Secao>

            {/* Parcelas comprometidas */}
            <Secao icone={CalendarClock} titulo="Parcelas já comprometidas">
              {a.parcelamentos.length === 0 ? (
                <p className="text-sm text-suave">Nenhuma compra parcelada em andamento.</p>
              ) : (
                <>
                  <ul className="mb-3 space-y-1.5">
                    {a.comprometido.map((c) => {
                      const max = Math.max(1, ...a.comprometido.map((x) => x.valor))
                      return (
                        <li key={c.comp} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-2 text-sm">
                          <span className="text-suave">{capitalizar(nomeMes(c.comp, { curto: true }))}</span>
                          <Barra progresso={c.valor / max} cor="var(--alerta)" altura="h-2" />
                          <span className="font-medium"><Dinheiro valor={c.valor} /></span>
                        </li>
                      )
                    })}
                  </ul>
                  <p className="mb-1 text-xs text-suave">Ainda a pagar em parcelas: <strong className="text-texto"><Dinheiro valor={a.totalParcelasRestantes} /></strong></p>
                  <ul className="divide-y divide-borda">
                    {a.parcelamentos.slice(0, 6).map((p) => (
                      <li key={p.nome} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                        <span className="min-w-0 truncate">{p.nome}</span>
                        <span className="shrink-0 text-suave"><Dinheiro valor={p.valor} />/mês · até {nomeMes(p.termina, { curto: true })}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Secao>
          </div>

          <p className="text-center text-xs text-suave">
            <TrendingDown className="mr-1 inline size-3.5" aria-hidden />
            Faturas lançadas como conta única entram aqui compra por compra, cada uma na sua categoria.
          </p>
        </>
      )}

      <Modal aberto={!!lugarAberto} aoFechar={() => setLugarAberto(null)} titulo={lugarAberto?.nome || ''}>
        {lugarAberto && (
          <div className="space-y-3">
            <p className="text-sm text-suave">
              {lugarAberto.qtd} compra{lugarAberto.qtd > 1 ? 's' : ''} · total <strong className="text-texto"><Dinheiro valor={lugarAberto.valor} /></strong> · média <Dinheiro valor={lugarAberto.valor / lugarAberto.qtd} />
            </p>
            <ul className="divide-y divide-borda">
              {lugarAberto.compras.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate">{c.descricao}</span>
                    <span className="text-xs text-suave">{formatarData(c.data)}{c.fatura ? ` · ${c.fatura}` : ''}</span>
                  </span>
                  <strong><Dinheiro valor={c.valor} /></strong>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Modal>
    </div>
  )
}

function mediaGastos(mesAMes) {
  const comDados = mesAMes.filter((m) => m.qtd > 0)
  return comDados.length ? comDados.reduce((t, m) => t + m.gastos, 0) / comDados.length : 0
}
