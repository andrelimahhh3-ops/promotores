import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Activity, AlertTriangle, BarChart3, Camera, CheckSquare, ChevronRight, ClipboardCheck, LayoutDashboard, ListTodo, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Settings2, ShieldCheck, Users, Wrench, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { DashboardPage } from "./DashboardPage";
import { ChecklistsPage } from "./ChecklistsPage";
import { HistoryPage } from "./HistoryPage";
import { FindingsPage } from "./FindingsPage";
import { TasksPage } from "./TasksPage";
import { ReportsPage } from "./ReportsPage";
import { PhotoGalleryPage } from "./PhotoGalleryPage";
import { TeamPage } from "./TeamPage";
import { SettingsPage } from "./SettingsPage";
import { RunPage } from "./RunPage";

export type AppUser = { id: number; username: string; displayName: string; role: "administrator" | "supervisor" | "operational" };
type NavItem = { label: string; href: string; icon: typeof LayoutDashboard; group?: string; roles?: readonly AppUser["role"][] };
const nav: NavItem[] = [
  { label: "Visão geral", href: "/", icon: LayoutDashboard, group: "OPERAÇÃO" },
  { label: "Checklists", href: "/checklists", icon: CheckSquare },
  { label: "Histórico", href: "/historico", icon: ClipboardCheck },
  { label: "Inspeções", href: "/inspecoes", icon: Wrench },
  { label: "Inconformidades", href: "/inconformidades", icon: AlertTriangle },
  { label: "Tarefas", href: "/tarefas", icon: ListTodo },
  { label: "Relatórios", href: "/relatorios", icon: BarChart3, group: "ANÁLISE" },
  { label: "Galeria de fotos", href: "/fotos", icon: Camera },
  { label: "Equipe", href: "/equipe", icon: Users, roles: ["administrator", "supervisor"] },
  { label: "Configurações", href: "/configuracoes", icon: Settings2, roles: ["administrator"] },
];
const pageTitles: Record<string, string> = { "/": "Visão geral", "/checklists": "Checklists", "/historico": "Histórico", "/inspecoes": "Inspeções", "/inconformidades": "Inconformidades", "/tarefas": "Tarefas", "/relatorios": "Relatórios", "/fotos": "Galeria de fotos", "/equipe": "Equipe", "/configuracoes": "Configurações" };

