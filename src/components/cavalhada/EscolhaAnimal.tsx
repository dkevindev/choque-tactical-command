import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { casaBusca } from '@/lib/ferradoria';

interface Animal { id: string; nome: string; registro: string }

interface Props {
  id: string;
  /** Animais que podem ser escolhidos. */
  opcoes: Animal[];
  /** Animal já escolhido, se houver. */
  escolhido?: Animal;
  onChange: (id: string) => void;
  /** Não deixa trocar o animal. */
  fixo?: boolean;
  autoFocus?: boolean;
}

/** Escolha do animal digitando o nome ou o número, em vez de rolar a lista inteira. */
const EscolhaAnimal = ({ id, opcoes, escolhido, onChange, fixo, autoFocus }: Props) => {
  const [busca, setBusca] = useState('');
  const sugestoes = busca.trim() ? opcoes.filter((a) => casaBusca(a, busca)).slice(0, 6) : [];

  if (escolhido) {
    return (
      <div className="flex min-h-11 items-center justify-between gap-2 rounded-md border px-3 py-1">
        <span className="text-sm text-foreground"><span className="font-mono">{escolhido.registro}</span> {escolhido.nome}</span>
        {!fixo && (
          <Button type="button" size="sm" variant="ghost" className="max-sm:h-11" onClick={() => { setBusca(''); onChange(''); }}>Trocar</Button>
        )}
      </div>
    );
  }

  return (
    <>
      <Input id={id} autoFocus={autoFocus} autoComplete="off" placeholder="Digite o nome ou o número" value={busca} onChange={(e) => setBusca(e.target.value)} />
      {sugestoes.length > 0 && (
        <ul className="rounded-md border divide-y">
          {sugestoes.map((a) => (
            <li key={a.id}>
              <button type="button" className="min-h-11 w-full px-3 py-2 text-left text-sm hover:bg-accent" onClick={() => onChange(a.id)}>
                <span className="font-mono text-muted-foreground">{a.registro}</span> {a.nome}
              </button>
            </li>
          ))}
        </ul>
      )}
      {busca.trim() && sugestoes.length === 0 && <p className="text-sm text-muted-foreground">Nenhum animal encontrado.</p>}
    </>
  );
};

export default EscolhaAnimal;
