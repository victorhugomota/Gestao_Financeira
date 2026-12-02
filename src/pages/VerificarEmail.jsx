import { useEffect, useState } from 'react'
import { MailCheck } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import TelaAuth from '../components/TelaAuth'
import { Aviso } from '../components/ui'
import { enviarVerificacao } from '../lib/cadastro'
import { mensagemErro } from '../lib/formato'

export default function VerificarEmail() {
  const { usuario, conferirVerificacao, sair } = useAuth()
  const [espera, setEspera] = useState(0)
  const [msg, setMsg] = useState({ tipo: 'info', texto: '' })
  const [conferindo, setConferindo] = useState(false)

  // Confere sozinho a cada 5 segundos (o usuário pode confirmar em outra aba ou no celular)
  useEffect(() => {
    const t = setInterval(() => conferirVerificacao().catch(() => {}), 5000)
    return () => clearInterval(t)
  }, [conferirVerificacao])

  useEffect(() => {
    if (espera <= 0) return
    const t = setTimeout(() => setEspera((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [espera])

  async function reenviar() {
    try {
      await enviarVerificacao(usuario)
      setMsg({ tipo: 'sucesso', texto: 'E-mail reenviado. Confira também a caixa de spam.' })
      setEspera(60)
    } catch (e) {
      setMsg({ tipo: 'erro', texto: mensagemErro(e) })
    }
  }

  async function jaConfirmei() {
    setConferindo(true)
    const ok = await conferirVerificacao().catch(() => false)
    setConferindo(false)
    if (!ok) setMsg({ tipo: 'alerta', texto: 'Ainda não identificamos a confirmação. Abra o link do e-mail e tente de novo.' })
  }

  return (
    <TelaAuth rodape={<button onClick={sair} className="font-semibold text-primaria hover:underline">Sair</button>}>
      <div className="flex flex-col items-center text-center">
        <span className="mb-4 inline-flex size-14 items-center justify-center rounded-2xl bg-primaria-clara text-primaria">
          <MailCheck className="size-7" aria-hidden />
        </span>
        <h1 className="text-xl font-semibold">Confirme seu e-mail</h1>
        <p className="mt-2 text-sm text-suave">
          Enviamos um link para <strong className="text-texto">{usuario?.email}</strong>. Abra o e-mail e toque no link para confirmar.
          Depois disso, seu cadastro vai para aprovação do administrador.
        </p>
      </div>
      <div className="mt-5 space-y-3">
        <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>
        <button onClick={jaConfirmei} className="btn-primario w-full" disabled={conferindo}>
          {conferindo ? 'Conferindo…' : 'Já confirmei'}
        </button>
        <button onClick={reenviar} className="btn w-full" disabled={espera > 0}>
          {espera > 0 ? `Reenviar em ${espera}s` : 'Reenviar e-mail'}
        </button>
      </div>
    </TelaAuth>
  )
}
