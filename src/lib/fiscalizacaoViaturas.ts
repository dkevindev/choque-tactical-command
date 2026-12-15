/**
 * Fiscalização de entrada de viaturas em serviço.
 *
 * Regra: a viatura só entra de serviço se o smart dela for retirado na reserva.
 * O armeiro entrega o smart (cautela) a alguém da guarnição; a partir daí a
 * viatura passa a contar como "deveria estar em serviço". O painel cruza os
 * smarts entregues no dia com as fichas abertas pelo "Iniciar Serviço".
 */

/** Os smarts ficam cadastrados como Acessório; o que marca um acessório como smart é ter viatura vinculada. */
export const CATEGORIA_SMART = 'Acessório';

export type SituacaoViatura = 'em_servico' | 'smart_sem_servico' | 'servico_sem_smart';

export type RetiradaSmart = {
  viaturaId: string;
  viaturaCadastro?: string;
  smartNome: string;
  smartSerie?: string;
  policialNome: string;
  retiradoEm: Date;
  devolvido: boolean;
};

export type ServicoIniciado = {
  id: string;
  viaturaId: string;
  cadastro?: string;
  placa?: string;
  motorista?: string;
  iniciadoEm: string;
  status?: string;
};

export type LinhaFiscalizacao = {
  viaturaId: string;
  identificacao: string;
  situacao: SituacaoViatura;
  retirada?: RetiradaSmart;
  servico?: ServicoIniciado;
};

const ORDEM_SITUACAO: Record<SituacaoViatura, number> = {
  smart_sem_servico: 0,
  servico_sem_smart: 1,
  em_servico: 2,
};

const primeiraRetirada = (atual: RetiradaSmart | undefined, nova: RetiradaSmart) =>
  !atual || nova.retiradoEm < atual.retiradoEm ? nova : atual;

const primeiroServico = (atual: ServicoIniciado | undefined, novo: ServicoIniciado) =>
  !atual || novo.iniciadoEm < atual.iniciadoEm ? novo : atual;

const identificar = (retirada?: RetiradaSmart, servico?: ServicoIniciado, viaturaId = '') =>
  servico?.cadastro || retirada?.viaturaCadastro || servico?.placa || viaturaId;

const situacaoDe = (retirada?: RetiradaSmart, servico?: ServicoIniciado): SituacaoViatura => {
  if (retirada && servico) return 'em_servico';
  if (retirada) return 'smart_sem_servico';
  return 'servico_sem_smart';
};

/** Junta retiradas de smart e serviços do mesmo dia, uma linha por viatura. */
export const cruzarSmartComServico = (
  retiradas: RetiradaSmart[],
  servicos: ServicoIniciado[],
): LinhaFiscalizacao[] => {
  const retiradaPorViatura = new Map<string, RetiradaSmart>();
  retiradas.forEach(r => retiradaPorViatura.set(r.viaturaId, primeiraRetirada(retiradaPorViatura.get(r.viaturaId), r)));

  const servicoPorViatura = new Map<string, ServicoIniciado>();
  servicos.forEach(s => servicoPorViatura.set(s.viaturaId, primeiroServico(servicoPorViatura.get(s.viaturaId), s)));

  const ids = new Set([...retiradaPorViatura.keys(), ...servicoPorViatura.keys()]);

  return [...ids]
    .map(viaturaId => {
      const retirada = retiradaPorViatura.get(viaturaId);
      const servico = servicoPorViatura.get(viaturaId);
      return {
        viaturaId,
        identificacao: identificar(retirada, servico, viaturaId),
        situacao: situacaoDe(retirada, servico),
        retirada,
        servico,
      };
    })
    .sort((a, b) =>
      ORDEM_SITUACAO[a.situacao] - ORDEM_SITUACAO[b.situacao]
      || a.identificacao.localeCompare(b.identificacao, 'pt-BR', { numeric: true }),
    );
};

/** Início e fim do dia local (yyyy-mm-dd), para filtrar por data no Firestore. */
export const limitesDoDia = (diaLocal: string) => {
  const inicio = new Date(`${diaLocal}T00:00:00`);
  const fim = new Date(inicio);
  fim.setDate(fim.getDate() + 1);
  return { inicio, fim };
};

/** Data de hoje no fuso do aparelho (toISOString usaria UTC e viraria o dia às 21h em Fortaleza). */
export const hojeLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Deixa só letras e números em maiúsculo e tira zero à esquerda dos números:
 * "CAV - 05", "cav 5", "CAV-05" e "CAV5" ficam iguais.
 */
export const normalizarCadastro = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .replace(/\d+/g, numero => String(Number(numero)));

/** "SMART - CAV 18" → "CAV 18". Devolve null se o nome não for de um smart. */
export const viaturaNoNomeDoSmart = (nome?: string) => {
  const achado = nome?.match(/^\s*SMART\b[\s\-–:]*(.+)$/i);
  return achado ? achado[1].trim() : null;
};

type ViaturaParaBusca = { id: string; CADASTRO?: string; PLACA?: string };

/** Acha a viatura cujo cadastro (ou placa) bate com o que vem depois de "SMART" no nome. */
export const criarBuscaViaturaPeloNome = (viaturas: ViaturaParaBusca[]) => {
  const porChave = new Map<string, ViaturaParaBusca>();
  viaturas.forEach(v => {
    [v.CADASTRO, v.PLACA].forEach(valor => {
      if (valor) porChave.set(normalizarCadastro(valor), v);
    });
  });
  return (nomeDoSmart?: string) => {
    const trecho = viaturaNoNomeDoSmart(nomeDoSmart);
    if (!trecho) return undefined;
    return porChave.get(normalizarCadastro(trecho));
  };
};

const semEspacos = (texto: string) => texto.replace(/\s+/g, '').toUpperCase();

type QuemRetirou = { postoGrad?: string; policialNomeGuerra?: string; policialNome?: string };

/** Junta graduação e nome, sem repetir quando o nome de guerra já vem com a graduação ("3º SGT MOURA"). */
export const nomeDoPolicial = (c: QuemRetirou) => {
  const nome = (c.policialNomeGuerra || c.policialNome || '').trim();
  const posto = (c.postoGrad || '').trim();
  if (!nome) return posto || 'não identificado';
  if (!posto || semEspacos(nome).startsWith(semEspacos(posto))) return nome;
  return `${posto} ${nome}`;
};
