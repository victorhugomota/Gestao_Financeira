import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { Aviso, CampoMoeda, Modal } from './ui'
import ItensFatura from './ItensFatura'
import { CATEGORIAS, sugerirCategoria } from '../lib/categorias'
import { atualizarConta, criarConta, excluirConta } from '../lib/contas'
import { arred, brl, competenciaAtual, competenciaDe, hojeISO, mensagemErro, nomeMes } from '../lib/formato'

const REPETICOES = [
  { id: 'unica', nome: 'Única' },
  { id: 'parcelada', nome: 'Parcelada' },
  { id: 'fixa', nome: 'Fixa mensal' }
]

const vazio = () => ({
  descricao: '',
  valor: 0,
  data: hojeISO(),
  categoria: 'outros',
  pago: false,
  repeticao: 'unica',
  vezes: 2
})

/** Formulário de nova conta / edição. `conta`: null = fechado, {} = nova, objeto com id = edição */
export default function ContaForm({ conta, aoFechar }) {
  const { usuario } = useAuth()
  const editando = !!conta?.id
  const [f, setF] = useState(vazio)
  const [categoriaManual, setCategoriaManual] = useState(false)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [confirmarExclusao, setConfirmarExclusao] = useState(false)

  useEffect(() => {
    if (!conta) return
    setErro('')
    setConfirmarExclusao(false)
    if (conta.id) {
      setF({ ...vazio(), ...conta })
      setCategoriaManual(true)
    } else {
      setF({ ...vazio(), ...conta })
      setCategoriaManual(!!conta.categoria)
    }
  }, [conta])

  const set = (campo, v) => setF((x) => ({ ...x, [campo]: v }))

  function mudarDescricao(v) {
    setF((x) => ({ ...x, descricao: v, categoria: categoriaManual ? x.categoria : sugerirCategoria(v) }))
  }

  const comp = competenciaDe(f.data)
  const foraDoMes = comp && comp !== competenciaAtual()
  const vezes = Math.max(2, Math.min(60, Number(f.vezes) || 2))

  async function salvar(e) {
    e.preventDefault()
    setErro('')
    if (!f.descricao.trim()) return setErro('Informe a descrição.')
    if (!f.valor || f.valor <= 0) return setErro('Informe o valor.')
    if (!f.data) return setErro('Informe a data.')
    setSalvando(true)
    try {
      if (editando) {
        await atualizarConta(usuario.uid, conta.id, {
          descricao: f.descricao.trim(),
          valor: f.valor,
          data: f.data,
          categoria: f.categoria,
          pago: !!f.pago
        })
      } else {
        await criarConta(usuario.uid, f)
      }
      aoFechar()
    } catch (err) {
      setErro(mensagemErro(err))
    } finally {
      setSalvando(false)
    }
  }

  async function excluir(proximas) {
    try {
      await excluirConta(usuario.uid, conta, { proximas })
      aoFechar()
    } catch (err) {
      setErro(mensagemErro(err))
    }
  }

  return (
    <Modal aberto={!!conta} aoFechar={aoFechar} titulo={editando ? 'Editar conta' : 'Nova conta'}>
      <form onSubmit={salvar} className="space-y-4">
        <div>
          <label htmlFor="cf-valor" className="rotulo">
            {f.repeticao === 'parcelada' && !editando ? 'Valor total da compra' : 'Valor'}
          </label>
          <CampoMoeda id="cf-valor" valor={f.valor} aoMudar={(v) => set('valor', v)} autoFocus={!editando} className="h-14 text-2xl font-semibold" />
        </div>

        <div>
          <label htmlFor="cf-desc" className="rotulo">Descrição</label>
          <input id="cf-desc" className="campo" value={f.descricao} onChange={(e) => mudarDescricao(e.target.value)} placeholder="Conta de luz" maxLength={80} />
        </div>

        <div>
          <label htmlFor="cf-data" className="rotulo">Data da compra / vencimento</label>
          <input id="cf-data" type="date" className="campo" value={f.data} onChange={(e) => set('data', e.target.value)} />
          {comp && (
            <p className={`mt-1 text-xs ${foraDoMes ? 'font-medium text-alerta' : 'text-suave'}`}>
              Vai entrar nas contas de {nomeMes(comp)}.
            </p>
          )}
        </div>

        <fieldset>
          <legend className="rotulo">Categoria</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {CATEGORIAS.map((c) => {
              const ativo = f.categoria === c.id
              return (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => {
                    set('categoria', c.id)
                    setCategoriaManual(true)
                  }}
                  aria-pressed={ativo}
                  aria-label={c.nome}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[11px] font-medium leading-tight transition ${
                    ativo ? 'border-primaria bg-primaria-clara text-primaria' : 'border-borda text-suave hover:bg-elevado'
                  }`}
                >
                  <c.icone className="size-5" style={{ color: ativo ? undefined : c.cor }} aria-hidden />
                  <span className="text-center">{c.nome}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        {!editando && (
          <fieldset>
            <legend className="rotulo">Repetição</legend>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-elevado p-1">
              {REPETICOES.map((r) => (
                <button
                  type="button"
                  key={r.id}
                  onClick={() => set('repeticao', r.id)}
                  aria-pressed={f.repeticao === r.id}
                  className={`h-9 rounded-lg text-sm font-medium transition ${f.repeticao === r.id ? 'bg-primaria text-sobre-primaria' : 'text-suave hover:text-texto'}`}
                >
                  {r.nome}
                </button>
              ))}
            </div>
            {f.repeticao !== 'unica' && (
              <div className="mt-3 flex items-center gap-3">
                <label htmlFor="cf-vezes" className="text-sm text-suave">
                  {f.repeticao === 'parcelada' ? 'Parcelas' : 'Repetir por'}
                </label>
                <input
                  id="cf-vezes"
                  type="number"
                  min={2}
                  max={60}
                  className="campo w-20 text-center"
                  value={f.vezes}
                  onChange={(e) => set('vezes', e.target.value)}
                />
                <span className="text-sm text-suave">
                  {f.repeticao === 'parcelada'
                    ? f.valor > 0 && `${vezes}x de ${brl(arred(f.valor / vezes))}`
                    : 'meses'}
                </span>
              </div>
            )}
          </fieldset>
        )}

        {editando && conta.itens?.length > 0 && (
          <div>
            <p className="rotulo">Compras desta fatura ({conta.itens.length})</p>
            <ItensFatura itens={conta.itens} className="max-h-60 overflow-y-auto" />
            <p className="mt-1 text-xs text-suave">Cada compra entra no Painel e na Análise pela sua própria categoria.</p>
          </div>
        )}

        {editando && conta.parcela && (
          <p className="text-sm text-suave">Parcela {conta.parcela.atual} de {conta.parcela.total}</p>
        )}

        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-borda px-3 py-2.5">
          <input type="checkbox" className="size-5 accent-[var(--primaria)]" checked={!!f.pago} onChange={(e) => set('pago', e.target.checked)} />
          <span className="text-sm font-medium">Já está paga</span>
        </label>

        <Aviso tipo="erro">{erro}</Aviso>

        <button className="btn-primario w-full" disabled={salvando}>
          {salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Adicionar conta'}
        </button>

        {editando && !confirmarExclusao && (
          <button type="button" className="btn-fantasma w-full text-perigo" onClick={() => setConfirmarExclusao(true)}>
            <Trash2 className="size-4" aria-hidden /> Excluir conta
          </button>
        )}
        {editando && confirmarExclusao && (
          <div className="space-y-2 rounded-xl bg-perigo-claro p-3">
            <p className="text-sm font-medium text-perigo">Excluir esta conta?</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-perigo h-9" onClick={() => excluir(false)}>
                {conta.grupoId ? 'Só esta' : 'Excluir'}
              </button>
              {conta.grupoId && (
                <button type="button" className="btn-perigo h-9" onClick={() => excluir(true)}>
                  Esta e as próximas
                </button>
              )}
              <button type="button" className="btn h-9" onClick={() => setConfirmarExclusao(false)}>Cancelar</button>
            </div>
          </div>
        )}
      </form>
    </Modal>
  )
}
