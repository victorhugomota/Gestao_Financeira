import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, getDoc, onSnapshot, updateDoc } from 'firebase/firestore'
import { auth, db } from '../firebase'

const AuthContext = createContext(null)

/**
 * Estados possíveis do usuário, na ordem em que são verificados:
 * carregando → anonimo → admin → sem-cadastro → verificar-email → aguardando/rejeitado → boas-vindas → app
 */
export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(undefined) // undefined = ainda carregando
  const [emailVerificado, setEmailVerificado] = useState(false)
  const [ehAdmin, setEhAdmin] = useState(false)
  const [perfil, setPerfil] = useState(undefined)
  const [financeiro, setFinanceiro] = useState(undefined)
  // Durante o cadastro o login é criado antes do documento do usuário; evita piscar outra tela
  const [cadastrando, setCadastrando] = useState(false)

  useEffect(() => {
    let pararPerfil = () => {}
    let pararFinanceiro = () => {}

    const parar = onAuthStateChanged(auth, async (u) => {
      pararPerfil()
      pararFinanceiro()
      setPerfil(undefined)
      setFinanceiro(undefined)
      setEhAdmin(false)

      if (!u) {
        setUsuario(null)
        return
      }
      // As regras do Firestore olham o "email_verified" do TOKEN, não o do perfil. Ao abrir o app,
      // o Firebase atualiza o perfil (e-mail confirmado), mas o token antigo vale por até 1 hora
      // e ainda diz "não confirmado" → as gravações eram negadas. Renova o token quando divergem.
      let verificado = u.emailVerified
      try {
        const { claims } = await u.getIdTokenResult()
        if (u.emailVerified && !claims.email_verified) {
          await u.getIdToken(true)
          verificado = (await u.getIdTokenResult()).claims.email_verified === true
        }
      } catch {
        /* sem internet: segue com o perfil */
      }
      setEmailVerificado(verificado)

      let admin = false
      try {
        admin = (await getDoc(doc(db, 'admins', u.uid))).exists()
      } catch {
        admin = false
      }
      setEhAdmin(admin)

      if (!admin) {
        pararPerfil = onSnapshot(
          doc(db, 'usuarios', u.uid),
          { includeMetadataChanges: true },
          (s) => {
            // "Não existe" vindo só do cache local não é confiável: espera a resposta do servidor
            if (!s.exists() && s.metadata.fromCache) return
            setPerfil(s.exists() ? { id: s.id, ...s.data() } : null)
          },
          () => setPerfil(null)
        )
        pararFinanceiro = onSnapshot(
          doc(db, 'usuarios', u.uid, 'privado', 'financeiro'),
          { includeMetadataChanges: true },
          (s) => {
            if (!s.exists() && s.metadata.fromCache) return
            setFinanceiro(s.exists() ? s.data() : null)
          },
          () => setFinanceiro(null)
        )
      }
      setUsuario(u)
    })

    return () => {
      parar()
      pararPerfil()
      pararFinanceiro()
    }
  }, [])

  // Registra no cadastro que o e-mail foi confirmado (o ADM vê isso na fila de aprovação)
  useEffect(() => {
    if (usuario && emailVerificado && perfil && !perfil.emailVerificado) {
      updateDoc(doc(db, 'usuarios', usuario.uid), { emailVerificado: true }).catch(() => {})
    }
  }, [usuario, emailVerificado, perfil])

  /** Recarrega o usuário e renova o token (necessário depois de clicar no link do e-mail) */
  const conferirVerificacao = useCallback(async () => {
    const u = auth.currentUser
    if (!u) return false
    await u.reload()
    if (auth.currentUser.emailVerified) {
      await auth.currentUser.getIdToken(true)
      setEmailVerificado(true)
      return true
    }
    return false
  }, [])

  const sair = useCallback(() => signOut(auth), [])

  const estado = useMemo(() => {
    if (usuario === undefined) return 'carregando'
    if (usuario === null) return 'anonimo'
    if (ehAdmin) return 'admin'
    if (perfil === undefined || financeiro === undefined) return 'carregando'
    if (perfil === null) return cadastrando ? 'carregando' : 'sem-cadastro'
    if (!emailVerificado) return 'verificar-email'
    if (perfil.status === 'rejeitado') return 'rejeitado'
    if (perfil.status !== 'aprovado') return 'aguardando'
    if (financeiro?.metaReservaMensal == null && financeiro?.metaPercentual == null) return 'boas-vindas'
    return 'app'
  }, [usuario, ehAdmin, perfil, financeiro, emailVerificado, cadastrando])

  const valor = useMemo(
    () => ({ usuario, perfil, financeiro, ehAdmin, emailVerificado, estado, conferirVerificacao, sair, setCadastrando }),
    [usuario, perfil, financeiro, ehAdmin, emailVerificado, estado, conferirVerificacao, sair]
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

export const ROTA_DO_ESTADO = {
  anonimo: '/login',
  admin: '/admin',
  'sem-cadastro': '/completar-cadastro',
  'verificar-email': '/verificar-email',
  aguardando: '/aguardando',
  rejeitado: '/aguardando',
  'boas-vindas': '/boas-vindas',
  app: '/'
}
