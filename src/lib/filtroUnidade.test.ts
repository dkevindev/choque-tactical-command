import { describe, it, expect } from 'vitest';
import { pertenceAba } from './filtroUnidade';

const p = (Unidade: string) => ({ Unidade });

describe('abas de unidade do Efetivo', () => {
  it('2ESQ + 3PEL soma 2ESQ e 3PEL/2ESQ, sem 1ESQ', () => {
    expect(pertenceAba(p('2ESQ'), '2ESQ+3PEL')).toBe(true);
    expect(pertenceAba(p('3PEL/2ESQ'), '2ESQ+3PEL')).toBe(true);
    expect(pertenceAba(p('1ESQ'), '2ESQ+3PEL')).toBe(false);
  });
  it('GERAL inclui policial sem unidade', () => {
    expect(pertenceAba(p(''), 'GERAL')).toBe(true);
  });
  it('2ESQ não inclui 3PEL/2ESQ', () => {
    expect(pertenceAba(p('3PEL/2ESQ'), '2ESQ')).toBe(false);
  });
});
