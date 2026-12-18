/**
 * CRM rebuild — Intern 1, Phase 1: archive before delete.
 *
 * Calls (runs), forms and CRM records: Delete only on an archived record, a
 * record with people (or history) stays archived, every archive / restore /
 * delete writes one audit_log row. Runs the real services against mocked
 * models (no database).
 */
jest.mock("@/lib/db", () => ({ __esModule: true, default: { execute: jest.fn() }, initDb: jest.fn() }));
jest.mock("@/models/auditLog", () => ({ writeAuditLog: jest.fn(async () => true) }));
jest.mock("@/models/formRuns/peopleFootprint", () => ({
  ...jest.requireActual("@/models/formRuns/peopleFootprint"),
  getRunFootprint: jest.fn(),
  getFormFootprint: jest.fn(),
}));
jest.mock("@/models/formRuns", () => ({
  deleteEmailLogsByRunId: jest.fn(),
  deleteReviewsByRunId: jest.fn(),
  deleteEvaluationsByRunId: jest.fn(),
  deleteFormRunById: jest.fn(),
  updateRunStatusById: jest.fn(),
  createFormRun: jest.fn(),
}));
jest.mock("@/models/platform/reportFiles", () => ({ deleteRunReportFileByRunId: jest.fn(async () => null) }));
jest.mock("@/lib/platform/runReportFiles", () => ({ removeRunReportFileObject: jest.fn() }));
jest.mock("@/models/platform/automation", () => ({ onRunCreated: jest.fn(), onRunLaunched: jest.fn(), onAssignmentAdded: jest.fn() }));
jest.mock("@/services/platform/report", () => ({ MAX_OUTPUT_INSTRUCTION: 4000 }));
jest.mock("@/services/platform/formRuns/resultEmails", () => ({ buildResultDocument: jest.fn(), logTimeline: jest.fn() }));
jest.mock("@/services/platform/formRuns/detail", () => ({ enrichAssignments: jest.fn() }));
jest.mock("@/models/forms", () => ({
  archivePlatformForm: jest.fn(),
  deletePlatformForm: jest.fn(),
  deletePlatformEmailLogsForForm: jest.fn(),
  deletePlatformSubmissionReviewsForForm: jest.fn(),
  deletePlatformSubmissionEvaluationsForForm: jest.fn(),
  updatePlatformFormMetadata: jest.fn(),
}));
jest.mock("@/models/investorIntake", () => ({ assertSingleInvestorForm: jest.fn(), ensureSingleInvestorFormIndex: jest.fn() }));
jest.mock("@/models/crm/recordLifecycle", () => ({
  getCrmRecordLifecycle: jest.fn(),
  archiveCrmRecordRow: jest.fn(async () => ({ rows: [{ id: "L-1" }] })),
  restoreCrmRecordRow: jest.fn(async () => ({ rows: [{ id: "L-1" }] })),
  deleteArchivedCrmRecordRow: jest.fn(async () => ({ rows: [{ id: "L-1" }] })),
}));

const { writeAuditLog } = require("@/models/auditLog");
const { getRunFootprint, getFormFootprint } = require("@/models/formRuns/peopleFootprint");
const runModels = require("@/models/formRuns");
const formModels = require("@/models/forms");
const crmModels = require("@/models/crm/recordLifecycle");
const { assertCanDelete } = require("@/services/archive/deleteGuard");
const { deleteRun } = require("@/services/platform/formRuns/actions");
const { changeRunStatus } = require("@/services/platform/formRuns/lifecycle");
const { deleteForm, updateFormMetadata } = require("@/services/platform/forms");
const { deleteCrmRecord, changeCrmRecordLifecycle } = require("@/services/crm/recordLifecycle");

const ACTOR = { cid: "C-KOFI", name: "Kofi" };
const run = (overrides) => ({
  id: 7, name: "TEST-Call Archive", status: "archived",
  has_submissions: false, has_registrations: false, sells_course: false, ...overrides,
});
const auditActions = () => writeAuditLog.mock.calls.map(([row]) => `${row.entityType}:${row.action}`);

