import { useEffect, useState } from 'react'
import { X, CircleAlert, CircleCheck, Info, LoaderCircle } from 'lucide-react'
import { usePreferencias } from '../contexts/PreferenciasContext'
import { brl, iniciais } from '../lib/formato'

/** Valor em reais que respeita o botão "ocultar valores" */
export function Dinheiro({ valor, className = '' }) {
  const { ocultarValores } = usePreferencias()
  return <span className={`tabular-nums ${className}`}>{ocultarValores ? 'R$ •••••' : brl(valor)}</span>
}

export function Avatar({ nome, foto, tamanho = 40, className = '' }) {
  const estilo = { width: tamanho, height: tamanho, fontSize: tamanho * 0.38 }
  if (foto) {
    return <img src={foto} alt="" style={estilo} className={`shrink-0 rounded-full object-cover ${className}`} />
  }
  return (
    <span
      style={estilo}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-primaria-clara font-semibold text-primaria ${className}`}
    >
      {iniciais(nome)}
    </span>
  )
}

export function Carregando({ texto = 'Carregando…', className = '' }) {
  return (
    <div className={`flex items-center justify-center gap-2 py-10 text-suave ${className}`}>
      <LoaderCircle className="size-5 animate-spin" aria-hidden />
      <span className="text-sm">{texto}</span>
    </div>
  )
}

export function TelaCarregando() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
      <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" className="size-16 rounded-2xl" />
      <LoaderCircle className="size-6 animate-spin text-primaria" aria-label="Carregando" />
    </div>
  )
}

const TIPOS_AVISO = {
  erro: { icone: CircleAlert, cls: 'bg-perigo-claro text-perigo' },
  sucesso: { icone: CircleCheck, cls: 'bg-sucesso-claro text-sucesso' },
  alerta: { icone: CircleAlert, cls: 'bg-alerta-claro text-alerta' },
  info: { icone: Info, cls: 'bg-primaria-clara text-primaria' }
}

export function Aviso({ tipo = 'info', children, className = '' }) {
  if (!children) return null
  const { icone: Icone, cls } = TIPOS_AVISO[tipo]
  return (
    <div role={tipo === 'erro' ? 'alert' : 'status'} className={`flex gap-2 rounded-xl px-3 py-2.5 text-sm ${cls} ${className}`}>
      <Icone className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

/** Janela que abre de baixo no celular e centralizada no computador */
export function Modal({ aberto, aoFechar, titulo, children, largura = 'max-w-lg' }) {
  useEffect(() => {
    if (!aberto) return
    const tecla = (e) => e.key === 'Escape' && aoFechar()
    document.addEventListener('keydown', tecla)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', tecla)
      document.body.style.overflow = overflow
    }
  }, [aberto, aoFechar])

  if (!aberto) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onMouseDown={aoFechar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onMouseDown={(e) => e.stopPropagation()}
        className={`pb-seguro flex max-h-[92dvh] w-full ${largura} flex-col rounded-t-3xl bg-cartao shadow-xl sm:rounded-3xl`}
      >
        <div className="flex items-center justify-between border-b border-borda px-5 py-3.5">
          <h2 className="text-base font-semibold">{titulo}</h2>
          <button type="button" onClick={aoFechar} className="btn-fantasma -mr-2 h-9 w-9 px-0" aria-label="Fechar">
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

/** Campo de valor em reais: digita só números e formata sozinho (R$ 1.234,56) */
export function CampoMoeda({ valor, aoMudar, id, autoFocus, placeholder = 'R$ 0,00', className = '' }) {
  const [texto, setTexto] = useState(valor ? brl(valor) : '')
  useEffect(() => {
    setTexto(valor ? brl(valor) : '')
  }, [valor])
  return (
    <input
      id={id}
      inputMode="numeric"
      autoComplete="off"
      autoFocus={autoFocus}
      placeholder={placeholder}
      className={`campo tabular-nums ${className}`}
      value={texto}
      onChange={(e) => {
        const digitos = e.target.value.replace(/\D/g, '').slice(0, 11)
        const n = digitos ? parseInt(digitos, 10) / 100 : 0
        setTexto(digitos ? brl(n) : '')
        aoMudar(n)
      }}
    />
  )
}

/** Anel de porcentagem (0–1+) */
export function Rosca({ progresso, tamanho = 132, espessura = 14, cor = 'var(--primaria)', children }) {
  const r = (tamanho - espessura) / 2
  const c = 2 * Math.PI * r
  const p = Math.max(0, Math.min(1, progresso || 0))
  return (
    <div className="relative shrink-0" style={{ width: tamanho, height: tamanho }}>
      <svg width={tamanho} height={tamanho} viewBox={`0 0 ${tamanho} ${tamanho}`} className="-rotate-90" aria-hidden>
        <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" stroke="var(--elevado)" strokeWidth={espessura} />
        {p > 0 && <circle
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={r}
          fill="none"
          stroke={cor}
          strokeWidth={espessura}
          strokeLinecap="round"
          strokeDasharray={`${c * p} ${c}`}
          style={{ transition: 'stroke-dasharray .6s ease' }}
        />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}

export function Barra({ progresso, cor = 'var(--primaria)', altura = 'h-2' }) {
  const p = Math.max(0, Math.min(1, progresso || 0))
  return (
    <div className={`${altura} w-full overflow-hidden rounded-full bg-elevado`}>
      <div className={`${altura} rounded-full transition-all duration-500`} style={{ width: `${p * 100}%`, background: cor }} />
    </div>
  )
}

/** Cor conforme o quanto já foi usado (até 70% ok, até 90% atenção, acima perigo) */
export const corDoUso = (p) => (p > 0.9 ? 'var(--perigo)' : p > 0.7 ? 'var(--alerta)' : 'var(--primaria)')

export function CampoSenha({ id, valor, aoMudar, autoComplete = 'current-password', placeholder }) {
  const [ver, setVer] = useState(false)
  return (
    <div className="relative">
      <input
        id={id}
        type={ver ? 'text' : 'password'}
        className="campo pr-16"
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required
      />
      <button
        type="button"
        onClick={() => setVer((v) => !v)}
        className="absolute inset-y-0 right-2 my-auto h-8 rounded-lg px-2 text-xs font-medium text-suave hover:text-texto"
      >
        {ver ? 'Ocultar' : 'Mostrar'}
      </button>
    </div>
  )
}

export function Vazio({ icone: Icone, titulo, texto, children }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {Icone && (
        <span className="mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-primaria-clara text-primaria">
          <Icone className="size-6" aria-hidden />
        </span>
      )}
      <p className="font-semibold">{titulo}</p>
      {texto && <p className="mt-1 max-w-sm text-sm text-suave">{texto}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}
