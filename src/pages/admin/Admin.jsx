import { useEffect, useMemo, useState } from 'react'
import { collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore'
import { LogOut, Search, Check, X, Pencil, Trash2, MailCheck, MailWarning, Users, ShieldCheck, Sun, Moon } from 'lucide-react'
import { db } from '../../firebase'
import { useAuth } from '../../contexts/AuthContext'
import { usePreferencias } from '../../contexts/PreferenciasContext'
import { Avatar, Aviso, Carregando, Modal, Vazio } from '../../components/ui'
import { formatarTelefone } from '../../lib/cadastro'
import { mensagemErro } from '../../lib/formato'

const ABAS = [
  { id: 'pendente', nome: 'Pendentes' },
  { id: 'aprovado', nome: 'Aprovados' },
  { id: 'rejeitado', nome: 'Rejeitados' }
]

const dataCadastro = (u) => u.criadoEm?.toDate?.()?.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) || '—'

/**
 * Painel do ADM: vê apenas dados cadastrais (nome, e-mail, celular, foto, situação).
 * Salário e contas ficam em documentos que as regras do Firestore não deixam o ADM ler.
 */
export default function Admin() {
  const { usuario, sair } = useAuth()
  const { tema, setTema } = usePreferencias()
  const [usuarios, setUsuarios] = useState(null)
  const [erro, setErro] = useState('')
  const [aba, setAba] = useState('pendente')
  const [busca, setBusca] = useState('')
  const [editando, setEditando] = useState(null)
  const [rejeitando, setRejeitando] = useState(null)
  const [excluindo, setExcluindo] = useState(null)

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'usuarios'), orderBy('criadoEm', 'desc')),
        (s) => setUsuarios(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
        (e) => setErro(mensagemErro(e))
      ),
    []
  )

  const contagem = useMemo(() => {
    const c = { pendente: 0, aprovado: 0, rejeitado: 0 }
    usuarios?.forEach((u) => (c[u.status] = (c[u.status] || 0) + 1))
    return c
  }, [usuarios])

  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase()
    return (usuarios || []).filter(
      (u) => u.status === aba && (!t || u.nome?.toLowerCase().includes(t) || u.email?.toLowerCase().includes(t))
    )
  }, [usuarios, aba, busca])

  async function aprovar(u) {
    setErro('')
    try {
      await updateDoc(doc(db, 'usuarios', u.id), {
        status: 'aprovado',
        aprovadoEm: serverTimestamp(),
        aprovadoPor: usuario.uid,
        motivoRejeicao: null
      })
    } catch (e) {
      setErro(mensagemErro(e))
    }
  }

  const escuro = document.documentElement.classList.contains('dark')

  return (
    <div className="min-h-dvh">
      <header className="pt-seguro sticky top-0 z-20 border-b border-borda bg-cartao/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-primaria text-sobre-primaria">
            <ShieldCheck className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-tight">Administração</p>
            <p className="text-xs text-suave">Aprovação de cadastros</p>
          </div>
          <button
            className="btn-fantasma h-10 w-10 px-0"
            onClick={() => setTema(escuro ? 'claro' : 'escuro')}
            aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'}
            title={tema}
          >
            {escuro ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </button>
          <button className="btn h-10" onClick={sair}>
            <LogOut className="size-4" aria-hidden /> Sair
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-5">
        <div className="mb-4 grid grid-cols-3 gap-2">
          {ABAS.map((a) => (
            <button
              key={a.id}
              onClick={() => setAba(a.id)}
              className={`rounded-2xl border p-3 text-left transition ${
                aba === a.id ? 'border-primaria bg-primaria-clara' : 'border-borda bg-cartao hover:bg-elevado'
              }`}
            >
              <span className={`block text-2xl font-semibold tabular-nums ${aba === a.id ? 'text-primaria' : ''}`}>
                {contagem[a.id] || 0}
              </span>
              <span className="text-sm text-suave">{a.nome}</span>
            </button>
          ))}
        </div>

        <div className="relative mb-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-suave" aria-hidden />
          <input
            className="campo pl-9"
            placeholder="Buscar por nome ou e-mail"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            aria-label="Buscar usuário"
          />
        </div>

        <Aviso tipo="erro" className="mb-4">{erro}</Aviso>

        {usuarios === null && !erro ? (
          <Carregando />
        ) : lista.length === 0 ? (
          <div className="cartao">
            <Vazio
              icone={Users}
              titulo={aba === 'pendente' ? 'Nenhum cadastro aguardando' : 'Nenhum usuário aqui'}
              texto={aba === 'pendente' ? 'Novos cadastros aparecem aqui assim que forem enviados.' : busca ? 'Tente outra busca.' : undefined}
            />
          </div>
        ) : (
          <ul className="space-y-3">
            {lista.map((u) => (
              <li key={u.id} className="cartao">
                <div className="flex items-start gap-3">
                  <Avatar nome={u.nome} foto={u.foto} tamanho={48} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{u.nome}</p>
                    <p className="truncate text-sm text-suave">{u.email}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                      {u.emailVerificado ? (
                        <span className="selo bg-sucesso-claro text-sucesso"><MailCheck className="size-3" aria-hidden /> E-mail confirmado</span>
                      ) : (
                        <span className="selo bg-alerta-claro text-alerta"><MailWarning className="size-3" aria-hidden /> E-mail não confirmado</span>
                      )}
                      <span className="selo bg-elevado text-suave">Cadastro em {dataCadastro(u)}</span>
                      {u.telefone && <span className="selo bg-elevado text-suave">{u.telefone}</span>}
                    </div>
                    {u.status === 'rejeitado' && u.motivoRejeicao && (
                      <p className="mt-2 text-sm text-suave">Motivo: {u.motivoRejeicao}</p>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 border-t border-borda pt-3">
                  {u.status !== 'aprovado' && (
                    <button className="btn-primario h-9" onClick={() => aprovar(u)}>
                      <Check className="size-4" aria-hidden /> Aprovar
                    </button>
                  )}
                  {u.status !== 'rejeitado' && (
                    <button className="btn h-9" onClick={() => setRejeitando(u)}>
                      <X className="size-4" aria-hidden /> {u.status === 'aprovado' ? 'Bloquear' : 'Rejeitar'}
                    </button>
                  )}
                  <button className="btn h-9" onClick={() => setEditando(u)}>
                    <Pencil className="size-4" aria-hidden /> Editar
                  </button>
                  <button className="btn-fantasma ml-auto h-9 text-perigo" onClick={() => setExcluindo(u)}>
                    <Trash2 className="size-4" aria-hidden /> Excluir
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>

      <EditarUsuario usuario={editando} aoFechar={() => setEditando(null)} />
      <RejeitarUsuario usuario={rejeitando} admin={usuario} aoFechar={() => setRejeitando(null)} />
      <ExcluirUsuario usuario={excluindo} aoFechar={() => setExcluindo(null)} />
    </div>
  )
}

function EditarUsuario({ usuario, aoFechar }) {
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (usuario) {
      setNome(usuario.nome || '')
      setTelefone(usuario.telefone || '')
      setErro('')
    }
  }, [usuario])

  async function salvar(e) {
    e.preventDefault()
    if (!nome.trim()) return setErro('Informe o nome.')
    setSalvando(true)
    try {
      await updateDoc(doc(db, 'usuarios', usuario.id), { nome: nome.trim(), telefone: telefone.trim() })
      aoFechar()
    } catch (err) {
      setErro(mensagemErro(err))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal aberto={!!usuario} aoFechar={aoFechar} titulo="Editar dados cadastrais">
      <form onSubmit={salvar} className="space-y-4">
        <div>
          <label htmlFor="adm-nome" className="rotulo">Nome</label>
          <input id="adm-nome" className="campo" value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>
        <div>
          <label htmlFor="adm-tel" className="rotulo">Celular</label>
          <input id="adm-tel" className="campo" inputMode="tel" value={telefone} onChange={(e) => setTelefone(formatarTelefone(e.target.value))} />
        </div>
        <div>
          <span className="rotulo">E-mail</span>
          <p className="text-sm">{usuario?.email}</p>
          <p className="mt-1 text-xs text-suave">E-mail, senha e dados financeiros só podem ser alterados pelo próprio usuário.</p>
        </div>
        <Aviso tipo="erro">{erro}</Aviso>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn-primario" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  )
}

function RejeitarUsuario({ usuario, admin, aoFechar }) {
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState('')
  useEffect(() => {
    setMotivo('')
    setErro('')
  }, [usuario])

  async function confirmar(e) {
    e.preventDefault()
    try {
      await updateDoc(doc(db, 'usuarios', usuario.id), {
        status: 'rejeitado',
        motivoRejeicao: motivo.trim() || null,
        aprovadoEm: null,
        aprovadoPor: admin.uid
      })
      aoFechar()
    } catch (err) {
      setErro(mensagemErro(err))
    }
  }

  const bloqueio = usuario?.status === 'aprovado'
  return (
    <Modal aberto={!!usuario} aoFechar={aoFechar} titulo={bloqueio ? 'Bloquear acesso' : 'Rejeitar cadastro'}>
      <form onSubmit={confirmar} className="space-y-4">
        <p className="text-sm text-suave">
          {usuario?.nome} não vai conseguir acessar o app. Você pode aprovar de novo depois, pela aba Rejeitados.
        </p>
        <div>
          <label htmlFor="motivo" className="rotulo">Motivo <span className="font-normal">(opcional, aparece para o usuário)</span></label>
          <textarea id="motivo" rows={3} className="campo h-auto py-2" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </div>
        <Aviso tipo="erro">{erro}</Aviso>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn-perigo">{bloqueio ? 'Bloquear' : 'Rejeitar'}</button>
        </div>
      </form>
    </Modal>
  )
}

function ExcluirUsuario({ usuario, aoFechar }) {
  const [erro, setErro] = useState('')
  useEffect(() => setErro(''), [usuario])

  async function confirmar() {
    try {
      await deleteDoc(doc(db, 'usuarios', usuario.id))
      aoFechar()
    } catch (err) {
      setErro(mensagemErro(err))
    }
  }

  return (
    <Modal aberto={!!usuario} aoFechar={aoFechar} titulo="Excluir cadastro">
      <div className="space-y-4">
        <p className="text-sm">
          Excluir o cadastro de <strong>{usuario?.nome}</strong>? Ele perde o acesso ao app na hora.
        </p>
        <Aviso tipo="info">
          O login (e-mail e senha) continua existindo no Firebase Authentication. Para apagá-lo de vez, use o Console do
          Firebase → Authentication → Usuários. Se a pessoa entrar de novo, precisará enviar um novo cadastro para aprovação.
        </Aviso>
        <Aviso tipo="erro">{erro}</Aviso>
        <div className="flex justify-end gap-2">
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn-perigo" onClick={confirmar}>Excluir</button>
        </div>
      </div>
    </Modal>
  )
}
