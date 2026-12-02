import { useEffect, useState } from 'react'
import { Sun, Moon, Monitor, Smartphone, Share, SquarePlus, Wallet } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { usePreferencias } from '../contexts/PreferenciasContext'
import { Aviso, CampoMoeda, Dinheiro } from '../components/ui'
import { CATEGORIAS } from '../lib/categorias'
import { substituirFinanceiro } from '../lib/contas'
import { arred, mensagemErro } from '../lib/formato'
import { ehIOS, useInstalacao } from '../lib/instalacao'

const TEMAS = [
  { id: 'claro', nome: 'Claro', icone: Sun },
  { id: 'escuro', nome: 'Escuro', icone: Moon },
  { id: 'sistema', nome: 'Automático', icone: Monitor }
]

export default function Configuracoes() {
  const { tema, setTema, ocultarValores, alternarOcultar } = usePreferencias()
  const { podeInstalar, instalado, instalar } = useInstalacao()

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <section className="cartao space-y-4">
        <h2 className="font-semibold">Aparência</h2>
        <div className="grid grid-cols-3 gap-2">
          {TEMAS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTema(t.id)}
              aria-pressed={tema === t.id}
              className={`flex flex-col items-center gap-1.5 rounded-xl border py-3 text-sm font-medium transition ${
                tema === t.id ? 'border-primaria bg-primaria-clara text-primaria' : 'border-borda text-suave hover:bg-elevado'
              }`}
            >
              <t.icone className="size-5" aria-hidden /> {t.nome}
            </button>
          ))}
        </div>
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <span>
            <span className="block text-sm font-medium">Ocultar valores</span>
            <span className="text-xs text-suave">Mostra R$ ••••• no lugar dos valores (útil em público).</span>
          </span>
          <input type="checkbox" className="size-5 accent-[var(--primaria)]" checked={ocultarValores} onChange={alternarOcultar} />
        </label>
      </section>

      <Limites />

      <section className="cartao space-y-3">
        <h2 className="flex items-center gap-2 font-semibold"><Smartphone className="size-4" aria-hidden /> App no celular</h2>
        {instalado ? (
          <Aviso tipo="sucesso">O app já está instalado neste aparelho.</Aviso>
        ) : podeInstalar ? (
          <>
            <p className="text-sm text-suave">Instale para abrir direto da tela inicial, em tela cheia e funcionando mesmo sem internet.</p>
            <button className="btn-primario" onClick={instalar}><Smartphone className="size-4" aria-hidden /> Instalar aplicativo</button>
          </>
        ) : ehIOS() ? (
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-suave">
            <li>Abra este site no <strong className="text-texto">Safari</strong>.</li>
            <li>Toque em <Share className="inline size-4 align-text-bottom" aria-label="Compartilhar" /> <strong className="text-texto">Compartilhar</strong>.</li>
            <li>Escolha <SquarePlus className="inline size-4 align-text-bottom" aria-hidden /> <strong className="text-texto">Adicionar à Tela de Início</strong>.</li>
          </ol>
        ) : (
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-suave">
            <li>No celular Android, abra este site no <strong className="text-texto">Chrome</strong>.</li>
            <li>Toque no menu <strong className="text-texto">⋮</strong> e em <strong className="text-texto">Instalar app</strong> (ou "Adicionar à tela inicial").</li>
          </ol>
        )}
      </section>
    </div>
  )
}

/** Limite de gasto por categoria (os "envelopes" do painel) */
function Limites() {
  const { usuario, financeiro } = useAuth()
  const salario = financeiro?.salarioLiquido || 0
  const [limites, setLimites] = useState(financeiro?.limites || {})
  const [msg, setMsg] = useState({ tipo: 'info', texto: '' })
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (window.location.hash === '#limites') document.getElementById('limites')?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  const total = arred(Object.values(limites).reduce((t, v) => t + (v || 0), 0))

  async function salvar() {
    setSalvando(true)
    try {
      const limpos = Object.fromEntries(Object.entries(limites).filter(([, v]) => v > 0))
      // Substitui o mapa inteiro para que limites zerados sejam removidos
      await substituirFinanceiro(usuario.uid, 'limites', limpos)
      setMsg({ tipo: 'sucesso', texto: 'Limites salvos.' })
    } catch (e) {
      setMsg({ tipo: 'erro', texto: mensagemErro(e) })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section id="limites" className="cartao scroll-mt-20 space-y-4">
      <div>
        <h2 className="flex items-center gap-2 font-semibold"><Wallet className="size-4" aria-hidden /> Limites por categoria</h2>
        <p className="mt-1 text-sm text-suave">
          Opcional. Com um limite, o painel mostra quanto da categoria já foi usado e avisa quando estourar. Sem limite, mostra a porcentagem do salário.
        </p>
      </div>
      <ul className="space-y-2">
        {CATEGORIAS.map((c) => (
          <li key={c.id} className="flex items-center gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `${c.cor}1f`, color: c.cor }}>
              <c.icone className="size-[18px]" aria-hidden />
            </span>
            <label htmlFor={`lim-${c.id}`} className="flex-1 text-sm font-medium">{c.nome}</label>
            <CampoMoeda
              id={`lim-${c.id}`}
              valor={limites[c.id] || 0}
              aoMudar={(v) => setLimites((l) => ({ ...l, [c.id]: v }))}
              placeholder="Sem limite"
              className="h-10 w-36 text-right text-sm"
            />
          </li>
        ))}
      </ul>
      <p className={`text-sm ${salario && total > salario ? 'text-perigo' : 'text-suave'}`}>
        Soma dos limites: <Dinheiro valor={total} />
        {salario > 0 && <> ({Math.round((total / salario) * 100)}% do salário)</>}
      </p>
      <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>
      <div className="flex justify-end">
        <button className="btn-primario" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar limites'}</button>
      </div>
    </section>
  )
}
