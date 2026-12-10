// Aceita "1.234,56", "250,5", "250.5" e "40". Retorna null se não for número válido.
export const parseNumeroBR = (texto: string): number | null => {
  const t = texto.trim().replace(/\s|R\$/g, '');
  if (!t) return null;
  const normalizado = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
  if (!/^\d+(\.\d+)?$/.test(normalizado)) return null;
  return Number(normalizado);
};
