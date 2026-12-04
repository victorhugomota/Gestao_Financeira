/**
 * Leitura de PDFs no próprio navegador (nada é enviado para servidor).
 * Reconhece: boletos (linha digitável bancária ou de concessionária), faturas de
 * cartão de crédito (lista de lançamentos) e outras contas com vencimento e total.
 */
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { arred, dataISO, lerValorBR, competenciaDe } from './formato'
import { sugerirCategoria, CATEGORIA_POR_ID } from './categorias'

GlobalWorkerOptions.workerSrc = workerUrl

export class SenhaNecessaria extends Error {
  constructor(incorreta) {
    super(incorreta ? 'Senha do PDF incorreta.' : 'Este PDF está protegido por senha.')
    this.incorreta = incorreta
  }
}

/** Extrai as linhas de texto do PDF, agrupando os trechos pela altura na página */
export async function extrairLinhas(dados, senha) {
  let pdf
  try {
    pdf = await getDocument({ data: new Uint8Array(dados), password: senha || undefined }).promise
  } catch (e) {
    if (e?.name === 'PasswordException') throw new SenhaNecessaria(e.code === 2)
    throw new Error('Não foi possível abrir este PDF. Confira se o arquivo não está corrompido.')
  }
  const linhas = []
  for (let p = 1; p <= pdf.numPages; p++) {
    const pagina = await pdf.getPage(p)
    const conteudo = await pagina.getTextContent()
    const itens = conteudo.items
      .filter((i) => i.str && i.str.trim())
      .map((i) => ({ x: i.transform[4], y: i.transform[5], s: i.str, w: i.width || 0 }))
      .sort((a, b) => b.y - a.y || a.x - b.x)

    let grupo = []
    let yRef = null
    const fechar = () => {
      if (!grupo.length) return
      grupo.sort((a, b) => a.x - b.x)
      let texto = ''
      let fimAnterior = null
      for (const it of grupo) {
        if (fimAnterior !== null) {
          const vao = it.x - fimAnterior
          texto += vao > 12 ? '   ' : vao > 1 ? ' ' : ''
        }
        texto += it.s
        fimAnterior = it.x + it.w
      }
      linhas.push(texto.replace(/\s+$/, ''))
      grupo = []
    }
    for (const it of itens) {
      if (yRef === null || Math.abs(it.y - yRef) > 3) {
        fechar()
        yRef = it.y
      }
      grupo.push(it)
    }
    fechar()
  }
  await pdf.destroy()
  return linhas
}

export async function hashArquivo(dados) {
  const h = await crypto.subtle.digest('SHA-256', dados)
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// ---------- Datas ----------

const MESES_ABREV = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 }
const MESES_EXTENSO = {
  janeiro: 1, fevereiro: 2, 'março': 3, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7,
  agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12
}

function montarData(d, m, a) {
  if (a < 100) a += 2000
  const dt = new Date(a, m - 1, d)
  if (dt.getMonth() !== m - 1 || dt.getDate() !== d) return null
  return dataISO(dt)
}

