import { useState } from 'react'
import { PiggyBank } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import TelaAuth from '../components/TelaAuth'
import { Aviso, CampoMoeda, Dinheiro } from '../components/ui'
import { salvarFinanceiro } from '../lib/contas'
import { arred, brl, mensagemErro, primeiroNome } from '../lib/formato'

/** Primeiro acesso depois da aprovação: define a meta de reserva mensal */
export default function BoasVindas() {
  const { usuario, perfil, financeiro } = useAuth()
  const salario = financeiro?.salarioLiquido || 0
  const sugestao = arred(salario * 0.2)
  const [meta, setMeta] = useState(sugestao)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function salvar(e) {
    e.preventDefault()
    if (!meta || meta <= 0) return setErro('Informe quanto quer guardar por mês.')
    if (meta >= salario) return setErro(`A meta precisa ser menor que seu salário (${brl(salario)}).`)
    setSalvando(true)
    try {
      await salvarFinanceiro(usuario.uid, { metaReservaMensal: meta, metaAnual: arred(meta * 12) })
    } catch (err) {
      setErro(mensagemErro(err))
      setSalvando(false)
    }
  }

  return (
    <TelaAuth>
      <div className="flex flex-col items-center text-center">
        <span className="mb-4 inline-flex size-14 items-center justify-center rounded-2xl bg-primaria-clara text-primaria">
          <PiggyBank className="size-7" aria-hidden />
        </span>
        <h1 className="text-xl font-semibold">Acesso liberado, {primeiroNome(perfil?.nome)}!</h1>
        <p className="mt-2 text-sm text-suave">
          Quanto você quer guardar por mês? Com essa meta, o app projeta sua reserva do ano e avisa se ela é possível.
        </p>
      </div>
      <form onSubmit={salvar} className="mt-6 space-y-4">
        <div>
          <label htmlFor="meta" className="rotulo">Meta de reserva mensal</label>
          <CampoMoeda id="meta" valor={meta} aoMudar={setMeta} autoFocus />
          <p className="mt-1 text-xs text-suave">
            Sugestão pela regra 50/30/20: guardar 20% do salário (<Dinheiro valor={sugestao} />).
          </p>
        </div>
        {meta > 0 && (
          <div className="rounded-xl bg-elevado p-3 text-sm">
            Meta anual: <strong><Dinheiro valor={arred(meta * 12)} /></strong>
            {salario > 0 && <span className="text-suave"> · {Math.round((meta / salario) * 100)}% do salário</span>}
          </div>
        )}
        <Aviso tipo="erro">{erro}</Aviso>
        <button className="btn-primario w-full" disabled={salvando}>{salvando ? 'Salvando…' : 'Começar'}</button>
      </form>
    </TelaAuth>
  )
}
