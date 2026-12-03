"use client";

import { motion } from "framer-motion";
import { BadgeCheck, BookOpen, Building2, Calendar, Camera, Clock, ExternalLink, FileText, Globe, Languages, Mail, Phone, Rocket, Shield, Target, User } from "lucide-react";
import AppImage from "@/components/ui/AppImage";
import HistoryGroup from "./HistoryGroup";
import { isProgramActive, programStatusKey } from "@/lib/programState";
import InfoRow from "./InfoRow";
import ProfileSaveActions from "./ProfileSaveActions";
import SearchableSelect from "@/components/ui/SearchableSelect";
import SectionCard from "./SectionCard";

export default function ProfileViewContent({ ctx }) {
  const { addAltEmail, altBusy, altEmails, altNotice, contact, countryOptions, deriveCurrentRole, editedCountryCode, editedLanguage, editedPhone, editedWhatsappOptIn, formatDate, formatDateTime, groupInfo, handlePhotoUpload, handleSave, history, languageOptions, newAltEmail, photoMessage, programs, removeAltEmail, roleLabel, saveMessage, saving, setEditedAlternativePhone, setEditedCountryCode, setEditedLanguage, setEditedName, setEditedPhone, setEditedWhatsappOptIn, setNewAltEmail, statusLabel, storedCountryCode, submissions, t, timeline, uploadingPhoto, participant } = ctx;
  // Programs the person is currently in: an active status (any case) whose end
  // date has not passed.
  const activePrograms = programs.filter((program) => isProgramActive(program.status, program.endDate));
  const whatsappConsent = editedWhatsappOptIn ?? contact.whatsapp_opt_in === true;
  const phoneReady = String(editedPhone ?? contact.phone ?? "").replace(/\D/g, "").length >= 8;
return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      {/* ═══ HERO: banner, avatar, identity, quick figures ═══ */}
      <section className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-tertiary)] overflow-hidden">
        <div
          className="h-32 sm:h-40 relative"
          style={{
            background:
              "radial-gradient(120% 160% at 0% 100%, color-mix(in srgb, var(--brand-orange) 85%, #000) 0%, color-mix(in srgb, var(--brand-blue) 40%, #1a0a3a) 45%, color-mix(in srgb, var(--brand-blue) 60%, #000) 100%)",
          }}
        >
          <p className="absolute left-5 top-4 text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">
            {t(participant ? "participant.template.profileTitle" : "adminMisc.profile.title")}
          </p>
        </div>

        <div className="px-5 sm:px-8 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-14 sm:-mt-16">
            <div className="relative w-28 h-28 sm:w-32 sm:h-32 shrink-0">
              <div className="w-full h-full rounded-2xl bg-[var(--bg-secondary)] border-4 border-[var(--bg-tertiary)] shadow-xl flex items-center justify-center overflow-hidden">
                {contact.image ? (
                  <AppImage src={contact.image} alt={contact.name} className="w-full h-full object-cover" />
                ) : (
                  <User className="w-14 h-14 text-[var(--brand-orange)]" />
                )}
              </div>
              <label className="absolute -bottom-1.5 -right-1.5 w-9 h-9 rounded-full bg-[var(--brand-orange)] text-black flex items-center justify-center cursor-pointer hover:brightness-110 transition-all shadow-lg ring-4 ring-[var(--bg-tertiary)]">
                <Camera className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(event) => handlePhotoUpload(event.target.files?.[0])}
                />
              </label>
            </div>

            <div className="min-w-0 flex-1 sm:pb-1">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[var(--text-primary)] truncate">
                {contact.name}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-orange/15 px-3 py-1 text-xs font-bold text-[var(--brand-orange)]">
                  <Shield className="w-3.5 h-3.5" />
                  {roleLabel(deriveCurrentRole())}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-400">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  {statusLabel(contact.status)}
                </span>
                {contact.group_name && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs font-bold text-[var(--text-secondary)]">
                    <Building2 className="w-3.5 h-3.5" />
                    {contact.group_name}
                  </span>
                )}
              </div>
              <p className="mt-2 flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                <Mail className="w-4 h-4 shrink-0" />
                <span className="truncate">{contact.email}</span>
              </p>
              {uploadingPhoto && (
                <p className="mt-2 text-xs font-bold text-[var(--brand-orange)]">{t("adminMisc.profile.uploadingPhoto")}</p>
              )}
              {photoMessage && (
                <p className={`mt-2 text-xs font-bold ${photoMessage.type === "success" ? "text-emerald-400" : "text-rose-400"}`}>
                  {photoMessage.text}
                </p>
              )}
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { icon: BookOpen, label: t("adminMisc.profile.enrolledPrograms"), value: programs.length },
              { icon: FileText, label: t("adminMisc.profile.submittedWork"), value: submissions.length },
              { icon: Calendar, label: t("adminMisc.profile.dateJoined"), value: formatDate(contact.created_at) },
              { icon: Clock, label: t("adminMisc.profile.lastLogin"), value: formatDateTime(contact.last_login_at) },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-[var(--border-primary)] bg-[var(--surface-2)] px-4 py-3 min-w-0">
                <dt className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  <stat.icon className="w-3.5 h-3.5 text-[var(--brand-orange)] shrink-0" />
                  <span className="truncate">{stat.label}</span>
                </dt>
                <dd className="mt-1 text-base sm:text-lg font-black text-[var(--text-primary)] truncate">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className={`grid grid-cols-1 lg:grid-cols-3 gap-6 ${participant ? "participant-profile-grid" : ""}`}>
        {/* ═══ LEFT COLUMN: programs ═══ */}
        <div className="lg:col-span-1 space-y-6">
          {/* Programs summary */}
          <SectionCard title={t("adminMisc.profile.enrolledPrograms")} icon={BookOpen}>
            {programs.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">
                {t("adminMisc.profile.noPrograms")}
              </p>
            ) : (
              <div className="space-y-2">
                {programs.slice(0, 5).map((program) => (
                  <div key={program.id} className="flex items-center justify-between gap-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border-primary)] px-3 py-2.5">
                    <span className="text-sm font-bold text-[var(--text-primary)] truncate">
                      {program.name}
                    </span>
                    <span
                      className={`text-sm font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                        isProgramActive(program.status, program.endDate)
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-white/5 text-[var(--text-tertiary)]"
                      }`}
                    >
                      {programStatusKey(program.status, program.endDate)
                        ? t(programStatusKey(program.status, program.endDate))
                        : program.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>

        {/* ═══ RIGHT COLUMN: Details + Activity ═══ */}
        <div className="lg:col-span-2 space-y-6">
          {/* Personal Information */}
          <SectionCard title={t("adminMisc.profile.personalInformation")} icon={User}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InfoRow
                icon={User}
                label={t("adminMisc.profile.fullName")}
                value={contact.name}
                editable
                onChange={setEditedName}
              />
              <InfoRow icon={Mail} label={t("adminMisc.profile.email")} value={contact.email} />
              <InfoRow
                icon={Phone}
                label={t("adminMisc.profile.phone")}
                value={contact.phone}
                editable
                onChange={setEditedPhone}
              />

              {/* WhatsApp consent — the person's own choice, never inferred. */}
              <div className="sm:col-span-2 rounded-xl border border-[var(--border-primary)] bg-[var(--surface-2)] p-3">
                <label className={`flex items-start gap-3 ${phoneReady ? "cursor-pointer" : "cursor-not-allowed opacity-70"}`}>
                  <input
                    type="checkbox"
                    checked={whatsappConsent}
                    disabled={!phoneReady}
                    onChange={(event) => setEditedWhatsappOptIn(event.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--brand-orange)] disabled:opacity-40"
                  />
                  <span className="space-y-1">
                    <span className="block text-xs font-bold text-[var(--text-primary)] leading-snug">
                      {t("adminMisc.profile.whatsappConsent")}
                    </span>
                    <span className="block text-xs font-medium text-[var(--text-secondary)] leading-snug">
                      {phoneReady
                        ? t("adminMisc.profile.whatsappConsentHint")
                        : t("adminMisc.profile.whatsappConsentNeedsPhone")}
                    </span>
                    {whatsappConsent && contact.whatsapp_opted_in_at && (
                      <span className="block text-xs font-bold uppercase tracking-wider text-emerald-400">
                        {t("adminMisc.profile.whatsappConsentSince", {
                          date: formatDate(contact.whatsapp_opted_in_at),
                        })}
                      </span>
                    )}
                  </span>
                </label>
              </div>
              <SearchableSelect
                label={t("adminMisc.profile.country")}
                icon={Globe}
                value={editedCountryCode ?? storedCountryCode}
                onChange={setEditedCountryCode}
                options={countryOptions}
                placeholder={t("common.select")}
                searchPlaceholder={t("common.search")}
                emptyText={t("common.noResults")}
              />

              {/* Preferred Language */}
              <SearchableSelect
                label={t("adminMisc.profile.preferredLanguage")}
                icon={Languages}
                value={editedLanguage ?? contact.language}
                onChange={setEditedLanguage}
                options={languageOptions}
                placeholder={t("common.select")}
                searchPlaceholder={t("common.search")}
                emptyText={t("common.noResults")}
              />

              <InfoRow
                icon={Phone}
                label={t("adminMisc.profile.alternativePhone")}
                value={contact.alternative_phone}
                editable
                onChange={setEditedAlternativePhone}
              />

              {/* Alternative emails — identity matching (multiple) */}
              <div className="space-y-2 pt-1">
                <p className="flex items-center gap-2 text-sm font-black text-[var(--text-tertiary)] uppercase tracking-wider">
                  <Mail className="w-3 h-3" /> {t("adminMisc.profile.alternativeEmailsTitle")}
                </p>
                {altEmails.length === 0 ? (
                  <p className="text-xs font-bold text-[var(--text-tertiary)]">
                    {t("adminMisc.profile.alternativeEmailsEmpty")}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {altEmails.map((email) => (
                      <div
                        key={email.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface-2)] border border-[var(--border-primary)]"
                      >
                        <span className="text-xs font-bold text-[var(--text-primary)] break-all">
                          {email.email}
                        </span>
                        <button
                          type="button"
                          disabled={altBusy}
                          onClick={() => removeAltEmail(email.id)}
                          className="text-xs font-black uppercase tracking-wider text-red-400 hover:text-red-300 disabled:opacity-40 shrink-0"
                        >
                          {t("adminMisc.profile.altEmailRemove")}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex gap-2 pt-1">
                  <input
                    value={newAltEmail}
                    disabled={altBusy}
                    onChange={(event) => setNewAltEmail(event.target.value)}
                    placeholder={t("adminMisc.profile.altEmailPlaceholder")}
                    onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addAltEmail(); } }}
                    className="flex-1 min-w-0 bg-[var(--surface-2)] border border-[var(--border-primary)] rounded-lg px-3 py-2 text-xs font-bold text-[var(--text-primary)] outline-none focus:border-[var(--brand-orange)] transition-all"
                  />
                  <button
                    type="button"
                    disabled={altBusy}
                    onClick={addAltEmail}
                    className="px-3 py-2 rounded-lg bg-[var(--brand-orange)] text-white text-xs font-black uppercase tracking-wider disabled:opacity-40"
                  >
                    {t("adminMisc.profile.altEmailAdd")}
                  </button>
                </div>
                {altNotice && (
                  <p className="text-xs font-bold text-[var(--text-secondary)]">
                    {altNotice}
                  </p>
                )}
              </div>
            </div>
          </SectionCard>

          {/* Program History */}
          <SectionCard title={t("adminMisc.profile.programHistory")} icon={BookOpen}>
            {history.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">
                {t("adminMisc.profile.noHistory")}
              </p>
            ) : (
              <div className="space-y-5">
                <HistoryGroup
                  title={t("adminMisc.profile.currentPrograms")}
                  rows={history.filter((entry) => isProgramActive(entry.status, entry.end_date))}
                  current
                  roleLabel={roleLabel}
                  activeLabel={t("adminMisc.profile.activeStatus")}
                  completedLabel={t("adminMisc.profile.completedStatus")}
                />
                <HistoryGroup
                  title={t("adminMisc.profile.pastPrograms")}
                  rows={history.filter((entry) => !isProgramActive(entry.status, entry.end_date))}
                  current={false}
                  roleLabel={roleLabel}
                  activeLabel={t("adminMisc.profile.activeStatus")}
                  completedLabel={t("adminMisc.profile.completedStatus")}
                />
              </div>
            )}
          </SectionCard>

          {/* Activity Timeline — the user's own contact activity log */}
          <div id="timeline">
            <SectionCard title={t("participant.activityTimeline")} icon={Clock}>
              {timeline.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  {t("participant.timelineEmpty")}
                </p>
              ) : (
                <div className="space-y-2">
                  {timeline.map((event) => (
                    <div
                      key={event.id}
                      className="flex items-start gap-3 p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border-primary)]"
                    >
                      <Clock className="w-3.5 h-3.5 text-[var(--brand-orange)] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          {event.description}
                        </p>
                        <p className="text-xs font-bold uppercase tracking-widest text-[var(--text-secondary)] mt-1">
                          {(event.event_type || "").replace(/_/g, " ")} ·{" "}
                          {event.created_at ? new Date(event.created_at).toLocaleDateString() : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>

          {/* Startup / Group Profile */}
          {groupInfo && (
            <SectionCard title={t("adminMisc.profile.startupProfile")} icon={Rocket}>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-brand-orange/10 flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-[var(--brand-orange)]" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[var(--text-primary)]">
                      {groupInfo.name}
                    </p>
                    {groupInfo.project_description && (
                      <p className="text-sm text-[var(--text-secondary)]">
                        {groupInfo.project_description}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {groupInfo.url && (
                    <a
                      href={groupInfo.url}
                      target="_blank"
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border-primary)] text-xs font-bold uppercase tracking-wide text-[var(--brand-orange)] hover:brightness-110 transition-all" rel="noreferrer"
                    >
                      <Globe className="w-3 h-3" /> {t("adminMisc.profile.website")}
                    </a>
                  )}
                  {groupInfo.demo_link && (
                    <a
                      href={groupInfo.demo_link}
                      target="_blank"
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border-primary)] text-xs font-bold uppercase tracking-wide text-blue-400 hover:brightness-110 transition-all" rel="noreferrer"
                    >
                      <ExternalLink className="w-3 h-3" /> {t("adminMisc.profile.demo")}
                    </a>
                  )}
                  {groupInfo.pitch_deck_url && (
                    <a
                      href={groupInfo.pitch_deck_url}
                      target="_blank"
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border-primary)] text-xs font-bold uppercase tracking-wide text-purple-400 hover:brightness-110 transition-all" rel="noreferrer"
                    >
                      <ExternalLink className="w-3 h-3" /> {t("adminMisc.profile.pitchDeck")}
                    </a>
                  )}
                </div>
              </div>
            </SectionCard>
          )}

          {/* Goals */}
          <SectionCard title={t("adminMisc.profile.goalsObjectives")} icon={Target}>
            <div className="space-y-3">
              <p className="text-xs text-[var(--text-secondary)]">
                {activePrograms.length > 0
                  ? t("adminMisc.profile.activelyEnrolled", { count: activePrograms.length })
                  : t("adminMisc.profile.noActivePrograms")}
              </p>
              <div className="flex flex-wrap gap-2">
                {activePrograms.map((program) => (
                    <div
                      key={program.id}
                      className="px-3 py-1.5 rounded-lg bg-brand-orange/10 border border-brand-orange/20"
                    >
                      <p className="text-xs font-bold text-[var(--brand-orange)]">
                        {program.name}
                      </p>
                      <p className="text-xs font-medium text-[var(--text-secondary)]">
                        {t("adminMisc.profile.weekProgress", {
                          week: program.currentWeek,
                          duration: program.durationWeeks || "?",
                          percent: program.metrics?.percentComplete || 0,
                        })}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          </SectionCard>



          {/* Recent Submissions */}
          <SectionCard title={t("adminMisc.profile.submittedWork")} icon={FileText}>
            {submissions.length === 0 ? (
              <div className="text-center py-6">
                <FileText className="w-8 h-8 text-[var(--text-tertiary)] mx-auto mb-2" />
                <p className="text-sm text-[var(--text-secondary)]">
                  {t("adminMisc.profile.noSubmissions")}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {submissions.slice(0, 10).map((submission) => (
                  <div
                    key={submission.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border-primary)]"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-7 h-7 rounded-md flex items-center justify-center ${
                          submission.status === "approved"
                            ? "bg-emerald-500/10"
                            : submission.status === "pending"
                              ? "bg-amber-500/10"
                              : "bg-white/5"
                        }`}
                      >
                        <FileText
                          className={`w-3.5 h-3.5 ${
                            submission.status === "approved"
                              ? "text-emerald-400"
                              : submission.status === "pending"
                                ? "text-amber-400"
                                : "text-[var(--text-tertiary)]"
                          }`}
                        />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          {t("adminMisc.profile.deliverableNumber", { id: submission.document_id || submission.deliverable_id })}
                        </p>
                        <p className="text-xs font-medium text-[var(--text-secondary)]">
                          {submission.created_at
                            ? new Date(submission.created_at).toLocaleDateString()
                            : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          submission.status === "approved"
                            ? "bg-emerald-500/10 text-emerald-400"
                            : submission.status === "pending"
                              ? "bg-amber-500/10 text-amber-400"
                              : "bg-white/5 text-[var(--text-tertiary)]"
                        }`}
                      >
                        {submission.status || "draft"}
                      </span>
                      {submission.score > 0 && (
                        <span className="text-xs font-bold text-emerald-400">
                          {submission.score} pts
                        </span>
                      )}
                      {submission.file_url && (
                        <a
                          href={submission.file_url}
                          target="_blank"
                          className="text-[var(--brand-orange)] hover:underline" rel="noreferrer"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </div>

      {/* Save actions — at the bottom of the profile form */}
      <ProfileSaveActions
        t={t}
        saveMessage={saveMessage}
        saving={saving}
        onSave={handleSave}
      />
    </motion.div>
  );
}
