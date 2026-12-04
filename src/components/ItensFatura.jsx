import { Dinheiro } from './ui'
import { categoria } from '../lib/categorias'
import { formatarData } from '../lib/formato'

/** Compras de uma fatura lançada como conta única */
export default function ItensFatura({ itens, className = 'mb-2 ml-[3.25rem]' }) {
  return (
    <ul className={`space-y-1.5 rounded-xl bg-elevado p-3 ${className}`}>
      {itens.map((i, idx) => {
        const cat = categoria(i.categoria)
        return (
          <li key={idx} className="flex items-center gap-2 text-xs">
            <cat.icone className="size-3.5 shrink-0" style={{ color: cat.cor }} aria-hidden />
            <span className="min-w-0 flex-1 truncate">
              {i.descricao}
              <span className="text-suave"> · {cat.nome}{i.data ? ` · ${formatarData(i.data, { ano: false })}` : ''}</span>
              {i.parcela && <span className="text-primaria"> · {i.parcela.atual}/{i.parcela.total}</span>}
            </span>
            <span className={`shrink-0 font-medium ${i.valor < 0 ? 'text-sucesso' : ''}`}><Dinheiro valor={i.valor} /></span>
          </li>
        )
      })}
    </ul>
  )
}

