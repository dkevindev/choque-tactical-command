import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, updateDoc, doc } from 'firebase/firestore';
import { db } from '@/firebase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Fuel, Car, User, Calendar, CheckCircle, Eye } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface Vale {
  id: string;
  cadastro?: string;
  placa?: string;
  posto: string;
  valor: number;
  litros?: number | null;
  km?: number | null;
  observacao?: string | null;
  ciencia?: boolean;
  registradoEm: string;
  registradoPorNome: string;
}

const usuarioLogado = () => {
  try { return JSON.parse(localStorage.getItem('policialLogado') || 'null')?.NOME || 'Admin'; }
  catch { return 'Admin'; }
};

// Alerta em tempo real dos vales de abastecimento ainda não regularizados.
const ValesPendentesAlerta = () => {
  const [vales, setVales] = useState<Vale[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    const q = query(collection(db, 'valesAbastecimento'), where('status', '==', 'PENDENTE'));
    return onSnapshot(q,
      snap => setVales(
        snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Vale, 'id'>) }))
          .sort((a, b) => b.registradoEm.localeCompare(a.registradoEm))
      ),
      err => console.error('Erro ao ouvir vales de abastecimento:', err));
  }, []);

  const atualizar = async (vale: Vale, dados: Record<string, unknown>, msg: string) => {
    try {
      await updateDoc(doc(db, 'valesAbastecimento', vale.id), dados);
      toast({ title: msg });
    } catch (e) {
      console.error(e);
      toast({ title: 'Erro', description: 'Não foi possível atualizar o vale.', variant: 'destructive' });
    }
  };

  if (vales.length === 0) return null;
  const novos = vales.filter(v => !v.ciencia).length;
  const total = vales.reduce((s, v) => s + (Number(v.valor) || 0), 0);

  return (
    <Card className="border-amber-500 bg-amber-500/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-amber-600 flex-wrap">
          <Fuel className="h-5 w-5" />
          Vales de Abastecimento Pendentes ({vales.length})
          {novos > 0 && <Badge variant="destructive">{novos} novo(s)</Badge>}
          <span className="text-sm font-normal text-muted-foreground">
            Total: R$ {total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 max-h-[300px] overflow-y-auto">
          {vales.map(v => (
            <div key={v.id} className={`flex items-start justify-between p-3 bg-background rounded-lg border gap-4 ${!v.ciencia ? 'border-amber-500' : ''}`}>
              <div className="flex-1 min-w-0 space-y-1 text-sm">
                <div className="flex items-center gap-2 flex-wrap">
                  <Car className="h-4 w-4 text-muted-foreground" />
                  <span className="font-semibold">{v.cadastro || '-'} ({v.placa || '-'})</span>
                </div>
                <p>
                  <strong>{v.posto}</strong> • R$ {Number(v.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  {v.litros ? ` • ${v.litros.toLocaleString('pt-BR')} L` : ''}
                  {v.km ? ` • KM ${v.km.toLocaleString('pt-BR')}` : ''}
                </p>
                {v.observacao && <p className="text-muted-foreground">{v.observacao}</p>}
                <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                  <span className="flex items-center gap-1"><User className="h-3 w-3" />{v.registradoPorNome}</span>
                  <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{new Date(v.registradoEm).toLocaleString('pt-BR')}</span>
                </div>
              </div>
              <div className="flex flex-col gap-2 flex-shrink-0">
                {!v.ciencia && (
                  <Button variant="outline" size="sm" className="gap-1"
                    onClick={() => atualizar(v, { ciencia: true, cienciaPor: usuarioLogado(), dataCiencia: new Date().toISOString() }, 'Ciência registrada')}>
                    <Eye className="h-4 w-4" />Ciência
                  </Button>
                )}
                <Button size="sm" className="gap-1"
                  onClick={() => atualizar(v, {
                    status: 'REGULARIZADO', ciencia: true,
                    regularizadoPor: usuarioLogado(), regularizadoEm: new Date().toISOString(),
                  }, 'Vale regularizado')}>
                  <CheckCircle className="h-4 w-4" />Regularizado
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default ValesPendentesAlerta;
