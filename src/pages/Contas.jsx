import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Receipt, FileText, Repeat, CircleCheck, Circle, Plus, FileUp, Trash2, ChevronDown, CheckCheck, ListX } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { usePreferencias } from '../contexts/PreferenciasContext'
import { useLayout } from '../components/Layout'
import { Aviso, Carregando, Dinheiro, Modal, Vazio } from '../components/ui'
import { CATEGORIAS, categoria } from '../lib/categorias'
import { atualizarConta, excluirConta, marcarPagas, somar, useContasDoMes } from '../lib/contas'
import { capitalizar, diaSemana, formatarData, mensagemErro, nomeMes } from '../lib/formato'
import ItensFatura from '../components/ItensFatura'

export function ItemConta({ conta, aoAbrir, aoAlternarPago, aoExcluir }) {
  const cat = categoria(conta.categoria)
  const temItens = Array.isArray(conta.itens) && conta.itens.length > 0
  const [aberto, setAberto] = useState(false)
  return (
    <li>
      <div className="flex items-center gap-2 py-2.5">
        <button onClick={aoAbrir} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `${cat.cor}1f`, color: cat.cor }}>
            <cat.icone className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{conta.descricao}</span>
            <span className="flex flex-wrap items-center gap-x-2 text-xs text-suave">
              <span>{formatarData(conta.data, { ano: false })}</span>
              <span>{temItens ? `${conta.itens.length} compras` : cat.nome}</span>
              {conta.parcela && <span className="text-primaria">{conta.parcela.atual}/{conta.parcela.total}</span>}
              {conta.recorrente && <Repeat className="size-3" aria-label="Conta fixa" />}
              {conta.origem?.startsWith('pdf') && <FileText className="size-3" aria-label="Importada de PDF" />}
            </span>
          </span>
          <span className="text-right">
            <span className="block text-sm font-semibold"><Dinheiro valor={conta.valor} /></span>
            {conta.pago && <span className="text-[11px] text-sucesso">paga</span>}
          </span>
        </button>
        {temItens && (
          <button
            onClick={() => setAberto((a) => !a)}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-suave hover:text-texto"
            aria-expanded={aberto}
            aria-label={aberto ? 'Esconder compras da fatura' : 'Ver compras da fatura'}
            title={aberto ? 'Esconder compras' : 'Ver compras'}
          >
            <ChevronDown className={`size-5 transition ${aberto ? 'rotate-180' : ''}`} />
          </button>
        )}
        {aoAlternarPago && (
          <button
            onClick={aoAlternarPago}
            className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg ${conta.pago ? 'text-sucesso' : 'text-suave hover:text-texto'}`}
            aria-label={conta.pago ? 'Marcar como não paga' : 'Marcar como paga'}
            title={conta.pago ? 'Paga' : 'Marcar como paga'}
          >
            {conta.pago ? <CircleCheck className="size-5" /> : <Circle className="size-5" />}
          </button>
        )}
        {aoExcluir && (
          <button
            onClick={aoExcluir}
            className="-mr-1 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-suave hover:bg-perigo-claro hover:text-perigo"
            aria-label="Excluir conta"
            title="Excluir conta"
          >
            <Trash2 className="size-[18px]" />
          </button>
        )}
      </div>
      {temItens && aberto && <ItensFatura itens={conta.itens} />}
    </li>
  )
}

/** Confirmação de exclusão (parcelas e contas fixas podem levar junto as próximas) */
function ConfirmarExclusao({ conta, aoFechar }) {
  const { usuario } = useAuth()
  const [erro, setErro] = useState('')
  const [excluindo, setExcluindo] = useState(false)

  async function excluir(proximas) {
    setExcluindo(true)
    setErro('')
    try {
      await excluirConta(usuario.uid, conta, { proximas })
      aoFechar()
    } catch (e) {
      setErro(mensagemErro(e))
    } finally {
      setExcluindo(false)
    }
  }

  return (
    <Modal aberto={!!conta} aoFechar={aoFechar} titulo="Excluir conta">
      <div className="space-y-4">
        <p className="text-sm">
          Excluir <strong>{conta?.descricao}</strong> (<Dinheiro valor={conta?.valor} />)?
          {conta?.itens?.length > 0 && ` As ${conta.itens.length} compras da fatura saem junto.`}
        </p>
        {conta?.grupoId && (
          <p className="text-sm text-suave">
            {conta.parcela ? `Esta é a parcela ${conta.parcela.atual} de ${conta.parcela.total}.` : 'Esta é uma conta fixa mensal.'} Você pode excluir só esta ou esta e as próximas.
          </p>
        )}
        <Aviso tipo="erro">{erro}</Aviso>
        <div className="flex flex-wrap justify-end gap-2">
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn-perigo" onClick={() => excluir(false)} disabled={excluindo}>{conta?.grupoId ? 'Só esta' : 'Excluir'}</button>
          {conta?.grupoId && (
            <button className="btn-perigo" onClick={() => excluir(true)} disabled={excluindo}>Esta e as próximas</button>
          )}
        </div>
      </div>
    </Modal>
  )
}

export default function Contas() {
  const { usuario } = useAuth()
  const { mes } = usePreferencias()
  const { abrirConta } = useLayout()
  const { contas, carregando, erro } = useContasDoMes(usuario.uid, mes)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todas') // todas | apagar | pagas | <categoria>
  const [erroAcao, setErroAcao] = useState('')
  const [excluindo, setExcluindo] = useState(null)
  const [marcando, setMarcando] = useState(false)

  const usadas = useMemo(() => CATEGORIAS.filter((c) => contas.some((x) => x.categoria === c.id)), [contas])

  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase()
    return contas.filter((c) => {
      if (t && !c.descricao.toLowerCase().includes(t) && !(c.itens || []).some((i) => i.descricao?.toLowerCase().includes(t))) return false
      if (filtro === 'apagar') return !c.pago
      if (filtro === 'pagas') return c.pago
      if (filtro !== 'todas') return c.categoria === filtro
      return true
    })
  }, [contas, busca, filtro])

  const grupos = useMemo(() => {
    const g = []
    for (const c of lista) {
      const ultimo = g[g.length - 1]
      if (ultimo && ultimo.data === c.data) ultimo.itens.push(c)
      else g.push({ data: c.data, itens: [c] })
    }
    return g
  }, [lista])

  async function alternarPago(c) {
    setErroAcao('')
    try {
      await atualizarConta(usuario.uid, c.id, { pago: !c.pago })
    } catch (e) {
      setErroAcao(mensagemErro(e))
    }
  }

  // Marcar/desmarcar todas: vale para as contas que estão aparecendo (respeita busca e filtro)
  const todasPagas = lista.length > 0 && lista.every((c) => c.pago)
  async function marcarTodas() {
    setErroAcao('')
    setMarcando(true)
    try {
      await marcarPagas(usuario.uid, lista, !todasPagas)
    } catch (e) {
      setErroAcao(mensagemErro(e))
    } finally {
      setMarcando(false)
    }
  }

  const total = somar(lista)
  const chips = [
    { id: 'todas', nome: 'Todas' },
    { id: 'apagar', nome: 'A pagar' },
    { id: 'pagas', nome: 'Pagas' },
    ...usadas.map((c) => ({ id: c.id, nome: c.nome }))
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <div className="cartao p-3">
          <p className="text-xs text-suave">Total</p>
          <p className="font-semibold"><Dinheiro valor={somar(contas)} /></p>
        </div>
        <div className="cartao p-3">
          <p className="text-xs text-suave">A pagar</p>
          <p className="font-semibold text-alerta"><Dinheiro valor={somar(contas.filter((c) => !c.pago))} /></p>
        </div>
        <div className="cartao p-3">
          <p className="text-xs text-suave">Pagas</p>
          <p className="font-semibold text-sucesso"><Dinheiro valor={somar(contas.filter((c) => c.pago))} /></p>
        </div>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-suave" aria-hidden />
          <input className="campo pl-9" placeholder="Buscar conta" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar conta" />
        </div>
        <Link to="/importar" className="btn shrink-0" title="Importar PDF de fatura ou boleto">
          <FileUp className="size-4" aria-hidden /> <span className="hidden sm:inline">Importar PDF</span>
        </Link>
      </div>

      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0">
        {chips.map((c) => (
          <button
            key={c.id}
            onClick={() => setFiltro(c.id)}
            className={`h-8 shrink-0 rounded-full border px-3 text-sm font-medium transition ${
              filtro === c.id ? 'border-primaria bg-primaria text-sobre-primaria' : 'border-borda bg-cartao text-suave hover:text-texto'
            }`}
          >
            {c.nome}
          </button>
        ))}
      </div>

      <Aviso tipo="erro">{erro ? mensagemErro(erro) : erroAcao}</Aviso>

      {carregando ? (
        <Carregando />
      ) : contas.length === 0 ? (
        <div className="cartao">
          <Vazio icone={Receipt} titulo={`Sem contas em ${nomeMes(mes)}`} texto="Adicione manualmente ou importe o PDF de uma fatura ou boleto.">
            <div className="flex flex-wrap justify-center gap-2">
              <button className="btn-primario" onClick={() => abrirConta()}><Plus className="size-4" aria-hidden /> Adicionar conta</button>
              <Link to="/importar" className="btn"><FileUp className="size-4" aria-hidden /> Importar PDF</Link>
            </div>
          </Vazio>
        </div>
      ) : lista.length === 0 ? (
        <p className="py-8 text-center text-sm text-suave">Nenhuma conta encontrada com esse filtro.</p>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-suave">{lista.length} conta(s){filtro !== 'todas' || busca ? ' no filtro' : ''}</p>
            <button className="btn h-9 text-sm" onClick={marcarTodas} disabled={marcando}>
              {todasPagas ? <ListX className="size-4" aria-hidden /> : <CheckCheck className="size-4" aria-hidden />}
              {marcando ? 'Salvando…' : todasPagas ? 'Desmarcar todas' : 'Marcar todas como pagas'}
            </button>
          </div>
          {grupos.map((g) => (
            <section key={g.data} className="cartao py-2">
              <h3 className="pt-1 text-xs font-medium text-suave">
                {formatarData(g.data)} · {capitalizar(diaSemana(g.data))}
              </h3>
              <ul className="divide-y divide-borda">
                {g.itens.map((c) => (
                  <ItemConta
                    key={c.id}
                    conta={c}
                    aoAbrir={() => abrirConta(c)}
                    aoAlternarPago={() => alternarPago(c)}
                    aoExcluir={() => setExcluindo(c)}
                  />
                ))}
              </ul>
            </section>
          ))}
          {filtro !== 'todas' || busca ? (
            <p className="text-right text-sm text-suave">Total filtrado: <strong className="text-texto"><Dinheiro valor={total} /></strong></p>
          ) : null}
        </div>
      )}

      <ConfirmarExclusao conta={excluindo} aoFechar={() => setExcluindo(null)} />
    </div>
  )
}
