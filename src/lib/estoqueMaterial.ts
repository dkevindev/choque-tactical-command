type MaterialEstoque = {
  categoria?: string;
  quantidade?: number;
  numeroSerie?: string;
};

export const isMunicao = (categoria?: string): boolean => {
  const categoriaNorm = (categoria || '').toLowerCase();
  return categoriaNorm.includes('munição') || categoriaNorm.includes('municao');
};

// Material controlado por quantidade (munição, capacetes, EPIs e acessórios em lote):
// a cautela desconta do estoque e a devolução soma de volta. Material com número
// de série (armas, coletes) é peça única e fica indisponível enquanto cautelado.
export const isMaterialPorQuantidade = (material?: MaterialEstoque | null): boolean => {
  if (!material || typeof material.quantidade !== 'number') return false;
  return isMunicao(material.categoria) || !material.numeroSerie;
};
