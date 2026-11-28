import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { X } from "lucide-react";

export function Button({ variant = "primary", size = "md", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" }) {
  return <button className={`oc-btn oc-btn-${variant} oc-btn-${size} ${className}`} {...props} />;
}
export function Input(props: InputHTMLAttributes<HTMLInputElement>) { return <input {...props} className={`oc-input ${props.className ?? ""}`} />; }
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) { return <select {...props} className={`oc-input oc-select ${props.className ?? ""}`} />; }
export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea {...props} className={`oc-input oc-textarea ${props.className ?? ""}`} />; }
export function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return <label className={`oc-field ${className}`}><span className="oc-field-label">{label}</span>{children}{hint && <span className="oc-field-hint">{hint}</span>}</label>;
}
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "warn" | "danger" | "blue" }) {
  return <span className={`oc-badge oc-badge-${tone}`}><i />{children}</span>;
}
export function PageTitle({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="oc-page-title"><div>{eyebrow && <div className="oc-eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="oc-page-action">{action}</div>}</div>;
}
export function Card({ children, className = "", ...props }: { children: ReactNode; className?: string; [key: string]: unknown }) {
  return <section className={`oc-card ${className}`} {...props}>{children}</section>;
}
export function SectionHeading({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <div className="oc-section-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>;
}
export function EmptyState({ icon, title, detail, action }: { icon: ReactNode; title: string; detail: string; action?: ReactNode }) {
  return <div className="oc-empty"><div className="oc-empty-icon">{icon}</div><strong>{title}</strong><p>{detail}</p>{action}</div>;
}
export function Modal({ title, subtitle, onClose, children, wide = false }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return <div className="oc-overlay" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><section className={`oc-modal ${wide ? "oc-modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}><div className="oc-modal-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="oc-icon-btn" type="button" onClick={onClose} aria-label="Fechar"><X size={19} /></button></div>{children}</section></div>;
}
export function Loading({ label = "Carregando dados" }: { label?: string }) { return <div className="oc-loading"><span className="oc-spinner" />{label}</div>; }
export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) { return <div className="oc-error" role="alert"><span>{message}</span>{onRetry && <button type="button" onClick={onRetry}>Tentar novamente</button>}</div>; }
export function formatDate(value?: Date | string | null, options?: Intl.DateTimeFormatOptions) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("pt-BR", options ?? { dateStyle: "short", timeStyle: "short" });
}
