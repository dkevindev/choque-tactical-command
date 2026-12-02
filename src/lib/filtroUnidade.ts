import { normalizarUnidade } from './q5';

export const ABAS_UNIDADE = ['GERAL', 'RPMONT', '1ESQ', '2ESQ', '3PEL/2ESQ', '2ESQ+3PEL'] as const;
export type AbaUnidade = typeof ABAS_UNIDADE[number];
export const ROTULO_ABA: Record<AbaUnidade, string> = {
  GERAL: 'GERAL', RPMONT: 'RPMONT', '1ESQ': '1ESQ', '2ESQ': '2ESQ', '3PEL/2ESQ': '3PEL/2ESQ', '2ESQ+3PEL': '2ESQ + 3PEL',
};

export function unidadeDoPolicial(p: Record<string, any>): string {
  return p.UNIDADE || p['UNIDADE"RPMONT"'] || p.Unidade || p.unidade || '';
}

export function pertenceAba(p: Record<string, any>, aba: AbaUnidade): boolean {
  if (aba === 'GERAL') return true;
  const u = normalizarUnidade(unidadeDoPolicial(p));
  if (aba === '2ESQ+3PEL') return u === '2ESQ' || u === '3PEL/2ESQ';
  return u === aba;
}

const norm = (s: unknown) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Busca por nome, nome de guerra, posto/graduação ou matrícula, sem acento/maiúsculas. */
export function buscaPolicial(p: Record<string, any>, termo: string): boolean {
  const t = norm(termo).trim();
  if (!t) return true;
  return [p.NOME, p['NOME DE GUERRA'], p.nomeGuerra, p['Post/Grad'], p.Matrícula, p.matricula, p.NUMERAL]
    .some(v => norm(v).includes(t));
}
