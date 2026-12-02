// Cria o ADM de teste nos emuladores locais (npm run emuladores precisa estar rodando).
// Credenciais SOMENTE para o emulador local:
//   login: admin  (e-mail admin@demo.test)   senha: Teste#Adm2026
const PROJETO = 'demo-gestao'
const AUTH = 'http://127.0.0.1:9099'
const FS = 'http://127.0.0.1:8080'
const EMAIL = 'admin@demo.test'
const SENHA = 'Teste#Adm2026'

async function json(url, opcoes) {
  const r = await fetch(url, opcoes)
  const corpo = await r.json().catch(() => ({}))
  return { ok: r.ok, corpo }
}

let { ok, corpo } = await json(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: EMAIL, password: SENHA, returnSecureToken: true })
})
if (!ok && corpo?.error?.message === 'EMAIL_EXISTS') {
  ;({ ok, corpo } = await json(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: SENHA, returnSecureToken: true })
  }))
}
if (!ok) throw new Error('Falha ao criar ADM: ' + JSON.stringify(corpo))
const uid = corpo.localId

const r = await json(`${FS}/v1/projects/${PROJETO}/databases/(default)/documents/admins/${uid}`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
  body: JSON.stringify({ fields: { ativo: { booleanValue: true } } })
})
if (!r.ok) throw new Error('Falha ao gravar admins/' + uid + ': ' + JSON.stringify(r.corpo))
console.log(`ADM de teste pronto no emulador (uid ${uid}).`)
