import {
  addDoc, collection, doc, getDocs, serverTimestamp, updateDoc, Timestamp,
} from 'firebase/firestore';
import { db } from '@/firebase';
import { registrarEvento } from '@/lib/auditoria';
import { autorAtual, type Solipede } from '@/lib/cavalhada';

/* ------------------------------------------------------------------ */
/* Ferradoria: ferrageamento, casqueamento e revisão dos cascos        */
/* ------------------------------------------------------------------ */

export const COL_FERRADORIA = 'dmv_ferradoria';

/** Depois de quantos dias do último serviço o animal deve ser revisto. */
export const PRAZO_REVISAO_DIAS = 40;
/** A partir de quantos dias antes do prazo o animal aparece em alerta. */
export const AVISO_DIAS = 7;

export const SERVICOS = {
  FERRAGEAMENTO: 'Ferrageamento',
  CASQUEAMENTO: 'Casqueamento',
  REVISAO: 'Revisão',
} as const;
export type Servico = keyof typeof SERVICOS;

export const MEMBROS = {
  ANTERIORES: 'Anteriores',
  POSTERIORES: 'Posteriores',
  COMPLETO: 'Completo',
} as const;
export type Membros = keyof typeof MEMBROS;

/** Ferraduras usadas num par de membros. A numeração pode ser diferente entre anteriores e posteriores. */
export interface FerradurasPar {
  quantidade: number;
  numeracao: string;
}

export interface RegistroFerradoria {
  id: string;
  animalId: string;
  registro: string;   // cópia do registro do animal na data do serviço (ex.: "EG 065")
  nome: string;       // cópia do nome do animal na data do serviço
  servico: Servico;
  membros: Membros;
  data: string;       // YYYY-MM-DD
  ferradurasAnteriores?: FerradurasPar;
  ferradurasPosteriores?: FerradurasPar;
  ferrador?: string;
  observacoes?: string;
  criadoPor?: string;
  criadoEm?: Timestamp;
  excluido?: boolean;
}

export type DadosFerradoria = Omit<RegistroFerradoria, 'id' | 'criadoPor' | 'criadoEm' | 'excluido'>;

/** Serviços em que se registra a quantidade e a numeração das ferraduras. */
export const usaFerraduras = (s: Servico) => s !== 'REVISAO';
export const incluiAnteriores = (m: Membros) => m !== 'POSTERIORES';
export const incluiPosteriores = (m: Membros) => m !== 'ANTERIORES';

/* ------------------------------------------------------------------ */
/* Prazo de revisão                                                    */
/* ------------------------------------------------------------------ */

const inicioDoDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const paraISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const somarDias = (iso: string, dias: number) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + dias);
  return paraISO(d);
};

/** Data de hoje no fuso do aparelho (toISOString usaria UTC e viraria o dia às 21h em Fortaleza). */
export const hojeISO = () => paraISO(new Date());

export const proximaRevisao = (dataServico: string) => somarDias(dataServico, PRAZO_REVISAO_DIAS);

export type NivelPrazo = 'VENCIDO' | 'PROXIMO' | 'EM_DIA' | 'SEM_REGISTRO';

export interface SituacaoPrazo {
  nivel: NivelPrazo;
  /** Dias até a próxima revisão (negativo = atrasado). null quando não há registro. */
  diasRestantes: number | null;
  texto: string;
}

export const situacaoPrazo = (ultimo?: RegistroFerradoria, hoje = new Date()): SituacaoPrazo => {
  if (!ultimo) return { nivel: 'SEM_REGISTRO', diasRestantes: null, texto: 'Sem registro' };
  const alvo = new Date(`${proximaRevisao(ultimo.data)}T00:00:00`);
  const dias = Math.round((alvo.getTime() - inicioDoDia(hoje).getTime()) / 86400000);
  if (dias < 0) return { nivel: 'VENCIDO', diasRestantes: dias, texto: `Rever · ${-dias} dia${dias === -1 ? '' : 's'} atrasado` };
  if (dias === 0) return { nivel: 'VENCIDO', diasRestantes: 0, texto: 'Rever hoje' };
  if (dias <= AVISO_DIAS) return { nivel: 'PROXIMO', diasRestantes: dias, texto: `Rever em ${dias} dia${dias === 1 ? '' : 's'}` };
  return { nivel: 'EM_DIA', diasRestantes: dias, texto: `Em dia · faltam ${dias} dias` };
};

/** Último serviço válido de cada animal (por data; empate → o registrado por último). */
export const ultimoPorAnimal = (registros: RegistroFerradoria[]) => {
  const mapa = new Map<string, RegistroFerradoria>();
  for (const r of registros) {
    const atual = mapa.get(r.animalId);
    const maisNovo = !atual || r.data > atual.data
      || (r.data === atual.data && (r.criadoEm?.toMillis?.() ?? 0) > (atual.criadoEm?.toMillis?.() ?? 0));
    if (maisNovo) mapa.set(r.animalId, r);
  }
  return mapa;
};

