/**
 * Entradas (renda) por mês: o salário daquele mês + entradas extras.
 *
 * Cada mês fica em um documento usuarios/{uid}/privado/mes-AAAA-MM:
 *   { salario: number | null, extras: [{ id, descricao, valor, data }], atualizadoEm }
 * Fica em "privado" porque é dado financeiro: só o próprio usuário lê (nem o ADM).
 */
import { useEffect, useState } from 'react'
import { collection, doc, documentId, getDoc, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { db } from '../firebase'
import { arred, competenciaDe } from './formato'

const idMes = (comp) => `mes-${comp}`
const refMes = (uid, comp) => doc(db, 'usuarios', uid, 'privado', idMes(comp))

const normalizar = (dados) => ({
  salario: typeof dados?.salario === 'number' ? dados.salario : null,
  extras: Array.isArray(dados?.extras) ? dados.extras : []
})

/** Entradas de um mês, em tempo real */
export function useEntradasDoMes(uid, comp) {
  const [estado, setEstado] = useState({ mes: normalizar(null), carregando: true })
  useEffect(() => {
    if (!uid || !comp) return
    setEstado((e) => ({ ...e, carregando: true }))
    return onSnapshot(
      refMes(uid, comp),
      (s) => setEstado({ mes: normalizar(s.data()), carregando: false }),
      () => setEstado({ mes: normalizar(null), carregando: false })
    )
  }, [uid, comp])
  return estado
}

/** Entradas de vários meses (inclusive), em tempo real: { 'AAAA-MM': { salario, extras } } */
export function useEntradasIntervalo(uid, inicio, fim) {
  const [estado, setEstado] = useState({ porMes: {}, carregando: true })
  useEffect(() => {
    if (!uid) return
    const col = collection(db, 'usuarios', uid, 'privado')
    return onSnapshot(
      query(col, where(documentId(), '>=', idMes(inicio)), where(documentId(), '<=', idMes(fim))),
      (s) => {
        const porMes = {}
        s.docs.forEach((d) => (porMes[d.id.slice(4)] = normalizar(d.data())))
        setEstado({ porMes, carregando: false })
      },
      () => setEstado({ porMes: {}, carregando: false })
    )
  }, [uid, inicio, fim])
  return estado
}

export const totalExtras = (mes) => arred((mes?.extras || []).reduce((t, e) => t + (Number(e.valor) || 0), 0))

/** Renda do mês = salário informado (ou o padrão, se ainda não informado) + extras */
export const rendaDoMes = (mes, salarioPadrao = 0) => arred((mes?.salario ?? salarioPadrao) + totalExtras(mes))

/** Grava o salário de um mês. O salário do mês atual vira o "salário de referência" sugerido nos próximos meses. */
export async function salvarSalario(uid, comp, valor, { atualizarReferencia = false } = {}) {
  await setDoc(refMes(uid, comp), { salario: valor, atualizadoEm: serverTimestamp() }, { merge: true })
  if (atualizarReferencia) {
    await setDoc(doc(db, 'usuarios', uid, 'privado', 'financeiro'), { salarioLiquido: valor }, { merge: true })
  }
}

export function removerSalario(uid, comp) {
  return setDoc(refMes(uid, comp), { salario: null, atualizadoEm: serverTimestamp() }, { merge: true })
}

async function lerExtras(uid, comp) {
  const s = await getDoc(refMes(uid, comp))
  return normalizar(s.data()).extras
}

/**
 * Cria ou atualiza uma entrada extra. O mês sai da data (como nas contas):
 * se a data mudar de mês, a entrada sai do mês antigo e vai para o novo.
 */
export async function salvarExtra(uid, { id, descricao, valor, data }, compAntiga = null) {
  const comp = competenciaDe(data)
  const extra = { id: id || doc(collection(db, 'x')).id, descricao: descricao.trim(), valor, data }
  if (compAntiga && compAntiga !== comp) {
    const antigos = await lerExtras(uid, compAntiga)
    await setDoc(refMes(uid, compAntiga), { extras: antigos.filter((e) => e.id !== extra.id), atualizadoEm: serverTimestamp() }, { merge: true })
  }
  const atuais = await lerExtras(uid, comp)
  const lista = atuais.some((e) => e.id === extra.id)
    ? atuais.map((e) => (e.id === extra.id ? extra : e))
    : [...atuais, extra]
  lista.sort((a, b) => (a.data || '').localeCompare(b.data || ''))
  await setDoc(refMes(uid, comp), { extras: lista, atualizadoEm: serverTimestamp() }, { merge: true })
}

export async function excluirExtra(uid, comp, id) {
  const atuais = await lerExtras(uid, comp)
  await setDoc(refMes(uid, comp), { extras: atuais.filter((e) => e.id !== id), atualizadoEm: serverTimestamp() }, { merge: true })
}
