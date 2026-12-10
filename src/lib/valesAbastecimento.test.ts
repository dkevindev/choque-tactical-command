import { describe, test } from 'node:test';
import { strictEqual } from 'node:assert';
import { parseNumeroBR } from './valesAbastecimento.ts';

describe('parseNumeroBR', () => {
  test('aceita formatos brasileiros e simples', () => {
    strictEqual(parseNumeroBR('1.234,56'), 1234.56);
    strictEqual(parseNumeroBR('R$ 250,5'), 250.5);
    strictEqual(parseNumeroBR('250.5'), 250.5);
    strictEqual(parseNumeroBR('40'), 40);
  });
  test('rejeita vazio e texto inválido', () => {
    strictEqual(parseNumeroBR(''), null);
    strictEqual(parseNumeroBR('abc'), null);
    strictEqual(parseNumeroBR('-5'), null);
    strictEqual(parseNumeroBR('1,2,3'), null);
  });
});
