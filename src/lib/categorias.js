import {
  House, ShoppingCart, UtensilsCrossed, Car, HeartPulse, GraduationCap,
  Ticket, ShoppingBag, Tv, Zap, Landmark, Ellipsis, CreditCard
} from 'lucide-react'

// cor: usada no ícone e nas barras de porcentagem
export const CATEGORIAS = [
  { id: 'moradia', nome: 'Moradia', icone: House, cor: '#0f766e',
    chaves: /aluguel|condom[ií]nio|iptu|imobili/i },
  { id: 'mercado', nome: 'Mercado', icone: ShoppingCart, cor: '#16a34a',
    chaves: /mercado(?!\s?livre|pago)|supermerc|atacad|assa[ií]|carrefour|hortifruti|p[aã]o de a[cç][uú]car|sacol[aã]o|a[cç]ougue/i },
  { id: 'alimentacao', nome: 'Alimentação fora', icone: UtensilsCrossed, cor: '#ea580c',
    chaves: /ifood|restaurante|lanchonete|padaria|burger|pizza|mcdonald|cafe|caf[eé]|rappi|bar\b|churrasc|sushi|food/i },
  { id: 'transporte', nome: 'Transporte', icone: Car, cor: '#2563eb',
    chaves: /uber|\b99\b|99app|posto|combust|shell|ipiranga|petrobras|br mania|estacion|ped[aá]gio|sem parar|conectcar|metr[oô]|[oô]nibus|bilhete|veloe/i },
  { id: 'saude', nome: 'Saúde', icone: HeartPulse, cor: '#dc2626',
    chaves: /farm[aá]cia|drogaria|droga\s?raia|drogasil|pague menos|panvel|hospital|cl[ií]nica|laborat|unimed|amil|hapvida|odonto|m[eé]dic/i },
  { id: 'educacao', nome: 'Educação', icone: GraduationCap, cor: '#7c3aed',
    chaves: /escola|faculdade|universidade|curso|udemy|alura|livraria|col[eé]gio|mensalidade escolar/i },
  { id: 'lazer', nome: 'Lazer', icone: Ticket, cor: '#db2777',
    chaves: /cinema|ingresso|show|steam|playstation|xbox|nintendo|viagem|hotel|airbnb|booking|decolar|latam|gol linhas|azul linhas|parque/i },
  { id: 'compras', nome: 'Compras', icone: ShoppingBag, cor: '#9333ea',
    chaves: /amazon(?!\s?prime)|mercado\s?livre|mercadolivre|shopee|magazine|magalu|americanas|shein|aliexpress|renner|riachuelo|c&a|centauro|netshoes|casas bahia|kabum/i },
  { id: 'assinaturas', nome: 'Assinaturas', icone: Tv, cor: '#0891b2',
    chaves: /netflix|spotify|disney|prime video|amazon prime|hbo|\bmax\b|youtube|apple\.com|google|icloud|deezer|globoplay|paramount|crunchyroll|chatgpt|openai|claude/i },
  { id: 'contas', nome: 'Contas da casa', icone: Zap, cor: '#ca8a04',
    chaves: /energia|enel|cemig|copel|\blight\b|celesc|coelba|cpfl|equatorial|neoenergia|sabesp|saneamento|[aá]gua|\bg[aá]s\b|comg[aá]s|internet|claro|vivo|\btim\b|\boi\b|\bnet\b|telefon/i },
  { id: 'impostos', nome: 'Impostos e taxas', icone: Landmark, cor: '#475569',
    chaves: /\biof\b|imposto|ipva|\btaxa|anuidade|juros|encargo|multa|tarifa/i },
  // Fatura de cartão lançada como conta única: os itens dentro dela têm as próprias categorias
  { id: 'cartao', nome: 'Cartão de crédito', icone: CreditCard, cor: '#4f46e5', chaves: null },
  { id: 'outros', nome: 'Outros', icone: Ellipsis, cor: '#64748b', chaves: null }
]

export const CATEGORIA_POR_ID = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c]))

export const categoria = (id) => CATEGORIA_POR_ID[id] || CATEGORIA_POR_ID.outros

/** Sugere uma categoria pela descrição (ex.: "UBER *TRIP" → transporte) */
export function sugerirCategoria(descricao = '') {
  for (const c of CATEGORIAS) {
    if (c.chaves && c.chaves.test(descricao)) return c.id
  }
  return 'outros'
}