beforeEach(() => jest.clearAllMocks());

describe("assertCanDelete — the one shared rule", () => {
  test("refuses a record that is not archived", () => {
    expect(assertCanDelete("lead", { archived: false })).toEqual({ ok: false, status: 409, error: "errors.archive.notArchived" });
  });
  test("refuses an archived record that has people, with the kind's wording", () => {
    expect(assertCanDelete("run", { archived: true, hasPeople: true })).toEqual({ ok: false, status: 409, error: "errors.archive.keep.run" });
  });
  test("allows an archived record without people", () => {
    expect(assertCanDelete("form", { archived: true, hasPeople: false })).toEqual({ ok: true });
  });
  test("rejects an unknown kind", () => {
    expect(() => assertCanDelete("contact", { archived: true })).toThrow();
  });
});

describe("deleteRun", () => {
  test("refuses an active call", async () => {
    getRunFootprint.mockResolvedValue(run({ status: "active" }));
    await expect(deleteRun({ id: 7, actor: ACTOR })).resolves.toEqual({ ok: false, status: 409, error: "errors.archive.notArchived" });
    expect(runModels.deleteFormRunById).not.toHaveBeenCalled();
  });

  test.each([
    ["a submission", { has_submissions: true }],
    ["a payment (lms_registrations.run_id)", { has_registrations: true }],
    ["an lms_course_id", { sells_course: true }],
  ])("refuses an archived call that has %s", async (_label, reason) => {
    getRunFootprint.mockResolvedValue(run(reason));
    await expect(deleteRun({ id: 7, actor: ACTOR })).resolves.toEqual({ ok: false, status: 409, error: "errors.archive.keep.run" });
    expect(runModels.deleteFormRunById).not.toHaveBeenCalled();
    expect(writeAuditLog).not.toHaveBeenCalled();
  });

  test("deletes an archived call with no people, and audits it", async () => {
    getRunFootprint.mockResolvedValue(run());
    await expect(deleteRun({ id: "7", actor: ACTOR })).resolves.toEqual({ ok: true });
    expect(runModels.deleteFormRunById).toHaveBeenCalledWith(7);
    expect(writeAuditLog).toHaveBeenCalledWith(expect.objectContaining({
      entityType: "form_run", entityId: 7, action: "delete", userId: "C-KOFI", userName: "Kofi", details: "TEST-Call Archive",
    }));
  });

  test("answers 404 for a call that does not exist", async () => {
    getRunFootprint.mockResolvedValue(null);
    await expect(deleteRun({ id: 99 })).resolves.toMatchObject({ ok: false, status: 404 });
  });
});

describe("changeRunStatus — archive and restore are audited", () => {
  test("archiving writes action=archive", async () => {
    getRunFootprint.mockResolvedValue(run({ status: "active" }));
    runModels.updateRunStatusById.mockResolvedValue({ rows: [{ id: 7, name: "TEST-Call", status: "archived" }] });
    await changeRunStatus(7, "archived", ACTOR);
    expect(auditActions()).toEqual(["form_run:archive"]);
  });

  test("bringing an archived call back writes action=restore", async () => {
    getRunFootprint.mockResolvedValue(run({ status: "archived" }));
    runModels.updateRunStatusById.mockResolvedValue({ rows: [{ id: 7, name: "TEST-Call", status: "draft" }] });
    await changeRunStatus(7, "draft", ACTOR);
    expect(auditActions()).toEqual(["form_run:restore"]);
  });

  test("an ordinary status change writes nothing", async () => {
    getRunFootprint.mockResolvedValue(run({ status: "active" }));
    runModels.updateRunStatusById.mockResolvedValue({ rows: [{ id: 7, name: "TEST-Call", status: "closed" }] });
    await changeRunStatus(7, "closed", ACTOR);
    expect(writeAuditLog).not.toHaveBeenCalled();
  });
});

