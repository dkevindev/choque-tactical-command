import { useEffect, useState } from 'react';
import StepWizard from './StepWizard';
import LoginUsuarioStep from './LoginUsuarioStep';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Car, Fuel, Truck } from 'lucide-react';
import { buscarViaturasLeves, buscarViaturasPesadas, type ViaturaBasica } from '@/lib/viaturaUtils';
import { type PolicialAuth } from '@/lib/policialAuth';
import { db } from '@/firebase';
import { collection, getDocs, query, where, addDoc } from 'firebase/firestore';
import { toast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { parseNumeroBR } from '@/lib/valesAbastecimento';

type Tipo = 'leve' | 'pesada';

const RegistrarValeWizard = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [pol, setPol] = useState<PolicialAuth | null>(null);
  const [tipo, setTipo] = useState<Tipo | null>(null);
  const [lista, setLista] = useState<ViaturaBasica[]>([]);
  const [loadingVtr, setLoadingVtr] = useState(false);
  const [servicosAbertos, setServicosAbertos] = useState<Record<string, { id: string; motorista?: string }>>({});
  const [sel, setSel] = useState<ViaturaBasica | null>(null);
  const [posto, setPosto] = useState('');
  const [litros, setLitros] = useState('');
  const [valor, setValor] = useState('');
  const [km, setKm] = useState('');
  const [obs, setObs] = useState('');
  const [salvando, setSalvando] = useState(false);

  const totalSteps = 5;
  const labels = ['Login', 'Tipo de Frota', 'Viatura', 'Dados do vale', 'Confirmação'];

  useEffect(() => {
    if (step !== 2 || !tipo) return;
    setLoadingVtr(true);
    (async () => {
      try {
        setLista(tipo === 'pesada' ? await buscarViaturasPesadas(true) : await buscarViaturasLeves(true));
        // Serviço aberto é opcional: só serve para ligar o vale ao serviço em andamento.
        const snap = await getDocs(query(collection(db, 'servicosDiarios'), where('status', '==', 'aberto')));
        const map: Record<string, { id: string; motorista?: string }> = {};
        snap.docs.forEach(d => {
          const data = d.data() as { viaturaId?: string; motorista?: string };
          if (data.viaturaId) map[data.viaturaId] = { id: d.id, motorista: data.motorista };
        });
        setServicosAbertos(map);
      } catch (e) {
        console.error(e);
        toast({ title: 'Erro ao carregar viaturas', variant: 'destructive' });
      } finally { setLoadingVtr(false); }
    })();
  }, [step, tipo]);

  const valorNum = parseNumeroBR(valor);
  const litrosNum = parseNumeroBR(litros);
  const kmNum = parseInt(km.replace(/\D/g, ''));
  const dadosOk = !!posto.trim() && valorNum !== null && valorNum > 0
    && litrosNum !== null && litrosNum > 0 && !isNaN(kmNum) && kmNum > 0;

  const salvar = async () => {
    if (!pol || !sel || !dadosOk) return;
    setSalvando(true);
    try {
      await addDoc(collection(db, 'valesAbastecimento'), {
        servicoId: servicosAbertos[sel.id]?.id || null,
        viaturaId: sel.id,
        cadastro: sel.CADASTRO || null,
        placa: sel.PLACA || null,
        tipoFrota: tipo,
        posto: posto.trim(),
        litros: litrosNum,
        valor: valorNum,
        km: kmNum,
        observacao: obs.trim() || null,
        status: 'PENDENTE',
        ciencia: false,
        registradoEm: new Date().toISOString(),
        registradoPorId: pol.id,
        registradoPorNome: pol.nomeGuerra1 || pol.NOME,
      });
      toast({ title: '✅ Vale de abastecimento registrado' });
      navigate('/sistema');
    } catch (e) {
      console.error(e);
      toast({ title: 'Erro ao registrar vale', variant: 'destructive' });
    } finally { setSalvando(false); }
  };

  if (step === 0) {
    return (
      <StepWizard title="Vale de Abastecimento" step={0} totalSteps={totalSteps} stepLabel={labels[0]} hideNext>
        <LoginUsuarioStep onLogin={(p) => { setPol(p); setStep(1); }} />
      </StepWizard>
    );
  }

  if (step === 1) {
    return (
      <StepWizard title="Tipo de Frota" step={1} totalSteps={totalSteps} stepLabel={labels[1]}
        onBack={() => setStep(0)} hideNext>
        <div className="grid grid-cols-1 gap-4">
          <button onClick={() => { setTipo('leve'); setStep(2); }}
            className="flex items-center gap-4 p-6 rounded-2xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-200">
            <Car className="h-10 w-10 text-sky-600" />
            <div className="text-left">
              <div className="text-lg font-bold">Frota Leve</div>
              <div className="text-sm text-slate-500">Veículos leves</div>
            </div>
          </button>
          <button onClick={() => { setTipo('pesada'); setStep(2); }}
            className="flex items-center gap-4 p-6 rounded-2xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-200">
            <Truck className="h-10 w-10 text-amber-600" />
            <div className="text-left">
              <div className="text-lg font-bold">Frota Pesada</div>
              <div className="text-sm text-slate-500">Caminhões e ônibus</div>
            </div>
          </button>
        </div>
      </StepWizard>
    );
  }

  if (step === 2) {
    return (
      <StepWizard title="Selecionar VTR" step={2} totalSteps={totalSteps} stepLabel={labels[2]}
        onBack={() => setStep(1)} hideNext>
        {loadingVtr ? (
          <div className="text-center text-slate-500 py-8">Carregando viaturas...</div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {lista.map(v => (
              <button key={v.id} onClick={() => { setSel(v); setStep(3); }}
                className="p-4 rounded-xl border-2 text-center bg-sky-50 hover:bg-sky-100 border-sky-200">
                <div className="text-lg font-bold text-sky-800">{v.CADASTRO || v.PLACA}</div>
                <div className="text-xs text-slate-500">{v.PLACA}</div>
                {servicosAbertos[v.id] && (
                  <div className="mt-1 text-[10px] text-emerald-700">Em serviço: {servicosAbertos[v.id].motorista || '-'}</div>
                )}
              </button>
            ))}
            {lista.length === 0 && <div className="col-span-2 text-center text-slate-500 py-6">Nenhuma viatura encontrada.</div>}
          </div>
        )}
      </StepWizard>
    );
  }

  if (step === 3 && sel) {
    return (
      <StepWizard title="Dados do vale" step={3} totalSteps={totalSteps} stepLabel={labels[3]}
        onBack={() => setStep(2)} onNext={() => setStep(4)} nextDisabled={!dadosOk}>
        <div className="space-y-3">
          <div className="p-3 bg-amber-50 rounded-lg text-sm">VTR <strong>{sel.CADASTRO || sel.PLACA}</strong></div>
          <div><Label>Posto *</Label>
            <Input value={posto} onChange={e => setPosto(e.target.value)} className="h-12" placeholder="Nome do posto" /></div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label>Valor (R$) *</Label>
              <Input inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)} className="h-12" placeholder="250,00" /></div>
            <div><Label>Litros *</Label>
              <Input inputMode="decimal" value={litros} onChange={e => setLitros(e.target.value)} className="h-12" placeholder="40,5" /></div>
          </div>
          <div><Label>KM no abastecimento *</Label>
            <Input inputMode="numeric" value={km} onChange={e => setKm(e.target.value)} className="h-12" /></div>
          <div><Label>Observação</Label>
            <Textarea value={obs} onChange={e => setObs(e.target.value)} rows={2} placeholder="Motivo do vale (ex.: cartão sem saldo)" /></div>
        </div>
      </StepWizard>
    );
  }

  if (step === 4 && sel) {
    return (
      <StepWizard title="Confirmação" step={4} totalSteps={totalSteps} stepLabel={labels[4]}
        onBack={() => setStep(3)} onNext={salvar} nextLabel={salvando ? 'Salvando...' : 'Registrar vale'}
        nextDisabled={salvando}>
        <div className="space-y-3 text-sm">
          <div className="flex justify-center mb-2"><Fuel className="h-12 w-12 text-amber-500" /></div>
          <div className="p-3 bg-slate-50 rounded-lg space-y-1">
            <div><strong>VTR:</strong> {sel.CADASTRO || sel.PLACA}</div>
            <div><strong>Posto:</strong> {posto}</div>
            <div><strong>Valor:</strong> R$ {valorNum?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
            <div><strong>Litros:</strong> {litrosNum?.toLocaleString('pt-BR')}</div>
            <div><strong>KM:</strong> {kmNum.toLocaleString('pt-BR')}</div>
          </div>
          <p className="text-xs text-slate-500">O vale fica pendente até a gestão regularizar. O próximo motorista da viatura será avisado.</p>
        </div>
      </StepWizard>
    );
  }

  return null;
};

export default RegistrarValeWizard;
