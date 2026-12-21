import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ClipboardList, Download, Loader2, Pencil, Plus, Search, Settings2, Trash2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { listarSolipedes, type Solipede } from '@/lib/cavalhada';
import {
  apagarLinha, cadastrarComprado, carregarExcluidos, compradosForaDaCavalhada, entradasForaDoRecap, ESTADOS,
  exportarRecapExcel, linhaDescargaEquino, linhaDoBem, linhaDoEquino, linhaVazia, listarBens, listarRecap,
  salvarExcluidos, salvarLinha, SUBTIPOS, TIPOS, trazerEntradas, VALIDACOES_CEGPA,
  type BemDoInventario, type DadosLinha, type EntradaAntiga, type LinhaRecap, type TipoRecap,
} from '@/lib/recapPatrimonial';
import type { EquinoComprado } from '@/data/rss-compra-equinos-2024';

const anoAtual = new Date().getFullYear();
const corTipo: Record<TipoRecap, string> = {
  'INCLUSÃO': 'bg-green-600/15 text-green-700 border-green-600/40',
  'EXCLUSÃO': 'bg-red-600/15 text-red-700 border-red-600/40',
  'CORREÇÃO': 'bg-amber-500/15 text-amber-700 border-amber-500/40',
};
const comLinha = (linhas: LinhaRecap[], tipo: TipoRecap) =>
  new Set(linhas.filter((l) => l.origem?.modulo === 'cavalhada' && l.tipo === tipo).map((l) => l.origem!.id));
const erro = (e: unknown) => (e instanceof Error ? e.message : 'Erro inesperado.');

