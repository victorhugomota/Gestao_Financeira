import TelaAuth from '../components/TelaAuth'

/** Mostrada quando o .env ainda não tem a apiKey e o appId do Firebase */
export default function ConfigFaltando() {
  return (
    <TelaAuth
      titulo="Falta configurar o Firebase"
      subtitulo="O app não encontrou chaves válidas do projeto. A apiKey começa com AIza, e o appId tem o formato 1:59564666717:web:…"
    >
      <ol className="list-decimal space-y-2 pl-5 text-sm">
        <li>No Console do Firebase, abra Configurações do projeto → Seus apps → app Web.</li>
        <li>
          Copie <code className="rounded bg-elevado px-1">apiKey</code> e <code className="rounded bg-elevado px-1">appId</code>.
        </li>
        <li>
          No computador: cole no arquivo <code className="rounded bg-elevado px-1">.env</code> em <code>VITE_FIREBASE_API_KEY</code> e{' '}
          <code>VITE_FIREBASE_APP_ID</code> e reinicie o servidor (<code>npm run dev</code>).
        </li>
        <li>
          No GitHub Pages: cadastre em Settings → Secrets and variables → Actions os secrets <code>VITE_FIREBASE_API_KEY</code>,{' '}
          <code>VITE_FIREBASE_APP_ID</code> e <code>VITE_ADMIN_EMAIL</code>, e rode a publicação de novo (aba Actions).
        </li>
      </ol>
    </TelaAuth>
  )
}
