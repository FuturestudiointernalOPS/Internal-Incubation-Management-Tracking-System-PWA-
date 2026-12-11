/**
 * Ask for the reason of declining a task assignment, with the in-app prompt.
 *
 * Every place that declines an assignment (banner, bell, staff / PM / admin
 * dashboards) asks the same way: the reason is required, and the server
 * refuses a decline without one too.
 *
 * @param {Function} prompt  useDialogs().prompt
 * @param {Function} t       the translator
 * @returns {Promise<string|null>} the reason, or null when the person cancelled
 */
export async function askDeclineReason(prompt, t) {
  const value = await prompt({
    title: t("common.declineReason.title"),
    message: t("common.declineReason.message"),
    placeholder: t("common.declineReason.placeholder"),
    confirmLabel: t("common.declineReason.confirm"),
    tone: "danger",
    required: true,
  });
  const reason = String(value ?? "").trim();
  return reason || null;
}
