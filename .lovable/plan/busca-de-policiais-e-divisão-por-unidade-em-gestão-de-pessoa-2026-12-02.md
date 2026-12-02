# Busca de policiais e divisão por unidade em Gestão de Pessoas

## O que muda para você

**Movimentações**
- A lista "Selecionar Policial" ganha uma caixa de busca: digita nome, nome de guerra, posto ou matrícula e a lista encolhe na hora. Também na seção de Chegada, onde houver lista de PMs.

**Férias**
- Caixa de busca acima da lista "Selecionar Policiais" (nome, posto, matrícula).
- Conforme você marca, os escolhidos aparecem num quadro "Selecionados" acima da lista, como etiquetas com um X para tirar. A busca não apaga quem já foi marcado. Botão "Limpar seleção".

**Efetivo**
- Abas no topo da tabela: **GERAL, RPMONT, 1ESQ, 2ESQ, 3PEL/2ESQ e 2ESQ + 3PEL**, cada uma com a contagem.
- GERAL mostra todos; as outras só os da unidade. Os filtros e a busca que já existem continuam funcionando dentro da aba escolhida.

## Detalhes técnicos
- Reaproveitar `normalizarUnidade` de `src/lib/q5.ts` (reconhece "1º ESQ", "3 PEL" etc.) para o filtro do Efetivo; 2ESQ + 3PEL = 2ESQ ∪ 3PEL/2ESQ.
- Movimentações: trocar o Select por um Combobox com busca (Popover + Command, já disponíveis em ui/), comparação sem acento/maiúsculas.
- Férias: estado de busca local; chips derivados de `selectedPoliciais` mapeados em `policiais`.
- Teste pequeno para a regra das abas (2ESQ + 3PEL soma as duas; GERAL inclui unidade vazia).
