import { auth } from '../firebase'

/**
 * Executa uma gravação; se o Firestore negar por permissão, renova o token de login
 * (que pode estar desatualizado, ex.: e-mail confirmado depois do login) e tenta mais uma vez.
 */
export async function comTokenRenovado(gravar) {
  try {
    return await gravar()
  } catch (e) {
    if (e?.code !== 'permission-denied' || !auth.currentUser) throw e
    await auth.currentUser.getIdToken(true)
    return await gravar()
  }
}
