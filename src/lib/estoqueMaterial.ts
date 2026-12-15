type MaterialEstoque = {
  categoria?: string;
  quantidade?: number | string;
  numeroSerie?: string;
};

/**
 * Lê uma quantidade como número. Alguns estoques ficaram gravados como texto
 * ("397"), e aí "397" + 6 virava "3976" em vez de 403.
 */
export const paraQuantidade = (valor: unknown): number => {
  const numero = typeof valor === 'number' ? valor : parseFloat(String(valor ?? '').replace(',', '.'));
  return Number.isFinite(numero) ? numero : 0;
};

const temQuantidade = (valor: unknown) =>
  typeof valor === 'number' || (typeof valor === 'string' && valor.trim() !== '' && Number.isFinite(Number(valor)));

export const isMunicao = (categoria?: string): boolean => {
  const categoriaNorm = (categoria || '').toLowerCase();
  return categoriaNorm.includes('munição') || categoriaNorm.includes('municao');
};

// Material controlado por quantidade (munição, capacetes, EPIs e acessórios em lote):
// a cautela desconta do estoque e a devolução soma de volta. Material com número
// de série (armas, coletes) é peça única e fica indisponível enquanto cautelado.
export const isMaterialPorQuantidade = (material?: MaterialEstoque | null): boolean => {
  if (!material || !temQuantidade(material.quantidade)) return false;
  return isMunicao(material.categoria) || !material.numeroSerie;
};
