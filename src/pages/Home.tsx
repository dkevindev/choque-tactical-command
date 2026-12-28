import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Shield, MessageSquare, Truck, Target, Users, FileText, Bot, GraduationCap, UserCog, Crown, Stethoscope, Hammer, LogOut, ChevronRight } from 'lucide-react';
import logoRegimento from '@/assets/logo-regimento.jpg';
import LoginSistema from '@/components/LoginSistema';
import { nomeUsuarioLogado, sairDoSistema, temAcesso } from '@/components/RequireLogin';

const Home = () => {
  const navigate = useNavigate();
  const [sistemaLogin, setSistemaLogin] = useState<any>(null);
  const [usuarioLogado, setUsuarioLogado] = useState(nomeUsuarioLogado);

  const handleSair = () => {
    sairDoSistema();
    setUsuarioLogado(null);
  };

  const systems = [
    {
      id: 'reserva-armamento',
      title: 'RESERVA DE ARMAMENTO',
      description: 'Controle e reserva de armamentos',
      icon: Target,
      route: '/reserva-armamento',
      acessoKey: 'reservaArmamento',
      cor: 'bg-red-500',
      requiresLogin: true
    },
    {
      id: 'guarda-quartel',
      title: 'GUARDA DO QUARTEL',
      description: 'Sistema de controle da guarda',
      icon: Shield,
      route: '/guarda-quartel',
      acessoKey: 'guardaQuartel',
      cor: 'bg-blue-500',
      requiresLogin: true
    },
    {
      id: 'gestao-logistica',
      title: 'GESTÃO E LOGÍSTICA',
      description: 'Sistema administrativo completo',
      icon: Truck,
      route: '/admin-dashboard',
      acessoKey: 'gestaoLogistica',
      cor: 'bg-green-500',
      requiresLogin: true
    },
    {
      id: 'gestao-pessoas',
      title: 'GESTÃO DE PESSOAS',
      description: 'Sistema de gestão de efetivo',
      icon: Users,
      route: '/gestao-pessoas',
      acessoKey: 'gestaoPessoas',
      cor: 'bg-blue-600',
      requiresLogin: true
    },
    {
      id: 'acesso-policial',
      title: 'ACESSO POLICIAL',
      description: 'Portal do policial',
      icon: Users,
      route: '/user-dashboard',
      acessoKey: 'acessoPolicial',
      cor: 'bg-primary',
      requiresLogin: true
    },
    {
      id: 'cavbot',
      title: 'CAVBOT',
      description: 'Assistente virtual inteligente',
      icon: Bot,
      route: '/cavbot',
      acessoKey: 'cavbot',
      cor: 'bg-purple-500',
      requiresLogin: false
    },
    {
      id: 'projetos-sociais-instrutor',
      title: 'INSTRUTORES - PROJETOS',
      description: 'Sistema para instrutores',
      icon: GraduationCap,
      route: '/projetos-sociais/instrutor',
      acessoKey: 'projetosSociais',
      cor: 'bg-orange-500',
      requiresLogin: true
    },
    {
      id: 'projetos-sociais-gestor',
      title: 'GESTORES - PROJETOS',
      description: 'Sistema para gestores',
      icon: UserCog,
      route: '/projetos-sociais/gestor',
      acessoKey: 'projetosSociais',
      cor: 'bg-teal-500',
      requiresLogin: true
    },
    {
      id: 'gestao-comandantes',
      title: 'GESTÃO - COMANDANTES',
      description: 'Painel de inteligência operacional',
      icon: Crown,
      route: '/gestao-comandantes',
      acessoKey: 'gestaoComandantes',
      cor: 'bg-indigo-600',
      requiresLogin: true
    },
    {
      id: 'dmv',
      title: 'DMV',
      description: 'Departamento Médico Veterinário',
      icon: Stethoscope,
      route: '/dmv',
      acessoKey: 'dmv',
      cor: 'bg-emerald-600',
      requiresLogin: true
    },
    {
      id: 'ferradoria',
      title: 'FERRADORIA',
      description: 'Ferrageamento, casqueamento e revisão',
      icon: Hammer,
      route: '/ferradoria',
      acessoKey: 'ferradoria',
      cor: 'bg-amber-700',
      requiresLogin: true
    }
  ];

  const handleSystemAccess = (system: any) => {
    // Já logado e com acesso a este sistema: entra direto, sem pedir login de novo.
    if (system.requiresLogin && temAcesso(system.acessoKey)) {
      navigate(system.route);
      return;
    }
    if (system.requiresLogin) {
      setSistemaLogin({
        id: system.acessoKey,
        nome: system.title,
        descricao: system.description,
        icon: system.icon,
        cor: system.cor,
        rota: system.route,
        acessoKey: system.acessoKey
      });
    } else {
      navigate(system.route);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 font-military">
      <div className="absolute inset-0 bg-gradient-to-br from-tactical-dark via-background to-tactical-medium opacity-90"></div>
      
      <div className="max-w-6xl w-full relative z-10">
        {/* Header */}
        <div className="text-center mb-6 md:mb-12">
          <div className="flex justify-center mb-3 md:mb-6">
            <div className="w-20 h-20 md:w-24 md:h-24 bg-tactical-medium rounded-full p-1 border-2 border-tactical-light overflow-hidden">
              <img 
                src={logoRegimento} 
                alt="1º Regimento Logo" 
                className="w-full h-full object-cover rounded-full"
              />
            </div>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground tracking-wide mb-1 md:mb-4">
            RPMONT
          </h1>
          <p className="text-sm md:text-xl text-muted-foreground font-medium">
            SISTEMA INTEGRADO DE GESTÃO OPERACIONAL
          </p>
          {usuarioLogado && (
            <div className="mt-3 md:mt-6 flex flex-wrap items-center justify-center gap-3">
              <span className="text-sm text-muted-foreground">
                Logado como <strong className="text-foreground">{usuarioLogado}</strong>
              </span>
              <Button variant="outline" size="sm" className="max-md:h-11" onClick={handleSair}>
                <LogOut className="h-4 w-4 mr-2" />
                Sair / trocar usuário
              </Button>
            </div>
          )}
        </div>

        {/* Systems Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-6">
          {systems.map((system) => (
            /* No celular cada sistema é uma linha compacta; no computador, um cartão. */
            <Card 
              key={system.id} 
              className="max-md:grid max-md:grid-cols-[auto_minmax(0,1fr)_auto] max-md:items-center max-md:gap-x-3 max-md:p-3 bg-card border-border shadow-tactical hover:shadow-tactical-glow transition-all duration-300 cursor-pointer"
              onClick={() => handleSystemAccess(system)}
            >
              <CardHeader className="text-center pb-4 max-md:contents">
                <div className="flex justify-center md:mb-4 max-md:row-span-2">
                  <div className="w-12 h-12 md:w-16 md:h-16 bg-tactical-medium rounded-lg p-2.5 md:p-3 border border-tactical-light">
                    <system.icon className="w-full h-full text-tactical-text" />
                  </div>
                </div>
                <CardTitle className="text-base md:text-lg font-bold text-foreground tracking-wide max-md:!m-0 max-md:self-end max-md:text-left max-md:leading-tight">
                  {system.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-center max-md:contents">
                <p className="text-sm text-muted-foreground md:mb-6 max-md:col-start-2 max-md:row-start-2 max-md:self-start max-md:text-left">
                  {system.description}
                </p>
                <Button 
                  aria-label={`Acessar ${system.title}`}
                  className="w-full max-md:col-start-3 max-md:row-span-2 max-md:row-start-1 max-md:h-11 max-md:w-11 max-md:p-0 bg-primary hover:bg-tactical-light text-primary-foreground font-bold py-3 shadow-tactical transition-all duration-200"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSystemAccess(system);
                  }}
                >
                  <span className="max-md:hidden">ACESSAR</span>
                  <ChevronRight className="md:hidden" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Login Modal */}
        {sistemaLogin && (
          <LoginSistema 
            sistema={sistemaLogin} 
            onClose={() => setSistemaLogin(null)} 
          />
        )}

        {/* Footer */}
        <div className="text-center mt-6 md:mt-12">
          <p className="text-xs text-muted-foreground">
            Sistema integrado • RPMONT PM-CE • DKCODE
          </p>
        </div>
      </div>
    </div>
  );
};

export default Home;