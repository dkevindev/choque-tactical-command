import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { ArrowLeft, Hammer, Loader2 } from 'lucide-react';
import { db } from '@/firebase';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { listarSolipedes, type Solipede } from '@/lib/cavalhada';
import FichaSolipede from '@/components/cavalhada/FichaSolipede';
import { CABECALHO_MOBILE } from '@/components/cavalhada/estilosMobile';
import FerradoriaTab from './FerradoriaTab';

/** Sistema da Ferradoria, na tela inicial ao lado do DMV. Usa os animais do cadastro da cavalhada. */
const FerradoriaSystem = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [usuarioId, setUsuarioId] = useState<string | null>(null);
  const [temDmv, setTemDmv] = useState(false);
  const [animais, setAnimais] = useState<Solipede[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);

  // Confere o acesso no cadastro atual do policial, não no localStorage (que o usuário pode editar).
  useEffect(() => {
    const id = localStorage.getItem('usuarioId');
    if (!id) { navigate('/'); return; }
    getDoc(doc(db, 'policiais', id))
      .then((s) => {
        const acessos = s.data()?.acessos ?? {};
        if (acessos.ferradoria === true || acessos.dmv === true) {
          setTemDmv(acessos.dmv === true);
          setUsuarioId(id);
        } else {
          navigate('/');
        }
      })
      .catch((e) => { console.error('Erro ao verificar acesso à Ferradoria:', e); navigate('/'); });
  }, [navigate]);

  const carregarAnimais = async () => {
    try {
      setAnimais(await listarSolipedes());
    } catch (e) {
      console.error('Erro ao carregar animais:', e);
      toast({ title: 'Erro ao carregar os animais', variant: 'destructive' });
    } finally {
      setCarregando(false);
    }
  };
  useEffect(() => { if (usuarioId) carregarAnimais(); }, [usuarioId]);

  const aposAlterar = async () => {
    await carregarAnimais();
    setVersao((v) => v + 1);
  };

  if (!usuarioId) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Verificando acesso...</div>;

  const selecionado = animais.find((a) => a.id === selecionadoId) ?? null;

  return (
    <div className="min-h-screen bg-background">
      <header className={`bg-card border-b border-border ${CABECALHO_MOBILE}`}>
        <div className="container mx-auto px-4 flex items-center gap-2 h-14 md:h-auto md:gap-4 md:py-4">
          <Button variant="ghost" size="icon" className="max-md:-ml-3 max-md:h-11 max-md:w-11" aria-label="Voltar" onClick={() => navigate('/')}><ArrowLeft className="h-5 w-5" /></Button>
          <Hammer className="h-6 w-6" />
          <div>
            <h1 className="text-lg font-bold leading-tight md:text-xl">FERRADORIA</h1>
            <p className="text-xs text-muted-foreground md:text-sm">Ferrageamento, casqueamento e revisão<span className="max-md:hidden"> · Cavalhada do RPMont</span></p>
          </div>
        </div>
      </header>
      <main className="container mx-auto px-4 py-4 md:py-6">
        {carregando ? (
          <div className="flex justify-center py-20 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin mr-2" />Carregando...</div>
        ) : (
          <FerradoriaTab
            animais={animais}
            usuarioId={usuarioId}
            // A ficha completa (com movimentação do animal) é do DMV.
            onAbrir={temDmv ? setSelecionadoId : undefined}
            onAlterado={() => setVersao((v) => v + 1)}
          />
        )}
      </main>
      {temDmv && (
        <FichaSolipede
          animal={selecionado}
          aberto={!!selecionado}
          onFechar={() => setSelecionadoId(null)}
          onAlterado={aposAlterar}
          versao={versao}
        />
      )}
    </div>
  );
};

export default FerradoriaSystem;