/** Procura a primeira data completa em um texto (dd/mm/aaaa, dd de mês de aaaa, dd MMM aaaa) */
function acharData(txt) {
  let m = txt.match(/(\d{2})[/.-](\d{2})[/.-](\d{4}|\d{2})(?!\d)/)
  if (m) return montarData(+m[1], +m[2], +m[3])
  m = txt.match(/(\d{1,2})\s+de\s+([a-zç]+)\s+de\s+(\d{4})/i)
  if (m && MESES_EXTENSO[m[2].toLowerCase()]) return montarData(+m[1], MESES_EXTENSO[m[2].toLowerCase()], +m[3])
  m = txt.match(/(\d{1,2})\s*[/ ]\s*(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?\s*[/ ]\s*(\d{4})/i)
  if (m) return montarData(+m[1], MESES_ABREV[m[2].toLowerCase()], +m[3])
  return null
}

/** Data de vencimento: procura a palavra "vencimento" e a data na mesma linha ou nas próximas */
export function acharVencimento(linhas) {
  for (let i = 0; i < linhas.length; i++) {
    if (!/vencimento|vence em|pagar at[eé]/i.test(linhas[i])) continue
    const trecho = linhas[i].slice(linhas[i].search(/vencimento|vence em|pagar at[eé]/i))
    const d = acharData(trecho) || acharData(linhas[i + 1] || '') || acharData(linhas[i + 2] || '')
    if (d) return d
  }
  return null
}

// ---------- Boleto ----------

/** Fator de vencimento FEBRABAN: desde 22/02/2025 o fator 1000 corresponde a 22/02/2025 */
export function dataDoFator(fator) {
  if (!fator || fator < 1000) return null
  const base = new Date(2025, 1, 22)
  base.setDate(base.getDate() + (fator - 1000))
  return dataISO(base)
}

/** Lê a linha digitável e devolve { tipo, valor, vencimento, codigo } */
export function lerLinhaDigitavel(texto) {
  // Boleto bancário: 47 dígitos (5.5 5.6 5.6 1 14)
  const banc = texto.match(/(\d{5})[.\s]?(\d{5})\s+(\d{5})[.\s]?(\d{6})\s+(\d{5})[.\s]?(\d{6})\s+(\d)\s+(\d{14})/)
  if (banc) {
    const campo5 = banc[8]
    const fator = parseInt(campo5.slice(0, 4), 10)
    const valor = parseInt(campo5.slice(4), 10) / 100
    return { tipo: 'bancario', valor, vencimento: dataDoFator(fator), codigo: banc.slice(1).join('') }
  }
  // Concessionárias / tributos: 48 dígitos começando com 8 (4 blocos de 11 + DV)
  const arr = texto.match(/(8\d{10})[-\s]?(\d)\s+(\d{11})[-\s]?(\d)\s+(\d{11})[-\s]?(\d)\s+(\d{11})[-\s]?(\d)/)
  if (arr) {
    const barras = arr[1] + arr[3] + arr[5] + arr[7] // 44 dígitos sem os DVs
    const efetivo = ['6', '7'].includes(barras[2]) // valor em reais
    const valor = efetivo ? parseInt(barras.slice(4, 15), 10) / 100 : 0
    return { tipo: 'arrecadacao', valor, vencimento: null, codigo: arr.slice(1).join('') }
  }
  return null
}

function acharBeneficiario(linhas) {
  for (let i = 0; i < linhas.length; i++) {
    const m = linhas[i].match(/(?:benefici[aá]rio|cedente|favorecido)\s*(?:final)?\s*[:\-]?\s*(.*)/i)
    if (!m) continue
    let nome = m[1].trim() || (linhas[i + 1] || '').trim()
    nome = nome.split(/\s{3,}|cnpj|cpf|ag[eê]ncia|\d{2}\.\d{3}\.\d{3}/i)[0].trim()
    if (nome.length >= 3 && !/^\d+$/.test(nome)) return nome.slice(0, 60)
  }
  return null
}

function acharValorRotulado(linhas, rotulos) {
  for (let i = 0; i < linhas.length; i++) {
    if (!rotulos.test(linhas[i])) continue
    const trecho = linhas[i].slice(linhas[i].search(rotulos)) + '   ' + (linhas[i + 1] || '')
    const m = trecho.match(/(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/)
    if (m) return lerValorBR(m[1])
  }
  return null
}

// ---------- Fatura de cartão ----------

const RE_DATA_ITEM = String.raw`(\d{2}\/\d{2}(?:\/\d{2,4})?|\d{2}\s(?:JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ))`
const RE_VALOR = String.raw`(-\s?)?(?:R\$\s?)?(-?\d{1,3}(?:\.\d{3})*,\d{2})(-)?`
const RE_LANCAMENTO = new RegExp(`${RE_DATA_ITEM}\\s+(.+?)\\s+${RE_VALOR}(?=\\s|$)`, 'gi')
// Linha com um só lançamento: descrição gulosa, o valor é o último da linha (ignora valor em dólar no meio).
// Linha com vários lançamentos (faturas em 2 colunas): usa a versão acima, de descrição curta.
const RE_LANCAMENTO_UNICO = new RegExp(`${RE_DATA_ITEM}\\s+(.+)\\s+${RE_VALOR}\\s*$`, 'i')
const RE_DATA_SOLTA = new RegExp(`(?:^|\\s)${RE_DATA_ITEM}\\s`, 'gi')

const IGNORAR = /pagamento\s+(?:recebido|efetuado|de fatura|obrigado|em)|pagto|\btotal\b|\bsaldo\b|\blimite\b|vencimento|fatura anterior|cr[eé]dito rotativo dispon|melhor dia/i

function dataDoItem(txt, vencimento) {
  const venc = vencimento ? new Date(vencimento + 'T12:00:00') : new Date()
  let d, m, a
  let x = txt.match(/^(\d{2})\/(\d{2})(?:\/(\d{2,4}))?$/)
  if (x) {
    d = +x[1]
    m = +x[2]
    a = x[3] ? +x[3] : null
  } else {
    x = txt.match(/^(\d{2})\s([a-z]{3})$/i)
    if (!x) return null
    d = +x[1]
    m = MESES_ABREV[x[2].toLowerCase()]
  }
  if (!m || m > 12) return null
  if (a === null || a === undefined) {
    // Compra sem ano: usa o ano do vencimento, ou o anterior se o mês for "depois" do vencimento
    a = venc.getFullYear()
    if (m > venc.getMonth() + 1) a -= 1
  }
  return montarData(d, m, a)
}

function lerParcela(desc) {
  const m = desc.match(/(?:parc(?:ela)?\.?\s*)?\b(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})\b/i)
  if (!m) return null
  const atual = +m[1]
  const total = +m[2]
  if (total < 2 || total > 48 || atual < 1 || atual > total) return null
  return { atual, total }
}

export function lerLancamentos(linhas, vencimento) {
  const itens = []
  for (const linha of linhas) {
    const datas = (linha.match(RE_DATA_SOLTA) || []).length
    const unico = datas <= 1 ? linha.trim().match(RE_LANCAMENTO_UNICO) : null
    const achados = unico ? [unico] : [...linha.matchAll(RE_LANCAMENTO)]
    for (const m of achados) {
      const [, dataTxt, descBruta, menosAntes, valorTxt, menosDepois] = m
      const descricao = descBruta.replace(/\s{2,}/g, ' ').replace(/\s*(?:R\$|[-–])\s*$/, '').trim()
      if (descricao.length < 2 || /^[\d\s.,/-]+$/.test(descricao) || IGNORAR.test(descricao)) continue
      const data = dataDoItem(dataTxt.trim(), vencimento)
      if (!data) continue
      let valor = lerValorBR(valorTxt)
      if (menosAntes || menosDepois || valor < 0 || /estorno|cr[eé]dito|devolu/i.test(descricao)) valor = -Math.abs(valor)
      itens.push({ data, descricao: descricao.slice(0, 80), valor: arred(valor), parcela: lerParcela(descricao) })
    }
  }
  return itens
}

// ---------- Análise ----------

/** Categoria do boleto: pela descrição; se não der, procura sinais de conta da casa ou moradia no texto */
function categoriaBoleto(descricao, texto) {
  const c = sugerirCategoria(descricao)
  if (c !== 'outros') return c
  const inicio = texto.slice(0, 1500)
  if (CATEGORIA_POR_ID.contas.chaves.test(inicio)) return 'contas'
  if (CATEGORIA_POR_ID.moradia.chaves.test(inicio)) return 'moradia'
  return 'outros'
}

/**
 * Analisa o PDF e devolve:
 * { tipo: 'pdf_cartao' | 'pdf_boleto' | 'pdf_outro', vencimento, competencia, itens, totalInformado, emissor, semTexto }
 */
export function analisar(linhas, nomeArquivo = '') {
  const texto = linhas.join('\n')
  const nomeBase = nomeArquivo.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim()

  if (texto.replace(/\s/g, '').length < 20) {
    return { tipo: 'pdf_outro', semTexto: true, itens: [], vencimento: null, competencia: null }
  }

  let vencimento = acharVencimento(linhas)
  const lancamentos = lerLancamentos(linhas, vencimento)
  const pareceFatura = /fatura|cart[aã]o de cr[eé]dito|limite (?:total|dispon)/i.test(texto)

  // Fatura de cartão: vários lançamentos com data, descrição e valor
  if (lancamentos.length >= 3 || (pareceFatura && lancamentos.length >= 1)) {
    const totalInformado = acharValorRotulado(linhas, /total (?:desta fatura|da fatura|a pagar)|valor (?:total )?da fatura|total da sua fatura/i)
    const emissor = (texto.match(/\b(nubank|ita[uú]|bradesco|santander|caixa|banco do brasil|inter|c6|xp|sicoob|sicredi|porto|btg|mercado pago|picpay|next|neon|original|pan)(?![a-zà-ú])/i) || [])[1]
    return {
      tipo: 'pdf_cartao',
      vencimento,
      competencia: vencimento ? competenciaDe(vencimento) : null,
      totalInformado,
      emissor: emissor ? emissor.replace(/^\w/, (c) => c.toUpperCase()) : null,
      itens: lancamentos.map((l) => ({
        ...l,
        categoria: sugerirCategoria(l.descricao),
        selecionado: l.valor > 0
      }))
    }
  }

  // Boleto / conta de consumo
  const linhaDig = lerLinhaDigitavel(texto.replace(/\n/g, ' '))
  const valorRotulado = acharValorRotulado(
    linhas,
    /valor (?:do documento|cobrado|a pagar|total)|total a pagar|\(=\)\s*valor|valor\s*r\$/i
  )
  if (!vencimento && linhaDig?.vencimento) vencimento = linhaDig.vencimento
  const valor = valorRotulado || linhaDig?.valor || 0
  const beneficiario = acharBeneficiario(linhas)
  // Sem beneficiário: a primeira linha do documento costuma ser o nome da empresa (ex.: ENEL)
  const primeiraLinha = (linhas.find((l) => l.trim()) || '').trim()
  const nomeEmpresa = /[a-zà-ú]{3}/i.test(primeiraLinha) && primeiraLinha.length <= 60 && !/\d{5}/.test(primeiraLinha) ? primeiraLinha : null
  const descricao = beneficiario || nomeEmpresa || nomeBase || 'Conta'
  const tipo = linhaDig || /benefici[aá]rio|cedente|linha digit[aá]vel|ficha de compensa/i.test(texto) ? 'pdf_boleto' : 'pdf_outro'

  return {
    tipo,
    vencimento,
    competencia: vencimento ? competenciaDe(vencimento) : null,
    codigoBarras: linhaDig?.codigo || null,
    itens:
      valor || vencimento
        ? [{ data: vencimento, descricao, valor: arred(valor), parcela: null, categoria: categoriaBoleto(descricao, texto), selecionado: true }]
        : []
  }
}
