import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  collection, doc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, where, writeBatch
} from 'firebase/firestore'
import { FileUp, FileText, CreditCard, Barcode, LoaderCircle, Trash2, Lock, Plus, Undo2 } from 'lucide-react'
import { db } from '../firebase'
import { useAuth } from '../contexts/AuthContext'
import { usePreferencias } from '../contexts/PreferenciasContext'
import { Aviso, CampoMoeda, CampoSenha, Dinheiro, Modal } from '../components/ui'
import { CATEGORIAS } from '../lib/categorias'
import { analisar, extrairLinhas, hashArquivo, SenhaNecessaria } from '../lib/pdf'
import { comTokenRenovado } from '../lib/permissao'
import { arred, brl, competenciaAtual, competenciaDe, formatarData, hojeISO, mensagemErro, nomeMes } from '../lib/formato'

const TIPOS = {
  pdf_cartao: { nome: 'Fatura de cartão', icone: CreditCard },
  pdf_boleto: { nome: 'Boleto', icone: Barcode },
  pdf_outro: { nome: 'Outra conta', icone: FileText }
}

const novoItem = (data) => ({ data, descricao: '', valor: 0, parcela: null, categoria: 'outros', selecionado: true })

export default function Importar() {
  const { usuario } = useAuth()
  const { setMes } = usePreferencias()
  const navegar = useNavigate()
  const entrada = useRef(null)

  const [etapa, setEtapa] = useState('escolher') // escolher | lendo | senha | revisar | salvando
  const [arquivo, setArquivo] = useState(null)
  const [senha, setSenha] = useState('')
  const [erroSenha, setErroSenha] = useState('')
  const [erro, setErro] = useState('')
  const [resultado, setResultado] = useState(null)
  const [itens, setItens] = useState([])
  const [competencia, setCompetencia] = useState(competenciaAtual())
  const [duplicado, setDuplicado] = useState(null)
  const [arrastando, setArrastando] = useState(false)
  // Fatura de cartão: 'unica' = uma conta com o total (itens detalhados dentro) | 'itens' = uma conta por compra
  const [modoFatura, setModoFatura] = useState('unica')
  const [descricaoFatura, setDescricaoFatura] = useState('')

  async function processar(file, senhaPdf) {
    setErro('')
    setErroSenha('')
    if (!file) return
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
      setErro('Escolha um arquivo PDF.')
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      setErro('O arquivo tem mais de 15 MB.')
      return
    }
    setArquivo(file)
    setEtapa('lendo')
    try {
      const dados = await file.arrayBuffer()
      const hash = await hashArquivo(dados.slice(0))
      const linhas = await extrairLinhas(dados, senhaPdf)
      const r = analisar(linhas, file.name)

      const anteriores = await getDocs(
        query(collection(db, 'usuarios', usuario.uid, 'importacoes'), where('hash', '==', hash), limit(1))
      )
      setDuplicado(anteriores.empty ? null : anteriores.docs[0].data())

      setResultado({ ...r, hash })
      setItens(r.itens.length ? r.itens : [novoItem(r.vencimento || hojeISO())])
      setCompetencia(r.competencia || competenciaAtual())
      setModoFatura('unica')
      setDescricaoFatura(`Fatura ${r.emissor || 'do cartão'}`)
      setEtapa('revisar')
    } catch (e) {
      if (e instanceof SenhaNecessaria) {
        setEtapa('senha')
        if (e.incorreta) setErroSenha('Senha incorreta. Tente de novo.')
        return
      }
      setErro(e.code ? mensagemErro(e) : e.message)
      setEtapa('escolher')
    }
  }

  function reiniciar() {
    setEtapa('escolher')
    setArquivo(null)
    setResultado(null)
    setItens([])
    setSenha('')
    setDuplicado(null)
  }

  const selecionados = itens.filter((i) => i.selecionado && i.valor !== 0)
  const totalSelecionado = arred(selecionados.reduce((t, i) => t + i.valor, 0))

  const mudarItem = (idx, campo, v) => setItens((l) => l.map((it, i) => (i === idx ? { ...it, [campo]: v } : it)))

  async function salvar() {
    setErro('')
    const validos = selecionados.filter((i) => i.descricao.trim())
    if (!validos.length) return setErro('Selecione pelo menos um lançamento com descrição e valor.')
    if (validos.length !== selecionados.length) return setErro('Preencha a descrição de todos os lançamentos selecionados.')
    setEtapa('salvando')
    try {
      const base = collection(db, 'usuarios', usuario.uid, 'contas')
      const refImport = doc(collection(db, 'usuarios', usuario.uid, 'importacoes'))
      const contaUnica = resultado.tipo === 'pdf_cartao' && modoFatura === 'unica'
      // Monta todas as gravações antes (ids fixos: se precisar repetir, não duplica)
      const gravacoes = contaUnica
        ? [[
            doc(base),
            {
              descricao: descricaoFatura.trim() || 'Fatura do cartão',
              valor: arred(validos.reduce((t, x) => t + x.valor, 0)),
              data: resultado.vencimento || `${competencia}-01`,
              competencia,
              categoria: 'cartao',
              origem: resultado.tipo,
              pago: false,
              recorrente: false,
              parcela: null,
              grupoId: null,
              // Cada compra da fatura continua descrita e com sua categoria, dentro da conta
              itens: validos.map((it) => ({
                data: it.data || null,
                descricao: it.descricao.trim(),
                valor: it.valor,
                categoria: it.categoria,
                parcela: it.parcela || null
              })),
              importacaoId: refImport.id,
              criadoEm: serverTimestamp()
            }
          ]]
        : validos.map((it) => {
        const data = it.data || resultado.vencimento || hojeISO()
        return [
          doc(base),
          {
            descricao: it.descricao.trim(),
            valor: it.valor,
            data,
            // Fatura: todos os itens entram no mês do vencimento; boleto/conta: mês escolhido (vencimento)
            competencia: resultado.tipo === 'pdf_cartao' ? competencia : competenciaDe(data) || competencia,
            categoria: it.categoria,
            origem: resultado.tipo,
            pago: false,
            recorrente: false,
            parcela: it.parcela || null,
            grupoId: null,
            importacaoId: refImport.id,
            criadoEm: serverTimestamp()
          }
        ]
      })
      gravacoes.push([
        refImport,
        {
          nomeArquivo: arquivo.name,
          tipo: resultado.tipo,
          hash: resultado.hash,
          vencimento: resultado.vencimento || null,
          competencia,
          totalItens: validos.length,
          modo: contaUnica ? 'conta-unica' : 'uma-por-item',
          valorTotal: arred(validos.reduce((t, x) => t + x.valor, 0)),
          criadoEm: serverTimestamp()
        }
      ])
      // Lotes de até 450 gravações (limite do Firestore é 500); renova o token e repete se for negado
      for (let i = 0; i < gravacoes.length; i += 450) {
        const parte = gravacoes.slice(i, i + 450)
        await comTokenRenovado(() => {
          const lote = writeBatch(db)
          parte.forEach(([ref, dados]) => lote.set(ref, dados))
          return lote.commit()
        })
      }
      setMes(resultado.tipo === 'pdf_cartao' ? competencia : competenciaDe(validos[0].data || '') || competencia)
      navegar('/contas')
    } catch (e) {
      setErro(mensagemErro(e))
      setEtapa('revisar')
    }
  }

  // Para boleto/outra conta, mudar o mês ajusta a data para o mesmo dia naquele mês
  function mudarCompetencia(comp) {
    setCompetencia(comp)
    if (resultado?.tipo !== 'pdf_cartao') {
      const [a, m] = comp.split('-').map(Number)
      const ultimoDia = new Date(a, m, 0).getDate()
      setItens((l) =>
        l.map((it) => {
          const dia = Math.min(Number((it.data || hojeISO()).slice(8, 10)), ultimoDia)
          return { ...it, data: `${comp}-${String(dia).padStart(2, '0')}` }
        })
      )
    }
  }

  if (etapa === 'revisar' || etapa === 'salvando') {
    const T = TIPOS[resultado.tipo]
    const ehFatura = resultado.tipo === 'pdf_cartao'
    const nada = !resultado.itens.length
    return (
      <div className="space-y-4">
        <section className="cartao">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-primaria-clara text-primaria">
              <T.icone className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{arquivo?.name}</p>
              <p className="text-sm text-suave">
                {T.nome}
                {resultado.emissor && ` · ${resultado.emissor}`}
                {resultado.vencimento && ` · vence em ${formatarData(resultado.vencimento)}`}
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="imp-tipo" className="rotulo">Tipo de documento</label>
              <select
                id="imp-tipo"
                className="campo"
                value={resultado.tipo}
                onChange={(e) => setResultado({ ...resultado, tipo: e.target.value })}
              >
                {Object.entries(TIPOS).map(([id, t]) => (
                  <option key={id} value={id}>{t.nome}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="imp-mes" className="rotulo">Lançar nas contas de</label>
              <input id="imp-mes" type="month" className="campo" value={competencia} onChange={(e) => e.target.value && mudarCompetencia(e.target.value)} />
              <p className="mt-1 text-xs text-suave">
                {resultado.vencimento
                  ? ehFatura
                    ? 'Mês do vencimento da fatura, lido do PDF.'
                    : 'Mês do vencimento, lido do PDF.'
                  : 'Não encontramos o vencimento no PDF. Confira o mês.'}
              </p>
            </div>
          </div>

          {duplicado && (
            <Aviso tipo="alerta" className="mt-4">
              Este arquivo já foi importado em {duplicado.criadoEm?.toDate?.().toLocaleDateString('pt-BR') || 'outro momento'}. Salvar de novo vai duplicar os lançamentos.
            </Aviso>
          )}
          {resultado.semTexto && (
            <Aviso tipo="alerta" className="mt-4">
              Este PDF parece ser uma imagem escaneada, sem texto para ler. Preencha os dados abaixo manualmente.
            </Aviso>
          )}
          {nada && !resultado.semTexto && (
            <Aviso tipo="info" className="mt-4">
              Não reconhecemos os valores deste PDF automaticamente. Preencha os dados abaixo.
            </Aviso>
          )}
        </section>

        {ehFatura && (
          <section className="cartao" aria-label="Como lançar a fatura">
            <h2 className="mb-2 font-semibold">Como lançar esta fatura?</h2>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
              {[
                { id: 'unica', titulo: 'Uma conta com o valor total', texto: 'Uma única conta para pagar. As compras ficam descritas dentro dela, cada uma com sua categoria.' },
                { id: 'itens', titulo: 'Uma conta para cada compra', texto: 'Cada compra da fatura vira uma conta separada na lista do mês.' }
              ].map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={modoFatura === o.id}
                  onClick={() => setModoFatura(o.id)}
                  className={`rounded-xl border p-3 text-left transition ${modoFatura === o.id ? 'border-primaria bg-primaria-clara' : 'border-borda hover:bg-elevado'}`}
                >
                  <span className={`block text-sm font-semibold ${modoFatura === o.id ? 'text-primaria' : ''}`}>{o.titulo}</span>
                  <span className="mt-0.5 block text-xs text-suave">{o.texto}</span>
                </button>
              ))}
            </div>
            {modoFatura === 'unica' && (
              <div className="mt-3">
                <label htmlFor="imp-desc-fatura" className="rotulo">Nome da conta</label>
                <input id="imp-desc-fatura" className="campo" value={descricaoFatura} onChange={(e) => setDescricaoFatura(e.target.value)} maxLength={80} />
              </div>
            )}
          </section>
        )}

        <section className="cartao" aria-label="Lançamentos encontrados">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold">{itens.length > 1 ? `${itens.length} lançamentos encontrados` : 'Lançamento'}</h2>
            {itens.length > 1 && (
              <div className="flex gap-3 text-sm">
                <button className="font-medium text-primaria" onClick={() => setItens((l) => l.map((i) => ({ ...i, selecionado: true })))}>Marcar todos</button>
                <button className="font-medium text-primaria" onClick={() => setItens((l) => l.map((i) => ({ ...i, selecionado: false })))}>Desmarcar</button>
              </div>
            )}
          </div>
          {ehFatura && <p className="mb-3 text-xs text-suave">Pagamentos e créditos (valores negativos) vêm desmarcados. A data de cada compra é mantida, mas todas entram no mês da fatura.</p>}

          <ul className="divide-y divide-borda">
            {itens.map((it, idx) => (
              <li key={idx} className={`py-3 ${it.selecionado ? '' : 'opacity-55'}`}>
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-3 size-5 shrink-0 accent-[var(--primaria)]"
                    checked={it.selecionado}
                    onChange={(e) => mudarItem(idx, 'selecionado', e.target.checked)}
                    aria-label={`Incluir ${it.descricao || 'lançamento'}`}
                  />
                  <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[1fr_9rem]">
                    <input
                      className="campo h-10"
                      value={it.descricao}
                      onChange={(e) => mudarItem(idx, 'descricao', e.target.value)}
                      placeholder="Descrição"
                      aria-label="Descrição"
                    />
                    <CampoMoedaComSinal valor={it.valor} aoMudar={(v) => mudarItem(idx, 'valor', v)} />
                    <div className="flex gap-2 sm:col-span-2">
                      <input
                        type="date"
                        className="campo h-10 w-40 shrink-0 text-sm"
                        value={it.data || ''}
                        onChange={(e) => mudarItem(idx, 'data', e.target.value)}
                        aria-label="Data"
                      />
                      <select
                        className="campo h-10 min-w-0 text-sm"
                        value={it.categoria}
                        onChange={(e) => mudarItem(idx, 'categoria', e.target.value)}
                        aria-label="Categoria"
                      >
                        {CATEGORIAS.map((c) => (
                          <option key={c.id} value={c.id}>{c.nome}</option>
                        ))}
                      </select>
                    </div>
                    {it.parcela && <p className="text-xs text-primaria">Parcela {it.parcela.atual} de {it.parcela.total}</p>}
                  </div>
                  {itens.length > 1 && (
                    <button className="btn-fantasma mt-1 h-9 w-9 shrink-0 px-0 text-suave" onClick={() => setItens((l) => l.filter((_, i) => i !== idx))} aria-label="Remover lançamento">
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <button className="btn-fantasma mt-1 text-primaria" onClick={() => setItens((l) => [...l, novoItem(resultado.vencimento || hojeISO())])}>
            <Plus className="size-4" aria-hidden /> Adicionar lançamento
          </button>
        </section>

        <section className="cartao sticky bottom-24 z-10 px-4 py-3 shadow-lg lg:bottom-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-xs text-suave">{selecionados.length} selecionado(s) · {nomeMes(competencia)}</p>
              <p className="text-lg font-bold leading-tight"><Dinheiro valor={totalSelecionado} /></p>
              {resultado.totalInformado != null && (
                <p className={`truncate text-xs ${Math.abs(resultado.totalInformado - totalSelecionado) < 0.05 ? 'text-sucesso' : 'text-alerta'}`}>
                  Fatura: {brl(resultado.totalInformado)}
                </p>
              )}
            </div>
            <div className="flex shrink-0 gap-2">
              <button className="btn px-3" onClick={reiniciar} disabled={etapa === 'salvando'}>Cancelar</button>
              <button className="btn-primario" onClick={salvar} disabled={etapa === 'salvando' || !selecionados.length}>
                {etapa === 'salvando' ? 'Salvando…' : ehFatura && modoFatura === 'unica' ? 'Salvar fatura' : `Salvar ${selecionados.length || ''}`}
              </button>
            </div>
          </div>
          <Aviso tipo="erro" className="mt-3">{erro}</Aviso>
        </section>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <section
        className={`cartao flex flex-col items-center border-2 border-dashed px-6 py-10 text-center transition ${arrastando ? 'border-primaria bg-primaria-clara' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setArrastando(true)
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault()
          setArrastando(false)
          processar(e.dataTransfer.files?.[0])
        }}
      >
        {etapa === 'lendo' ? (
          <>
            <LoaderCircle className="size-10 animate-spin text-primaria" aria-hidden />
            <p className="mt-3 font-semibold">Lendo {arquivo?.name}…</p>
            <p className="text-sm text-suave">O arquivo é lido aqui no seu aparelho.</p>
          </>
        ) : (
          <>
            <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-primaria-clara text-primaria">
              <FileUp className="size-7" aria-hidden />
            </span>
            <p className="mt-3 text-lg font-semibold">Importar fatura, boleto ou conta</p>
            <p className="mt-1 max-w-md text-sm text-suave">
              Escolha o PDF. O app encontra a data de vencimento e os valores, e você confere tudo antes de salvar.
            </p>
            <button className="btn-primario mt-5" onClick={() => entrada.current?.click()}>
              <FileUp className="size-4" aria-hidden /> Escolher PDF
            </button>
            <input
              ref={entrada}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                processar(f)
              }}
            />
          </>
        )}
      </section>

      <Aviso tipo="erro">{erro}</Aviso>

      <div className="grid gap-3 sm:grid-cols-3">
        {Object.entries(TIPOS).map(([id, t]) => (
          <div key={id} className="cartao flex gap-3 p-3">
            <t.icone className="mt-0.5 size-5 shrink-0 text-primaria" aria-hidden />
            <div>
              <p className="text-sm font-medium">{t.nome}</p>
              <p className="text-xs text-suave">
                {id === 'pdf_cartao' && 'Cada compra vira um lançamento no mês do vencimento da fatura.'}
                {id === 'pdf_boleto' && 'Lê vencimento e valor, inclusive pela linha digitável.'}
                {id === 'pdf_outro' && 'Luz, água, internet: lê vencimento e total a pagar.'}
              </p>
            </div>
          </div>
        ))}
      </div>

      <ImportacoesRecentes />

      <Modal aberto={etapa === 'senha'} aoFechar={reiniciar} titulo="PDF protegido">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            processar(arquivo, senha)
          }}
          className="space-y-4"
        >
          <div className="flex gap-3">
            <Lock className="mt-0.5 size-5 shrink-0 text-primaria" aria-hidden />
            <p className="text-sm text-suave">
              Este PDF tem senha. Muitos bancos usam parte do CPF do titular. A senha é usada só para abrir o arquivo no seu aparelho e não fica salva.
            </p>
          </div>
          <div>
            <label htmlFor="pdf-senha" className="rotulo">Senha do PDF</label>
            <CampoSenha id="pdf-senha" valor={senha} aoMudar={setSenha} autoComplete="off" />
          </div>
          <Aviso tipo="erro">{erroSenha}</Aviso>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={reiniciar}>Cancelar</button>
            <button className="btn-primario">Abrir PDF</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

/** Campo de valor que aceita negativo (créditos/estornos da fatura) */
function CampoMoedaComSinal({ valor, aoMudar }) {
  const negativo = valor < 0
  return (
    <div className="flex">
      <button
        type="button"
        className={`h-10 w-9 shrink-0 rounded-l-xl border border-r-0 border-borda text-sm font-semibold ${negativo ? 'bg-sucesso-claro text-sucesso' : 'bg-elevado text-suave'}`}
        onClick={() => aoMudar(-valor)}
        title={negativo ? 'Crédito (abate do total)' : 'Gasto'}
        aria-label={negativo ? 'Valor é crédito; tocar para virar gasto' : 'Valor é gasto; tocar para virar crédito'}
      >
        {negativo ? '−' : '+'}
      </button>
      <CampoMoeda valor={Math.abs(valor)} aoMudar={(v) => aoMudar(negativo ? -v : v)} className="h-10 rounded-l-none text-right" />
    </div>
  )
}

function ImportacoesRecentes() {
  const { usuario } = useAuth()
  const [lista, setLista] = useState([])
  const [desfazendo, setDesfazendo] = useState(null)
  const [erro, setErro] = useState('')

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'usuarios', usuario.uid, 'importacoes'), orderBy('criadoEm', 'desc'), limit(8)),
        (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
        () => {}
      ),
    [usuario.uid]
  )

  async function desfazer(imp) {
    setErro('')
    try {
      const contas = await getDocs(query(collection(db, 'usuarios', usuario.uid, 'contas'), where('importacaoId', '==', imp.id)))
      const refs = [...contas.docs.map((d) => d.ref), doc(db, 'usuarios', usuario.uid, 'importacoes', imp.id)]
      for (let i = 0; i < refs.length; i += 450) {
        const parte = refs.slice(i, i + 450)
        await comTokenRenovado(() => {
          const lote = writeBatch(db)
          parte.forEach((r) => lote.delete(r))
          return lote.commit()
        })
      }
      setDesfazendo(null)
    } catch (e) {
      setErro(mensagemErro(e))
    }
  }

  const tipos = useMemo(() => TIPOS, [])
  if (!lista.length) return null
  return (
    <section className="cartao" aria-label="Importações recentes">
      <h2 className="mb-1 font-semibold">Importações recentes</h2>
      <ul className="divide-y divide-borda">
        {lista.map((imp) => {
          const T = tipos[imp.tipo] || tipos.pdf_outro
          return (
            <li key={imp.id} className="flex items-center gap-3 py-2.5">
              <T.icone className="size-5 shrink-0 text-suave" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{imp.nomeArquivo}</p>
                <p className="text-xs text-suave">
                  {imp.totalItens} lançamento(s) · {imp.competencia && nomeMes(imp.competencia, { curto: true })} · <Dinheiro valor={imp.valorTotal} />
                </p>
              </div>
              <button className="btn-fantasma h-9 text-sm text-suave" onClick={() => setDesfazendo(imp)}>
                <Undo2 className="size-4" aria-hidden /> Desfazer
              </button>
            </li>
          )
        })}
      </ul>
      <Modal aberto={!!desfazendo} aoFechar={() => setDesfazendo(null)} titulo="Desfazer importação">
        <div className="space-y-4">
          <p className="text-sm">
            Excluir os {desfazendo?.totalItens} lançamento(s) importados de <strong>{desfazendo?.nomeArquivo}</strong>?
          </p>
          <Aviso tipo="erro">{erro}</Aviso>
          <div className="flex justify-end gap-2">
            <button className="btn" onClick={() => setDesfazendo(null)}>Cancelar</button>
            <button className="btn-perigo" onClick={() => desfazer(desfazendo)}>Excluir lançamentos</button>
          </div>
        </div>
      </Modal>
    </section>
  )
}