describe("deleteForm — same rules as a call", () => {
  const form = (overrides) => ({ id: 3, name: "TEST-Form", status: "archived", has_people: false, ...overrides });

  test("a permanent delete of a form that is not archived is refused", async () => {
    getFormFootprint.mockResolvedValue(form({ status: "published" }));
    const result = await deleteForm({ id: 3, permanent: true }, ACTOR);
    expect(result).toEqual({ status: 409, body: { success: false, error: "errors.archive.notArchived" } });
    expect(formModels.deletePlatformForm).not.toHaveBeenCalled();
  });

  test("an archived form with a call that has people is refused", async () => {
    getFormFootprint.mockResolvedValue(form({ has_people: true }));
    const result = await deleteForm({ id: 3, permanent: true }, ACTOR);
    expect(result).toEqual({ status: 409, body: { success: false, error: "errors.archive.keep.form" } });
    expect(formModels.deletePlatformForm).not.toHaveBeenCalled();
  });

  test("an archived form without people is deleted and audited", async () => {
    getFormFootprint.mockResolvedValue(form());
    const result = await deleteForm({ id: 3, permanent: true }, ACTOR);
    expect(result.status).toBe(200);
    expect(formModels.deletePlatformForm).toHaveBeenCalledWith(3);
    expect(auditActions()).toEqual(["form:delete"]);
  });

  test("archiving is audited; restoring through a status change too", async () => {
    getFormFootprint.mockResolvedValue(form({ status: "published" }));
    await deleteForm({ id: 3 }, ACTOR);
    expect(formModels.archivePlatformForm).toHaveBeenCalledWith(3);

    getFormFootprint.mockResolvedValue(form({ status: "archived" }));
    formModels.updatePlatformFormMetadata.mockResolvedValue({ rows: [{ id: 3, name: "TEST-Form", status: "draft" }] });
    await updateFormMetadata({ id: 3, status: "draft" }, ACTOR);
    expect(auditActions()).toEqual(["form:archive", "form:restore"]);
  });
});

describe("CRM records — leads", () => {
  const lead = (overrides) => ({ id: "L-1", label: "TEST-Lead", archived: false, has_history: false, ...overrides });

  test("refuses to delete a lead that is not archived", async () => {
    crmModels.getCrmRecordLifecycle.mockResolvedValue(lead());
    await expect(deleteCrmRecord("lead", "L-1", ACTOR)).resolves.toEqual({ ok: false, status: 409, error: "errors.archive.notArchived" });
    expect(crmModels.deleteArchivedCrmRecordRow).not.toHaveBeenCalled();
  });

  test("refuses to delete an archived lead that has history", async () => {
    crmModels.getCrmRecordLifecycle.mockResolvedValue(lead({ archived: true, has_history: true }));
    await expect(deleteCrmRecord("lead", "L-1", ACTOR)).resolves.toEqual({ ok: false, status: 409, error: "errors.archive.keep.lead" });
  });

  test("archive, restore and delete each write one audit row", async () => {
    crmModels.getCrmRecordLifecycle.mockResolvedValue(lead());
    await changeCrmRecordLifecycle("lead", "L-1", "archive", ACTOR);
    await changeCrmRecordLifecycle("lead", "L-1", "restore", ACTOR);
    crmModels.getCrmRecordLifecycle.mockResolvedValue(lead({ archived: true }));
    await expect(deleteCrmRecord("lead", "L-1", ACTOR)).resolves.toEqual({ ok: true });
    expect(auditActions()).toEqual(["crm_lead:archive", "crm_lead:restore", "crm_lead:delete"]);
  });

  test("an unknown action is refused", async () => {
    await expect(changeCrmRecordLifecycle("lead", "L-1", "purge", ACTOR)).resolves.toMatchObject({ ok: false, status: 400 });
  });
});
