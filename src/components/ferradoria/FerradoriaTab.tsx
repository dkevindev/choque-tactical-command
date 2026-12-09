import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ativo, formatarDataBR, type Solipede } from '@/lib/cavalhada';
import {
  AVISO_DIAS, MEMBROS, PRAZO_REVISAO_DIAS, SERVICOS,
  casaBusca, descreverFerraduras, excluirFerradoria, hojeISO, incluiAnteriores, incluiPosteriores,
  listarFerradoria, proximaRevisao, salvarFerradoria, situacaoPrazo, ultimoPorAnimal, usaFerraduras,
  type DadosFerradoria, type Membros, type NivelPrazo, type RegistroFerradoria, type Servico, type SituacaoPrazo,
} from '@/lib/ferradoria';

interface Props {
  animais: Solipede[];
  usuarioId: string;
  /** Abre a ficha completa do animal no DMV (só para quem tem acesso ao DMV). */
  onAbrir?: (id: string) => void;
  /** Avisa o DMV que algo foi salvo (para recarregar a ficha). */
  onAlterado?: () => void;
}

/* Cores do prazo de revisão: é o destaque principal da tela. */
const ESTILO_NIVEL: Record<NivelPrazo, { selo: string; borda: string; rotulo: string }> = {
  VENCIDO: { selo: 'bg-red-600 text-white', borda: 'border-l-red-600', rotulo: 'Rever agora' },
  PROXIMO: { selo: 'bg-amber-400 text-black', borda: 'border-l-amber-400', rotulo: `Rever em até ${AVISO_DIAS} dias` },
  EM_DIA: { selo: 'bg-green-600 text-white', borda: 'border-l-green-600', rotulo: 'Em dia' },
  SEM_REGISTRO: { selo: 'bg-muted text-muted-foreground', borda: 'border-l-border', rotulo: 'Sem registro' },
};
const ORDEM_NIVEL: NivelPrazo[] = ['VENCIDO', 'PROXIMO', 'EM_DIA', 'SEM_REGISTRO'];

const SeloPrazo = ({ s, className }: { s: SituacaoPrazo; className?: string }) => (
  <span className={cn('inline-block rounded-md px-2 py-1 text-xs font-semibold whitespace-nowrap', ESTILO_NIVEL[s.nivel].selo, className)}>
    {s.texto}
  </span>
);

/** Botões de escolha única (serviço e membros), grandes o bastante para o celular. */
const Escolha = <T extends string>({ id, opcoes, valor, onChange }: {
  id: string; opcoes: Record<T, string>; valor: T; onChange: (v: T) => void;
}) => (
  <div className="space-y-1">
    <div id={id} role="radiogroup" className="grid grid-cols-3 gap-2">
      {(Object.keys(opcoes) as T[]).map((k) => {
        const marcado = valor === k;
        return (
          <Button
            key={k} type="button" role="radio" aria-checked={marcado} variant="outline"
            className={cn(
              'h-11 min-w-0 gap-1 border-2 px-1 text-sm whitespace-nowrap',
              marcado
                ? 'border-amber-400 bg-amber-400 font-bold text-black ring-2 ring-amber-400/30 hover:bg-amber-300 hover:text-black'
                : 'text-muted-foreground',
            )}
            onClick={() => onChange(k)}
          >
            {marcado && <Check className="h-4 w-4 shrink-0" strokeWidth={3} />}
            <span className="truncate">{opcoes[k]}</span>
          </Button>
        );
      })}
    </div>
    <p className="text-xs text-amber-500" aria-live="polite">Selecionado: {opcoes[valor]}</p>
  </div>
);

type Formulario = {
  id?: string;
  animalId: string;
  servico: Servico;
  membros: Membros;
  data: string;
  antQtd: string; antNum: string;
  posQtd: string; posNum: string;
  ferrador: string;
  observacoes: string;
};

const formularioVazio = (animalId = ''): Formulario => ({
  animalId, servico: 'FERRAGEAMENTO', membros: 'COMPLETO', data: hojeISO(),
  antQtd: '2', antNum: '', posQtd: '2', posNum: '', ferrador: '', observacoes: '',
});

const formularioDe = (r: RegistroFerradoria): Formulario => ({
  id: r.id, animalId: r.animalId, servico: r.servico, membros: r.membros, data: r.data,
  antQtd: String(r.ferradurasAnteriores?.quantidade ?? 2), antNum: r.ferradurasAnteriores?.numeracao ?? '',
  posQtd: String(r.ferradurasPosteriores?.quantidade ?? 2), posNum: r.ferradurasPosteriores?.numeracao ?? '',
  ferrador: r.ferrador ?? '', observacoes: r.observacoes ?? '',
});

