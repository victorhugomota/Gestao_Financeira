const fmtBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const brl = (v) => fmtBRL.format(Number.isFinite(v) ? v : 0)

export const arred = (v) => Math.round((v + Number.EPSILON) * 100) / 100

export const pct = (v) => `${Math.round((Number.isFinite(v) ? v : 0) * 100)}%`

const pad = (n) => String(n).padStart(2, '0')

/** Data local no formato AAAA-MM-DD (sem conversão para UTC) */
export function dataISO(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const hojeISO = () => dataISO(new Date())

/** Competência = mês ao qual a conta pertence, formato AAAA-MM */
export const competenciaDe = (iso) => (iso || '').slice(0, 7)

export const competenciaAtual = () => competenciaDe(hojeISO())

export function somarMeses(comp, n) {
  const [a, m] = comp.split('-').map(Number)
  const d = new Date(a, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

/** Soma meses a uma data, mantendo o dia (limitado ao último dia do mês) */
export function somarMesesData(iso, n) {
  const [a, m, d] = iso.split('-').map(Number)
  const base = new Date(a, m - 1 + n, 1)
  const ultimo = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate()
  base.setDate(Math.min(d, ultimo))
  return dataISO(base)
}

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export function nomeMes(comp, { curto = false, ano = true } = {}) {
  const [a, m] = comp.split('-').map(Number)
  const nome = (curto ? MESES_CURTOS : MESES)[m - 1]
  return ano ? `${nome}${curto ? '/' : ' de '}${curto ? String(a).slice(2) : a}` : nome
}

export function formatarData(iso, { ano = true } = {}) {
  if (!iso) return ''
  const [a, m, d] = iso.split('-')
  return ano ? `${d}/${m}/${a}` : `${d}/${m}`
}

export function diaSemana(iso) {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long' })
}

export function iniciais(nome = '') {
  const p = nome.trim().split(/\s+/).filter(Boolean)
  if (!p.length) return '?'
  return ((p[0][0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase()
}

export function primeiroNome(nome = '') {
  return nome.trim().split(/\s+/)[0] || ''
}

/** Converte "1.234,56", "R$ 1.234,56" ou "-23,90" em número */
export function lerValorBR(txt) {
  if (typeof txt === 'number') return txt
  const s = String(txt || '').replace(/[R$\s]/g, '')
  const negativo = s.includes('-')
  const n = parseFloat(s.replace(/-/g, '').replace(/\./g, '').replace(',', '.'))
  if (!Number.isFinite(n)) return 0
  return negativo ? -n : n
}

export function mensagemErro(e) {
  const c = e?.code || ''
  const mapa = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/user-not-found': 'E-mail ou senha incorretos.',
    'auth/invalid-email': 'E-mail inválido.',
    'auth/email-already-in-use': 'Este e-mail já está cadastrado. Tente entrar ou recuperar a senha.',
    'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
    'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
    'auth/network-request-failed': 'Sem conexão com a internet.',
    'auth/requires-recent-login': 'Por segurança, saia e entre de novo antes de fazer isso.',
    'auth/user-disabled': 'Esta conta foi desativada.',
    'permission-denied':
      'O banco de dados recusou a gravação. Saia e entre de novo no app. Se continuar, peça ao administrador para conferir se seu cadastro está aprovado.',
    unavailable: 'Sem conexão com o servidor. Tente de novo.'
  }
  if (c.startsWith('auth/api-key-not-valid') || c === 'auth/invalid-api-key') {
    return 'A chave do Firebase (apiKey) configurada no site é inválida. Avise o administrador.'
  }
  return mapa[c] || 'Algo deu errado. Tente de novo.'
}

/** Só a primeira letra maiúscula ("dezembro de 2026" → "Dezembro de 2026") */
export const capitalizar = (s = '') => s.charAt(0).toUpperCase() + s.slice(1)

/** Porcentagem legível: uma casa decimal abaixo de 10% (0,3%), inteira acima (45%) */
export function pctFino(v) {
  const p = (Number.isFinite(v) ? v : 0) * 100
  return `${p.toLocaleString('pt-BR', { maximumFractionDigits: p > 0 && p < 10 ? 1 : 0 })}%`
}
