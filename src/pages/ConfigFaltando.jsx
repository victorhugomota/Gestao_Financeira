import TelaAuth from '../components/TelaAuth'

/** Mostrada quando o .env ainda não tem a apiKey e o appId do Firebase */
export default function ConfigFaltando() {
  return (
    <TelaAuth titulo="Falta configurar o Firebase" subtitulo="O app ainda não tem as chaves do projeto.">
      <ol className="list-decimal space-y-2 pl-5 text-sm">
        <li>No Console do Firebase, abra Configurações do projeto → Seus apps → app Web.</li>
        <li>
          Copie <code className="rounded bg-elevado px-1">apiKey</code> e <code className="rounded bg-elevado px-1">appId</code>.
        </li>
        <li>
          Cole no arquivo <code className="rounded bg-elevado px-1">.env</code> em <code>VITE_FIREBASE_API_KEY</code> e{' '}
          <code>VITE_FIREBASE_APP_ID</code>.
        </li>
        <li>Reinicie o servidor (<code>npm run dev</code>).</li>
      </ol>
    </TelaAuth>
  )
}
