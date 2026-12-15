import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/firebase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { RefreshCw, Smartphone } from 'lucide-react';
import { buscarTodasViaturas } from '@/lib/viaturaUtils';
import {
  CATEGORIA_SMART,
  criarBuscaViaturaPeloNome,
  cruzarSmartComServico,
  hojeLocal,
  limitesDoDia,
  type LinhaFiscalizacao,
  type RetiradaSmart,
  type ServicoIniciado,
  type SituacaoViatura,
} from '@/lib/fiscalizacaoViaturas';

type SmartCadastrado = {
  viaturaId?: string;
  viaturaCadastro?: string;
  nome: string;
  numeroSerie?: string;
};

const ROTULO: Record<SituacaoViatura, { texto: string; classe: string }> = {
  em_servico: { texto: 'Entrou de serviço', classe: 'bg-emerald-600 hover:bg-emerald-600 text-white' },
  smart_sem_servico: { texto: 'Smart retirado, serviço NÃO iniciado', classe: 'bg-red-600 hover:bg-red-600 text-white' },
  servico_sem_smart: { texto: 'Serviço sem retirada do smart', classe: 'bg-amber-500 hover:bg-amber-500 text-white' },
};

const hora = (d?: Date | string) => {
  if (!d) return '-';
  const data = typeof d === 'string' ? new Date(d) : d;
  return data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
};

type BuscaPeloNome = ReturnType<typeof criarBuscaViaturaPeloNome>;

/** Smarts = acessórios com viatura escolhida no cadastro ou com nome "SMART - <viatura>". */
const carregarSmarts = async (buscarPeloNome: BuscaPeloNome) => {
  const snap = await getDocs(query(collection(db, 'materiais_belicos'), where('categoria', '==', CATEGORIA_SMART)));
  const porId = new Map<string, SmartCadastrado>();
  snap.docs.forEach(d => {
    const material = d.data() as SmartCadastrado;
    const peloNome = material.viaturaId ? undefined : buscarPeloNome(material.nome);
    if (material.viaturaId) porId.set(d.id, material);
    else if (peloNome) porId.set(d.id, { ...material, viaturaId: peloNome.id, viaturaCadastro: peloNome.CADASTRO || peloNome.PLACA });
  });
  return porId;
};

type ItemCautela = {
  materialId?: string;
  categoria?: string;
  nome?: string;
  numeroSerie?: string;
  viaturaId?: string;
  viaturaCadastro?: string;
};

type CautelaDoc = {
  status?: string;
  postoGrad?: string;
  policialNome?: string;
  policialNomeGuerra?: string;
  dataCautela?: { toDate?: () => Date } | Date | string;
  materiais?: ItemCautela[];
};

const dataDaCautela = (valor: CautelaDoc['dataCautela']) => {
  if (valor && typeof valor === 'object' && 'toDate' in valor && valor.toDate) return valor.toDate();
  return new Date(valor as Date | string);
};

const nomeDoPolicial = (c: CautelaDoc) =>
  [c.postoGrad, c.policialNomeGuerra || c.policialNome].filter(Boolean).join(' ') || 'não identificado';

/** Cautelas do dia que têm smart: cada smart vira uma retirada ligada à viatura. */
const carregarRetiradas = async (
  inicio: Date,
  fim: Date,
  smarts: Map<string, SmartCadastrado>,
  buscarPeloNome: BuscaPeloNome,
) => {
  const snap = await getDocs(query(
    collection(db, 'cautelas_provisorias'),
    where('dataCautela', '>=', inicio),
    where('dataCautela', '<', fim),
  ));
  const retiradas: RetiradaSmart[] = [];
  snap.docs.forEach(d => {
    const c = d.data() as CautelaDoc;
    if (c.status === 'aguardando_confirmacao') return;
    (c.materiais || []).forEach(m => {
      const cadastrado = m.materialId ? smarts.get(m.materialId) : undefined;
      const peloNome = buscarPeloNome(m.nome);
      const viaturaId = m.viaturaId || cadastrado?.viaturaId || peloNome?.id;
      if (!viaturaId) return;
      retiradas.push({
        viaturaId,
        viaturaCadastro: m.viaturaCadastro || cadastrado?.viaturaCadastro || peloNome?.CADASTRO || peloNome?.PLACA,
        smartNome: m.nome || cadastrado?.nome || 'Smart',
        smartSerie: m.numeroSerie || cadastrado?.numeroSerie,
        policialNome: nomeDoPolicial(c),
        retiradoEm: dataDaCautela(c.dataCautela),
        devolvido: c.status === 'entregue',
      });
    });
  });
  return retiradas;
};

