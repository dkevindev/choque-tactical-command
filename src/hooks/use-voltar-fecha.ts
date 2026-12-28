import { useEffect, useRef } from 'react';

/*
 * No celular, o botão "voltar" do aparelho deve fechar a janela aberta, e não sair do sistema.
 * Enquanto houver alguma janela aberta existe uma única entrada extra no histórico do navegador.
 */
type Fechar = () => void;
const abertas: { fechar: Fechar }[] = [];
let entradaExtra = false;
let ignorarProximo = false;
let ouvindo = false;

const criarEntrada = () => {
  // Mantém o estado do react-router para não confundir a navegação dele.
  window.history.pushState(window.history.state, '');
  entradaExtra = true;
};

const aoVoltar = () => {
  if (ignorarProximo) { ignorarProximo = false; return; }
  if (!entradaExtra) return;
  entradaExtra = false;
  const topo = abertas[abertas.length - 1];
  if (!topo) return;
  if (abertas.length > 1) criarEntrada();
  topo.fechar();
};

export function useVoltarFecha(aberto: boolean, onFechar: Fechar) {
  const fecharRef = useRef(onFechar);
  useEffect(() => { fecharRef.current = onFechar; });

  useEffect(() => {
    if (!aberto) return;
    if (!ouvindo) { window.addEventListener('popstate', aoVoltar); ouvindo = true; }
    const janela = { fechar: () => fecharRef.current() };
    abertas.push(janela);
    if (!entradaExtra) criarEntrada();
    return () => {
      abertas.splice(abertas.indexOf(janela), 1);
      // Espera um instante: ao trocar uma janela por outra, a entrada é reaproveitada.
      setTimeout(() => {
        if (abertas.length || !entradaExtra) return;
        entradaExtra = false;
        ignorarProximo = true;
        window.history.back();
      }, 0);
    };
  }, [aberto]);
}
