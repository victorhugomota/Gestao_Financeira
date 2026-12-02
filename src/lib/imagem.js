/**
 * Recorta a imagem em quadrado, reduz para `tamanho` px e devolve um data URL JPEG.
 * Uma foto de 256px fica com ~20–40 KB e cabe no documento do Firestore
 * (dispensa o Firebase Storage, que exige o plano Blaze).
 */
export async function comprimirImagem(arquivo, tamanho = 256, qualidade = 0.82) {
  if (!arquivo.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.')
  const url = URL.createObjectURL(arquivo)
  try {
    const img = await new Promise((ok, falha) => {
      const i = new Image()
      i.onload = () => ok(i)
      i.onerror = () => falha(new Error('Não foi possível abrir essa imagem.'))
      i.src = url
    })
    const lado = Math.min(img.naturalWidth, img.naturalHeight)
    const sx = (img.naturalWidth - lado) / 2
    const sy = (img.naturalHeight - lado) / 2
    const canvas = document.createElement('canvas')
    canvas.width = tamanho
    canvas.height = tamanho
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, tamanho, tamanho)
    ctx.drawImage(img, sx, sy, lado, lado, 0, 0, tamanho, tamanho)
    return canvas.toDataURL('image/jpeg', qualidade)
  } finally {
    URL.revokeObjectURL(url)
  }
}