const carregarServicos = async (inicio: Date, fim: Date) => {
  const snap = await getDocs(query(
    collection(db, 'servicosDiarios'),
    where('iniciadoEm', '>=', inicio.toISOString()),
    where('iniciadoEm', '<', fim.toISOString()),
  ));
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }) as ServicoIniciado)
    .filter(s => s.viaturaId);
};

const FiscalizacaoViaturasPage = () => {
  const [dia, setDia] = useState(hojeLocal());
  const [linhas, setLinhas] = useState<LinhaFiscalizacao[]>([]);
  const [totalSmarts, setTotalSmarts] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setLoading(true);
    setErro('');
    try {
      const { inicio, fim } = limitesDoDia(dia);
      const buscarPeloNome = criarBuscaViaturaPeloNome(await buscarTodasViaturas(true));
      const smarts = await carregarSmarts(buscarPeloNome);
      const [retiradas, servicos] = await Promise.all([
        carregarRetiradas(inicio, fim, smarts, buscarPeloNome),
        carregarServicos(inicio, fim),
      ]);
      setTotalSmarts(smarts.size);
      setLinhas(cruzarSmartComServico(retiradas, servicos));
    } catch (e) {
      console.error('Erro na fiscalização de viaturas:', e);
      setErro('Não foi possível carregar os dados. Tente atualizar.');
    } finally {
      setLoading(false);
    }
  }, [dia]);

  useEffect(() => { carregar(); }, [carregar]);

  const contagem = useMemo(() => {
    const por = (s: SituacaoViatura) => linhas.filter(l => l.situacao === s).length;
    return {
      deveriam: linhas.filter(l => l.retirada).length,
      entraram: por('em_servico'),
      faltando: por('smart_sem_servico'),
      semSmart: por('servico_sem_smart'),
    };
  }, [linhas]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 flex-wrap">
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5" />
            Fiscalização de entrada em serviço
          </CardTitle>
          <div className="flex items-center gap-2">
            <Input type="date" value={dia} onChange={e => setDia(e.target.value)} className="w-44" />
            <Button variant="outline" onClick={carregar} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Atualizar
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            A viatura só entra de serviço se o smart dela for retirado na reserva. Cada smart entregue pelo armeiro
            conta como uma viatura que deveria entrar de serviço; o painel confere se ela abriu o serviço no sistema.
          </p>
          {totalSmarts === 0 && (
            <p className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-900">
              Nenhum smart reconhecido. Os smarts precisam estar em "{CATEGORIA_SMART}" com o nome no padrão
              "SMART - CAV 18" (o que vem depois de SMART deve ser o cadastro da viatura). Se o nome não bater,
              edite o smart e escolha a viatura no campo próprio.
            </p>
          )}
          {erro && <p className="p-3 rounded-lg border border-red-300 bg-red-50 text-red-800">{erro}</p>}
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Resumo titulo="Deveriam entrar (smart retirado)" valor={contagem.deveriam} />
        <Resumo titulo="Entraram de serviço" valor={contagem.entraram} cor="text-emerald-600" />
        <Resumo titulo="Smart retirado sem serviço" valor={contagem.faltando} cor="text-red-600" />
        <Resumo titulo="Serviço sem smart" valor={contagem.semSmart} cor="text-amber-600" />
      </div>

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Viatura</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead>Smart retirado</TableHead>
                <TableHead>Retirado por</TableHead>
                <TableHead>Serviço iniciado</TableHead>
                <TableHead>Motorista</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {linhas.map(l => (
                <TableRow key={l.viaturaId}>
                  <TableCell className="font-semibold">{l.identificacao}</TableCell>
                  <TableCell>
                    <Badge className={ROTULO[l.situacao].classe}>{ROTULO[l.situacao].texto}</Badge>
                  </TableCell>
                  <TableCell>
                    {l.retirada ? (
                      <>
                        {hora(l.retirada.retiradoEm)}
                        {l.retirada.devolvido && <span className="ml-2 text-xs text-muted-foreground">(devolvido)</span>}
                      </>
                    ) : '-'}
                  </TableCell>
                  <TableCell>{l.retirada?.policialNome || '-'}</TableCell>
                  <TableCell>{l.servico ? hora(l.servico.iniciadoEm) : '-'}</TableCell>
                  <TableCell>{l.servico?.motorista || '-'}</TableCell>
                </TableRow>
              ))}
              {!loading && linhas.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    Nenhum smart retirado nem serviço iniciado neste dia.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

const Resumo = ({ titulo, valor, cor = 'text-foreground' }: { titulo: string; valor: number; cor?: string }) => (
  <Card>
    <CardContent className="pt-6">
      <div className={`text-3xl font-bold ${cor}`}>{valor}</div>
      <div className="text-xs text-muted-foreground mt-1">{titulo}</div>
    </CardContent>
  </Card>
);

export default FiscalizacaoViaturasPage;
