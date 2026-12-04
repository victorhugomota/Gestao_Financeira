import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, ROTA_DO_ESTADO, useAuth } from './contexts/AuthContext'
import { PreferenciasProvider } from './contexts/PreferenciasContext'
import { Carregando, TelaCarregando } from './components/ui'
import Layout from './components/Layout'
import Login from './pages/Login'
import Cadastro from './pages/Cadastro'
import CompletarCadastro from './pages/CompletarCadastro'
import VerificarEmail from './pages/VerificarEmail'
import Aguardando from './pages/Aguardando'
import BoasVindas from './pages/BoasVindas'
import Painel from './pages/Painel'
import Contas from './pages/Contas'
import Metas from './pages/Metas'
import Perfil from './pages/Perfil'
import Configuracoes from './pages/Configuracoes'

// Carregadas sob demanda (o leitor de PDF é grande)
const Importar = lazy(() => import('./pages/Importar'))
const Admin = lazy(() => import('./pages/admin/Admin'))
const Analise = lazy(() => import('./pages/Analise'))

/** Só mostra a página se o usuário estiver em um dos estados permitidos; senão, leva para a tela certa */
function Portao({ estados, children }) {
  const { estado } = useAuth()
  if (estado === 'carregando') return <TelaCarregando />
  if (!estados.includes(estado)) return <Navigate to={ROTA_DO_ESTADO[estado]} replace />
  return children
}

export default function App() {
  return (
    <PreferenciasProvider>
      <AuthProvider>
        {/* basename: no GitHub Pages o site fica em /Gestao_Financeira/ */}
        <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
          <Suspense fallback={<TelaCarregando />}>
            <Routes>
              <Route path="/login" element={<Portao estados={['anonimo']}><Login /></Portao>} />
              <Route path="/cadastro" element={<Portao estados={['anonimo']}><Cadastro /></Portao>} />
              <Route path="/completar-cadastro" element={<Portao estados={['sem-cadastro']}><CompletarCadastro /></Portao>} />
              <Route path="/verificar-email" element={<Portao estados={['verificar-email']}><VerificarEmail /></Portao>} />
              <Route path="/aguardando" element={<Portao estados={['aguardando', 'rejeitado']}><Aguardando /></Portao>} />
              <Route path="/boas-vindas" element={<Portao estados={['boas-vindas']}><BoasVindas /></Portao>} />
              <Route path="/admin" element={<Portao estados={['admin']}><Admin /></Portao>} />

              <Route element={<Portao estados={['app']}><Layout /></Portao>}>
                <Route index element={<Painel />} />
                <Route path="contas" element={<Contas />} />
                <Route path="importar" element={<Suspense fallback={<Carregando />}><Importar /></Suspense>} />
                <Route path="analise" element={<Suspense fallback={<Carregando />}><Analise /></Suspense>} />
                <Route path="metas" element={<Metas />} />
                <Route path="perfil" element={<Perfil />} />
                <Route path="configuracoes" element={<Configuracoes />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </PreferenciasProvider>
  )
}