/** Registro de correções e alterações patrimoniais (recap anual), no modelo da planilha do inventário. */
export default function RecapPatrimonial({ onUpdate }: { onUpdate?: () => void }) {
  const [ano, setAno] = useState(anoAtual);
  const [linhas, setLinhas] = useState<LinhaRecap[]>([]);
  const [cavalhada, setCavalhada] = useState<Solipede[]>([]);
  const [entradas, setEntradas] = useState<EntradaAntiga[]>([]);
  const [excluidos, setExcluidos] = useState<string[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [editando, setEditando] = useState<{ dados: DadosLinha; id?: string } | null>(null);
  const [configAberta, setConfigAberta] = useState(false);

  const carregar = async () => {
    setCarregando(true);
    try {
      const [l, c, x] = await Promise.all([listarRecap(), listarSolipedes(), carregarExcluidos()]);
      setLinhas(l);
      setCavalhada(c);
      setExcluidos(x);
      setEntradas(await entradasForaDoRecap(l));
    } catch (e) {
      toast({ title: 'Erro ao carregar o recap', description: erro(e), variant: 'destructive' });
    } finally {
      setCarregando(false);
    }
  };
  useEffect(() => { carregar(); }, []);

  const doAno = useMemo(() => linhas.filter((l) => l.ano === ano), [linhas, ano]);
  const anos = useMemo(
    () => [...new Set([anoAtual - 1, anoAtual, anoAtual + 1, ...linhas.map((l) => l.ano)])].sort((a, b) => b - a),
    [linhas],
  );

  // Pendências da cavalhada
  const paraIncluir = useMemo(() => {
    const ja = comLinha(linhas, 'INCLUSÃO');
    return cavalhada.filter((s) => s.situacaoCarga === 'PENDENTE' && s.categoria !== 'BAIXADO' && !ja.has(s.id));
  }, [cavalhada, linhas]);
  const paraExcluir = useMemo(() => {
    const ja = comLinha(linhas, 'EXCLUSÃO');
    return cavalhada.filter((s) => s.situacaoCarga === 'DESCARGA' && /TOMBO/i.test(s.documentoCarga ?? '') && !ja.has(s.id));
  }, [cavalhada, linhas]);
  const foraDaCavalhada = useMemo(() => compradosForaDaCavalhada(cavalhada), [cavalhada]);
  const semTombo = doAno.filter((l) => l.tipo === 'INCLUSÃO' && !l.tombo).length;

  const executar = async (acao: () => Promise<unknown>, ok: string) => {
    setOcupado(true);
    try {
      await acao();
      toast({ title: ok });
      await carregar();
      onUpdate?.();
    } catch (e) {
      toast({ title: 'Não deu certo', description: erro(e), variant: 'destructive' });
    } finally {
      setOcupado(false);
    }
  };

  const lancarEquinos = (lista: Solipede[], descarga = false) => executar(async () => {
    for (const s of lista) await salvarLinha(descarga ? linhaDescargaEquino(s, ano) : linhaDoEquino(s, ano));
  }, `${lista.length} linha(s) lançada(s) no recap de ${ano}`);

  const cadastrarFaltantes = (lista: EquinoComprado[]) => executar(async () => {
    for (const e of lista) await cadastrarComprado(e);
  }, `${lista.length} animal(is) cadastrado(s) na cavalhada`);

  const apagar = (l: LinhaRecap) => {
    if (!window.confirm(`Apagar a linha "${l.especificacao.slice(0, 60)}" do recap?`)) return;
    executar(() => apagarLinha(l.id), 'Linha apagada');
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ClipboardList className="h-5 w-5" /> Recap patrimonial</CardTitle>
          <CardDescription>
            Registro de correções e alterações patrimoniais: o que entrou, saiu ou foi corrigido no ano, no modelo da
            planilha do inventário. A base é o inventário importado na aba Inventário.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label>Exercício</Label>
            <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
              <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
              <SelectContent>{anos.map((a) => <SelectItem key={a} value={String(a)}>{a}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Button onClick={() => setEditando({ dados: linhaVazia(ano) })}><Plus className="mr-2 h-4 w-4" />Nova linha</Button>
          <Button variant="outline" disabled={!doAno.length} onClick={() => exportarRecapExcel(doAno, ano)}>
            <Download className="mr-2 h-4 w-4" />Exportar Excel ({doAno.length})
          </Button>
          <Button variant="ghost" onClick={() => setConfigAberta(true)}><Settings2 className="mr-2 h-4 w-4" />O que não entra</Button>
          <div className="ml-auto flex gap-2 text-sm">
            {TIPOS.map((t) => <Badge key={t} variant="outline" className={corTipo[t]}>{t}: {doAno.filter((l) => l.tipo === t).length}</Badge>)}
            {semTombo > 0 && <Badge variant="outline">Aguardando tombo: {semTombo}</Badge>}
          </div>
        </CardContent>
      </Card>

      {!carregando && (paraIncluir.length > 0 || paraExcluir.length > 0 || foraDaCavalhada.length > 0 || entradas.length > 0) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pendências para o recap de {ano}</CardTitle>
            <CardDescription>Vêm da cavalhada e da aba Entrada. Cada botão cria as linhas no exercício escolhido acima.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {foraDaCavalhada.length > 0 && (
              <Pendencia
                titulo={`${foraDaCavalhada.length} animal(is) da RSS de compra não estão na cavalhada`}
                itens={foraDaCavalhada.map((e) => `${e.registro} ${e.nome}`)}
                botao="Cadastrar na cavalhada" ocupado={ocupado} onClick={() => cadastrarFaltantes(foraDaCavalhada)}
              />
            )}
            {paraIncluir.length > 0 && (
              <Pendencia
                titulo={`${paraIncluir.length} animal(is) "Para incluir em carga" (pedir tombo)`}
                itens={paraIncluir.map((s) => `${s.registro} ${s.nome}`)}
                botao="Lançar inclusões" ocupado={ocupado} onClick={() => lancarEquinos(paraIncluir)}
              />
            )}
            {paraExcluir.length > 0 && (
              <Pendencia
                titulo={`${paraExcluir.length} animal(is) com descarga e tombo (excluir da carga)`}
                itens={paraExcluir.map((s) => `${s.registro} ${s.nome}`)}
                botao="Lançar exclusões" ocupado={ocupado} onClick={() => lancarEquinos(paraExcluir, true)}
              />
            )}
            {entradas.length > 0 && (
              <Pendencia
                titulo={`${entradas.length} bem(ns) registrado(s) na aba Entrada ainda fora do recap`}
                itens={entradas.map((e) => `${e.numeroTombo} ${e.descricao}`)}
                botao="Trazer para o recap" ocupado={ocupado}
                onClick={() => executar(() => trazerEntradas(entradas), 'Entradas trazidas para o recap')}
              />
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-6">
          {carregando ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>
          ) : !doAno.length ? (
            <p className="text-sm text-muted-foreground">Nenhuma linha no recap de {ano}.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tombo</TableHead>
                    <TableHead>Especificação</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Subtipo</TableHead>
                    <TableHead>Documentos</TableHead>
                    <TableHead>Validação CEGPA</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {doAno.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="whitespace-nowrap font-mono text-red-600">
                        {l.tombo || <Badge variant="outline" className="font-sans">sem tombo</Badge>}
                      </TableCell>
                      <TableCell className="min-w-[280px] text-sm">{l.especificacao}</TableCell>
                      <TableCell><Badge variant="outline" className={corTipo[l.tipo]}>{l.tipo}</Badge></TableCell>
                      <TableCell className="text-sm">{l.subtipo}</TableCell>
                      <TableCell className="max-w-[220px] text-xs text-muted-foreground">{l.documentos}</TableCell>
                      <TableCell className="text-sm">{l.validacaoCegpa}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Button size="icon" variant="ghost" aria-label="Editar"
                          onClick={() => { const { id, autor: _a, createdAt: _c, updatedAt: _u, ...dados } = l; setEditando({ id, dados }); }}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" aria-label="Apagar" disabled={ocupado} onClick={() => apagar(l)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {editando && (
        <FormLinha
          inicial={editando.dados} id={editando.id} excluidos={excluidos}
          onFechar={() => setEditando(null)}
          onSalvo={() => { setEditando(null); carregar(); onUpdate?.(); }}
        />
      )}
      {configAberta && (
        <ConfigExcluidos
          atuais={excluidos} onFechar={() => setConfigAberta(false)}
          onSalvo={(l) => { setExcluidos(l); setConfigAberta(false); }}
        />
      )}
    </div>
  );
}

function Pendencia({ titulo, itens, botao, ocupado, onClick }: {
  titulo: string; itens: string[]; botao: string; ocupado: boolean; onClick: () => void;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-md border p-3">
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">{titulo}</summary>
        <p className="mt-2 max-w-3xl text-muted-foreground">{itens.join(' · ')}</p>
      </details>
      <Button size="sm" disabled={ocupado} onClick={onClick}>
        {ocupado && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{botao}
      </Button>
    </div>
  );
}

function FormLinha({ inicial, id, excluidos, onFechar, onSalvo }: {
  inicial: DadosLinha; id?: string; excluidos: string[]; onFechar: () => void; onSalvo: () => void;
}) {
  const [f, setF] = useState<DadosLinha>(inicial);
  const [salvando, setSalvando] = useState(false);
  const [bens, setBens] = useState<BemDoInventario[] | null>(null);
  const [busca, setBusca] = useState('');
  const set = <K extends keyof DadosLinha>(k: K, v: DadosLinha[K]) => setF((x) => ({ ...x, [k]: v }));
  const daCavalhada = f.origem?.modulo === 'cavalhada';

  const abrirBusca = async () => {
    if (bens) return;
    try { setBens(await listarBens(excluidos)); } catch (e) {
      toast({ title: 'Erro ao carregar o inventário', description: erro(e), variant: 'destructive' });
    }
  };
  const achados = useMemo(() => {
    const q = busca.trim().toUpperCase();
    if (!bens || q.length < 2) return [];
    return bens.filter((b) => `${b.tombo} ${b.especificacao} ${b.nome}`.toUpperCase().includes(q)).slice(0, 30);
  }, [bens, busca]);

  const salvar = async () => {
    setSalvando(true);
    try {
      await salvarLinha(f, id);
      toast({ title: id ? 'Linha atualizada' : 'Linha lançada no recap' });
      onSalvo();
    } catch (e) {
      toast({ title: 'Não foi salvo', description: erro(e), variant: 'destructive' });
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{id ? 'Editar linha do recap' : 'Nova linha do recap'}</DialogTitle>
          <DialogDescription>
            Para exclusão ou correção, busque o bem no inventário. Inclusão sem tombo fica como "aguardando tombo".
            {daCavalhada && ' Ao informar o tombo deste animal, a ficha dele na cavalhada passa para "Em carga (tombo)".'}
          </DialogDescription>
        </DialogHeader>

        {!id && (
          <div className="space-y-2 rounded-md border p-3">
            <Label className="flex items-center gap-2"><Search className="h-4 w-4" />Buscar no inventário (tombo, nome, nº de série)</Label>
            <Input value={busca} onFocus={abrirBusca} onChange={(e) => setBusca(e.target.value)} placeholder="Digite ao menos 2 letras" />
            {achados.length > 0 && (
              <ul className="max-h-48 space-y-1 overflow-auto text-sm">
                {achados.map((b) => (
                  <li key={`${b.modulo}-${b.id}`} className="flex items-center justify-between gap-2 rounded px-2 py-1 hover:bg-muted">
                    <span><span className="font-mono text-red-600">{b.tombo || 's/ tombo'}</span> · {b.especificacao}</span>
                    <span className="flex shrink-0 gap-1">
                      {(['EXCLUSÃO', 'CORREÇÃO'] as const).map((t) => (
                        <Button key={t} size="sm" variant="outline" onClick={() => { setF(linhaDoBem(b, t, f.ano)); setBusca(''); }}>{t}</Button>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">Não aparecem: {excluidos.join(', ')}.</p>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <Campo rotulo="Tombo"><Input value={f.tombo} onChange={(e) => set('tombo', e.target.value)} placeholder="vazio = aguardando" /></Campo>
          <Campo rotulo="Unidade administrativa"><Input value={f.unidadeAdministrativa} onChange={(e) => set('unidadeAdministrativa', e.target.value)} /></Campo>
          <Campo rotulo="Exercício"><Input type="number" value={f.ano} onChange={(e) => set('ano', Number(e.target.value) || f.ano)} /></Campo>
          <div className="sm:col-span-3">
            <Campo rotulo="Especificação"><Textarea rows={2} value={f.especificacao} onChange={(e) => set('especificacao', e.target.value)} /></Campo>
          </div>
          <Campo rotulo="Tipo">
            <Select value={f.tipo} onValueChange={(v) => set('tipo', v as TipoRecap)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{TIPOS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </Campo>
          <Campo rotulo="Subtipo">
            <Input list="recap-subtipos" value={f.subtipo} onChange={(e) => set('subtipo', e.target.value)} />
            <datalist id="recap-subtipos">{SUBTIPOS.map((s) => <option key={s} value={s} />)}</datalist>
          </Campo>
          <Campo rotulo="Estado de conservação">
            <Input list="recap-estados" value={f.estadoConservacao} onChange={(e) => set('estadoConservacao', e.target.value)} />
            <datalist id="recap-estados">{ESTADOS.map((s) => <option key={s} value={s} />)}</datalist>
          </Campo>
          <Campo rotulo="Valor de aquisição / avaliação"><Input value={f.valor} onChange={(e) => set('valor', e.target.value)} placeholder="R$ 0,00" /></Campo>
          <Campo rotulo="Validação CEGPA">
            <Input list="recap-validacao" value={f.validacaoCegpa} onChange={(e) => set('validacaoCegpa', e.target.value)} />
            <datalist id="recap-validacao">{VALIDACOES_CEGPA.map((s) => <option key={s} value={s} />)}</datalist>
          </Campo>
          <Campo rotulo="Parecer CEGPA"><Input value={f.parecerCegpa} onChange={(e) => set('parecerCegpa', e.target.value)} /></Campo>
          <div className="sm:col-span-3">
            <Campo rotulo="Documentos produzidos / diligências realizadas"><Textarea rows={2} value={f.documentos} onChange={(e) => set('documentos', e.target.value)} /></Campo>
          </div>
          <div className="sm:col-span-3">
            <Campo rotulo="Observações"><Textarea rows={2} value={f.observacoes} onChange={(e) => set('observacoes', e.target.value)} /></Campo>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando}>{salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return <div className="space-y-1"><Label>{rotulo}</Label>{children}</div>;
}

function ConfigExcluidos({ atuais, onFechar, onSalvo }: { atuais: string[]; onFechar: () => void; onSalvo: (l: string[]) => void }) {
  const [texto, setTexto] = useState(atuais.join('\n'));
  const [salvando, setSalvando] = useState(false);
  const salvar = async () => {
    const lista = texto.split(/[\n,;]/).map((s) => s.trim().toUpperCase()).filter(Boolean);
    setSalvando(true);
    try { await salvarExcluidos(lista); onSalvo(lista); toast({ title: 'Lista salva' }); } catch (e) {
      toast({ title: 'Não foi salvo', description: erro(e), variant: 'destructive' });
    } finally { setSalvando(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>O que não entra no recap</DialogTitle>
          <DialogDescription>
            Um por linha. Vale para a categoria do bem ou qualquer palavra do nome, sem contar o que vem depois de
            "+" ou "(" (ex.: "CARREGADOR" tira o carregador avulso, mas não a carabina "+ (03 carregadores)").
          </DialogDescription>
        </DialogHeader>
        <Textarea rows={8} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
