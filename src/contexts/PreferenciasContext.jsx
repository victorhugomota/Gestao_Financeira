import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { competenciaAtual } from '../lib/formato'
import { lerUltimoMes, salvarUltimoMes } from '../lib/ultimaTela'

const PreferenciasContext = createContext(null)

function ler(chave, padrao) {
  try {
    const v = localStorage.getItem(chave)
    return v === null ? padrao : v
  } catch {
    return padrao
  }
}
function gravar(chave, valor) {
  try {
    localStorage.setItem(chave, valor)
  } catch {
    /* navegação privada: ignora */
  }
}

function aplicarTema(tema) {
  const escuro = tema === 'escuro' || (tema === 'sistema' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', escuro)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', escuro ? '#0b1215' : '#0f766e')
}

export function PreferenciasProvider({ children }) {
  const [tema, setTemaEstado] = useState(() => ler('tema', 'sistema'))
  const [ocultarValores, setOcultar] = useState(() => ler('ocultarValores', 'nao') === 'sim')
  // Volta ao último mês escolhido (vale por 12 horas)
  const [mes, setMes] = useState(() => lerUltimoMes() || competenciaAtual())
  useEffect(() => salvarUltimoMes(mes), [mes])

  useEffect(() => {
    aplicarTema(tema)
    if (tema !== 'sistema') return
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const f = () => aplicarTema('sistema')
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [tema])

  const setTema = useCallback((t) => {
    gravar('tema', t)
    setTemaEstado(t)
  }, [])

  const alternarOcultar = useCallback(() => {
    setOcultar((v) => {
      gravar('ocultarValores', v ? 'nao' : 'sim')
      return !v
    })
  }, [])

  const valor = useMemo(
    () => ({ tema, setTema, ocultarValores, alternarOcultar, mes, setMes }),
    [tema, setTema, ocultarValores, alternarOcultar, mes]
  )
  return <PreferenciasContext.Provider value={valor}>{children}</PreferenciasContext.Provider>
}

export const usePreferencias = () => useContext(PreferenciasContext)
