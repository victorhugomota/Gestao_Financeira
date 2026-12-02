import { sendEmailVerification } from 'firebase/auth'
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'

/** Grava o cadastro básico (status pendente) e o salário em documento privado */
export async function gravarCadastro(usuario, { nome, telefone, salario }) {
  const lote = writeBatch(db)
  lote.set(doc(db, 'usuarios', usuario.uid), {
    nome: nome.trim(),
    email: usuario.email,
    telefone: telefone.trim(),
    foto: null,
    status: 'pendente',
    emailVerificado: usuario.emailVerified,
    criadoEm: serverTimestamp()
  })
  lote.set(
    doc(db, 'usuarios', usuario.uid, 'privado', 'financeiro'),
    { salarioLiquido: salario, metaReservaMensal: null, metaAnual: null, limites: {} },
    { merge: true }
  )
  await lote.commit()
}

/** Envia o e-mail de confirmação; o link traz o usuário de volta ao app */
export async function enviarVerificacao(usuario) {
  try {
    await sendEmailVerification(usuario, { url: `${window.location.origin}${import.meta.env.BASE_URL}verificar-email` })
  } catch (e) {
    // Domínio ainda não autorizado no Firebase: envia sem link de retorno
    if (e?.code === 'auth/unauthorized-continue-uri' || e?.code === 'auth/invalid-continue-uri') {
      await sendEmailVerification(usuario)
    } else {
      throw e
    }
  }
}

export function formatarTelefone(v) {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}
