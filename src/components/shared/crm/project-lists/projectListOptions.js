export const STEP_KINDS = ["contact", "meeting", "follow_up", "other"];
export const FIELD_TYPES = ["text", "choice", "date", "yesno"];

const DEFAULT_STEPS = [
  { kind: "contact", titleKey: "crm.projectLists.form.defaultSteps.firstContact" },
  { kind: "contact", titleKey: "crm.projectLists.form.defaultSteps.secondContact" },
  { kind: "meeting", titleKey: "crm.projectLists.form.defaultSteps.meeting" },
  { kind: "follow_up", titleKey: "crm.projectLists.form.defaultSteps.followUp" },
];

export function defaultSteps(t) {
  return DEFAULT_STEPS.map((step) => ({
    title: t(step.titleKey),
    description: "",
    kind: step.kind,
  }));
}

export function emptyStep() {
  return { title: "", description: "", kind: "contact" };
}

export function emptyField() {
  return { label: "", type: "text", options: [] };
}

export function pickList(data) {
  return data?.list ?? null;
}

export function pickMembers(data) {
  return data?.members ?? [];
}

export function pickLists(data) {
  return data?.lists ?? [];
}
