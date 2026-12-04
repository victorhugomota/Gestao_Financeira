// Reproduz: e-mail confirmado depois do login → perfil diz "verificado", mas o token ainda não
import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator, collection, addDoc } from 'firebase/firestore'

const app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-gestao' }, 'token')
const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8080)
const owner = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }

const { user } = await createUserWithEmailAndPassword(auth, `tok${Date.now()}@demo.test`, 'senha123')
await fetch(`http://127.0.0.1:8080/v1/projects/demo-gestao/databases/(default)/documents/usuarios/${user.uid}`, {
  method: 'PATCH', headers: owner, body: JSON.stringify({ fields: { email: { stringValue: user.email }, status: { stringValue: 'aprovado' } } })
})
// O usuário clica no link do e-mail (em outra aba/aparelho)
await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-gestao/accounts:update', {
  method: 'POST', headers: owner, body: JSON.stringify({ localId: user.uid, emailVerified: true })
})
// Ao reabrir o app, o SDK recarrega o perfil, mas mantém o token antigo
await user.reload()
const claims = (await user.getIdTokenResult()).claims
console.log('perfil emailVerified =', user.emailVerified, '| token email_verified =', claims.email_verified)
try { await addDoc(collection(db, 'usuarios', user.uid, 'contas'), { valor: 1 }); console.log('gravar conta com token antigo: ok') }
catch (e) { console.log('gravar conta com token antigo: NEGADO (' + e.code + ')') }
await user.getIdToken(true)
try { await addDoc(collection(db, 'usuarios', user.uid, 'contas'), { valor: 1 }); console.log('gravar conta após renovar o token: ok') }
catch (e) { console.log('gravar conta após renovar o token: NEGADO (' + e.code + ')') }
process.exit(0)
