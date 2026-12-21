import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, type Timestamp,
} from 'firebase/firestore';
import ExcelJS from 'exceljs';
import { db } from '@/firebase';
import {
  autorAtual, cadastrarSolipede, idDoRegistro, movimentarSolipede, normalizarRegistro, SEXOS,
  type Solipede,
} from '@/lib/cavalhada';
import {
  COMPRA_EQUINOS_2024, documentosDaCompra, EQUINOS_COMPRADOS_2024, type EquinoComprado,
} from '@/data/rss-compra-equinos-2024';

// Registro de correções e alterações patrimoniais (o "recap" anual).
// Mesmo modelo da planilha do inventário/CEGPA: uma linha por bem que entrou, saiu ou foi corrigido no ano.
// A base é o inventário (patrimonio_itens): é ele que diz como o ano terminou.

export const COL_RECAP = 'patrimonio_recap';
const DOC_CONFIG = ['patrimonio_config', 'recap'] as const;

export const TIPOS = ['INCLUSÃO', 'EXCLUSÃO', 'CORREÇÃO'] as const;
export type TipoRecap = (typeof TIPOS)[number];

// Sugestões; o campo aceita outro texto, como na planilha.
export const SUBTIPOS = [
  'AQUISIÇÃO', 'DOAÇÃO', 'TRANSFERÊNCIA INTERNA', 'TRANSFERÊNCIA EXTERNA', 'NASCIMENTO',
  'ÓBITO', 'INSERVÍVEL', 'EXTRAVIO', 'FURTO / ROUBO', 'ERRO DE CADASTRO', 'OUTROS',
];
export const ESTADOS = ['NOVO', 'BOM', 'REGULAR', 'RUIM', 'INSERVÍVEL'];
export const VALIDACOES_CEGPA = ['AGUARDANDO EVIDÊNCIAS', 'VALIDADO', 'NÃO VALIDADO'];

