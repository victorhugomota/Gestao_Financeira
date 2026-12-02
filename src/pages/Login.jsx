import { useState } from 'react'
import { Link } from 'react-router-dom'
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth'
import { auth, ADMIN_EMAIL } from '../firebase'
import TelaAuth from '../components/TelaAuth'
import { Aviso, CampoSenha } from '../components/ui'
import { mensagemErro } from '../lib/formato'

/** "admin" vira o e-mail do ADM configurado no .env */
function resolverEmail(texto) {
  const t = texto.trim().toLowerCase()
  if (t === 'admin') return ADMIN_EMAIL
  return t
}

export default function Login() {
  const [login, setLogin] = useState('')
  const [senha, setSenha] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [info, setInfo] = useState('')

  async function entrar(e) {
    e.preventDefault()
    setErro('')
    setInfo('')
    const email = resolverEmail(login)
    if (!email) {
      setErro('O e-mail do administrador ainda não foi configurado (VITE_ADMIN_EMAIL no arquivo .env).')
      return
    }
    setEnviando(true)
    try {
      await signInWithEmailAndPassword(auth, email, senha)
      // O redirecionamento acontece sozinho conforme a situação do cadastro
    } catch (err) {
      setErro(mensagemErro(err))
      setEnviando(false)
    }
  }

  async function recuperar() {
    setErro('')
    setInfo('')
    const email = resolverEmail(login)
    if (!email || !email.includes('@')) {
      setErro('Digite seu e-mail no campo acima para receber o link de nova senha.')
      return
    }
    try {
      await sendPasswordResetEmail(auth, email)
      setInfo(`Se ${email} estiver cadastrado, você vai receber um link para criar uma nova senha.`)
    } catch (err) {
      setErro(mensagemErro(err))
    }
  }

  return (
    <TelaAuth
      titulo="Entrar"
      subtitulo="Use o e-mail e a senha do seu cadastro."
      rodape={
        <>
          Ainda não tem conta?{' '}
          <Link to="/cadastro" className="font-semibold text-primaria hover:underline">
            Criar cadastro
          </Link>
        </>
      }
    >
      <form onSubmit={entrar} className="space-y-4">
        <div>
          <label htmlFor="login" className="rotulo">E-mail</label>
          <input
            id="login"
            className="campo"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            placeholder="voce@email.com"
            required
          />
        </div>
        <div>
          <label htmlFor="senha" className="rotulo">Senha</label>
          <CampoSenha id="senha" valor={senha} aoMudar={setSenha} />
        </div>
        <Aviso tipo="erro">{erro}</Aviso>
        <Aviso tipo="sucesso">{info}</Aviso>
        <button className="btn-primario w-full" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
        <button type="button" onClick={recuperar} className="btn-fantasma w-full text-primaria">
          Esqueci minha senha
        </button>
      </form>
    </TelaAuth>
  )
}
