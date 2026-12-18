"use client";

/**
 * The People list's columns: who, how to reach them, where they came from,
 * their contexts, their contact lists, when they joined. Each cell reads the
 * row the people directory service returns.
 */
import WhatsAppAction from "@/components/shared/crm/WhatsAppAction";
import CrmNextActionCell from "@/components/shared/crm/CrmNextActionCell";
import { formatDate } from "@/lib/constants";

const CONTEXT_TONE = { participant: "b", facilitator: "o", learner: "g", founder: "w" };

const dateOf = (value) => (value ? formatDate(new Date(value)) : "—");

export function CameFromCell({ origin, t }) {
  if (!origin) return <span className="text-xs text-[var(--text-secondary)]">—</span>;
  return (
    <div className="min-w-0">
      <p className="text-sm text-[var(--text-primary)] truncate">{origin.label || t(`crm.people.origins.${origin.kind}`)}</p>
      <p className="text-xs text-[var(--text-secondary)]">{t(`crm.people.origins.${origin.kind}`)} · {dateOf(origin.at)}</p>
    </div>
  );
}

export function ContextTags({ contexts, t }) {
  if (!contexts?.length) return <span className="text-xs text-[var(--text-secondary)]">—</span>;
  const kinds = [...new Set(contexts.map((context) => context.kind))];
  return (
    <div className="flex flex-wrap gap-1">
      {kinds.map((kind) => (
        <span key={kind} className={`stf-tag ${CONTEXT_TONE[kind] || ""}`}>{t(`crm.people.contexts.${kind}`)}</span>
      ))}
    </div>
  );
}

/** The most urgent of the person's lists: its step and next contact date. */
function ListsCell({ lists, t }) {
  if (!lists?.length) return <span className="text-xs text-[var(--text-secondary)]">—</span>;
  const next = [...lists].sort((a, b) => (a.nextActionAt || "9999").localeCompare(b.nextActionAt || "9999"))[0];
  const step = next.currentStep ? `${next.currentStep.position} · ${next.currentStep.title}` : next.listName;
  return (
    <div className="min-w-0">
      <CrmNextActionCell record={{ next_action: step, next_action_due: next.nextActionAt }} />
      {lists.length > 1 && <p className="text-xs text-[var(--text-secondary)]">{t("crm.people.moreLists", { count: lists.length - 1 })}</p>}
    </div>
  );
}

export function peopleColumns({ t, onOpen }) {
  return [
    {
      key: "name",
      label: t("crm.directory.columnName"),
      render: (_value, row) => (
        <button type="button" onClick={() => onOpen(row)} className="text-left font-semibold text-[var(--brand-orange)] hover:underline">
          {row.name || row.email}
        </button>
      ),
    },
    {
      key: "email",
      label: t("crm.people.columns.contact"),
      render: (_value, row) => (
        <div className="min-w-0">
          <p className="text-sm text-[var(--text-primary)] truncate">{row.email || "—"}</p>
          <p className="text-xs text-[var(--text-secondary)]">{row.phone || "—"}</p>
        </div>
      ),
    },
    { key: "whatsapp", label: t("crm.whatsapp.title"), render: (_value, row) => <WhatsAppAction contact={row} compact /> },
    { key: "cameFrom", label: t("crm.people.columns.cameFrom"), render: (_value, row) => <CameFromCell origin={row.cameFrom} t={t} /> },
    { key: "contexts", label: t("crm.people.columns.contexts"), render: (_value, row) => <ContextTags contexts={row.contexts} t={t} /> },
    { key: "lists", label: t("crm.people.columns.lists"), render: (_value, row) => <ListsCell lists={row.lists} t={t} /> },
    { key: "joinedAt", label: t("crm.people.columns.joined"), render: (value) => <span className="text-xs text-[var(--text-secondary)]">{dateOf(value)}</span> },
  ];
}
