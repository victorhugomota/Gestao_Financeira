import { CampoMoeda, Dinheiro } from './ui'
import { metaDoMes } from '../lib/calculoMetas'
import { arred, pctFino } from '../lib/formato'

const TIPOS = [
  { id: 'percentual', nome: '% da renda' },
  { id: 'valor', nome: 'Valor fixo' }
]

/**
 * Escolha da meta de reserva mensal: porcentagem da renda de cada mês ou valor fixo.
 * config = { tipo, valor, percentual }; renda = renda do mês usado como exemplo (ex.: mês atual)
 */
export default function CampoMeta({ config, aoMudar, renda = 0, nomeMesExemplo = 'este mês', idPrefixo = 'meta' }) {
  const set = (campo, v) => aoMudar({ ...config, [campo]: v })
  const metaExemplo = metaDoMes(config, renda)

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-elevado p-1" role="radiogroup" aria-label="Tipo de meta">
        {TIPOS.map((t) => (
          <button
            type="button"
            key={t.id}
            role="radio"
            aria-checked={config.tipo === t.id}
            onClick={() => {
              // Ao trocar, converte o valor atual para o outro formato usando a renda do mês
              if (t.id === config.tipo) return
              if (t.id === 'percentual') {
                const p = renda > 0 && config.valor > 0 ? Math.round((config.valor / renda) * 100) : config.percentual || 20
                aoMudar({ ...config, tipo: 'percentual', percentual: Math.min(90, Math.max(1, p)) })
              } else {
                aoMudar({ ...config, tipo: 'valor', valor: config.valor || arred((renda * (config.percentual || 20)) / 100) })
              }
            }}
            className={`h-9 rounded-lg text-sm font-medium transition ${config.tipo === t.id ? 'bg-primaria text-sobre-primaria' : 'text-suave hover:text-texto'}`}
          >
            {t.nome}
          </button>
        ))}
      </div>

      {config.tipo === 'percentual' ? (
        <div>
          <label htmlFor={`${idPrefixo}-pct`} className="rotulo">Guardar por mês</label>
          <div className="flex items-center gap-3">
            <input
              id={`${idPrefixo}-pct`}
              type="number"
              inputMode="numeric"
              min={1}
              max={90}
              className="campo w-24 text-center text-lg font-semibold"
              value={config.percentual || ''}
              onChange={(e) => set('percentual', Math.min(90, Math.max(0, Number(e.target.value) || 0)))}
            />
            <span className="text-sm text-suave">% da renda de cada mês</span>
          </div>
          <input
            type="range"
            min={1}
            max={50}
            step={1}
            value={Math.min(50, config.percentual || 0)}
            onChange={(e) => set('percentual', Number(e.target.value))}
            className="mt-3 w-full accent-[var(--primaria)]"
            aria-label="Porcentagem da renda"
          />
          <p className="mt-1 text-xs text-suave">
            A meta acompanha o salário: se a renda do mês muda, a meta do mês muda junto. A regra 50/30/20 sugere 20%.
          </p>
        </div>
      ) : (
        <div>
          <label htmlFor={`${idPrefixo}-valor`} className="rotulo">Guardar por mês</label>
          <CampoMoeda id={`${idPrefixo}-valor`} valor={config.valor} aoMudar={(v) => set('valor', v)} />
          <p className="mt-1 text-xs text-suave">O mesmo valor todo mês, independentemente da renda.</p>
        </div>
      )}

      <div className="rounded-xl bg-elevado p-3 text-sm">
        {renda > 0 ? (
          <>
            Meta de {nomeMesExemplo}: <strong><Dinheiro valor={metaExemplo} /></strong>
            <span className="text-suave"> · {pctFino(metaExemplo / renda)} da renda de <Dinheiro valor={renda} /></span>
          </>
        ) : (
          <span className="text-suave">
            {config.tipo === 'percentual'
              ? `Informe o salário de ${nomeMesExemplo} para ver o valor da meta.`
              : <>Meta de <Dinheiro valor={config.valor} /> por mês.</>}
          </span>
        )}
      </div>
    </div>
  )
}
