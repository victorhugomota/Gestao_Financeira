import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Receipt, FileUp, Target, User, Settings, LogOut, Menu, Plus, X, Eye, EyeOff, Smartphone, ChartPie
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { usePreferencias } from '../contexts/PreferenciasContext'
import { Avatar } from './ui'
import SeletorMes from './SeletorMes'
import ContaForm from './ContaForm'
import EntradaForm from './EntradaForm'
import { useInstalacao } from '../lib/instalacao'
import { lerUltimaTela, salvarUltimaTela } from '../lib/ultimaTela'

// Restaura a última tela só uma vez por carregamento do app
let telaRestaurada = false

const LayoutContext = createContext(null)
export const useLayout = () => useContext(LayoutContext)

const MENU = [
  { para: '/', nome: 'Painel', icone: LayoutDashboard, fim: true },
  { para: '/contas', nome: 'Contas do mês', icone: Receipt },
  { para: '/analise', nome: 'Análise de gastos', icone: ChartPie },
  { para: '/importar', nome: 'Importar PDF', icone: FileUp },
  { para: '/metas', nome: 'Metas e projeção', icone: Target },
  { para: '/perfil', nome: 'Meu perfil', icone: User },
  { para: '/configuracoes', nome: 'Configurações', icone: Settings }
]

// Páginas em que o seletor de mês aparece no topo
const COM_MES = ['/', '/contas', '/analise']

