import { describe, test } from 'node:test';
import { strictEqual } from 'node:assert';
import { pertenceAba } from './filtroUnidade';

const p = (Unidade: string) => ({ Unidade });

describe('abas de unidade do Efetivo', () => {
  test('2ESQ + 3PEL soma 2ESQ e 3PEL/2ESQ, sem 1ESQ', () => {
    strictEqual(pertenceAba(p('2ESQ'), '2ESQ+3PEL'), true);
    strictEqual(pertenceAba(p('3PEL/2ESQ'), '2ESQ+3PEL'), true);
    strictEqual(pertenceAba(p('1ESQ'), '2ESQ+3PEL'), false);
  });
  test('GERAL inclui policial sem unidade', () => {
    strictEqual(pertenceAba(p(''), 'GERAL'), true);
  });
  test('2ESQ não inclui 3PEL/2ESQ', () => {
    strictEqual(pertenceAba(p('3PEL/2ESQ'), '2ESQ'), false);
  });
});
