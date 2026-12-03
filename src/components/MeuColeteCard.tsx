import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/firebase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Shield, AlertTriangle, Loader2 } from 'lucide-react';
import { differenceInCalendarDays, format, parseISO, isValid } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const CATEGORIA_COLETE = 'Colete Balístico';
const DIAS_AVISO = 180; // mesmo critério do admin: 6 meses antes avisa

type Colete = {
  id: string;
  numeroSerie?: string;
  vencimento?: string;
  dataFabricacao?: string;
  fabricante?: string;
  modelo?: string;
  tamanhoColete?: string;
  sexo?: string;
  transferido?: boolean;
  baixado?: boolean;
};

type MeuColeteCardProps = {
  policialId?: string;
};

const lerData = (valor?: string) => {
  if (!valor) return null;
  const data = parseISO(valor);
  return isValid(data) ? data : null;
};

const formatarData = (valor?: string) => {
  const data = lerData(valor);
  return data ? format(data, 'dd/MM/yyyy', { locale: ptBR }) : '-';
};

const textoPrazo = (dias: number) => {
  if (dias < 0) return `Vencido há ${Math.abs(dias)} dia${Math.abs(dias) === 1 ? '' : 's'}`;
  if (dias === 0) return 'Vence hoje';
  return `Faltam ${dias} dia${dias === 1 ? '' : 's'}`;
};

const situacao = (vencimento?: string) => {
  const data = lerData(vencimento);
  if (!data) return { tipo: 'indefinido' as const, dias: null };
  const dias = differenceInCalendarDays(data, new Date());
  if (dias < 0) return { tipo: 'vencido' as const, dias };
  if (dias <= DIAS_AVISO) return { tipo: 'proximo' as const, dias };
  return { tipo: 'ok' as const, dias };
};

const ESTILO = {
  vencido: { borda: 'border-red-600', badge: 'bg-red-600 text-white', rotulo: 'VENCIDO' },
  proximo: { borda: 'border-yellow-500', badge: 'bg-yellow-500 text-black', rotulo: 'PRÓXIMO A VENCER' },
  ok: { borda: 'border-green-600', badge: 'bg-green-600 text-white', rotulo: 'DENTRO DA VALIDADE' },
  indefinido: { borda: 'border-border', badge: 'bg-muted text-foreground', rotulo: 'SEM DATA' },
};

const buscarColetesDoPolicial = async (policialId: string): Promise<Colete[]> => {
  const encontrados = new Map<string, Colete>();

  // 1) Vínculo direto no cadastro do material
  const snap = await getDocs(
    query(collection(db, 'materiais_belicos'), where('policialAssociadoId', '==', policialId)),
  );
  snap.docs.forEach(d => {
    const dados = d.data();
    if (dados.categoria === CATEGORIA_COLETE) encontrados.set(d.id, { id: d.id, ...dados } as Colete);
  });

  // 2) Coletes que estão na cautela permanente ativa (caso o vínculo direto falte)
  const cautelas = await getDocs(
    query(
      collection(db, 'cautelas_permanentes'),
      where('policialId', '==', policialId),
      where('status', '==', 'ativa'),
    ),
  );
  const idsDaCautela = cautelas.docs
    .flatMap(c => (c.data().materiais || []) as { materialId?: string; categoria?: string }[])
    .filter(m => m.categoria === CATEGORIA_COLETE && m.materialId && !encontrados.has(m.materialId))
    .map(m => m.materialId as string);

  const extras = await Promise.all(idsDaCautela.map(id => getDoc(doc(db, 'materiais_belicos', id))));
  extras.forEach(d => {
    if (d.exists()) encontrados.set(d.id, { id: d.id, ...d.data() } as Colete);
  });

  return [...encontrados.values()]
    .filter(c => !c.transferido && !c.baixado)
    .sort((a, b) => (a.vencimento || '9999').localeCompare(b.vencimento || '9999'));
};

const MeuColeteCard = ({ policialId }: MeuColeteCardProps) => {
  const [coletes, setColetes] = useState<Colete[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    if (!policialId) {
      setLoading(false);
      return;
    }
    buscarColetesDoPolicial(policialId)
      .then(setColetes)
      .catch(e => {
        console.error('Erro ao buscar colete do policial:', e);
        setErro(true);
      })
      .finally(() => setLoading(false));
  }, [policialId]);

  return (
    <Card className="lg:col-span-3 bg-card border-border shadow-tactical">
      <CardHeader className="pb-3">
        <CardTitle className="text-foreground flex items-center gap-2 text-sm md:text-base">
          <Shield className="h-4 w-4 md:h-5 md:w-5" />
          MEU COLETE BALÍSTICO
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading && (
          <div className="flex justify-center py-4">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}

        {!loading && erro && (
          <p className="text-sm text-muted-foreground text-center py-4">
            Não foi possível carregar os dados do colete. Tente novamente mais tarde.
          </p>
        )}

        {!loading && !erro && coletes.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nenhum colete vinculado a você. Procure a reserva/logística.
          </p>
        )}

        {!loading && !erro && coletes.map(colete => {
          const { tipo, dias } = situacao(colete.vencimento);
          const estilo = ESTILO[tipo];
          return (
            <div key={colete.id} className={`rounded-lg border-2 ${estilo.borda} p-3 md:p-4 bg-muted`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Data de vencimento
                  </p>
                  <p className="text-2xl md:text-3xl font-bold text-foreground">
                    {formatarData(colete.vencimento)}
                  </p>
                  {dias !== null && (
                    <p className="text-sm font-medium text-foreground">{textoPrazo(dias)}</p>
                  )}
                </div>
                <Badge className={`${estilo.badge} text-xs`}>{estilo.rotulo}</Badge>
              </div>

              {tipo !== 'ok' && tipo !== 'indefinido' && (
                <div className="flex items-start gap-2 mb-3 text-sm text-foreground">
                  <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                  <span>
                    {tipo === 'vencido'
                      ? 'Seu colete está vencido. Procure a reserva/logística para a troca.'
                      : 'Seu colete vence em breve. Procure a reserva/logística para programar a troca.'}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
                <div><strong>Nº Série:</strong> {colete.numeroSerie || 'S/N'}</div>
                <div><strong>Fabricante:</strong> {colete.fabricante || '-'}</div>
                {colete.modelo && <div><strong>Modelo:</strong> {colete.modelo}</div>}
                <div><strong>Tamanho:</strong> {colete.tamanhoColete || '-'}</div>
                {colete.sexo && <div><strong>Sexo:</strong> {colete.sexo}</div>}
                <div><strong>Fabricação:</strong> {formatarData(colete.dataFabricacao)}</div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};

export default MeuColeteCard;
