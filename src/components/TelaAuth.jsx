/** Moldura das telas de login, cadastro e espera */
export default function TelaAuth({ titulo, subtitulo, children, rodape }) {
  return (
    <div className="pt-seguro flex min-h-dvh flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <img src={`${import.meta.env.BASE_URL}pwa-192.png`} alt="" className="size-11 rounded-xl" />
          <div>
            <p className="text-lg font-semibold leading-tight">Gestão de Contas</p>
            <p className="text-sm text-suave">Seu controle financeiro</p>
          </div>
        </div>
        <div className="cartao p-6">
          {titulo && <h1 className="text-xl font-semibold">{titulo}</h1>}
          {subtitulo && <p className="mt-1 text-sm text-suave">{subtitulo}</p>}
          <div className={titulo || subtitulo ? 'mt-5' : ''}>{children}</div>
        </div>
        {rodape && <div className="mt-5 text-center text-sm text-suave">{rodape}</div>}
      </div>
    </div>
  )
}
