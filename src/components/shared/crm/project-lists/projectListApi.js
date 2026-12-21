export async function requestJson(url, { method = "GET", body } = {}) {
  try {
    const response = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    if (!response.ok || data?.success === false) {
      return {
        ok: false,
        error: data?.error || "crm.projectLists.ui.actionError",
        status: response.status,
      };
    }
    return { ok: true, data, status: response.status };
  } catch {
    return { ok: false, error: "crm.projectLists.ui.actionError", status: 0 };
  }
}

export function parseJson(value, fallback) {
  if (value && typeof value === "object") return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" ? parsed : fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function displayFieldValue(value, field, t) {
  if (value === undefined || value === null || value === "") {
    return t("crm.projectLists.ui.noValue");
  }
  if (field?.type === "yesno") {
    if (value === true || value === "true" || value === "yes") {
      return t("crm.projectLists.member.yes");
    }
    if (value === false || value === "false" || value === "no") {
      return t("crm.projectLists.member.no");
    }
  }
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}
