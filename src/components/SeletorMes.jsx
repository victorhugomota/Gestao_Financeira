import { ChevronLeft, ChevronRight } from 'lucide-react'
import { usePreferencias } from '../contexts/PreferenciasContext'
import { capitalizar, competenciaAtual, nomeMes, somarMeses } from '../lib/formato'

export default function SeletorMes() {
  const { mes, setMes } = usePreferencias()
  const atual = competenciaAtual()
  return (
    <div className="flex items-center gap-1">
      <button className="btn-fantasma h-9 w-9 px-0" onClick={() => setMes(somarMeses(mes, -1))} aria-label="Mês anterior">
        <ChevronLeft className="size-5" />
      </button>
      <button
        className="min-w-36 rounded-lg px-2 py-1 text-center text-base font-semibold hover:bg-elevado"
        onClick={() => setMes(atual)}
        title="Voltar para o mês atual"
      >
        {capitalizar(nomeMes(mes))}
        {mes !== atual && <span className="block text-[11px] font-normal normal-case text-primaria">voltar para hoje</span>}
      </button>
      <button className="btn-fantasma h-9 w-9 px-0" onClick={() => setMes(somarMeses(mes, 1))} aria-label="Próximo mês">
        <ChevronRight className="size-5" />
      </button>
    </div>
  )
}
