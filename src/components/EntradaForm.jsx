import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { Aviso, CampoMoeda, Modal } from './ui'
import { excluirExtra, removerSalario, salvarExtra, salvarSalario } from '../lib/entradas'
import { brl, competenciaAtual, competenciaDe, hojeISO, mensagemErro, nomeMes } from '../lib/formato'

/**
 * Formulário de entrada do mês.
 * entrada = null (fechado)
 *         | { tipo: 'salario', comp, valor? }            → salário daquele mês
 *         | { tipo: 'extra', comp, id?, descricao?, valor?, data? } → entrada extra (nova ou edição)
 */
export default function EntradaForm({ entrada, aoFechar }) {
  const { usuario, financeiro } = useAuth()
  const [valor, setValor] = useState(0)
  const [descricao, setDescricao] = useState('')
  const [data, setData] = useState(hojeISO())
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [confirmarExclusao, setConfirmarExclusao] = useState(false)

  const ehSalario = entrada?.tipo === 'salario'
  const editando = ehSalario ? typeof entrada?.valor === 'number' : !!entrada?.id

  useEffect(() => {
    if (!entrada) return
    setErro('')
    setConfirmarExclusao(false)
    if (entrada.tipo === 'salario') {
      // Sem previsão: o salário do mês começa vazio (o último salário fica como atalho)
      setValor(entrada.valor ?? 0)
    } else {
      setValor(entrada.valor || 0)
      setDescricao(entrada.descricao || '')
      // Nova entrada: hoje, se estiver vendo o mês atual; senão, o dia 1º do mês que está sendo visto
      setData(entrada.data || (entrada.comp && entrada.comp !== competenciaAtual() ? `${entrada.comp}-01` : hojeISO()))
    }
  }, [entrada])
  const ultimoSalario = financeiro?.salarioLiquido || 0

  const compData = competenciaDe(data)

  async function salvar(e) {
    e.preventDefault()
    setErro('')
    if (!valor || valor <= 0) return setErro('Informe o valor.')
    if (!ehSalario && !descricao.trim()) return setErro('Informe a descrição (ex.: freelance, 13º, venda).')
    if (!ehSalario && !data) return setErro('Informe a data.')
    setSalvando(true)
    try {
      if (ehSalario) {
        await salvarSalario(usuario.uid, entrada.comp, valor, { atualizarReferencia: entrada.comp >= competenciaAtual() })
      } else {
        await salvarExtra(usuario.uid, { id: entrada.id, descricao, valor, data }, entrada.id ? entrada.comp : null)
      }
      aoFechar()
    } catch (err) {
      setErro(mensagemErro(err))
    } finally {
      setSalvando(false)
    }
  }

  async function excluir() {
    try {
      if (ehSalario) await removerSalario(usuario.uid, entrada.comp)
      else await excluirExtra(usuario.uid, entrada.comp, entrada.id)
      aoFechar()
    } catch (err) {
      setErro(mensagemErro(err))
    }
  }

  const titulo = ehSalario
    ? `Salário de ${entrada ? nomeMes(entrada.comp) : ''}`
    : editando ? 'Editar entrada extra' : 'Nova entrada extra'

  return (
    <Modal aberto={!!entrada} aoFechar={aoFechar} titulo={titulo}>
      <form onSubmit={salvar} className="space-y-4">
        {ehSalario && (
          <p className="text-sm text-suave">
            Informe o salário líquido que você recebeu (ou vai receber) neste mês. Ele é a base dos cálculos do mês.
          </p>
        )}
        <div>
          <label htmlFor="ef-valor" className="rotulo">{ehSalario ? 'Salário líquido do mês' : 'Valor'}</label>
          <CampoMoeda id="ef-valor" valor={valor} aoMudar={setValor} autoFocus className="h-14 text-2xl font-semibold" />
          {ehSalario && ultimoSalario > 0 && valor !== ultimoSalario && (
            <button type="button" className="mt-2 text-xs font-medium text-primaria hover:underline" onClick={() => setValor(ultimoSalario)}>
              Usar o último salário informado ({brl(ultimoSalario)})
            </button>
          )}
        </div>

        {!ehSalario && (
          <>
            <div>
              <label htmlFor="ef-desc" className="rotulo">Descrição</label>
              <input id="ef-desc" className="campo" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Freelance, 13º salário, venda…" maxLength={60} />
            </div>
            <div>
              <label htmlFor="ef-data" className="rotulo">Data do recebimento</label>
              <input id="ef-data" type="date" className="campo" value={data} onChange={(e) => setData(e.target.value)} />
              {compData && <p className="mt-1 text-xs text-suave">Vai entrar nas entradas de {nomeMes(compData)}.</p>}
            </div>
          </>
        )}

        <Aviso tipo="erro">{erro}</Aviso>

        <button className="btn-primario w-full" disabled={salvando}>
          {salvando ? 'Salvando…' : ehSalario ? 'Salvar salário' : editando ? 'Salvar alterações' : 'Adicionar entrada'}
        </button>

        {editando && !confirmarExclusao && (
          <button type="button" className="btn-fantasma w-full text-perigo" onClick={() => setConfirmarExclusao(true)}>
            <Trash2 className="size-4" aria-hidden /> {ehSalario ? 'Remover salário deste mês' : 'Excluir entrada'}
          </button>
        )}
        {editando && confirmarExclusao && (
          <div className="space-y-2 rounded-xl bg-perigo-claro p-3">
            <p className="text-sm font-medium text-perigo">{ehSalario ? 'Remover o salário deste mês?' : 'Excluir esta entrada?'}</p>
            <div className="flex gap-2">
              <button type="button" className="btn-perigo h-9" onClick={excluir}>{ehSalario ? 'Remover' : 'Excluir'}</button>
              <button type="button" className="btn h-9" onClick={() => setConfirmarExclusao(false)}>Cancelar</button>
            </div>
          </div>
        )}
      </form>
    </Modal>
  )
}
