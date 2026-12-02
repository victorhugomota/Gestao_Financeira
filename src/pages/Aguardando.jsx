import { Clock, Ban, Check } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import TelaAuth from '../components/TelaAuth'

function Etapa({ feita, atual, titulo, texto }) {
  return (
    <li className="flex gap-3">
      <span
        className={`mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
          feita ? 'bg-primaria text-sobre-primaria' : atual ? 'border-2 border-primaria text-primaria' : 'border border-borda text-suave'
        }`}
      >
        {feita ? <Check className="size-3.5" aria-hidden /> : null}
      </span>
      <div>
        <p className={`text-sm font-medium ${feita || atual ? '' : 'text-suave'}`}>{titulo}</p>
        <p className="text-xs text-suave">{texto}</p>
      </div>
    </li>
  )
}

export default function Aguardando() {
  const { perfil, estado, sair } = useAuth()
  const rejeitado = estado === 'rejeitado'

  return (
    <TelaAuth rodape={<button onClick={sair} className="font-semibold text-primaria hover:underline">Sair</button>}>
      <div className="flex flex-col items-center text-center">
        <span
          className={`mb-4 inline-flex size-14 items-center justify-center rounded-2xl ${
            rejeitado ? 'bg-perigo-claro text-perigo' : 'bg-alerta-claro text-alerta'
          }`}
        >
          {rejeitado ? <Ban className="size-7" aria-hidden /> : <Clock className="size-7" aria-hidden />}
        </span>
        <h1 className="text-xl font-semibold">{rejeitado ? 'Cadastro não aprovado' : 'Cadastro em análise'}</h1>
        <p className="mt-2 text-sm text-suave">
          {rejeitado
            ? 'O administrador não aprovou seu acesso.'
            : `Oi, ${perfil?.nome?.split(' ')[0] || ''}! Seu e-mail foi confirmado e o administrador já foi avisado. Esta tela atualiza sozinha quando o acesso for liberado.`}
        </p>
        {rejeitado && perfil?.motivoRejeicao && (
          <p className="mt-3 w-full rounded-xl bg-elevado px-3 py-2 text-left text-sm">
            <span className="font-medium">Motivo:</span> {perfil.motivoRejeicao}
          </p>
        )}
      </div>
      {!rejeitado && (
        <ol className="mt-6 space-y-4">
          <Etapa feita titulo="Cadastro enviado" texto="Seus dados básicos foram registrados." />
          <Etapa feita titulo="E-mail confirmado" texto="Confirmamos que o e-mail é seu." />
          <Etapa atual titulo="Aprovação do administrador" texto="Normalmente leva pouco tempo." />
        </ol>
      )}
    </TelaAuth>
  )
}
