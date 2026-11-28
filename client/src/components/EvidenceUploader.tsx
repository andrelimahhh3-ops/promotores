import { useRef, useState } from "react";
import { ArrowUpRight, Camera, Circle, ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button, Input, Loading } from "@/components/OrbitUi";

export function EvidenceUploader({ targetKind, targetId }: { targetKind: "finding" | "answer"; targetId: number }) {
  const utils = trpc.useUtils();
  const inputRef = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState("");
  const [marker, setMarker] = useState<"circle" | "arrow">("circle");
  const [busy, setBusy] = useState(false);
  const query = trpc.orbitcheck.evidence.list.useQuery({ targetKind, targetId });
  const upload = trpc.orbitcheck.evidence.upload.useMutation({
    onSuccess: async () => { toast.success("Evidência armazenada."); setCaption(""); await utils.orbitcheck.evidence.list.invalidate({ targetKind, targetId }); if (inputRef.current) inputRef.current.value = ""; },
    onError: e => toast.error(e.message),
  });
  const sendFile = async (file?: File) => {
    if (!file) return;
    if (!(["image/jpeg", "image/png"].includes(file.type))) { toast.error("Use uma imagem JPG ou PNG."); return; }
    if (file.size > 6 * 1024 * 1024) { toast.error("A imagem deve ter até 6 MB."); return; }
    setBusy(true);
    try {
      const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = () => reject(new Error("Falha ao ler a imagem.")); reader.readAsDataURL(file); });
      await upload.mutateAsync({ targetKind, targetId, fileName: file.name, mimeType: file.type as "image/jpeg" | "image/png", dataBase64: data, caption, mark: { type: marker, x: 0.5, y: 0.5 } });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Falha no upload."); }
    finally { setBusy(false); }
  };
  return <div className="oc-evidence-block"><div className="oc-evidence-heading"><div><b>Evidências fotográficas</b><small>Fotos privadas vinculadas a este registro.</small></div><span><Camera size={15} /> {query.data?.length ?? 0}</span></div>{query.isLoading ? <Loading label="Carregando fotos" /> : query.data?.length ? <div className="oc-evidence-grid">{query.data.map(photo => <figure className="oc-evidence-thumb" key={photo.id}><div className="oc-evidence-image"><img src={photo.url} alt={photo.caption || photo.fileName} loading="lazy" />{photo.mark?.type === "circle" ? <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx={photo.mark.x * 100} cy={photo.mark.y * 100} r="18" /></svg> : photo.mark?.type === "arrow" ? <svg viewBox="0 0 100 100" aria-hidden="true"><path d={`M ${photo.mark.x * 100 - 20} ${photo.mark.y * 100 + 16} L ${photo.mark.x * 100 + 15} ${photo.mark.y * 100 - 14} M ${photo.mark.x * 100 + 15} ${photo.mark.y * 100 - 14} l -2 12 M ${photo.mark.x * 100 + 15} ${photo.mark.y * 100 - 14} l -12 2`} /></svg> : null}</div><figcaption>{photo.caption || photo.fileName}</figcaption></figure>)}</div> : <div className="oc-evidence-empty"><ImagePlus size={18} /><span>Nenhuma foto vinculada ainda.</span></div>}<div className="oc-evidence-add"><Input value={caption} onChange={e => setCaption(e.target.value)} placeholder="Observação da foto (opcional)" maxLength={500} /><select className="oc-input oc-marker-select" value={marker} onChange={e => setMarker(e.target.value as "circle" | "arrow")} aria-label="Marcação na foto"><option value="circle">Círculo</option><option value="arrow">Seta</option></select><input ref={inputRef} type="file" accept="image/jpeg,image/png" className="oc-visually-hidden" onChange={e => void sendFile(e.target.files?.[0])} /><Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>{busy ? <LoaderCircle className="oc-spin" size={15} /> : <Camera size={15} />}{busy ? "Enviando…" : "Adicionar foto"}</Button></div><div className="oc-evidence-hint"><Circle size={11} /> A marcação aparece centralizada; foto máxima de 6 MB.</div></div>;
}
