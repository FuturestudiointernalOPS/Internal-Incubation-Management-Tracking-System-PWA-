/**
 * Pure helpers that turn a member's steps into the figures the list table and
 * the People pop-up show. No SQL; shared by the members model and the
 * `getListSummariesForContacts` contract so the rules live in one place:
 *   - current step  = first step (by position) still `todo`, else null;
 *   - next action   = that step's due date;
 *   - last response = response of the most recently updated step that has one;
 *   - last done by  = who closed the most recently closed step.
 */

const time = (value) => {
  const t = new Date(value || 0).getTime();
  return Number.isNaN(t) ? 0 : t;
};

/** `YYYY-MM-DD`. `pg` returns DATE columns as local-midnight Date objects. */
export function toIsoDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    const pad = (n) => String(n).padStart(2, "0");
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  }
  const s = String(value);
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
}

export function deriveMemberSteps(steps = []) {
  const ordered = [...steps].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const current = ordered.find((s) => s.status === "todo") || null;
  const byRecent = [...ordered].sort((a, b) => time(b.updated_at) - time(a.updated_at));
  const lastWithResponse = byRecent.find((s) => typeof s.response === "string" && s.response.trim()) || null;
  const lastDone = [...ordered].filter((s) => s.done_at).sort((a, b) => time(b.done_at) - time(a.done_at))[0] || null;
  return {
    currentStep: current ? { position: Number(current.position), title: String(current.title), status: current.status } : null,
    lastResponse: lastWithResponse ? String(lastWithResponse.response) : null,
    nextActionAt: current ? toIsoDate(current.due_at) : null,
    lastDoneBy: lastDone ? lastDone.done_by_name || lastDone.done_by || null : null,
    lastDoneByCid: lastDone?.done_by || null,
    lastTouchedAt: byRecent[0] ? byRecent[0].updated_at || byRecent[0].created_at || null : null,
  };
}

export default { toIsoDate, deriveMemberSteps };
