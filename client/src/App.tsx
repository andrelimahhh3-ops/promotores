import { Router } from "wouter";
import { Toaster } from "@/components/ui/sonner";
import { trpc } from "@/lib/trpc";
import NotFound from "@/pages/NotFound";
import { ErrorNotice, Loading } from "@/components/OrbitUi";
import { Access } from "@/pages/Access";
import { OrbitCheckApp } from "@/pages/OrbitCheckApp";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

function AppContent() {
  const me = trpc.orbitcheck.auth.me.useQuery(undefined, { retry: false });
  if (me.isLoading) return <div className="oc-screen-state"><Loading label="Abrindo o OrbitCheck" /></div>;
  if (me.error) return <div className="oc-screen-state"><ErrorNotice message="Não foi possível validar sua sessão." onRetry={() => void me.refetch()} /></div>;
  if (me.data) return <OrbitCheckApp user={me.data} />;
  return <Access />;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><Router><Toaster richColors position="top-right" /><AppContent /></Router></ThemeProvider></ErrorBoundary>;
}
