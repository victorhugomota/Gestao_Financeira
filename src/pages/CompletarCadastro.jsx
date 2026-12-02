import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import TelaAuth from '../components/TelaAuth'
import { Aviso, CampoMoeda } from '../components/ui'
import { mensagemErro } from '../lib/formato'
import { enviarVerificacao, formatarTelefone, gravarCadastro } from '../lib/cadastro'

/** Aparece quando o login existe mas o cadastro não (cadastro interrompido ou removido pelo ADM) */
export default function CompletarCadastro() {
  const { usuario, sair } = useAuth()
  const [nome, setNome] = useState(usuario?.displayName || '')
  const [telefone, setTelefone] = useState('')
  const [salario, setSalario] = useState(0)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function salvar(e) {
    e.preventDefault()
    setErro('')
    if (nome.trim().split(/\s+/).length < 2) return setErro('Informe nome e sobrenome.')
    if (!salario) return setErro('Informe seu salário líquido mensal.')
    setEnviando(true)
    try {
      await gravarCadastro(usuario, { nome, telefone, salario })
      if (!usuario.emailVerified) await enviarVerificacao(usuario).catch(() => {})
    } catch (err) {
      setErro(mensagemErro(err))
      setEnviando(false)
    }
  }

  return (
    <TelaAuth
      titulo="Complete seu cadastro"
      subtitulo={`Não encontramos o cadastro de ${usuario?.email}. Preencha os dados para enviar ao administrador.`}
      rodape={<button onClick={sair} className="font-semibold text-primaria hover:underline">Sair</button>}
    >
      <form onSubmit={salvar} className="space-y-4">
        <div>
          <label htmlFor="nome" className="rotulo">Nome completo</label>
          <input id="nome" className="campo" value={nome} onChange={(e) => setNome(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="tel" className="rotulo">Celular <span className="font-normal">(opcional)</span></label>
          <input id="tel" className="campo" inputMode="tel" value={telefone} onChange={(e) => setTelefone(formatarTelefone(e.target.value))} placeholder="(11) 91234-5678" />
        </div>
        <div>
          <label htmlFor="sal" className="rotulo">Salário líquido mensal</label>
          <CampoMoeda id="sal" valor={salario} aoMudar={setSalario} />
        </div>
        <Aviso tipo="erro">{erro}</Aviso>
        <button className="btn-primario w-full" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar cadastro'}</button>
      </form>
    </TelaAuth>
  )
}
