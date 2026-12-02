// Testa as regras do Firestore contra os emuladores (rode antes: npm run emuladores e npm run emuladores:seed)
import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, updateDoc, deleteDoc, collection, addDoc, getDocs, serverTimestamp, writeBatch } from 'firebase/firestore'

const PROJETO = 'demo-gestao'
let n = 0
function cliente(nome) {
  const app = initializeApp({ apiKey: 'demo-key', projectId: PROJETO }, nome + (n++))
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  return { auth, db }
}

let falhas = 0
async function espera(desc, deveFuncionar, fn) {
  try {
    await fn()
    if (deveFuncionar) console.log('  ok   ', desc)
    else { falhas++; console.log('  FALHA', desc, '(deveria ser bloqueado)') }
  } catch (e) {
    const negado = /permission|PERMISSION_DENIED/i.test(e.code + e.message)
    if (!deveFuncionar && negado) console.log('  ok   ', desc, '(bloqueado)')
    else { falhas++; console.log('  FALHA', desc, '→', e.code || e.message) }
  }
}

async function verificarEmail(uid) {
  const r = await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PROJETO}/accounts:update`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ localId: uid, emailVerified: true })
  })
  if (!r.ok) throw new Error('não verificou e-mail: ' + (await r.text()))
}

const sufixo = Date.now()
const A = cliente('a')
const B = cliente('b')
const ADM = cliente('adm')

const { user: ua } = await createUserWithEmailAndPassword(A.auth, `ana${sufixo}@demo.test`, 'senha123')
const { user: ub } = await createUserWithEmailAndPassword(B.auth, `bia${sufixo}@demo.test`, 'senha123')
await signInWithEmailAndPassword(ADM.auth, 'admin@demo.test', 'Teste#Adm2026')

console.log('Cadastro')
await espera('usuário cria o próprio cadastro pendente', true, async () => {
  const lote = writeBatch(A.db)
  lote.set(doc(A.db, 'usuarios', ua.uid), { nome: 'Ana Teste', email: ua.email, telefone: '', foto: null, status: 'pendente', emailVerificado: false, criadoEm: serverTimestamp() })
  lote.set(doc(A.db, 'usuarios', ua.uid, 'privado', 'financeiro'), { salarioLiquido: 5000, metaReservaMensal: null, limites: {} })
  await lote.commit()
})
await espera('usuário NÃO cria cadastro já aprovado', false, () =>
  setDoc(doc(B.db, 'usuarios', ub.uid), { nome: 'Bia', email: ub.email, status: 'aprovado' }))
await espera('usuário NÃO cria cadastro de outra pessoa', false, () =>
  setDoc(doc(B.db, 'usuarios', ua.uid + 'x'), { nome: 'X', email: ub.email, status: 'pendente' }))
await espera('usuário NÃO se aprova sozinho', false, () => updateDoc(doc(A.db, 'usuarios', ua.uid), { status: 'aprovado' }))
await espera('pendente NÃO lança contas', false, () => addDoc(collection(A.db, 'usuarios', ua.uid, 'contas'), { valor: 1 }))

console.log('Administrador')
await espera('ADM lê cadastro', true, () => getDoc(doc(ADM.db, 'usuarios', ua.uid)))
await espera('ADM lista usuários', true, () => getDocs(collection(ADM.db, 'usuarios')))
await espera('ADM NÃO lê salário', false, () => getDoc(doc(ADM.db, 'usuarios', ua.uid, 'privado', 'financeiro')))
await espera('usuário grava entradas do mês (salário + extras)', true, () =>
  setDoc(doc(A.db, 'usuarios', ua.uid, 'privado', 'mes-2026-12'), { salario: 5000, extras: [{ id: 'x', descricao: 'Freela', valor: 300, data: '2026-12-10' }] }))
await espera('ADM NÃO lê entradas do mês', false, () => getDoc(doc(ADM.db, 'usuarios', ua.uid, 'privado', 'mes-2026-12')))
await espera('outro usuário NÃO lê entradas alheias', false, () => getDoc(doc(B.db, 'usuarios', ua.uid, 'privado', 'mes-2026-12')))
await espera('ADM NÃO altera e-mail', false, () => updateDoc(doc(ADM.db, 'usuarios', ua.uid), { email: 'outro@x.com' }))
await espera('ADM edita nome e celular', true, () => updateDoc(doc(ADM.db, 'usuarios', ua.uid), { nome: 'Ana Souza', telefone: '(11) 90000-0000' }))
await espera('ADM aprova', true, () => updateDoc(doc(ADM.db, 'usuarios', ua.uid), { status: 'aprovado', aprovadoEm: serverTimestamp(), aprovadoPor: ADM.auth.currentUser.uid, motivoRejeicao: null }))
await espera('outro usuário NÃO lê cadastro alheio', false, () => getDoc(doc(B.db, 'usuarios', ua.uid)))
await espera('usuário NÃO lê lista de admins', false, () => getDoc(doc(A.db, 'admins', ADM.auth.currentUser.uid)))

console.log('Contas')
await espera('aprovado mas sem e-mail confirmado NÃO lança contas', false, () => addDoc(collection(A.db, 'usuarios', ua.uid, 'contas'), { valor: 1 }))
await verificarEmail(ua.uid)
await A.auth.currentUser.reload()
await A.auth.currentUser.getIdToken(true)
await espera('aprovado e confirmado lança contas', true, () => addDoc(collection(A.db, 'usuarios', ua.uid, 'contas'), { valor: 10, competencia: '2026-12' }))
await espera('aprovado lê as próprias contas', true, () => getDocs(collection(A.db, 'usuarios', ua.uid, 'contas')))
await espera('outro usuário NÃO lê contas alheias', false, () => getDocs(collection(B.db, 'usuarios', ua.uid, 'contas')))
await espera('ADM NÃO lê contas', false, () => getDocs(collection(ADM.db, 'usuarios', ua.uid, 'contas')))

console.log('Bloqueio e exclusão')
await espera('ADM bloqueia', true, () => updateDoc(doc(ADM.db, 'usuarios', ua.uid), { status: 'rejeitado', motivoRejeicao: 'teste', aprovadoEm: null, aprovadoPor: ADM.auth.currentUser.uid }))
await espera('bloqueado NÃO lê contas', false, () => getDocs(collection(A.db, 'usuarios', ua.uid, 'contas')))
await espera('usuário NÃO exclui o próprio cadastro', false, () => deleteDoc(doc(A.db, 'usuarios', ua.uid)))
await espera('ADM exclui cadastro', true, () => deleteDoc(doc(ADM.db, 'usuarios', ua.uid)))

console.log(falhas ? `\n${falhas} teste(s) falharam.` : '\nTodas as regras se comportaram como esperado.')
process.exit(falhas ? 1 : 0)