export interface LinhaRecap {
  id: string;
  ano: number;                    // exercício
  tombo: string;                  // vazio = ainda sem tombo (para incluir em carga)
  unidadeAdministrativa: string;
  especificacao: string;
  estadoConservacao: string;
  valor: string;                  // valor de aquisição / avaliação da comissão inventariante
  tipo: TipoRecap;
  subtipo: string;
  documentos: string;             // documentos produzidos / diligências realizadas
  observacoes: string;
  validacaoCegpa: string;
  parecerCegpa: string;
  origem?: { modulo: 'patrimonio' | 'armamento' | 'cavalhada' | 'entrada'; id: string; registro?: string };
  autor?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type DadosLinha = Omit<LinhaRecap, 'id' | 'autor' | 'createdAt' | 'updatedAt'>;

export const linhaVazia = (ano: number): DadosLinha => ({
  ano, tombo: '', unidadeAdministrativa: 'RPMONT', especificacao: '', estadoConservacao: '', valor: '',
  tipo: 'INCLUSÃO', subtipo: '', documentos: '', observacoes: '', validacaoCegpa: 'AGUARDANDO EVIDÊNCIAS',
  parecerCegpa: '',
});

const semZeros = (t: string) => String(t ?? '').trim().replace(/^0+/, '');
const maiusculo = (s: string) => (s ?? '').trim().toUpperCase();

/* ------------------------------------------------------------------ */
/* O que não entra no recap                                            */
/* ------------------------------------------------------------------ */

export const EXCLUIDOS_PADRAO = ['HT', 'MUNIÇÃO', 'CAPACETE', 'CARREGADOR', 'BASTÃO', 'SMART', 'SMARTPHONE'];

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const raiz = (s: string) => semAcento(s).trim().replace(/(AO|OES|ES|E|S)$/, ''); // "MUNIÇÕES" ~ "MUNIÇÃO"

/**
 * true quando o bem é de um tipo que não vai para o recap.
 * Olha a categoria e as palavras do nome, ignorando o que vem depois de "+" ou "(":
 * "CARABINA ... + (03 carregadores)" continua entrando; "RÁDIO HT MOTOROLA" fica fora.
 */
export function ficaForaDoRecap(bem: { categoria?: string; nome?: string }, excluidos: string[]) {
  const palavras = new Set(excluidos.map(raiz).filter(Boolean));
  const tokens = (s?: string) => (s ?? '').split(/[+(]/)[0].split(/[^\p{L}\p{N}]+/u).map(raiz).filter(Boolean);
  const cat = raiz(bem.categoria ?? '');
  return palavras.has(cat) || [...tokens(bem.categoria), ...tokens(bem.nome)].some((t) => palavras.has(t));
}

export async function carregarExcluidos(): Promise<string[]> {
  try {
    const snap = await getDoc(doc(db, ...DOC_CONFIG));
    const lista = snap.data()?.excluidos;
    return Array.isArray(lista) && lista.length ? lista.map(String) : EXCLUIDOS_PADRAO;
  } catch {
    return EXCLUIDOS_PADRAO;
  }
}

export const salvarExcluidos = (lista: string[]) =>
  setDoc(doc(db, ...DOC_CONFIG), { excluidos: lista.map(maiusculo).filter(Boolean), autor: autorAtual(), atualizadoEm: serverTimestamp() }, { merge: true });

/* ------------------------------------------------------------------ */
/* Linhas do recap                                                     */
/* ------------------------------------------------------------------ */

export async function listarRecap(): Promise<LinhaRecap[]> {
  const snap = await getDocs(collection(db, COL_RECAP));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as LinhaRecap)
    .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
}

const normalizar = (d: DadosLinha): DadosLinha => ({
  ...d,
  tombo: d.tombo.replace(/\s+/g, ''),
  unidadeAdministrativa: maiusculo(d.unidadeAdministrativa) || 'RPMONT',
  especificacao: maiusculo(d.especificacao),
  subtipo: maiusculo(d.subtipo),
  documentos: maiusculo(d.documentos),
  observacoes: maiusculo(d.observacoes),
  validacaoCegpa: maiusculo(d.validacaoCegpa),
  parecerCegpa: maiusculo(d.parecerCegpa),
  valor: d.valor.trim(),
});

/** Inclusão com tombo que já está no inventário é erro (o bem já está em carga). */
export async function conferirTombo(dados: DadosLinha, idAtual?: string) {
  if (dados.tipo !== 'INCLUSÃO' || !dados.tombo) return;
  const t = semZeros(dados.tombo);
  const [itens, linhas] = await Promise.all([getDocs(collection(db, 'patrimonio_itens')), listarRecap()]);
  if (itens.docs.some((d) => semZeros(d.data().numeroTombo) === t)) {
    throw new Error(`O tombo ${dados.tombo} já consta no inventário. Se é correção de dado, use o tipo CORREÇÃO.`);
  }
  const repetida = linhas.find((l) => l.id !== idAtual && l.tipo === 'INCLUSÃO' && semZeros(l.tombo) === t);
  if (repetida) throw new Error(`O tombo ${dados.tombo} já foi lançado como inclusão no recap de ${repetida.ano}.`);
}

export async function salvarLinha(dados: DadosLinha, idAtual?: string) {
  const d = normalizar(dados);
  if (!d.especificacao) throw new Error('Informe a especificação do bem.');
  if (!d.subtipo) throw new Error('Informe o subtipo.');
  await conferirTombo(d, idAtual);
  const autor = autorAtual();
  if (idAtual) {
    await updateDoc(doc(db, COL_RECAP, idAtual), { ...d, autor, updatedAt: serverTimestamp() });
  } else {
    await addDoc(collection(db, COL_RECAP), { ...d, autor, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  }
  if (d.origem?.modulo === 'cavalhada' && d.tipo === 'INCLUSÃO' && d.tombo) {
    await levarTomboParaCavalhada(d.origem.id, d.tombo);
  }
}

/** Quando o tombo do cavalo chega, a ficha dele passa para "Em carga (tombo)" com o número. */
async function levarTomboParaCavalhada(solipedeId: string, tombo: string) {
  const snap = await getDoc(doc(db, 'solipedes', solipedeId));
  if (!snap.exists()) return;
  const animal = { id: snap.id, ...snap.data() } as Solipede;
  const documentoCarga = `TOMBO Nº ${tombo}`;
  if (animal.situacaoCarga === 'CARGA_TOMBO' && animal.documentoCarga === documentoCarga) return;
  await movimentarSolipede(animal, {
    categoria: animal.categoria, local: animal.local, situacaoCarga: 'CARGA_TOMBO', documentoCarga,
    motivo: 'Inclusão em carga', documento: 'Recap patrimonial',
    dataMovimentacao: new Date().toLocaleDateString('sv-SE'),
  });
}

/* ------------------------------------------------------------------ */
/* Bens do inventário para excluir ou corrigir                         */
/* ------------------------------------------------------------------ */

export interface BemDoInventario {
  id: string;
  modulo: 'patrimonio' | 'armamento';
  tombo: string;
  nome: string;
  categoria: string;
  especificacao: string;
  unidade: string;
  estado: string;
  valor: string;
}

const moeda = (v: unknown) => (Number(v) ? Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '');

export async function listarBens(excluidos: string[]): Promise<BemDoInventario[]> {
  const [itens, belicos] = await Promise.all([
    getDocs(collection(db, 'patrimonio_itens')),
    getDocs(collection(db, 'materiais_belicos')).catch(() => null),
  ]);
  const bens: BemDoInventario[] = itens.docs.map((d) => {
    const i = d.data();
    return {
      id: d.id, modulo: 'patrimonio', tombo: String(i.numeroTombo ?? ''), nome: String(i.nome ?? ''),
      categoria: String(i.categoria ?? ''), especificacao: String(i.especificacaoInventario || i.descricao || i.nome || ''),
      unidade: String(i.unidade || 'RPMONT'), estado: String(i.estadoConservacao ?? ''), valor: moeda(i.valor),
    };
  });
  belicos?.docs.forEach((d) => {
    const m = d.data();
    const esp = [m.nome, m.fabricante, m.modelo, m.calibre, m.numeroSerie ? `Nº SÉRIE: ${m.numeroSerie}` : '']
      .filter(Boolean).join(' ');
    bens.push({
      id: d.id, modulo: 'armamento', tombo: String(m.numeroTombo ?? m.tombo ?? ''), nome: String(m.nome ?? ''),
      categoria: String(m.categoria ?? ''), especificacao: esp, unidade: 'RPMONT', estado: String(m.estadoConservacao ?? ''),
      valor: '',
    });
  });
  return bens.filter((b) => !ficaForaDoRecap(b, excluidos));
}

export const linhaDoBem = (bem: BemDoInventario, tipo: TipoRecap, ano: number): DadosLinha => ({
  ...linhaVazia(ano), tipo, tombo: bem.tombo, unidadeAdministrativa: bem.unidade, especificacao: bem.especificacao,
  estadoConservacao: bem.estado, valor: bem.valor, subtipo: tipo === 'CORREÇÃO' ? 'ERRO DE CADASTRO' : '',
  origem: { modulo: bem.modulo, id: bem.id },
});

/* ------------------------------------------------------------------ */
/* Cavalhada: animais para incluir em carga (pedido de tombo)          */
/* ------------------------------------------------------------------ */

const compra = (registro: string) => EQUINOS_COMPRADOS_2024.find((e) => e.registro === normalizarRegistro(registro));

export const especificacaoEquino = (a: Pick<Solipede, 'registro' | 'nome' | 'raca' | 'sexo' | 'pelagem' | 'anoNascimento'>) =>
  `EQUINO (SEMOVENTE) – ${a.registro} ${a.nome} – RAÇA ${a.raca} – ${maiusculo(SEXOS[a.sexo])} – PELAGEM ${a.pelagem} – NASC. ${a.anoNascimento}`;

export const linhaDoEquino = (a: Solipede, ano: number): DadosLinha => {
  const comprado = compra(a.registro);
  return {
    ...linhaVazia(ano),
    tipo: 'INCLUSÃO',
    especificacao: especificacaoEquino(a),
    subtipo: comprado ? 'AQUISIÇÃO' : '',
    documentos: comprado ? documentosDaCompra() : '',
    observacoes: comprado
      ? `PARA INCLUIR EM CARGA. ADQUIRIDO DA EMPRESA ${COMPRA_EQUINOS_2024.empresa}`
      : 'PARA INCLUIR EM CARGA',
    origem: { modulo: 'cavalhada', id: a.id, registro: a.registro },
  };
};

export const linhaDescargaEquino = (a: Solipede, ano: number): DadosLinha => ({
  ...linhaVazia(ano),
  tipo: 'EXCLUSÃO',
  tombo: (a.documentoCarga ?? '').replace(/\D/g, ''),
  especificacao: especificacaoEquino(a),
  subtipo: a.dataObito ? 'ÓBITO' : '',
  observacoes: a.dataObito ? `ÓBITO EM ${a.dataObito.split('-').reverse().join('/')}` : '',
  origem: { modulo: 'cavalhada', id: a.id, registro: a.registro },
});

/** Animais da RSS de compra que ainda não estão no cadastro da cavalhada. */
export const compradosForaDaCavalhada = (cavalhada: Solipede[]) => {
  const ids = new Set(cavalhada.map((s) => s.id));
  return EQUINOS_COMPRADOS_2024.filter((e) => !ids.has(idDoRegistro(e.registro)));
};

export const cadastrarComprado = (e: EquinoComprado) =>
  cadastrarSolipede({
    registro: e.registro, nome: e.nome, raca: e.raca, sexo: e.sexo, pelagem: e.pelagem,
    anoNascimento: e.anoNascimento, categoria: 'ADAPTACAO', local: 'RPMONT', situacaoCarga: 'PENDENTE',
    observacoes: `Incluído pela RSS de compra (contrato ${COMPRA_EQUINOS_2024.contrato})`,
  });

/* ------------------------------------------------------------------ */
/* Excel no modelo da planilha                                         */
/* ------------------------------------------------------------------ */

const CABECALHO = [
  'TOMBO', 'UNIDADE ADMINISTRATIVA', 'ESPECIFICAÇÃO', 'ESTADO DE CONSERVAÇÃO',
  'VALOR DE AQUISIÇÃO/AVALIAÇÃO DA COMISSÃO INVENTARIANTE', 'TIPO', 'SUBTIPO',
  'DOCUMENTOS PRODUZIDOS/ DILIGÊNCIAS REALIZADAS', 'OBSERVAÇÕES', 'VALIDAÇÃO CEGPA', 'PARECER CEGPA',
];
const LARGURAS = [12, 16, 60, 14, 20, 12, 22, 40, 40, 22, 30];

export async function exportarRecapExcel(linhas: LinhaRecap[], ano: number) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(`Recap ${ano}`);
  const cab = ws.addRow(CABECALHO);
  cab.height = 45;
  cab.eachCell((c) => {
    c.font = { bold: true, size: 9 };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCE6F1' } };
  });
  linhas.forEach((l) => {
    const r = ws.addRow([
      l.tombo, l.unidadeAdministrativa, l.especificacao, l.estadoConservacao, l.valor, l.tipo, l.subtipo,
      l.documentos, l.observacoes, l.validacaoCegpa, l.parecerCegpa,
    ]);
    r.font = { size: 9 };
    r.alignment = { vertical: 'middle', wrapText: true };
    [1, 2, 4, 5, 6, 7, 8, 9, 10, 11].forEach((c) => { r.getCell(c).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; });
    r.getCell(1).font = { size: 9, color: { argb: 'FFFF0000' } };
  });
  LARGURAS.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: CABECALHO.length } };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.eachRow((row) => row.eachCell({ includeEmpty: true }, (c) => {
    c.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
  }));
  const blob = new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `recap_patrimonial_rpmont_${ano}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

/* ------------------------------------------------------------------ */
/* Entradas antigas (aba Entrada) que ainda não estão no recap         */
/* ------------------------------------------------------------------ */

export interface EntradaAntiga {
  id: string;
  numeroTombo: string;
  unidadeAdministrativa?: string;
  descricao: string;
  estadoConservacao?: string;
  valor?: string;
  tipoEntrada?: string;
  documentos?: string;
  observacoes?: string;
  createdAt?: Timestamp;
}

const SUBTIPO_ENTRADA: Record<string, string> = { DOACAO: 'DOAÇÃO', TRANSFERENCIA_INTERNA: 'TRANSFERÊNCIA INTERNA' };

export async function entradasForaDoRecap(linhas: LinhaRecap[]): Promise<EntradaAntiga[]> {
  const ja = new Set(linhas.filter((l) => l.origem?.modulo === 'entrada').map((l) => l.origem!.id));
  const snap = await getDocs(collection(db, 'patrimonio_entradas')).catch(() => null);
  return (snap?.docs ?? []).map((d) => ({ id: d.id, ...d.data() }) as EntradaAntiga).filter((e) => !ja.has(e.id));
}

export async function trazerEntradas(entradas: EntradaAntiga[]) {
  const autor = autorAtual();
  for (const e of entradas) {
    const ano = e.createdAt?.toDate?.().getFullYear() ?? new Date().getFullYear();
    await addDoc(collection(db, COL_RECAP), {
      ...linhaVazia(ano),
      tombo: e.numeroTombo ?? '', unidadeAdministrativa: e.unidadeAdministrativa || 'RPMONT',
      especificacao: e.descricao ?? '', estadoConservacao: e.estadoConservacao ?? '', valor: e.valor ?? '',
      subtipo: SUBTIPO_ENTRADA[e.tipoEntrada ?? ''] ?? e.tipoEntrada ?? '', documentos: e.documentos ?? '',
      observacoes: e.observacoes ?? '', origem: { modulo: 'entrada', id: e.id },
      autor, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }
}

export const apagarLinha = (id: string) => deleteDoc(doc(db, COL_RECAP, id));
