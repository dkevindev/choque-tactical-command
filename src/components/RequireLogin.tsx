import { Navigate } from "react-router-dom";

/**
 * Bloqueia acesso direto por URL a sistemas internos.
 * Usa a mesma sessão e as mesmas permissões do login da página inicial (localStorage 'user' + acessos).
 */
const lerJSON = (k: string) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };

export const temAcesso = (acessoKey: string) => {
  const user = lerJSON("user");
  if (user?.id) {
    if (acessoKey === "acessoPolicial") return true;
    return !!user.acessos?.[acessoKey];
  }
  // Sessão do login antigo (LoginGestao)
  const antigo = lerJSON("policialLogado");
  if (antigo?.id) {
    if (acessoKey === "acessoPolicial") return true;
    return ["gestaoLogistica", "gestaoPessoas"].includes(acessoKey) && ["admin", "gestor"].includes(antigo.perfil);
  }
  return false;
};

/** Nome de quem está logado neste navegador, ou null se não houver ninguém. */
export const nomeUsuarioLogado = (): string | null => {
  const user = lerJSON("user") || lerJSON("policialLogado");
  if (!user?.id) return null;
  return user["NOME DE GUERRA"] || user.NOME || user.nome || "Usuário";
};

/** Encerra a sessão: o próximo acesso pede matrícula e senha de novo. */
export const sairDoSistema = () => {
  ["user", "usuarioId", "policialLogado"].forEach((k) => localStorage.removeItem(k));
};

const RequireLogin = ({ children, acessoKey }: { children: JSX.Element; acessoKey: string }) =>
  temAcesso(acessoKey) ? children : <Navigate to="/" replace />;

export default RequireLogin;
