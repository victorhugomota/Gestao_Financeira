import { useEffect, useState } from 'react'
import {
  collection, doc, query, where, onSnapshot, writeBatch, updateDoc, deleteDoc,
  getDocs, serverTimestamp, setDoc
} from 'firebase/firestore'
import { db } from '../firebase'
import { arred, competenciaDe, somarMesesData } from './formato'
import { comTokenRenovado } from './permissao'

const colContas = (uid) => collection(db, 'usuarios', uid, 'contas')

const ordenar = (lista) =>
  lista.sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.criadoMs || 0) - (a.criadoMs || 0))

function mapear(s) {
  return s.docs.map((d) => {
    const x = d.data()
    return { id: d.id, ...x, criadoMs: x.criadoEm?.toMillis?.() || Date.now() }
  })
}

/** Contas de um mês (competência AAAA-MM), em tempo real */
export function useContasDoMes(uid, comp) {
  const [estado, setEstado] = useState({ contas: [], carregando: true, erro: null })
  useEffect(() => {
    if (!uid || !comp) return
    setEstado((e) => ({ ...e, carregando: true }))
    return onSnapshot(
      query(colContas(uid), where('competencia', '==', comp)),
      (s) => setEstado({ contas: ordenar(mapear(s)), carregando: false, erro: null }),
      (erro) => setEstado({ contas: [], carregando: false, erro })
    )
  }, [uid, comp])
  return estado
}

/** Contas entre duas competências (inclusive), em tempo real */
export function useContasIntervalo(uid, inicio, fim) {
  const [estado, setEstado] = useState({ contas: [], carregando: true, erro: null })
  useEffect(() => {
    if (!uid) return
    return onSnapshot(
      query(colContas(uid), where('competencia', '>=', inicio), where('competencia', '<=', fim)),
      (s) => setEstado({ contas: mapear(s), carregando: false, erro: null }),
      (erro) => setEstado({ contas: [], carregando: false, erro })
    )
  }, [uid, inicio, fim])
  return estado
}

/**
 * Cria uma conta manual. A competência sai da data informada:
 * uma compra com data em outro mês entra nas contas daquele mês.
 * repeticao: 'unica' | 'parcelada' (valor = total dividido em N) | 'fixa' (repete por N meses)
 */
export function criarConta(uid, dados) {
  return comTokenRenovado(() => gravarConta(uid, dados))
}

async function gravarConta(uid, { descricao, valor, data, categoria, pago, repeticao = 'unica', vezes = 1 }) {
  const lote = writeBatch(db)
  const grupoId = repeticao === 'unica' ? null : doc(colContas(uid)).id
  const n = repeticao === 'unica' ? 1 : Math.max(2, Math.min(60, Number(vezes) || 2))

  let valorParcela = valor
  let ultimaParcela = valor
  if (repeticao === 'parcelada') {
    valorParcela = arred(Math.floor((valor / n) * 100) / 100)
    ultimaParcela = arred(valor - valorParcela * (n - 1))
  }

  for (let i = 0; i < n; i++) {
    const dataI = i === 0 ? data : somarMesesData(data, i)
    const ref = doc(colContas(uid))
    lote.set(ref, {
      descricao: descricao.trim(),
      valor: repeticao === 'parcelada' && i === n - 1 ? ultimaParcela : valorParcela,
      data: dataI,
      competencia: competenciaDe(dataI),
      categoria,
      origem: 'manual',
      pago: i === 0 ? !!pago : false,
      recorrente: repeticao === 'fixa',
      parcela: repeticao === 'parcelada' ? { atual: i + 1, total: n } : null,
      grupoId,
      criadoEm: serverTimestamp()
    })
  }
  await lote.commit()
}

export function atualizarConta(uid, id, dados) {
  const extra = dados.data ? { competencia: competenciaDe(dados.data) } : {}
  return comTokenRenovado(() => updateDoc(doc(db, 'usuarios', uid, 'contas', id), { ...dados, ...extra }))
}

/** Exclui a conta; com `proximas`, exclui também as seguintes do mesmo grupo (parcelas/fixas) */
export function excluirConta(uid, conta, opcoes) {
  return comTokenRenovado(() => apagarConta(uid, conta, opcoes))
}

async function apagarConta(uid, conta, { proximas = false } = {}) {
  if (!proximas || !conta.grupoId) {
    await deleteDoc(doc(db, 'usuarios', uid, 'contas', conta.id))
    return
  }
  const s = await getDocs(query(colContas(uid), where('grupoId', '==', conta.grupoId)))
  const lote = writeBatch(db)
  s.docs.forEach((d) => {
    if ((d.data().data || '') >= conta.data) lote.delete(d.ref)
  })
  await lote.commit()
}

export function salvarFinanceiro(uid, dados) {
  return setDoc(doc(db, 'usuarios', uid, 'privado', 'financeiro'), dados, { merge: true })
}

export function salvarPerfil(uid, dados) {
  return updateDoc(doc(db, 'usuarios', uid), dados)
}

export const somar = (lista) => arred(lista.reduce((t, c) => t + (Number(c.valor) || 0), 0))

/** Substitui um campo inteiro do documento financeiro (setDoc com merge mesclaria mapas) */
export function substituirFinanceiro(uid, campo, valor) {
  return updateDoc(doc(db, 'usuarios', uid, 'privado', 'financeiro'), { [campo]: valor })
}

/** Marca (ou desmarca) várias contas como pagas de uma vez */
export async function marcarPagas(uid, contas, pago) {
  const alvo = contas.filter((c) => !!c.pago !== pago)
  for (let i = 0; i < alvo.length; i += 450) {
    const parte = alvo.slice(i, i + 450)
    await comTokenRenovado(() => {
      const lote = writeBatch(db)
      parte.forEach((c) => lote.update(doc(db, 'usuarios', uid, 'contas', c.id), { pago }))
      return lote.commit()
    })
  }
  return alvo.length
}
