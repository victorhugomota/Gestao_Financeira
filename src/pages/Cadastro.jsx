import { useState } from 'react'
import { Link } from 'react-router-dom'
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth'
import { auth } from '../firebase'
import { useAuth } from '../contexts/AuthContext'
import TelaAuth from '../components/TelaAuth'
import { Aviso, CampoMoeda, CampoSenha } from '../components/ui'
import { mensagemErro } from '../lib/formato'
import { enviarVerificacao, formatarTelefone, gravarCadastro } from '../lib/cadastro'

export default function Cadastro() {
  const { setCadastrando } = useAuth()
  const [f, setF] = useState({ nome: '', email: '', telefone: '', senha: '', confirmar: '' })
  const [salario, setSalario] = useState(0)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const mudar = (campo) => (e) => setF({ ...f, [campo]: e.target.value })

  async function cadastrar(e) {
    e.preventDefault()
    setErro('')
    if (f.nome.trim().split(/\s+/).length < 2) return setErro('Informe nome e sobrenome.')
    if (f.senha.length < 6) return setErro('A senha precisa ter pelo menos 6 caracteres.')
    if (f.senha !== f.confirmar) return setErro('As senhas não conferem.')
    if (!salario || salario <= 0) return setErro('Informe seu salário líquido mensal.')

    setEnviando(true)
    setCadastrando(true)
    try {
      const { user } = await createUserWithEmailAndPassword(auth, f.email.trim(), f.senha)
      await updateProfile(user, { displayName: f.nome.trim() })
      await gravarCadastro(user, { nome: f.nome, telefone: f.telefone, salario })
      await enviarVerificacao(user).catch(() => {})
    } catch (err) {
      setErro(mensagemErro(err))
      setEnviando(false)
    } finally {
      setCadastrando(false)
    }
  }

  return (
    <TelaAuth
      titulo="Criar cadastro"
      subtitulo="Depois de confirmar seu e-mail, o administrador aprova seu acesso."
      rodape={
        <>
          Já tem conta?{' '}
          <Link to="/login" className="font-semibold text-primaria hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={cadastrar} className="space-y-4">
        <div>
          <label htmlFor="nome" className="rotulo">Nome completo</label>
          <input id="nome" className="campo" value={f.nome} onChange={mudar('nome')} autoComplete="name" placeholder="Maria Souza" required />
        </div>
        <div>
          <label htmlFor="email" className="rotulo">E-mail</label>
          <input id="email" type="email" className="campo" value={f.email} onChange={mudar('email')} autoComplete="email" autoCapitalize="none" placeholder="voce@email.com" required />
        </div>
        <div>
          <label htmlFor="telefone" className="rotulo">Celular <span className="font-normal">(opcional)</span></label>
          <input
            id="telefone"
            className="campo"
            inputMode="tel"
            value={f.telefone}
            onChange={(e) => setF({ ...f, telefone: formatarTelefone(e.target.value) })}
            autoComplete="tel"
            placeholder="(11) 91234-5678"
          />
        </div>
        <div>
          <label htmlFor="salario" className="rotulo">Salário líquido mensal</label>
          <CampoMoeda id="salario" valor={salario} aoMudar={setSalario} />
          <p className="mt-1 text-xs text-suave">Usado como sugestão: todo mês você confirma o salário daquele mês. Só você vê esse valor.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="senha" className="rotulo">Senha</label>
            <CampoSenha id="senha" valor={f.senha} aoMudar={(v) => setF({ ...f, senha: v })} autoComplete="new-password" />
          </div>
          <div>
            <label htmlFor="confirmar" className="rotulo">Confirmar senha</label>
            <CampoSenha id="confirmar" valor={f.confirmar} aoMudar={(v) => setF({ ...f, confirmar: v })} autoComplete="new-password" />
          </div>
        </div>
        <Aviso tipo="erro">{erro}</Aviso>
        <button className="btn-primario w-full" disabled={enviando}>
          {enviando ? 'Criando cadastro…' : 'Criar cadastro'}
        </button>
      </form>
    </TelaAuth>
  )
}
