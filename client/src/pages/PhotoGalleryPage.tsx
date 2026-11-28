import { useMemo, useState } from "react";
import { Image, Search } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Card, EmptyState, ErrorNotice, Field, Input, Loading, PageTitle, Select, formatDate } from "@/components/OrbitUi";
import type { AppUser } from "./OrbitCheckApp";

const kindLabels = { all: "Todos os tipos", checklist: "Checklists", inspection: "Inspeções", nonconformity: "Inconformidades" } as const;
const recordLabels = { checklist: "Checklist", inspection: "Inspeção", nonconformity: "Inconformidade" } as const;

type PhotoKind = keyof typeof kindLabels;

export function PhotoGalleryPage({ user }: { user: AppUser }) {
  const manager = user.role === "administrator" || user.role === "supervisor";
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [kind, setKind] = useState<PhotoKind>("all");
  const [userId, setUserId] = useState("");
  const [sectorId, setSectorId] = useState("");
  const [checklistId, setChecklistId] = useState("");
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
    kind,
  };
  const photos = trpc.orbitcheck.reports.photos.useQuery(filter);
  const matchingPhotos = useMemo(() => (photos.data ?? []).filter(photo =>
    `${photo.caption ?? ""} ${photo.checklistTitle ?? ""} ${photo.recordTitle ?? ""} ${photo.ownerName ?? ""}`
      .toLocaleLowerCase("pt-BR").includes(search.trim().toLocaleLowerCase("pt-BR"))), [photos.data, search]);

  return <div className="oc-page-content oc-gallery-page">
    <PageTitle eyebrow="EVIDÊNCIAS" title="Galeria de fotos" description="Consulte fotos anexadas a checklists, inspeções e inconformidades, respeitando seu acesso aos registros." action={<span className="oc-count-tile"><b>{matchingPhotos.length}</b><small>fotos no filtro</small></span>} />
    <Card className="oc-gallery-filters">
      <div className="oc-gallery-filter-grid">
        <Field label="De"><Input type="date" value={from} onChange={event => setFrom(event.target.value)} /></Field>
        <Field label="Até"><Input type="date" value={to} onChange={event => setTo(event.target.value)} /></Field>
        <Field label="Tipo"><Select value={kind} onChange={event => setKind(event.target.value as PhotoKind)}>{Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></Field>
        {manager && <Field label="Responsável"><Select value={userId} onChange={event => setUserId(event.target.value)}><option value="">Todas as pessoas</option>{people.data?.map(person => <option key={person.id} value={person.id}>{person.displayName}</option>)}</Select></Field>}
        <Field label="Setor"><Select value={sectorId} onChange={event => setSectorId(event.target.value)}><option value="">Todos os setores</option>{sectors.data?.map(sector => <option key={sector.id} value={sector.id}>{sector.name}</option>)}</Select></Field>
        <Field label="Checklist"><Select value={checklistId} onChange={event => setChecklistId(event.target.value)}><option value="">Todos os checklists</option>{checklists.data?.map(checklist => <option key={checklist.id} value={checklist.id}>{checklist.title}</option>)}</Select></Field>
      </div>
    </Card>
    <div className="oc-gallery-toolbar">
      <div className="oc-search"><Search size={17} /><Input aria-label="Buscar fotos" placeholder="Buscar legenda, título ou pessoa" value={search} onChange={event => setSearch(event.target.value)} /></div>
      <span className="oc-gallery-result-count">{matchingPhotos.length} {matchingPhotos.length === 1 ? "foto" : "fotos"}</span>
    </div>
    {photos.isLoading ? <Loading label="Carregando fotos" /> : photos.isError ? <ErrorNotice message={photos.error.message || "Não foi possível carregar as fotos."} onRetry={() => void photos.refetch()} /> : matchingPhotos.length === 0 ?
      <Card className="oc-gallery-empty"><EmptyState icon={<Image size={22} />} title={search ? "Nenhuma foto encontrada" : "Nenhuma foto neste período"} detail={search ? "Tente outro termo ou ajuste os filtros." : "Ajuste os filtros ou consulte novamente após novas evidências serem anexadas."} /></Card> :
      <div className="oc-gallery-grid" aria-label="Fotos encontradas">
        {matchingPhotos.map(photo => {
          const title = photo.recordTitle || photo.checklistTitle || photo.itemLabel || recordLabels[photo.recordType];
          const accessibleName = photo.caption || photo.fileName || title;
          return <article className="oc-gallery-card" key={photo.id}>
            <a className="oc-gallery-image-link" href={photo.url} target="_blank" rel="noreferrer" aria-label={`Abrir imagem privada: ${accessibleName}`}>
              <img className="oc-gallery-image" src={photo.url} alt={accessibleName} loading="lazy" />
            </a>
            <div className="oc-gallery-card-content">
              <p className="oc-gallery-caption">{photo.caption || photo.fileName}</p>
              <p className="oc-gallery-record">{recordLabels[photo.recordType]} · {title}</p>
              {photo.itemLabel && photo.itemLabel !== title && <p className="oc-gallery-item">{photo.itemLabel}</p>}
              {photo.observation && <p className="oc-gallery-observation">{photo.observation}</p>}
              <div className="oc-gallery-meta"><span>{photo.ownerName || "Responsável não informado"}</span><span>{photo.sectorName || "Sem setor"}</span><time dateTime={new Date(photo.createdAt).toISOString()}>{formatDate(photo.createdAt)}</time></div>
            </div>
          </article>;
        })}
      </div>
    }
  </div>;
}
