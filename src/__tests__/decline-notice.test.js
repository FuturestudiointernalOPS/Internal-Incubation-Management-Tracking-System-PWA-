import { notificationText } from "@/lib/notificationText";
import { cleanDeclineReason, MAX_DECLINE_REASON } from "@/services/tasks/declineNotice";

describe("decline reason", () => {
  it("is required, trimmed and bounded", () => {
    expect(cleanDeclineReason("   ")).toBeNull();
    expect(cleanDeclineReason(null)).toBeNull();
    expect(cleanDeclineReason("  busy  ")).toBe("busy");
    expect(cleanDeclineReason("x".repeat(MAX_DECLINE_REASON + 50))).toHaveLength(MAX_DECLINE_REASON);
  });
});

describe("the declined-task notice is rendered in the reader's language", () => {
  const t = (key, params = {}) =>
    ({
      "common.notifications.taskDeclined.title": "Tâche refusée",
      "common.notifications.taskDeclined.message": `${params.actor} a refusé la tâche « ${params.task} ». Motif : ${params.reason}`,
    })[key] || key;

  it("uses the template and its params", () => {
    const text = notificationText(
      {
        title: "Task declined",
        message: "fallback",
        template_key: "common.notifications.taskDeclined",
        params: JSON.stringify({ actor: "Harry", task: "Backend", reason: "Déjà plein" }),
      },
      t,
    );
    expect(text).toEqual({ title: "Tâche refusée", message: "Harry a refusé la tâche « Backend ». Motif : Déjà plein" });
  });

  it("keeps the stored prose for other notifications", () => {
    expect(notificationText({ title: "A", message: "B" }, t)).toEqual({ title: "A", message: "B" });
  });
});