function MenuLateral({ aoNavegar }) {
  const { perfil, sair } = useAuth()
  const { podeInstalar, instalar } = useInstalacao()
  return (
    <nav className="flex h-full flex-col" aria-label="Menu principal">
      <NavLink to="/perfil" onClick={aoNavegar} className="flex items-center gap-3 rounded-2xl p-3 hover:bg-elevado">
        <Avatar nome={perfil?.nome} foto={perfil?.foto} tamanho={44} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{perfil?.nome}</p>
          <p className="truncate text-xs text-suave">{perfil?.email}</p>
        </div>
      </NavLink>
      <ul className="mt-4 space-y-1">
        {MENU.map(({ para, nome, icone: Icone, fim }) => (
          <li key={para}>
            <NavLink
              to={para}
              end={fim}
              onClick={aoNavegar}
              className={({ isActive }) =>
                `flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${
                  isActive ? 'bg-primaria-clara text-primaria' : 'text-suave hover:bg-elevado hover:text-texto'
                }`
              }
            >
              <Icone className="size-5" aria-hidden />
              {nome}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="mt-auto space-y-1 pt-4">
        {podeInstalar && (
          <button onClick={instalar} className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-primaria hover:bg-elevado">
            <Smartphone className="size-5" aria-hidden /> Instalar no celular
          </button>
        )}
        <button onClick={sair} className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-suave hover:bg-elevado hover:text-texto">
          <LogOut className="size-5" aria-hidden /> Sair
        </button>
      </div>
    </nav>
  )
}

function ItemInferior({ para, nome, icone: Icone, fim }) {
  return (
    <NavLink
      to={para}
      end={fim}
      className={({ isActive }) =>
        `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive ? 'text-primaria' : 'text-suave'}`
      }
    >
      <Icone className="size-[22px]" aria-hidden />
      {nome}
    </NavLink>
  )
}

/**
 * Layout que junta as opções 2 e 3:
 * - celular: barra superior (menu ☰, mês, ocultar valores) + barra inferior com botão "+" central
 * - computador: menu lateral fixo
 */
export default function Layout() {
  const [menuAberto, setMenuAberto] = useState(false)
  const [conta, setConta] = useState(null) // null = fechado; {} = nova; {...} = editar
  const { ocultarValores, alternarOcultar } = usePreferencias()
  const { pathname, search } = useLocation()
  const navegar = useNavigate()

  // Ao abrir/atualizar o app no Painel, volta para a última tela usada
  useEffect(() => {
    if (telaRestaurada) return
    telaRestaurada = true
    const ultima = lerUltimaTela()
    if (pathname === '/' && ultima && ultima !== '/') navegar(ultima, { replace: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (telaRestaurada) salvarUltimaTela(pathname + search)
  }, [pathname, search])
  const mostrarMes = COM_MES.includes(pathname)

  useEffect(() => setMenuAberto(false), [pathname])

  const abrirConta = useCallback((c = {}) => setConta(c), [])
  const fecharConta = useCallback(() => setConta(null), [])
  const [entrada, setEntrada] = useState(null) // null = fechado; { tipo: 'salario' | 'extra', comp, ... }
  const abrirEntrada = useCallback((e) => setEntrada(e), [])
  const fecharEntrada = useCallback(() => setEntrada(null), [])

  const tituloPagina = MENU.find((m) => m.para === pathname)?.nome || ''

  return (
    <LayoutContext.Provider value={{ abrirConta, abrirEntrada }}>
      <div className="min-h-dvh lg:flex">
        {/* Menu lateral fixo (computador) */}
        <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 border-r border-borda bg-cartao p-4 lg:block">
          <div className="mb-4 flex items-center gap-2 px-2">
            <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" className="size-8 rounded-lg" />
            <span className="font-semibold">Gestão de Contas</span>
          </div>
          <MenuLateral />
        </aside>

        {/* Menu lateral deslizante (celular) */}
        {menuAberto && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-black/45" onClick={() => setMenuAberto(false)} />
            <aside className="pt-seguro pb-seguro absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col bg-cartao p-4 shadow-xl">
              <div className="mb-2 flex justify-end">
                <button className="btn-fantasma h-10 w-10 px-0" onClick={() => setMenuAberto(false)} aria-label="Fechar menu">
                  <X className="size-5" />
                </button>
              </div>
              <MenuLateral aoNavegar={() => setMenuAberto(false)} />
            </aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="pt-seguro sticky top-0 z-30 border-b border-borda bg-fundo/90 backdrop-blur">
            <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-3 lg:px-6">
              <button className="btn-fantasma h-10 w-10 px-0 lg:hidden" onClick={() => setMenuAberto(true)} aria-label="Abrir menu">
                <Menu className="size-5" />
              </button>
              <div className="flex min-w-0 flex-1 justify-center lg:justify-start">
                {mostrarMes ? <SeletorMes /> : <h1 className="truncate text-base font-semibold">{tituloPagina}</h1>}
              </div>
              <button
                className="btn-fantasma h-10 w-10 px-0"
                onClick={alternarOcultar}
                aria-label={ocultarValores ? 'Mostrar valores' : 'Ocultar valores'}
                title={ocultarValores ? 'Mostrar valores' : 'Ocultar valores'}
              >
                {ocultarValores ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
              <button onClick={() => abrirConta()} className="btn-primario hidden h-10 lg:inline-flex">
                <Plus className="size-4" aria-hidden /> Nova conta
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-5xl flex-1 px-3 pb-28 pt-4 lg:px-6 lg:pb-10">
            <Outlet />
          </main>

          {/* Barra inferior (celular) */}
          <nav className="pb-seguro fixed inset-x-0 bottom-0 z-30 border-t border-borda bg-cartao/95 backdrop-blur lg:hidden" aria-label="Navegação">
            <div className="mx-auto flex max-w-md items-end px-2">
              <ItemInferior para="/" nome="Início" icone={LayoutDashboard} fim />
              <ItemInferior para="/contas" nome="Contas" icone={Receipt} />
              <div className="flex flex-1 justify-center">
                <button
                  onClick={() => abrirConta()}
                  className="-mt-6 mb-1 inline-flex size-14 items-center justify-center rounded-full bg-primaria text-sobre-primaria shadow-lg ring-4 ring-fundo active:scale-95"
                  aria-label="Adicionar conta"
                >
                  <Plus className="size-7" />
                </button>
              </div>
              <ItemInferior para="/analise" nome="Análise" icone={ChartPie} />
              <ItemInferior para="/metas" nome="Metas" icone={Target} />
            </div>
          </nav>
        </div>
      </div>
      <ContaForm conta={conta} aoFechar={fecharConta} />
      <EntradaForm entrada={entrada} aoFechar={fecharEntrada} />
    </LayoutContext.Provider>
  )
}