export const descreverFerraduras = (r: Pick<RegistroFerradoria, 'ferradurasAnteriores' | 'ferradurasPosteriores'>) => {
  const partes: string[] = [];
  const par = (rotulo: string, p?: FerradurasPar) =>
    p && partes.push(`${rotulo}: ${p.quantidade} un.${p.numeracao ? ` nº ${p.numeracao}` : ''}`);
  par('Anteriores', r.ferradurasAnteriores);
  par('Posteriores', r.ferradurasPosteriores);
  return partes.join(' · ');
};

/* ------------------------------------------------------------------ */
/* Leitura e escrita                                                   */
/* ------------------------------------------------------------------ */

export async function listarFerradoria(): Promise<RegistroFerradoria[]> {
  const snap = await getDocs(collection(db, COL_FERRADORIA));
  // Registros excluídos ficam guardados (com quem excluiu e quando), mas não aparecem.
  return snap.docs
    .filter((d) => d.data().excluido !== true)
    .map((d) => ({ id: d.id, ...(d.data() as Omit<RegistroFerradoria, 'id'>) }))
    .sort((a, b) => b.data.localeCompare(a.data));
}

const limpar = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ''));

/** Mantém só as ferraduras que fazem sentido para o serviço e os membros escolhidos. */
const normalizar = (d: DadosFerradoria): Record<string, unknown> => {
  const comFerraduras = usaFerraduras(d.servico);
  return limpar({
    animalId: d.animalId,
    registro: d.registro,
    nome: d.nome,
    servico: d.servico,
    membros: d.membros,
    data: d.data,
    ferradurasAnteriores: comFerraduras && incluiAnteriores(d.membros) ? d.ferradurasAnteriores : undefined,
    ferradurasPosteriores: comFerraduras && incluiPosteriores(d.membros) ? d.ferradurasPosteriores : undefined,
    ferrador: d.ferrador?.trim().slice(0, 120),
    observacoes: d.observacoes?.trim().slice(0, 2000),
  });
};

export async function salvarFerradoria(dados: DadosFerradoria, usuarioId: string, id?: string) {
  const autor = autorAtual();
  const corpo = normalizar(dados);
  const resumo = `${SERVICOS[dados.servico]} (${MEMBROS[dados.membros].toLowerCase()}) em ${dados.registro} ${dados.nome}, ${dados.data.split('-').reverse().join('/')}`;
  if (id) {
    // Campos de ferradura que deixaram de valer são apagados com null.
    await updateDoc(doc(db, COL_FERRADORIA, id), {
      ferradurasAnteriores: null, ferradurasPosteriores: null, ferrador: null, observacoes: null,
      ...corpo, atualizadoPor: usuarioId, atualizadoPorNome: autor, atualizadoEm: serverTimestamp(),
    });
    registrarEvento({ tipo: 'ferradoria_edicao', descricao: `Edição na ferradoria: ${resumo}`, depois: corpo, origem: 'DMV', autor });
    return id;
  }
  const ref = await addDoc(collection(db, COL_FERRADORIA), {
    ...corpo, criadoPor: usuarioId, criadoPorNome: autor, criadoEm: serverTimestamp(),
  });
  registrarEvento({ tipo: 'ferradoria_registro', descricao: `Ferradoria: ${resumo}`, depois: corpo, origem: 'DMV', autor });
  return ref.id;
}

/** Não apaga de verdade: fica guardado quem excluiu e quando. */
export async function excluirFerradoria(r: RegistroFerradoria, usuarioId: string) {
  const autor = autorAtual();
  await updateDoc(doc(db, COL_FERRADORIA, r.id), {
    excluido: true, excluidoPor: usuarioId, excluidoPorNome: autor, excluidoEm: serverTimestamp(),
  });
  const antes: Record<string, unknown> = { ...r };
  delete antes.criadoEm; // Timestamp não é útil no registro de auditoria
  registrarEvento({
    tipo: 'ferradoria_exclusao',
    descricao: `Exclusão na ferradoria: ${SERVICOS[r.servico]} em ${r.registro} ${r.nome} (${r.data})`,
    antes, origem: 'DMV', autor,
  });
}

/** Busca por nome ou número do registro ("EG 065", "eg065", "065" ou "65"). */
export const casaBusca = (animal: Pick<Solipede, 'nome' | 'registro'>, termo: string) => {
  const t = termo.trim().toUpperCase();
  if (!t) return true;
  if (animal.nome.toUpperCase().includes(t)) return true;
  const reg = animal.registro.toUpperCase().replace(/\s+/g, '');
  if (reg.includes(t.replace(/\s+/g, ''))) return true;
  const numBusca = t.replace(/\D/g, '');
  const numReg = reg.replace(/\D/g, '');
  return !!numBusca && numBusca === t.replace(/\s+/g, '') && Number(numBusca) === Number(numReg);
};
