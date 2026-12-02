import { useRef, useState } from 'react'
import { Camera, Trash2, KeyRound, ShieldCheck } from 'lucide-react'
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword, updateProfile } from 'firebase/auth'
import { useAuth } from '../contexts/AuthContext'
import { Avatar, Aviso, CampoSenha } from '../components/ui'
import { comprimirImagem } from '../lib/imagem'
import { salvarPerfil } from '../lib/contas'
import { formatarTelefone } from '../lib/cadastro'
import { mensagemErro } from '../lib/formato'

export default function Perfil() {
  const { usuario, perfil } = useAuth()
  const arquivo = useRef(null)
  const [nome, setNome] = useState(perfil?.nome || '')
  const [telefone, setTelefone] = useState(perfil?.telefone || '')
  const [msg, setMsg] = useState({ tipo: 'info', texto: '' })
  const [msgFoto, setMsgFoto] = useState({ tipo: 'info', texto: '' })
  const [salvando, setSalvando] = useState(false)

  async function trocarFoto(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setMsgFoto({ tipo: 'info', texto: '' })
    try {
      const foto = await comprimirImagem(f)
      await salvarPerfil(usuario.uid, { foto })
      setMsgFoto({ tipo: 'sucesso', texto: 'Foto atualizada.' })
    } catch (err) {
      setMsgFoto({ tipo: 'erro', texto: err.code ? mensagemErro(err) : err.message })
    }
  }

  async function removerFoto() {
    try {
      await salvarPerfil(usuario.uid, { foto: null })
    } catch (err) {
      setMsgFoto({ tipo: 'erro', texto: mensagemErro(err) })
    }
  }

  async function salvar(e) {
    e.preventDefault()
    if (!nome.trim()) return setMsg({ tipo: 'erro', texto: 'Informe seu nome.' })
    setSalvando(true)
    try {
      await Promise.all([
        salvarPerfil(usuario.uid, { nome: nome.trim(), telefone: telefone.trim() }),
        updateProfile(usuario, { displayName: nome.trim() })
      ])
      setMsg({ tipo: 'sucesso', texto: 'Dados salvos.' })
    } catch (err) {
      setMsg({ tipo: 'erro', texto: mensagemErro(err) })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <section className="cartao flex flex-col items-center gap-3 py-6 text-center">
        <div className="relative">
          <Avatar nome={perfil?.nome} foto={perfil?.foto} tamanho={104} />
          <button
            onClick={() => arquivo.current?.click()}
            className="absolute -bottom-1 -right-1 inline-flex size-10 items-center justify-center rounded-full bg-primaria text-sobre-primaria ring-4 ring-cartao"
            aria-label="Trocar foto"
          >
            <Camera className="size-5" />
          </button>
          <input ref={arquivo} type="file" accept="image/*" className="hidden" onChange={trocarFoto} />
        </div>
        <div>
          <p className="text-lg font-semibold">{perfil?.nome}</p>
          <p className="text-sm text-suave">{perfil?.email}</p>
          <span className="selo mt-2 bg-sucesso-claro text-sucesso"><ShieldCheck className="size-3" aria-hidden /> Conta aprovada</span>
        </div>
        {perfil?.foto && (
          <button onClick={removerFoto} className="btn-fantasma h-9 text-sm text-perigo">
            <Trash2 className="size-4" aria-hidden /> Remover foto
          </button>
        )}
        <Aviso tipo={msgFoto.tipo}>{msgFoto.texto}</Aviso>
      </section>

      <form onSubmit={salvar} className="cartao space-y-4">
        <h2 className="font-semibold">Dados pessoais</h2>
        <div>
          <label htmlFor="p-nome" className="rotulo">Nome completo</label>
          <input id="p-nome" className="campo" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" />
        </div>
        <div>
          <label htmlFor="p-tel" className="rotulo">Celular</label>
          <input id="p-tel" className="campo" inputMode="tel" value={telefone} onChange={(e) => setTelefone(formatarTelefone(e.target.value))} />
        </div>
        <div>
          <span className="rotulo">E-mail</span>
          <p className="text-sm">{perfil?.email}</p>
        </div>
        <p className="rounded-xl bg-elevado px-3 py-2 text-xs text-suave">
          O salário é informado mês a mês no Painel, em "Entradas do mês". Só você vê esses valores, nem o administrador.
        </p>
        <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>
        <div className="flex justify-end">
          <button className="btn-primario" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>

      <TrocarSenha />
    </div>
  )
}

function TrocarSenha() {
  const { usuario } = useAuth()
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [msg, setMsg] = useState({ tipo: 'info', texto: '' })
  const [salvando, setSalvando] = useState(false)

  async function trocar(e) {
    e.preventDefault()
    if (nova.length < 6) return setMsg({ tipo: 'erro', texto: 'A nova senha precisa ter pelo menos 6 caracteres.' })
    if (nova !== confirmar) return setMsg({ tipo: 'erro', texto: 'As senhas não conferem.' })
    setSalvando(true)
    try {
      await reauthenticateWithCredential(usuario, EmailAuthProvider.credential(usuario.email, atual))
      await updatePassword(usuario, nova)
      setAtual('')
      setNova('')
      setConfirmar('')
      setMsg({ tipo: 'sucesso', texto: 'Senha alterada.' })
    } catch (err) {
      setMsg({ tipo: 'erro', texto: err.code === 'auth/invalid-credential' ? 'A senha atual está incorreta.' : mensagemErro(err) })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={trocar} className="cartao space-y-4">
      <h2 className="flex items-center gap-2 font-semibold"><KeyRound className="size-4" aria-hidden /> Alterar senha</h2>
      <div>
        <label htmlFor="s-atual" className="rotulo">Senha atual</label>
        <CampoSenha id="s-atual" valor={atual} aoMudar={setAtual} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="s-nova" className="rotulo">Nova senha</label>
          <CampoSenha id="s-nova" valor={nova} aoMudar={setNova} autoComplete="new-password" />
        </div>
        <div>
          <label htmlFor="s-conf" className="rotulo">Confirmar nova senha</label>
          <CampoSenha id="s-conf" valor={confirmar} aoMudar={setConfirmar} autoComplete="new-password" />
        </div>
      </div>
      <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>
      <div className="flex justify-end">
        <button className="btn" disabled={salvando}>{salvando ? 'Alterando…' : 'Alterar senha'}</button>
      </div>
    </form>
  )
}
