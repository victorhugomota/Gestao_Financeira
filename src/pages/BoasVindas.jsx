import { useState } from 'react'
import { PiggyBank } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import TelaAuth from '../components/TelaAuth'
import { Aviso, CampoMoeda, Dinheiro } from '../components/ui'
import { salvarFinanceiro } from '../lib/contas'
import { salvarSalario } from '../lib/entradas'
import { arred, brl, competenciaAtual, mensagemErro, nomeMes, primeiroNome } from '../lib/formato'

/** Primeiro acesso depois da aprovação: define a meta de reserva mensal */
export default function BoasVindas() {
  const { usuario, perfil, financeiro } = useAuth()
  const comp = competenciaAtual()
  const [salario, setSalario] = useState(financeiro?.salarioLiquido || 0)
  const sugestao = arred(salario * 0.2)
  const [meta, setMeta] = useState(arred((financeiro?.salarioLiquido || 0) * 0.2))
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function salvar(e) {
    e.preventDefault()
    if (!salario || salario <= 0) return setErro(`Informe seu salário de ${nomeMes(comp)}.`)
    if (!meta || meta <= 0) return setErro('Informe quanto quer guardar por mês.')
    if (meta >= salario) return setErro(`A meta precisa ser menor que seu salário (${brl(salario)}).`)
    setSalvando(true)
    try {
      // O salário do mês atual fica registrado nas entradas do mês; a meta por último (libera o app)
      await salvarSalario(usuario.uid, comp, salario, { atualizarReferencia: true })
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
          Confirme seu salário deste mês e diga quanto quer guardar por mês. Com isso, o app projeta sua reserva do ano e avisa se ela é possível.
        </p>
      </div>
      <form onSubmit={salvar} className="mt-6 space-y-4">
        <div>
          <label htmlFor="salario-mes" className="rotulo">Salário líquido de {nomeMes(comp)}</label>
          <CampoMoeda id="salario-mes" valor={salario} aoMudar={setSalario} />
          <p className="mt-1 text-xs text-suave">Todo mês o app pede o salário daquele mês. Você também pode lançar entradas extras.</p>
        </div>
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
