"use client";

import { useMemo, useState } from "react";
import AppButton from "@/components/ui/AppButton";
import AppInput from "@/components/ui/AppInput";
import AppModal from "@/components/ui/AppModal";
import AppSelect from "@/components/ui/AppSelect";
import { useI18n } from "@/lib/i18n";
import { parseImportFile, mappingTargetOptions } from "./importUtils";
import { requestJson } from "../projectListApi";

const STEPS = ["source", "map", "preview", "result"];

export default function ImportWizard({ listId, fields = [], onClose, onDone }) {
  const { t } = useI18n();
  const [step, setStep] = useState("source");
  const [tab, setTab] = useState("file");
  const [googleUrl, setGoogleUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [mapping, setMapping] = useState({});
  const [choiceColumns, setChoiceColumns] = useState([]);
  const [counts, setCounts] = useState(null);
  const [details, setDetails] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const options = useMemo(() => mappingTargetOptions({ t, fields }), [t, fields]);

  const close = () => {
    if (!busy) onClose();
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const parsed = await parseImportFile(file);
      setFileName(file.name);
      setHeaders(parsed.headers);
      setRows(parsed.rows);
    } catch (err) {
      setError(t(err?.code || "crm.projectLists.import.errors.parseFailed"));
    } finally {
      setBusy(false);
    }
  };

  const goPreview = async () => {
    setBusy(true);
    setError("");
    try {
      const body =
        tab === "google"
          ? { sourceKind: "google_sheet", sourceName: "Google Sheet", googleSheetUrl: googleUrl, rows: [], mapping }
          : { sourceKind: fileName.toLowerCase().endsWith(".csv") ? "csv" : "xlsx", sourceName: fileName, rows, mapping };
      const res = await requestJson(`/api/crm/lists/${listId}/import/preview`, { method: "POST", body });
      if (!res.ok) {
        setError(t(res.error));
        return;
      }
      const data = res.data || {};
      setHeaders(data.headers || headers);
      if (Array.isArray(data.allRows)) setRows(data.allRows);
      setMapping(data.suggestedMapping || mapping || {});
      setChoiceColumns(data.choiceColumns || []);
      setCounts(data.counts || null);
      setDetails(data.details || []);
      if (data.sourceName) setFileName(data.sourceName);
      setStep("map");
    } finally {
      setBusy(false);
    }
  };

  const runPreview = async () => {
    setBusy(true);
    setError("");
    try {
      const body =
        tab === "google"
          ? { sourceKind: "google_sheet", sourceName: "Google Sheet", googleSheetUrl: googleUrl, rows, mapping }
          : { sourceKind: fileName.toLowerCase().endsWith(".csv") ? "csv" : "xlsx", sourceName: fileName, rows, mapping };
      const res = await requestJson(`/api/crm/lists/${listId}/import/preview`, { method: "POST", body });
      if (!res.ok) {
        setError(t(res.error));
        return;
      }
      const data = res.data || {};
      if (Array.isArray(data.allRows)) setRows(data.allRows);
      setCounts(data.counts || null);
      setDetails(data.details || []);
      setChoiceColumns(data.choiceColumns || []);
      setStep("preview");
    } finally {
      setBusy(false);
    }
  };

  const execute = async () => {
    setBusy(true);
    setError("");
    try {
      const sourceKind = tab === "google" ? "google_sheet" : fileName.toLowerCase().endsWith(".csv") ? "csv" : "xlsx";
      const res = await requestJson(`/api/crm/lists/${listId}/import`, {
        method: "POST",
        body: { sourceKind, sourceName: tab === "google" ? "Google Sheet" : fileName, rows, mapping },
      });
      if (!res.ok) {
        setError(t(res.error));
        return;
      }
      setResult(res.data);
      setStep("result");
      onDone?.();
    } finally {
      setBusy(false);
    }
  };

  const canGoSourceNext = tab === "google" ? googleUrl.trim().length > 0 : rows.length > 0;
  const reasonLabel = (reason) => t(`crm.projectLists.import.reasons.${reason}`, { defaultValue: reason });

  return (
    <AppModal isOpen onClose={close} title={t("crm.projectLists.import.title")} size="xl">
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text-secondary)" }}>
          {STEPS.map((s) => (
            <span key={s} style={{ color: step === s ? "var(--brand-orange)" : "var(--text-secondary)" }}>
              {t(`crm.projectLists.import.steps.${s}`)}
            </span>
          ))}
        </div>

        {step === "source" && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <AppButton size="sm" variant={tab === "google" ? "primary" : "secondary"} onClick={() => setTab("google")}>
                {t("crm.projectLists.import.source.google")}
              </AppButton>
              <AppButton size="sm" variant={tab === "file" ? "primary" : "secondary"} onClick={() => setTab("file")}>
                {t("crm.projectLists.import.source.file")}
              </AppButton>
            </div>
            {tab === "google" ? (
              <div className="space-y-2">
                <AppInput
                  label={t("crm.projectLists.import.source.googleLabel")}
                  value={googleUrl}
                  onChange={(e) => setGoogleUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                />
                <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                  {t("crm.projectLists.import.source.googleHint")}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="block text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text-secondary)" }}>
                  {t("crm.projectLists.import.source.fileLabel")}
                </label>
                <input type="file" accept=".xlsx,.csv" onChange={handleFile} className="text-sm" style={{ color: "var(--text-primary)" }} />
                {fileName && <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>{fileName}</p>}
              </div>
            )}
          </div>
        )}

        {step === "map" && (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>{t("crm.projectLists.import.mapping.hint")}</p>
            <div className="space-y-3">
              {headers.map((h) => (
                <div key={h} className="grid gap-3 md:grid-cols-2 items-center">
                  <div className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>{h}</div>
                  <AppSelect
                    label={t("crm.projectLists.import.mapping.target")}
                    value={mapping[h] || "ignore"}
                    onChange={(e) => setMapping((m) => ({ ...m, [h]: e.target.value }))}
                    options={options}
                  />
                  {choiceColumns.find((c) => c.header === h) && (
                    <p className="md:col-span-2 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                      {t("crm.projectLists.import.mapping.choiceDetected", { options: choiceColumns.find((c) => c.header === h).options.join(", ") })}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {step === "preview" && counts && (
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-4">
              {[
                ["matched", counts.matched],
                ["created", counts.created],
                ["toReview", counts.to_review],
                ["skipped", counts.skipped],
              ].map(([k, v]) => (
                <div key={k} className="rounded-[var(--radius-sm)] p-3" style={{ background: "var(--surface-2)" }}>
                  <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text-secondary)" }}>
                    {t(`crm.projectLists.import.counts.${k}`)}
                  </p>
                  <p className="text-2xl font-black" style={{ color: "var(--text-primary)" }}>{v}</p>
                </div>
              ))}
            </div>
            {details.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>
                  {t("crm.projectLists.import.preview.issues")}
                </p>
                <div className="max-h-56 overflow-auto rounded-[var(--radius-sm)]" style={{ border: "1px solid var(--border-primary)" }}>
                  <table className="w-full text-sm">
                    <thead style={{ background: "var(--surface-2)", color: "var(--text-secondary)" }}>
                      <tr>
                        <th className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-widest">{t("crm.projectLists.import.preview.row")}</th>
                        <th className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-widest">{t("crm.projectLists.member.name")}</th>
                        <th className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-widest">{t("crm.projectLists.member.email")}</th>
                        <th className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-widest">{t("crm.projectLists.import.preview.reason")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {details.map((d, idx) => (
                        <tr key={`${d.row}-${idx}`} style={{ borderTop: "1px solid var(--border-primary)" }}>
                          <td className="px-3 py-2" style={{ color: "var(--text-secondary)" }}>{d.row}</td>
                          <td className="px-3 py-2" style={{ color: "var(--text-primary)" }}>{d.name || "-"}</td>
                          <td className="px-3 py-2" style={{ color: "var(--text-primary)" }}>{d.email || "-"}</td>
                          <td className="px-3 py-2" style={{ color: "var(--text-secondary)" }}>{reasonLabel(d.reason)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {step === "result" && result?.counts && (
          <div className="space-y-3">
            <p className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>{t("crm.projectLists.import.result.done")}</p>
            <div className="grid gap-3 md:grid-cols-4">
              {[
                ["matched", result.counts.matched],
                ["created", result.counts.created],
                ["toReview", result.counts.to_review],
                ["skipped", result.counts.skipped],
              ].map(([k, v]) => (
                <div key={k} className="rounded-[var(--radius-sm)] p-3" style={{ background: "var(--surface-2)" }}>
                  <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text-secondary)" }}>
                    {t(`crm.projectLists.import.counts.${k}`)}
                  </p>
                  <p className="text-2xl font-black" style={{ color: "var(--text-primary)" }}>{v}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && <p role="alert" className="text-[11px] font-bold text-rose-500">{error}</p>}

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <AppButton variant="secondary" onClick={close} disabled={busy}>{t("common.cancel")}</AppButton>
          {step === "source" && (
            <AppButton onClick={goPreview} loading={busy} disabled={!canGoSourceNext}>
              {t("crm.projectLists.import.actions.next")}
            </AppButton>
          )}
          {step === "map" && (
            <AppButton onClick={runPreview} loading={busy}>
              {t("crm.projectLists.import.actions.preview")}
            </AppButton>
          )}
          {step === "preview" && (
            <AppButton onClick={execute} loading={busy}>
              {t("crm.projectLists.import.actions.confirm")}
            </AppButton>
          )}
          {step === "result" && (
            <AppButton onClick={close}>{t("common.close")}</AppButton>
          )}
        </div>
      </div>
    </AppModal>
  );
}
