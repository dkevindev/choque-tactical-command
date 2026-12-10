import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/firebase';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface Vale {
  id: string;
  cadastro?: string | null;
  placa?: string | null;
  posto: string;
  valor: number;
  litros?: number | null;
  km?: number | null;
  observacao?: string | null;
  status: 'PENDENTE' | 'REGULARIZADO';
  registradoEm: string;
  registradoPorNome: string;
  regularizadoPor?: string;
  regularizadoEm?: string;
}

const fmtR$ = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtData = (iso?: string) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '-');

const HistoricoValesPage = () => {
  const [vales, setVales] = useState<Vale[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);
  const [viatura, setViatura] = useState('');
  const [mes, setMes] = useState(new Date().toISOString().slice(0, 7)); // "AAAA-MM"
  const [status, setStatus] = useState('');

  useEffect(() => {
    getDocs(collection(db, 'valesAbastecimento'))
      .then(snap => setVales(
        snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Vale, 'id'>) }))
          .sort((a, b) => b.registradoEm.localeCompare(a.registradoEm))))
      .catch(e => { console.error('Erro ao carregar vales:', e); setErro(true); })
      .finally(() => setCarregando(false));
  }, []);

  const viaturas = useMemo(
    () => [...new Set(vales.map(v => v.cadastro || v.placa || '-'))].sort(),
    [vales]);

  const filtrados = vales.filter(v =>
    (!viatura || (v.cadastro || v.placa || '-') === viatura) &&
    (!mes || v.registradoEm.startsWith(mes)) &&
    (!status || v.status === status));

  const totalValor = filtrados.reduce((s, v) => s + (Number(v.valor) || 0), 0);
  const totalLitros = filtrados.reduce((s, v) => s + (Number(v.litros) || 0), 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <Label>Viatura</Label>
          <select value={viatura} onChange={e => setViatura(e.target.value)}
            className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
            <option value="">Todas</option>
            {viaturas.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
        <div>
          <Label>Mês (vazio = todos)</Label>
          <Input type="month" value={mes} onChange={e => setMes(e.target.value)} />
        </div>
        <div>
          <Label>Situação</Label>
          <select value={status} onChange={e => setStatus(e.target.value)}
            className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
            <option value="">Todas</option>
            <option value="PENDENTE">Pendente</option>
            <option value="REGULARIZADO">Regularizado</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card><CardContent className="p-4">
          <p className="text-sm text-muted-foreground">Vales</p>
          <p className="text-2xl font-bold">{filtrados.length}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-sm text-muted-foreground">Total gasto</p>
          <p className="text-2xl font-bold">{fmtR$(totalValor)}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-sm text-muted-foreground">Total de litros</p>
          <p className="text-2xl font-bold">{totalLitros.toLocaleString('pt-BR')} L</p>
        </CardContent></Card>
      </div>

      {carregando ? (
        <p className="text-center text-muted-foreground py-6">Carregando...</p>
      ) : erro ? (
        <p className="text-center text-destructive py-6">Erro ao carregar os vales.</p>
      ) : filtrados.length === 0 ? (
        <p className="text-center text-muted-foreground py-6">Nenhum vale encontrado com esses filtros.</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Viatura</TableHead>
                <TableHead>Posto</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead className="text-right">Litros</TableHead>
                <TableHead className="text-right">KM</TableHead>
                <TableHead>Registrado por</TableHead>
                <TableHead>Situação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtrados.map(v => (
                <TableRow key={v.id}>
                  <TableCell className="whitespace-nowrap">{fmtData(v.registradoEm)}</TableCell>
                  <TableCell>{v.cadastro || v.placa || '-'}</TableCell>
                  <TableCell>
                    {v.posto}
                    {v.observacao && <div className="text-xs text-muted-foreground">{v.observacao}</div>}
                  </TableCell>
                  <TableCell className="text-right">{fmtR$(Number(v.valor) || 0)}</TableCell>
                  <TableCell className="text-right">{v.litros?.toLocaleString('pt-BR') ?? '-'}</TableCell>
                  <TableCell className="text-right">{v.km?.toLocaleString('pt-BR') ?? '-'}</TableCell>
                  <TableCell>{v.registradoPorNome}</TableCell>
                  <TableCell>
                    {v.status === 'REGULARIZADO' ? (
                      <div>
                        <Badge variant="default">Regularizado</Badge>
                        <div className="text-xs text-muted-foreground mt-1">
                          {v.regularizadoPor} • {fmtData(v.regularizadoEm)}
                        </div>
                      </div>
                    ) : (
                      <Badge variant="destructive">Pendente</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
};

export default HistoricoValesPage;
