import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  connectFirestoreEmulator
} from 'firebase/firestore'

const env = import.meta.env
export const usandoEmuladores = env.VITE_USE_EMULATORS === 'true'

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID
}

// Sem apiKey/appId válidos o Firebase não funciona: o app mostra uma tela de configuração.
// apiKey do Firebase começa com "AIza"; appId tem o formato "1:<número>:web:<hash>".
const apiKeyValida = /^AIza[\w-]{30,}$/.test(firebaseConfig.apiKey || '')
const appIdValido = /^1:\d+:web:[\da-f]+$/i.test(firebaseConfig.appId || '')
export const configuracaoIncompleta = !usandoEmuladores && (!apiKeyValida || !appIdValido)

// E-mail do ADM: na tela de login, "admin" é convertido para este e-mail
export const ADMIN_EMAIL = (env.VITE_ADMIN_EMAIL || '').trim().toLowerCase()

let app = null
let auth = null
let db = null

if (!configuracaoIncompleta) {
  app = initializeApp(
    usandoEmuladores
      ? { ...firebaseConfig, apiKey: firebaseConfig.apiKey || 'demo-key', projectId: 'demo-gestao' }
      : firebaseConfig
  )
  auth = getAuth(app)
  auth.languageCode = 'pt-BR'
  // Cache local: o app continua funcionando sem internet e sincroniza depois.
  // No emulador o cache fica só em memória: o emulador às vezes ignora o estado salvo
  // no navegador e devolve documentos desatualizados.
  db = initializeFirestore(app, {
    localCache: usandoEmuladores
      ? memoryLocalCache()
      : persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  })
  if (usandoEmuladores) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
}

export { app, auth, db }
