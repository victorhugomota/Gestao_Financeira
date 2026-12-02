import { useEffect, useState } from 'react'

// Guarda o evento do Chrome/Android que permite instalar o app (PWA)
let eventoInstalacao = null
const ouvintes = new Set()

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    eventoInstalacao = e
    ouvintes.forEach((f) => f())
  })
  window.addEventListener('appinstalled', () => {
    eventoInstalacao = null
    ouvintes.forEach((f) => f())
  })
}

export const appInstalado = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true)

export const ehIOS = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent)

export function useInstalacao() {
  const [, forcar] = useState(0)
  useEffect(() => {
    const f = () => forcar((n) => n + 1)
    ouvintes.add(f)
    return () => ouvintes.delete(f)
  }, [])

  return {
    podeInstalar: !!eventoInstalacao,
    instalado: appInstalado(),
    instalar: async () => {
      if (!eventoInstalacao) return
      eventoInstalacao.prompt()
      await eventoInstalacao.userChoice.catch(() => {})
      eventoInstalacao = null
      ouvintes.forEach((f) => f())
    }
  }
}
