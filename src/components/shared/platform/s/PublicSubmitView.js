import { Clock, Send } from "lucide-react";
import BrandingLogo from "@/components/shared/public/run-submit/BrandingLogo";
import LanguageSelector from "@/components/shared/public/run-submit/LanguageSelector";
import SectionsStepper from "@/components/shared/public/run-submit/SectionsStepper";
import ConsentCard from "@/components/shared/public/run-submit/ConsentCard";
import ContactFooter from "@/components/shared/public/run-submit/ContactFooter";
import { renderLinkedText } from "@/lib/platform/linkedText";

/**
 * The public run's form layout. The screen owns the state, the reads and the
 * handlers; this only renders them, and it keeps the sections that actually
 * carry fields as the only steps.
 */
export default function PublicSubmitView({
  t,
  form,
  run,
  notification,
  lang,
  translating,
  switchLang,
  sections,
  fields,
  currentSection,
  formData,
  errors,
  success,
  saving,
  updateField,
  setSectionChoice,
  raw,
  handleSubmit,
  paidRun,
  checkout,
  consent,
  setConsent,
  whatsappConsent,
  setWhatsappConsent,
  embedded = false,
}) {
  // The sections that actually carry fields: an empty section is never a step.
  const validSections = sections.filter((sec) =>
    fields.some((field) => String(field.section_id) === String(sec.id)),
  );

  return (
    <div id="impactos-embed-root" className={embedded ? "bg-slate-950" : "min-h-screen bg-slate-950"}>
      {notification && <div className="fixed bottom-6 right-6 z-[500] px-5 py-3 rounded-xl bg-orange-500 text-white text-xs font-black uppercase">{notification}</div>}
      <div className="max-w-2xl mx-auto p-6 space-y-8">
        {/* Branding — the host page owns the chrome when the form is embedded */}
        {!embedded && <BrandingLogo className="h-12 w-auto object-contain mb-0" />}

        {/* Language Selector — embedded pages follow their ?lang= parameter */}
        {!embedded && (
          <LanguageSelector
            t={t}
            lang={lang}
            translating={translating}
            onLangChange={switchLang}
          />
        )}

        {/* Header */}
        <div>
          <h1 className="text-2xl font-black uppercase text-slate-100">{form?.name || run?.name}</h1>
          {form?.description && (
            <p
              className="text-sm text-slate-400 mt-2 [&_a]:text-slate-200 [&_a]:underline [&_a]:underline-offset-2"
              dangerouslySetInnerHTML={{ __html: renderLinkedText(form.description) }}
            />
          )}
          {run?.closes_at && <p className="text-xs text-slate-400 mt-2 flex items-center gap-1"><Clock className="w-3 h-3" /> {t("forms.closes")} {new Date(run.closes_at).toLocaleDateString()}</p>}
        </div>

        {/* The run's own instructions — the same text the internal form shows. */}
        {run?.settings?.instructions && (
          <div className="p-4 rounded-2xl border border-orange-500/20 bg-orange-500/5">
            <p
              className="text-xs font-medium text-slate-200 [&_a]:underline [&_a]:underline-offset-2"
              dangerouslySetInnerHTML={{ __html: renderLinkedText(run.settings.instructions) }}
            />
          </div>
        )}

        {/* Sections — step-by-step navigation */}
        <SectionsStepper
          validSections={validSections}
          fields={fields}
          currentSection={currentSection}
          formData={formData}
          errors={errors}
          disabled={success}
          saving={saving}
          onFieldChange={updateField}
          onStep={(direction) =>
            setSectionChoice((prev) => {
              const from = prev ?? raw.draftSection;
              return direction < 0
                ? Math.max(0, from - 1)
                : Math.min(validSections.length - 1, from + 1);
            })
          }
          onSubmit={handleSubmit}
          submitLabel={form?.submitLabel}
          t={t}
        />

        {/* A PAID Execution: the price, and the consent the capture requires */}
        {paidRun && run?.status === "active" && !success && (
          <ConsentCard
            t={t}
            checkout={checkout}
            consent={consent}
            onConsentChange={setConsent}
            whatsappConsent={whatsappConsent}
            onWhatsappConsentChange={setWhatsappConsent}
          />
        )}

        {/* Submit — only for forms with no sections (single-page layout) */}
        {!success && run?.status === "active" && validSections.length <= 1 && (
          <div className="pt-4">
            <button onClick={handleSubmit} disabled={saving} className="w-full px-6 py-4 rounded-xl bg-orange-500 text-white text-sm font-black uppercase hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center justify-center gap-2">
              <Send className="w-4 h-4" /> {saving ? t("forms.submitting") : (form?.submitLabel || t("forms.submit"))}
            </button>
          </div>
        )}

        {/* The form's own disclaimer — written in the builder, editable any time */}
        {form?.disclaimer && (
          <p
            className="text-center text-[11px] leading-relaxed text-slate-500 [&_a]:text-slate-200 [&_a]:underline [&_a]:underline-offset-2"
            dangerouslySetInnerHTML={{ __html: renderLinkedText(form.disclaimer) }}
          />
        )}

        {/* Footer — the host page owns its own footer when embedded */}
        {!embedded && (
          <ContactFooter className="text-center pt-4 border-t border-slate-800" text={form?.footer} />
        )}
      </div>
    </div>
  );
}