export function OrbitCheckApp({ user }: { user: AppUser }) {
  const [location, setLocation] = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      const preference = window.localStorage.getItem("orbitcheck-sidebar");
      return preference ? preference === "collapsed" : true;
    } catch { return true; }
  });
  const utils = trpc.useUtils();
  const logout = trpc.orbitcheck.auth.logout.useMutation({ onSuccess: async () => { await utils.orbitcheck.auth.me.invalidate(); toast.success("Sessão encerrada."); setLocation("/entrar"); }, onError: e => toast.error(e.message) });
  const allowedNav = nav.filter(item => !item.roles || item.roles.includes(user.role));
  const allowedPaths = new Set(allowedNav.map(i => i.href));
  useEffect(() => {
    try { window.localStorage.setItem("orbitcheck-sidebar", sidebarCollapsed ? "collapsed" : "expanded"); }
    catch { /* Preferências locais podem estar indisponíveis no navegador. */ }
  }, [sidebarCollapsed]);
  useEffect(() => {
    if (location === "/entrar" || location === "/configuracao-inicial") setLocation("/");
    else if (location.startsWith("/execucao/")) return;
    else if (!allowedPaths.has(location)) setLocation("/");
  }, [location, user.role]);
  const exact = location.split("?")[0] || "/";
  const title = location.startsWith("/execucao/") ? "Execução de checklist" : pageTitles[exact] ?? "Visão geral";
  const page = location.startsWith("/execucao/") ? <RunPage runId={Number(location.split("/").pop())} />
    : exact === "/checklists" ? <ChecklistsPage user={user} />
    : exact === "/historico" ? <HistoryPage />
    : exact === "/inspecoes" ? <FindingsPage kind="inspection" user={user} />
    : exact === "/inconformidades" ? <FindingsPage kind="nonconformity" user={user} />
    : exact === "/tarefas" ? <TasksPage user={user} />
    : exact === "/relatorios" ? <ReportsPage user={user} />
    : exact === "/fotos" ? <PhotoGalleryPage user={user} />
    : exact === "/equipe" ? <TeamPage user={user} />
    : exact === "/configuracoes" ? <SettingsPage user={user} />
    : <DashboardPage user={user} onNavigate={setLocation} />;

  return <div className={`oc-app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
    <aside className="oc-sidebar">
      <button className="oc-brand-lockup oc-brand-sidebar" onClick={() => setLocation("/")} aria-label="OrbitCheck início"><span className="oc-brand-mark"><Activity size={22} /><i /></span><span>Orbit<span>Check</span></span></button>
      <div className="oc-workspace-switch" title={sidebarCollapsed ? "Operação principal · Workspace" : undefined}><span className="oc-workspace-icon">O</span><span><b>Operação principal</b><small>Workspace</small></span><ChevronRight size={15} /></div>
      <nav className="oc-nav" aria-label="Navegação principal">{allowedNav.map((item, index) => <div key={item.href}>{item.group && <div className={`oc-nav-group ${index ? "oc-nav-group-spaced" : ""}`}>{item.group}</div>}<button onClick={() => setLocation(item.href)} className={`oc-nav-item ${exact === item.href || (item.href === "/checklists" && location.startsWith("/execucao/")) ? "is-active" : ""}`} aria-label={item.label} title={item.label}><item.icon size={18} strokeWidth={1.8} /><span>{item.label}</span>{item.href === "/inconformidades" && <i className="oc-nav-dot" />}</button></div>)}</nav>
      <div className="oc-sidebar-bottom"><div className="oc-security-note"><ShieldCheck size={16} /><span>Registros protegidos<br /><small>Dados da equipe</small></span></div><button className="oc-nav-item oc-logout" onClick={() => logout.mutate()} disabled={logout.isPending} aria-label="Sair da conta" title="Sair da conta"><LogOut size={17} /><span>Sair da conta</span></button></div>
    </aside>
    <main className="oc-main">
      <header className="oc-topbar"><button type="button" className="oc-icon-btn oc-sidebar-toggle" onClick={() => setSidebarCollapsed(value => !value)} aria-label={sidebarCollapsed ? "Expandir menu lateral" : "Recolher menu lateral"} aria-expanded={!sidebarCollapsed} title={sidebarCollapsed ? "Expandir menu" : "Recolher menu"}>{sidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}</button><div className="oc-mobile-brand"><span className="oc-brand-mark"><Activity size={20} /><i /></span><b>Orbit<span>Check</span></b></div><div className="oc-breadcrumb"><span>OrbitCheck</span><ChevronRight size={14} /><b>{title}</b></div><div className="oc-top-actions"><span className="oc-live-pill"><i /> Ambiente seguro</span><div className="oc-user-chip"><span className="oc-avatar">{user.displayName.slice(0, 1).toUpperCase()}</span><span><b>{user.displayName}</b><small>{user.role === "administrator" ? "Administrador" : user.role === "supervisor" ? "Supervisor" : "Operacional"}</small></span></div></div><button className="oc-icon-btn oc-mobile-menu" onClick={() => setMobileNavOpen(v => !v)} aria-label={mobileNavOpen ? "Fechar navegação" : "Abrir navegação"}>{mobileNavOpen ? <X size={18} /> : <Menu size={18} />}</button></header>
      {mobileNavOpen && <><button className="oc-mobile-nav-backdrop" aria-label="Fechar navegação" onClick={() => setMobileNavOpen(false)} /><nav className="oc-mobile-nav" aria-label="Navegação móvel">{allowedNav.map(item => <button key={item.href} className={`oc-nav-item ${exact === item.href ? "is-active" : ""}`} onClick={() => { setLocation(item.href); setMobileNavOpen(false); }}><item.icon size={18} /><span>{item.label}</span></button>)}<button className="oc-nav-item oc-logout" onClick={() => { logout.mutate(); setMobileNavOpen(false); }}><LogOut size={17} /><span>Sair da conta</span></button></nav></>}
      <div className="oc-page-wrap">{page}</div>
      <footer className="oc-footer"><span>OrbitCheck <b>·</b> Controle operacional</span><span>Dados registrados com rastreabilidade</span></footer>
    </main>
  </div>;
}
