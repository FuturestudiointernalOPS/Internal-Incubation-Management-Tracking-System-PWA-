/**
 * CRM rebuild — Intern 1, Phase 1: the DELETE / archive routes answer the
 * service's refusal as HTTP (409) and keep their rights check (403).
 */
jest.mock("@/lib/db", () => ({ __esModule: true, default: { execute: jest.fn() }, initDb: jest.fn() }));
jest.mock("@/lib/api/createHandler", () => ({
  createHandler: (handlerOrOptions, maybeHandler) =>
    typeof handlerOrOptions === "function" ? handlerOrOptions : maybeHandler,
}));
jest.mock("@/server/auth/session", () => ({ getSession: jest.fn(async () => ({ cid: "C-KOFI", name: "Kofi" })) }));
jest.mock("@/models/authorization/index", () => ({ requireAuthorization: jest.fn(async () => null) }));
jest.mock("@/services/platform/formRuns", () => ({ deleteRun: jest.fn() }));
jest.mock("@/services/crm/recordLifecycle", () => ({ deleteCrmRecord: jest.fn(), changeCrmRecordLifecycle: jest.fn() }));

const { NextResponse } = require("next/server");
const { requireAuthorization } = require("@/models/authorization/index");
const { deleteRun } = require("@/services/platform/formRuns");
const { deleteCrmRecord, changeCrmRecordLifecycle } = require("@/services/crm/recordLifecycle");
const { DELETE: deleteRunRoute } = require("@/app/api/platform/form-runs/handlers/delete");
const leadRoute = require("@/app/api/crm/leads/[id]/route");

const params = (id) => ({ params: Promise.resolve({ id }) });

beforeEach(() => jest.clearAllMocks());

describe("DELETE /api/platform/form-runs", () => {
  test("answers 409 for a call with people", async () => {
    deleteRun.mockResolvedValue({ ok: false, status: 409, error: "errors.archive.keep.run" });
    const response = await deleteRunRoute(new Request("http://localhost/api/platform/form-runs?id=7", { method: "DELETE" }));
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ success: false, error: "errors.archive.keep.run" });
    expect(deleteRun).toHaveBeenCalledWith({ id: "7", actor: { cid: "C-KOFI", name: "Kofi" } });
  });

  test("answers 403 for a user without delete rights", async () => {
    requireAuthorization.mockResolvedValueOnce(NextResponse.json({ success: false }, { status: 403 }));
    const response = await deleteRunRoute(new Request("http://localhost/api/platform/form-runs?id=7", { method: "DELETE" }));
    expect(response.status).toBe(403);
    expect(requireAuthorization).toHaveBeenCalledWith("runs", "delete");
    expect(deleteRun).not.toHaveBeenCalled();
  });
});

describe("/api/crm/leads/[id]", () => {
  test("DELETE answers 409 when the lead is not archived", async () => {
    deleteCrmRecord.mockResolvedValue({ ok: false, status: 409, error: "errors.archive.notArchived" });
    const response = await leadRoute.DELETE(new Request("http://localhost/api/crm/leads/L-1"), params("L-1"));
    expect(response.status).toBe(409);
    expect(requireAuthorization).toHaveBeenCalledWith("crm", "delete");
    expect(deleteCrmRecord).toHaveBeenCalledWith("lead", "L-1", expect.objectContaining({ cid: "C-KOFI" }));
  });

  test("POST { action: archive } archives with crm.edit", async () => {
    changeCrmRecordLifecycle.mockResolvedValue({ ok: true });
    const request = new Request("http://localhost/api/crm/leads/L-1", { method: "POST", body: JSON.stringify({ action: "archive" }) });
    const response = await leadRoute.POST(request, params("L-1"));
    expect(response.status).toBe(200);
    expect(requireAuthorization).toHaveBeenCalledWith("crm", "edit");
    expect(changeCrmRecordLifecycle).toHaveBeenCalledWith("lead", "L-1", "archive", expect.objectContaining({ cid: "C-KOFI" }));
  });
});
