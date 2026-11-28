import { useState } from "react";
import { ArrowRight, CircleCheck, Orbit, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button, ErrorNotice, Field, Input, Loading } from "@/components/OrbitUi";

function BrandPanel() {
  return <aside className="oc-access-brand"><div className="oc-brand-lockup"><span className="oc-brand-mark"><Orbit size={25} /><i /></span><span>Orbit<span>Check</span></span></div><div className="oc-brand-copy"><span className="oc-eyebrow">CONTROLE OPERACIONAL</span><h1>Mais clareza<br />em cada inspeção.</h1><p>Checklists, evidências e ações corretivas em um só fluxo rastreável.</p></div><div className="oc-brand-foot"><ShieldCheck size={16} /> Registros com rastreabilidade</div><div className="oc-brand-grid" /></aside>;
}

export function Access({ initialSetup = false }: { initialSetup?: boolean }) {
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const status = trpc.orbitcheck.setup.status.useQuery(undefined, { retry: 1 });
  const login = trpc.orbitcheck.auth.login.useMutation({
    onSuccess: async () => { await utils.orbitcheck.auth.me.invalidate(); setLocation("/"); },
    onError: e => toast.error(e.message),
  });
  const setup = trpc.orbitcheck.setup.createAdministrator.useMutation({
    onSuccess: async () => { toast.success("Conta administrativa criada."); await utils.orbitcheck.auth.me.invalidate(); await utils.orbitcheck.setup.status.invalidate(); setLocation("/"); },
    onError: e => toast.error(e.message),
  });
  if (status.isLoading) return <div className="oc-access-loading"><Loading /></div>;
  if (status.error) return <div className="oc-access-loading"><ErrorNotice message="Não foi possível acessar o banco de dados." onRetry={() => void status.refetch()} /></div>;
  const needsSetup = Boolean(status.data?.needsAdministrator);
  const showSetup = initialSetup || needsSetup;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (showSetup) {
        if (password !== confirmPassword) { toast.error("As senhas não conferem."); return; }
        await setup.mutateAsync({ username, displayName, password });
      } else await login.mutateAsync({ username, password });
    } finally { setBusy(false); }
  };

  return <main className="oc-access"><BrandPanel /><section className="oc-access-form-wrap"><div className="oc-access-form">
    <div className="oc-access-mobile-brand"><span className="oc-brand-mark"><Orbit size={22} /><i /></span><b>Orbit<span>Check</span></b></div>
    <div className="oc-access-kicker"><span className="oc-status-dot" /> {showSetup ? "PRIMEIRO ACESSO" : "ÁREA SEGURA"}</div>
    <h2>{showSetup ? "Prepare seu espaço" : "Acesse o OrbitCheck"}</h2>
    <p className="oc-access-lead">{showSetup ? "Crie a conta inicial de administrador. O cadastro será fechado após esta etapa." : "Entre com o usuário e a senha fornecidos pela administração."}</p>
    {showSetup && <div className="oc-setup-note"><CircleCheck size={17} /><span>O primeiro cadastro cria o perfil administrador e libera a gestão da equipe.</span></div>}
    <form onSubmit={submit} className="oc-form-stack">
      <Field label="Usuário"><Input autoComplete="username" autoFocus placeholder="ex.: andre.lima" value={username} onChange={e => setUsername(e.target.value)} required minLength={showSetup ? 3 : 1} maxLength={48} /></Field>
      {showSetup && <Field label="Nome de exibição"><Input autoComplete="name" placeholder="Como a equipe verá seu nome" value={displayName} onChange={e => setDisplayName(e.target.value)} required minLength={2} maxLength={120} /></Field>}
      <Field label="Senha" hint={showSetup ? "Use pelo menos 12 caracteres." : undefined}><Input type="password" autoComplete={showSetup ? "new-password" : "current-password"} placeholder={showSetup ? "Mínimo de 12 caracteres" : "Sua senha"} value={password} onChange={e => setPassword(e.target.value)} required minLength={showSetup ? 12 : 1} maxLength={128} /></Field>
      {showSetup && <Field label="Confirme a senha"><Input type="password" autoComplete="new-password" placeholder="Repita a senha" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required minLength={12} maxLength={128} /></Field>}
      <Button type="submit" className="oc-access-submit" disabled={busy || login.isPending || setup.isPending}>{busy ? "Aguarde…" : showSetup ? "Criar administrador" : "Entrar"}<ArrowRight size={17} /></Button>
    </form>
    {!showSetup && <div className="oc-access-help">Acesso gerenciado pelo administrador da sua equipe.</div>}
    {showSetup && !needsSetup && <button className="oc-text-button" onClick={() => setLocation("/entrar")} type="button">Voltar ao login</button>}
  </div><div className="oc-access-legal">OrbitCheck · Registros operacionais protegidos</div></section></main>;
}
