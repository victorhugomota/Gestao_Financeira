// Gera PDFs FICTÍCIOS para testar a importação (fatura, boleto e conta de consumo).
// Uso: node scripts/gerar-pdfs-teste.mjs  → arquivos em scripts/amostras-pdf/
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const pasta = fileURLToPath(new URL('./amostras-pdf/', import.meta.url))
await mkdir(pasta, { recursive: true })

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')

/** linhas: [x, y, texto] em pontos (página A4 595x842) */
function pdf(linhas) {
  const conteudo = linhas.map(([x, y, t]) => `BT /F1 10 Tf ${x} ${y} Td (${esc(t)}) Tj ET`).join('\n')
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(conteudo, 'latin1')} >>\nstream\n${conteudo}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  ]
  let out = '%PDF-1.4\n'
  const offs = []
  objs.forEach((o, i) => {
    offs.push(Buffer.byteLength(out, 'latin1'))
    out += `${i + 1} 0 obj\n${o}\nendobj\n`
  })
  const xref = Buffer.byteLength(out, 'latin1')
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`
  offs.forEach((o) => (out += `${String(o).padStart(10, '0')} 00000 n \n`))
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

// 1) Fatura estilo "uma coluna", datas "dd MMM"
await writeFile(pasta + 'fatura-uma-coluna.pdf', pdf([
  [50, 800, 'Nubank'],
  [50, 780, 'Fatura do cartão de crédito'],
  [50, 760, 'Data de vencimento: 10 JAN 2027'],
  [50, 740, 'Total a pagar R$ 776,47'],
  [50, 700, '12 NOV'], [110, 700, 'UBER *TRIP'], [480, 700, 'R$ 23,90'],
  [50, 685, '14 NOV'], [110, 685, 'IFOOD *RESTAURANTE'], [480, 685, '45,00'],
  [50, 670, '20 NOV'], [110, 670, 'NETFLIX.COM'], [480, 670, '55,90'],
  [50, 655, '25 NOV'], [110, 655, 'MAGAZINE LUIZA PARC 03/10'], [480, 655, '250,00'],
  [50, 640, '02 DEZ'], [110, 640, 'DROGASIL'], [480, 640, '89,20'],
  [50, 625, '05 DEZ'], [110, 625, 'Pagamento recebido'], [480, 625, '-500,00'],
  [50, 610, '07 DEZ'], [110, 610, 'SUPERMERCADO ASSAI'], [480, 610, '312,47']
]))

// 2) Fatura estilo "duas colunas", datas dd/mm, com valor em dólar no meio
await writeFile(pasta + 'fatura-duas-colunas.pdf', pdf([
  [50, 800, 'Itaú Cartões - Fatura'],
  [50, 780, 'Vencimento 15/12/2026'],
  [50, 765, 'Total desta fatura R$ 612,30'],
  [50, 700, '10/11 POSTO SHELL'], [230, 700, '150,00'], [310, 700, '18/11 AMAZON MKTPLACE'], [520, 700, '99,90'],
  [50, 685, '21/11 PADARIA BELA VISTA'], [230, 685, '32,40'], [310, 685, '28/11 SPOTIFY'], [520, 685, '21,90'],
  [50, 670, '30/11 STEAM GAMES USD 20,00'], [230, 670, '108,10'],
  [50, 655, '01/12 ESCOLA DE IDIOMAS 02/06'], [230, 655, '200,00']
]))

// 3) Boleto bancário com linha digitável (fator de vencimento para 20/12/2026, valor 850,00)
const fator = 1000 + Math.round((Date.UTC(2026, 11, 20) - Date.UTC(2025, 1, 22)) / 86400000)
await writeFile(pasta + 'boleto-condominio.pdf', pdf([
  [50, 800, 'Banco Exemplo S.A.'],
  [50, 780, `34191.79001 01043.510047 91020.150008 1 ${fator}0000085000`],
  [50, 750, 'Beneficiário: CONDOMINIO RESIDENCIAL AURORA   CNPJ 12.345.678/0001-90'],
  [50, 730, 'Vencimento'], [300, 730, '20/12/2026'],
  [50, 715, 'Valor do documento'], [300, 715, '850,00'],
  [50, 690, 'Após o vencimento cobrar juros de 1% ao mês']
]))

// 4) Conta de energia (arrecadação, 48 dígitos, valor 210,35)
await writeFile(pasta + 'conta-luz.pdf', pdf([
  [50, 800, 'ENEL DISTRIBUIÇÃO SÃO PAULO'],
  [50, 780, 'Conta de energia elétrica'],
  [50, 760, 'Vencimento: 18/12/2026'],
  [50, 745, 'Total a pagar R$ 210,35'],
  [50, 720, '83600000002-1 10350048100-5 00000000000-0 12345678901-2']
]))

console.log('PDFs de teste gerados em', pasta)
