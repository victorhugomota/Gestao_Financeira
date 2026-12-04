/**
 * Lembra a última tela e o mês escolhido, para o app voltar a eles ao ser atualizado ou reaberto
 * (ex.: app instalado no celular que o sistema fechou, ou depois de entrar de novo).
 * Vale por 12 horas; depois disso o app abre normalmente no Painel e no mês atual.
 */
const VALIDADE_MS = 12 * 60 * 60 * 1000

function ler(chave) {
  try {
    const bruto = localStorage.getItem(chave)
    if (!bruto) return null
    const { valor, em } = JSON.parse(bruto)
    return Date.now() - em < VALIDADE_MS ? valor : null
  } catch {
    return null
  }
}

function gravar(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify({ valor, em: Date.now() }))
  } catch {
    /* navegação privada: ignora */
  }
}

export const lerUltimaTela = () => ler('ultimaTela')
export const salvarUltimaTela = (caminho) => gravar('ultimaTela', caminho)
export const lerUltimoMes = () => {
  const m = ler('ultimoMes')
  return /^\d{4}-\d{2}$/.test(m || '') ? m : null
}
export const salvarUltimoMes = (mes) => gravar('ultimoMes', mes)
