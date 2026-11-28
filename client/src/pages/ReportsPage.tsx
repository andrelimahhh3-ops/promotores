import { useState } from "react";
import { BarChart3, Download, FileText, Image, Printer, Search } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, formatDate, Input, Loading, PageTitle, Select } from "@/components/OrbitUi";
import type { AppUser } from "./OrbitCheckApp";

const answerStates: Record<string, string> = { conform: "Conforme", nonconform: "Não conforme", not_applicable: "Não se aplica", no_answer: "Sem resposta" };
const recordLabels = { checklist: "Checklist", inspection: "Inspeção", nonconformity: "Inconformidade" } as const;
type ReportFormat = "complete" | "detailed" | "photos";

export function ReportsPage({ user }: { user: AppUser }) {
  const manager = user.role === "administrator" || user.role === "supervisor";
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [userId, setUserId] = useState("");
  const [sectorId, setSectorId] = useState("");
  const [checklistId, setChecklistId] = useState("");
  const [format, setFormat] = useState<ReportFormat>("complete");
  const [search, setSearch] = useState("");
  const people = trpc.orbitcheck.team.directory.useQuery(undefined, { enabled: manager });
  const sectors = trpc.orbitcheck.sectors.list.useQuery();
  const checklists = trpc.orbitcheck.checklists.list.useQuery();
  const filter = {
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(manager && userId ? { userId: Number(userId) } : {}),
    ...(sectorId ? { sectorId: Number(sectorId) } : {}),
    ...(checklistId ? { checklistId: Number(checklistId) } : {}),
  };
  const query = trpc.orbitcheck.reports.list.useQuery(filter, { enabled: format !== "photos" });
  const photoQuery = trpc.orbitcheck.reports.photos.useQuery({ ...filter, kind: "all" }, { enabled: format === "photos" });
  const download = trpc.orbitcheck.reports.exportWord.useMutation({ onSuccess: r => { const a = document.createElement("a"); a.href = `data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,${r.dataBase64}`; a.download = r.fileName; a.click(); toast.success("Relatório Word gerado."); }, onError: e => toast.error(e.message) });
  const rows = (query.data ?? []).filter(row => `${row.checklistTitle ?? ""} ${row.userName ?? ""} ${row.sectorName ?? ""}`.toLocaleLowerCase("pt-BR").includes(search.trim().toLocaleLowerCase("pt-BR")));
  const photos = (photoQuery.data ?? []).filter(photo =>
    `${photo.caption ?? ""} ${photo.checklistTitle ?? ""} ${photo.recordTitle ?? ""} ${photo.itemLabel ?? ""} ${photo.ownerName ?? ""} ${photo.sectorName ?? ""}`
      .toLocaleLowerCase("pt-BR").includes(search.trim().toLocaleLowerCase("pt-BR")));
  const resultCount = format === "photos" ? photos.length : rows.length;
  const listLoading = format !== "photos" && query.isLoading;

  return <div className="oc-page-content">
    <PageTitle eyebrow="ANÁLISE E EXPORTAÇÃO" title="Relatórios" description="Exporte execuções rastreáveis ou somente fotos de evidência para análise e auditoria." action={<span className="oc-count-tile"><b>{resultCount}</b><small>{format === "photos" ? "fotos no filtro" : "execuções no filtro"}</small></span>} />
    <Card className="oc-report-filters"><div className="oc-report-filter-intro"><div className="oc-report-icon"><BarChart3 size={19} /></div><div><b>Parâmetros do relatório</b><small>Selecione o período e o nível de detalhamento.</small></div></div><div className="oc-report-filter-fields">
      <Field label="De"><Input type="date" value={from} onChange={event => setFrom(event.target.value)} /></Field>
      <Field label="Até"><Input type="date" value={to} onChange={event => setTo(event.target.value)} /></Field>
      {manager && <Field label="Responsável"><Select value={userId} onChange={event => setUserId(event.target.value)}><option value="">Todas as pessoas</option>{people.data?.map(person => <option key={person.id} value={person.id}>{person.displayName}</option>)}</Select></Field>}
      <Field label="Setor"><Select value={sectorId} onChange={event => setSectorId(event.target.value)}><option value="">Todos os setores</option>{sectors.data?.map(sector => <option key={sector.id} value={sector.id}>{sector.name}</option>)}</Select></Field>
      <Field label="Checklist"><Select value={checklistId} onChange={event => setChecklistId(event.target.value)}><option value="">Todos os checklists</option>{checklists.data?.map(checklist => <option key={checklist.id} value={checklist.id}>{checklist.title}</option>)}</Select></Field>
      <Field label="Conteúdo"><Select value={format} onChange={event => setFormat(event.target.value as ReportFormat)}><option value="complete">Completo com evidências</option><option value="detailed">Detalhado para auditoria</option><option value="photos">Somente fotos do período</option></Select></Field>
      <div className="oc-report-actions"><Button variant="secondary" disabled={!resultCount || listLoading || (format === "photos" && photoQuery.isLoading)} onClick={() => window.print()}><Printer size={15} /> Imprimir / PDF</Button><Button disabled={!resultCount || download.isPending || (format === "photos" && photoQuery.isLoading)} onClick={() => download.mutate({ ...filter, format })}><Download size={15} />{download.isPending ? "Gerando…" : format === "photos" ? "Exportar Word com fotos" : "Exportar Word"}</Button></div>
    </div></Card>
    <div className="oc-toolbar"><div className="oc-search"><Search size={17} /><Input placeholder={format === "photos" ? "Filtrar por legenda, título, pessoa ou setor" : "Filtrar lista por checklist, pessoa ou setor"} value={search} onChange={event => setSearch(event.target.value)} /></div><span className="oc-result-count">{format === "photos" ? `${photos.length} fotos no período selecionado` : "Até 100 execuções mais recentes"}</span></div>
    {format === "photos" ? photoQuery.isLoading ? <Loading label="Preparando fotos do período" /> : photoQuery.isError ? <ErrorNotice message={photoQuery.error.message || "Não foi possível carregar as fotos."} onRetry={() => void photoQuery.refetch()} /> : photos.length ? <div className="oc-evidence-grid">{photos.map(photo => <Card className="oc-report-photo-card" key={photo.id}><figure className="oc-evidence-thumb"><div className="oc-evidence-image"><img src={photo.url} alt={photo.caption || photo.fileName} loading="lazy" /></div><figcaption>{photo.caption || photo.fileName}</figcaption></figure><div className="oc-report-photo-meta"><b>{photo.recordTitle || photo.checklistTitle || recordLabels[photo.recordType]}</b><span>{recordLabels[photo.recordType]} · {photo.itemLabel || "Evidência"}</span><span>{photo.ownerName || "—"} · {photo.sectorName || "Sem setor"}</span><time dateTime={new Date(photo.createdAt).toISOString()}>{formatDate(photo.createdAt)}</time>{photo.observation && <p>{photo.observation}</p>}</div></Card>)}</div> : <Card><EmptyState icon={<Image size={22} />} title={search ? "Nenhuma foto encontrada" : "Nenhuma foto no período"} detail={search ? "Tente outro termo ou ajuste os filtros escolhidos." : "As fotos de checklists, inspeções e inconformidades aparecerão aqui quando estiverem dentro do período e dos filtros selecionados."} /></Card>
      : listLoading ? <Loading label="Preparando relatórios" /> : query.isError ? <ErrorNotice message={query.error.message || "Não foi possível carregar os relatórios."} onRetry={() => void query.refetch()} /> : <Card className="oc-table-card">{rows.length ? <div className="oc-table-scroll"><table className="oc-table"><thead><tr><th>Checklist</th><th>Responsável</th><th>Setor</th><th>Execução</th><th>Respostas</th><th>Data</th><th>Status</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td><div className="oc-table-primary">{row.checklistTitle ?? "Checklist"}</div><small>OC-{String(row.id).padStart(4, "0")}</small></td><td>{row.userName ?? "—"}</td><td>{row.sectorName ?? "—"}</td><td>{row.runType === "opening" ? "Abertura" : row.runType === "closing" ? "Fechamento" : "Avulsa"}</td><td>{row.answers.length} respostas <span className="oc-report-photo-count"><Image size={13} />{row.answers.reduce((count, answer) => count + answer.photos.length, 0)}</span></td><td>{formatDate(row.startedAt)}</td><td><Badge tone={row.status === "completed" ? "good" : "warn"}>{row.status === "completed" ? "Concluído" : "Em andamento"}</Badge></td></tr>)}</tbody></table></div> : <EmptyState icon={<FileText size={22} />} title={search ? "Nenhuma execução encontrada" : "Nenhuma execução para exportar"} detail={search ? "Ajuste a busca ou os filtros escolhidos." : "Ajuste os filtros ou conclua um checklist para começar a gerar relatórios."} />}</Card>}
    <div className="oc-report-print"><h1>OrbitCheck · {format === "photos" ? "Fotos do período" : format === "detailed" ? "Relatório detalhado" : "Relatório completo"}</h1><p>Período: {from || "sem início"} — {to || "sem fim"} · Gerado em {new Date().toLocaleString("pt-BR")}</p>{format === "photos" ? photos.map(photo => <article key={photo.id}><h2>{photo.recordTitle || photo.checklistTitle || recordLabels[photo.recordType]}</h2><p>{recordLabels[photo.recordType]}{photo.itemLabel ? ` · ${photo.itemLabel}` : ""} · Responsável: {photo.ownerName || "—"} · Setor: {photo.sectorName || "Sem setor"} · Data da foto: {formatDate(photo.createdAt)}</p>{photo.caption && <p>Legenda: {photo.caption}</p>}{photo.observation && <p>Observação: {photo.observation}</p>}<figure><img src={photo.url} alt={photo.caption || photo.fileName} /><figcaption>{photo.caption || photo.fileName}</figcaption></figure></article>) : rows.map(row => <article key={row.id}><h2>{row.checklistTitle ?? "Checklist"}</h2>{format === "detailed" && <p>Responsável: {row.userName ?? "—"} · Setor: {row.sectorName ?? "—"} · Início: {formatDate(row.startedAt)} · Tipo: {row.runType}</p>}{row.answers.map(answer => <section key={answer.id}><h3>{answer.label} — {answerStates[answer.state] ?? answer.state}</h3>{answer.value && <p>Resposta: {answer.value}</p>}{answer.observation && <p>Observação: {answer.observation}</p>}{answer.photos.map(photo => <figure key={photo.id}><img src={photo.url} alt={photo.caption ?? photo.fileName} /><figcaption>{photo.caption ?? photo.fileName}</figcaption></figure>)}</section>)}</article>)}</div>
  </div>;
}
