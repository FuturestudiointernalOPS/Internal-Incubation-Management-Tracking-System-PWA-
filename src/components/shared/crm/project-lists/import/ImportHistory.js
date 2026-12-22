"use client";

import { useApi } from "@/lib/hooks/useApi";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/constants";
import AppEmptyState from "@/components/ui/AppEmptyState";

function pickImports(data) {
  return Array.isArray(data?.imports) ? data.imports : [];
}

export default function ImportHistory({ listId, refreshKey = 0 }) {
  const { t } = useI18n();
  const { data: imports, loading } = useApi(`/api/crm/lists/${listId}/import`, {
    defaultValue: [],
    transform: pickImports,
    deps: [listId, refreshKey],
  });

  return (
    <div className="space-y-3">
      <h4 className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>
        {t("crm.projectLists.import.history.title")}
      </h4>
      {loading ? (
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>{t("crm.projectLists.ui.loading")}</p>
      ) : imports.length === 0 ? (
        <AppEmptyState size="sm" title={t("crm.projectLists.import.history.empty")} />
      ) : (
        <div className="overflow-auto rounded-[var(--radius-sm)]" style={{ border: "1px solid var(--border-primary)" }}>
          <table className="w-full text-sm">
            <thead style={{ background: "var(--surface-2)", color: "var(--text-secondary)" }}>
              <tr>
                {["date", "source", "rows", "matched", "created", "toReview", "skipped", "by"].map((k) => (
                  <th key={k} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-widest">
                    {t(`crm.projectLists.import.history.${k}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {imports.map((item) => (
                <tr key={item.id} style={{ borderTop: "1px solid var(--border-primary)", color: "var(--text-primary)" }}>
                  <td className="px-3 py-2">{formatDate(item.created_at)}</td>
                  <td className="px-3 py-2">
                    <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: "var(--text-secondary)" }}>
                      {t(`crm.projectLists.import.sourceKind.${item.source_kind}`)}
                    </span>
                    {item.source_name ? <div className="text-[11px]" style={{ color: "var(--text-secondary)" }}>{item.source_name}</div> : null}
                  </td>
                  <td className="px-3 py-2">{item.rows_read}</td>
                  <td className="px-3 py-2">{item.matched}</td>
                  <td className="px-3 py-2">{item.created}</td>
                  <td className="px-3 py-2">{item.to_review}</td>
                  <td className="px-3 py-2">{item.skipped}</td>
                  <td className="px-3 py-2">{item.created_by_name || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