const FerradoriaTab = ({ animais, usuarioId, onAbrir, onAlterado }: Props) => {
  const { toast } = useToast();
  const [registros, setRegistros] = useState<RegistroFerradoria[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<NivelPrazo | null>(null);
  const [animalAbertoId, setAnimalAbertoId] = useState<string | null>(null);
  const [form, setForm] = useState<Formulario | null>(null);
  const [buscaAnimal, setBuscaAnimal] = useState('');
  const [salvando, setSalvando] = useState(false);

  const carregar = async () => {
    try {
      setRegistros(await listarFerradoria());
    } catch (e) {
      console.error('Erro ao carregar a ferradoria:', e);
      toast({ title: 'Erro ao carregar os registros da ferradoria', variant: 'destructive' });
    } finally {
      setCarregando(false);
    }
  };
  useEffect(() => { carregar(); }, []);

  const efetivo = useMemo(() => animais.filter(ativo), [animais]);
  const ultimos = useMemo(() => ultimoPorAnimal(registros), [registros]);

  const linhas = useMemo(() => efetivo.map((a) => {
    const ultimo = ultimos.get(a.id);
    return { animal: a, ultimo, prazo: situacaoPrazo(ultimo) };
  }), [efetivo, ultimos]);

  const contagem = useMemo(() => {
    const c: Record<NivelPrazo, number> = { VENCIDO: 0, PROXIMO: 0, EM_DIA: 0, SEM_REGISTRO: 0 };
    linhas.forEach((l) => { c[l.prazo.nivel]++; });
    return c;
  }, [linhas]);

  const visiveis = useMemo(() => linhas
    .filter((l) => (!filtro || l.prazo.nivel === filtro) && casaBusca(l.animal, busca))
    .sort((a, b) => ORDEM_NIVEL.indexOf(a.prazo.nivel) - ORDEM_NIVEL.indexOf(b.prazo.nivel)
      || (a.prazo.diasRestantes ?? 0) - (b.prazo.diasRestantes ?? 0)
      || a.animal.registro.localeCompare(b.animal.registro, 'pt-BR', { numeric: true })),
  [linhas, filtro, busca]);

  const animalAberto = animais.find((a) => a.id === animalAbertoId) ?? null;
  const historicoAberto = registros.filter((r) => r.animalId === animalAbertoId);

  /* ---------------- formulário ---------------- */

  const abrirNovo = (animalId = '') => { setBuscaAnimal(''); setForm(formularioVazio(animalId)); };
  const abrirEdicao = (r: RegistroFerradoria) => { setBuscaAnimal(''); setForm(formularioDe(r)); };
  const mudar = (campo: Partial<Formulario>) => setForm((f) => (f ? { ...f, ...campo } : f));

  const animalDoForm = form ? animais.find((a) => a.id === form.animalId) : undefined;
  const sugestoes = buscaAnimal.trim() ? efetivo.filter((a) => casaBusca(a, buscaAnimal)).slice(0, 6) : [];

  const quantidade = (v: string) => Math.max(0, Math.min(8, Math.round(Number(v) || 0)));

  const salvar = async () => {
    if (!form) return;
    if (!animalDoForm) { toast({ title: 'Escolha o animal', variant: 'destructive' }); return; }
    if (!form.data) { toast({ title: 'Informe a data', variant: 'destructive' }); return; }
    if (form.data > hojeISO()) { toast({ title: 'A data não pode ser no futuro', variant: 'destructive' }); return; }
    const dados: DadosFerradoria = {
      animalId: animalDoForm.id, registro: animalDoForm.registro, nome: animalDoForm.nome,
      servico: form.servico, membros: form.membros, data: form.data,
      ferradurasAnteriores: { quantidade: quantidade(form.antQtd), numeracao: form.antNum.trim().slice(0, 20) },
      ferradurasPosteriores: { quantidade: quantidade(form.posQtd), numeracao: form.posNum.trim().slice(0, 20) },
      ferrador: form.ferrador, observacoes: form.observacoes,
    };
    setSalvando(true);
    try {
      await salvarFerradoria(dados, usuarioId, form.id);
      toast({ title: `Registrado. Próxima revisão em ${formatarDataBR(proximaRevisao(form.data))}.` });
      setForm(null);
      await carregar();
      onAlterado?.();
    } catch (e) {
      console.error('Erro ao salvar ferradoria:', e);
      toast({ title: 'Erro ao salvar', variant: 'destructive' });
    } finally {
      setSalvando(false);
    }
  };

  const excluir = async (r: RegistroFerradoria) => {
    if (!window.confirm('Excluir este registro? Ele deixa de aparecer, mas fica guardado no histórico.')) return;
    try {
      await excluirFerradoria(r, usuarioId);
      await carregar();
      onAlterado?.();
    } catch (e) {
      console.error('Erro ao excluir ferradoria:', e);
      toast({ title: 'Erro ao excluir', variant: 'destructive' });
    }
  };

  /* ---------------- tela ---------------- */

  if (carregando) {
    return <div className="flex justify-center py-16 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin mr-2" />Carregando ferradoria...</div>;
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Rever cada animal {PRAZO_REVISAO_DIAS} dias depois do último serviço.</p>

      {/* Totais por cor; tocar num total filtra a lista. */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {ORDEM_NIVEL.map((n) => (
          <button
            key={n} type="button" aria-pressed={filtro === n}
            onClick={() => setFiltro(filtro === n ? null : n)}
            className={cn('rounded-lg border border-l-8 bg-card p-3 text-left transition-colors hover:bg-accent',
              ESTILO_NIVEL[n].borda, filtro === n && 'ring-2 ring-primary')}
          >
            <span className="block text-2xl font-bold text-foreground">{contagem[n]}</span>
            <span className="text-sm text-muted-foreground">{ESTILO_NIVEL[n].rotulo}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Consultar por nome ou número (ex.: EG 065 ou 65)" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <Button onClick={() => abrirNovo()} disabled={efetivo.length === 0}><Plus className="h-4 w-4 mr-2" />Novo registro</Button>
      </div>

      {efetivo.length === 0 ? (
        <p className="text-center text-muted-foreground py-8">Nenhum animal no cadastro. Importe a relação da cavalhada primeiro.</p>
      ) : visiveis.length === 0 ? (
        <p className="text-center text-muted-foreground py-8">Nenhum animal encontrado.</p>
      ) : (
        <ul className="grid gap-2">
          {visiveis.map(({ animal, ultimo, prazo }) => (
            <li key={animal.id}>
              <button
                type="button" onClick={() => setAnimalAbertoId(animal.id)}
                className={cn('w-full rounded-lg border border-l-8 bg-card p-3 text-left hover:bg-accent transition-colors',
                  'grid grid-cols-[auto_minmax(0,1fr)] sm:grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2',
                  ESTILO_NIVEL[prazo.nivel].borda)}
              >
                <span className="font-mono text-sm font-semibold text-muted-foreground w-16">{animal.registro}</span>
                <span>
                  <span className="block font-semibold text-foreground truncate">{animal.nome}</span>
                  <span className="block text-sm text-muted-foreground">
                    {ultimo
                      ? `${SERVICOS[ultimo.servico]} · ${MEMBROS[ultimo.membros].toLowerCase()} · ${formatarDataBR(ultimo.data)} · rever em ${formatarDataBR(proximaRevisao(ultimo.data))}`
                      : 'Nenhum serviço registrado'}
                  </span>
                </span>
                <SeloPrazo s={prazo} className="col-span-2 sm:col-span-1 justify-self-start sm:justify-self-end" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Histórico de ferradoria de um animal */}
      <Dialog open={!!animalAberto && !form} onOpenChange={(o) => !o && setAnimalAbertoId(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          {animalAberto && (() => {
            const ultimo = ultimos.get(animalAberto.id);
            const prazo = situacaoPrazo(ultimo);
            return (
              <>
                <DialogHeader>
                  <DialogTitle><span className="font-mono text-muted-foreground">{animalAberto.registro}</span> {animalAberto.nome}</DialogTitle>
                  <DialogDescription>Ferradoria</DialogDescription>
                </DialogHeader>
                <div className="rounded-md border p-3 space-y-2">
                  <SeloPrazo s={prazo} />
                  {ultimo && (
                    <p className="text-sm text-foreground flex items-center gap-2">
                      <CalendarClock className="h-4 w-4" />
                      Próxima revisão: <strong>{formatarDataBR(proximaRevisao(ultimo.data))}</strong>
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => abrirNovo(animalAberto.id)}><Plus className="h-4 w-4 mr-2" />Registrar serviço</Button>
                  {onAbrir && <Button variant="outline" onClick={() => { setAnimalAbertoId(null); onAbrir(animalAberto.id); }}>Ficha completa</Button>}
                </div>
                <h3 className="font-semibold text-foreground">Histórico ({historicoAberto.length})</h3>
                {historicoAberto.length === 0
                  ? <p className="text-sm text-muted-foreground">Nenhum serviço registrado.</p>
                  : (
                    <ul className="space-y-2">
                      {historicoAberto.map((r) => (
                        <li key={r.id} className="rounded-md border p-3 text-sm flex gap-2 justify-between">
                          <div className="min-w-0">
                            <p className="font-medium text-foreground">{formatarDataBR(r.data)} · {SERVICOS[r.servico]} · {MEMBROS[r.membros].toLowerCase()}</p>
                            {descreverFerraduras(r) && <p className="text-muted-foreground">{descreverFerraduras(r)}</p>}
                            {r.ferrador && <p className="text-muted-foreground">Ferrador: {r.ferrador}</p>}
                            {r.observacoes && <p className="text-muted-foreground break-words">{r.observacoes}</p>}
                          </div>
                          <div className="flex shrink-0">
                            <Button size="icon" variant="ghost" aria-label="Editar" onClick={() => abrirEdicao(r)}><Pencil className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" aria-label="Excluir" onClick={() => excluir(r)}><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Novo registro / edição */}
      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{form?.id ? 'Editar serviço' : 'Registrar serviço'}</DialogTitle></DialogHeader>
          {form && (
            <div className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="fe-animal">Animal *</Label>
                {animalDoForm ? (
                  <div className="flex items-center justify-between gap-2 rounded-md border p-2">
                    <span className="text-sm text-foreground"><span className="font-mono">{animalDoForm.registro}</span> {animalDoForm.nome}</span>
                    {!form.id && <Button type="button" size="sm" variant="ghost" onClick={() => mudar({ animalId: '' })}>Trocar</Button>}
                  </div>
                ) : (
                  <>
                    <Input id="fe-animal" autoFocus placeholder="Digite o nome ou o número" value={buscaAnimal} onChange={(e) => setBuscaAnimal(e.target.value)} />
                    {sugestoes.length > 0 && (
                      <ul className="rounded-md border divide-y">
                        {sugestoes.map((a) => (
                          <li key={a.id}>
                            <button type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-accent" onClick={() => mudar({ animalId: a.id })}>
                              <span className="font-mono text-muted-foreground">{a.registro}</span> {a.nome}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {buscaAnimal.trim() && sugestoes.length === 0 && <p className="text-sm text-muted-foreground">Nenhum animal encontrado.</p>}
                  </>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="fe-servico">Serviço realizado *</Label>
                <Escolha id="fe-servico" opcoes={SERVICOS} valor={form.servico} onChange={(servico) => mudar({ servico })} />
              </div>

              <div className="space-y-1">
                <Label htmlFor="fe-membros">Membros *</Label>
                <Escolha id="fe-membros" opcoes={MEMBROS} valor={form.membros} onChange={(membros) => mudar({ membros })} />
              </div>

              <div className="space-y-1">
                <Label htmlFor="fe-data">Data *</Label>
                <Input id="fe-data" type="date" max={hojeISO()} value={form.data} onChange={(e) => mudar({ data: e.target.value })} />
                {form.data && (
                  <p className="text-sm text-muted-foreground">Próxima revisão: <strong className="text-foreground">{formatarDataBR(proximaRevisao(form.data))}</strong></p>
                )}
              </div>

              {usaFerraduras(form.servico) && (
                <div className="space-y-3">
                  {incluiAnteriores(form.membros) && (
                    <fieldset className="rounded-md border p-3">
                      <legend className="px-1 text-sm font-semibold">Ferraduras · anteriores</legend>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1"><Label htmlFor="fe-ant-qtd">Quantidade</Label><Input id="fe-ant-qtd" type="number" inputMode="numeric" min={0} max={8} value={form.antQtd} onChange={(e) => mudar({ antQtd: e.target.value })} /></div>
                        <div className="space-y-1"><Label htmlFor="fe-ant-num">Numeração</Label><Input id="fe-ant-num" maxLength={20} placeholder="ex.: 2" value={form.antNum} onChange={(e) => mudar({ antNum: e.target.value })} /></div>
                      </div>
                    </fieldset>
                  )}
                  {incluiPosteriores(form.membros) && (
                    <fieldset className="rounded-md border p-3">
                      <legend className="px-1 text-sm font-semibold">Ferraduras · posteriores</legend>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1"><Label htmlFor="fe-pos-qtd">Quantidade</Label><Input id="fe-pos-qtd" type="number" inputMode="numeric" min={0} max={8} value={form.posQtd} onChange={(e) => mudar({ posQtd: e.target.value })} /></div>
                        <div className="space-y-1"><Label htmlFor="fe-pos-num">Numeração</Label><Input id="fe-pos-num" maxLength={20} placeholder="ex.: 1" value={form.posNum} onChange={(e) => mudar({ posNum: e.target.value })} /></div>
                      </div>
                    </fieldset>
                  )}
                  {form.membros === 'COMPLETO' && <p className="text-xs text-muted-foreground">A numeração dos posteriores pode ser diferente da dos anteriores.</p>}
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor="fe-ferrador">Ferrador</Label>
                <Input id="fe-ferrador" maxLength={120} value={form.ferrador} onChange={(e) => mudar({ ferrador: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fe-obs">Observações</Label>
                <Textarea id="fe-obs" maxLength={2000} value={form.observacoes} onChange={(e) => mudar({ observacoes: e.target.value })} />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setForm(null)}>Cancelar</Button>
            <Button onClick={salvar} disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FerradoriaTab;
