/* Estilos de celular compartilhados pelo DMV e pela Ferradoria. No computador nada muda. */

/** Janela em tela cheia no celular, com campos e botão de fechar fáceis de tocar. */
export const JANELA_MOBILE = [
  'max-sm:left-0 max-sm:top-0 max-sm:h-[100dvh] max-sm:max-h-none max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0',
  'max-sm:flex max-sm:flex-col max-sm:overflow-y-auto max-sm:border-0 max-sm:p-4',
  'max-sm:[&>button]:right-1 max-sm:[&>button]:top-1 max-sm:[&>button]:p-3.5',
  'max-sm:[&_input]:h-11 max-sm:[&_[role=combobox]]:h-11 [&_input[type=date]]:[color-scheme:dark]',
].join(' ');

/** Igual à anterior, para formulários: o rodapé encosta na borda de baixo. */
export const JANELA_FORM_MOBILE = `${JANELA_MOBILE} max-sm:pb-0`;

/** Título alinhado à esquerda, sem passar por baixo do X. */
export const TITULO_MOBILE = 'max-sm:pr-10 max-sm:text-left';

/** Cancelar e Salvar lado a lado, sempre visíveis no fim da tela. */
export const RODAPE_MOBILE = [
  'max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-4 max-sm:mt-auto max-sm:flex-row max-sm:gap-2',
  'max-sm:border-t max-sm:border-border max-sm:bg-background max-sm:px-4 max-sm:py-3',
  'max-sm:[&>button]:h-12 max-sm:[&>button]:flex-1',
].join(' ');

/** Cabeçalho fixo e baixo no celular. */
export const CABECALHO_MOBILE = 'max-md:sticky max-md:top-0 max-md:z-30';

/** Barra de busca que fica presa logo abaixo do cabeçalho ao rolar a lista. */
export const BUSCA_FIXA_MOBILE = 'max-md:sticky max-md:top-14 max-md:z-20 max-md:-mx-4 max-md:bg-background max-md:px-4 max-md:py-2';
