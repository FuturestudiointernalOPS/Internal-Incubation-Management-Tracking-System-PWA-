/**
 * CRM project lists — service/model contract tests (no DB).
 * Covers list lifecycle, member add/remove, and identity resolution behaviors.
 */

jest.mock("@/models/crm/projectListsSchema", () => ({
  ensureCrmProjectListsSchema: jest.fn(async () => {}),
}));

jest.mock("@/models/auditLog", () => ({
  writeAuditLog: jest.fn(async () => ({ rows: [{ id: 1 }] })),
}));

jest.mock("@/models/crm/projectLists", () => ({
  listProjectLists: jest.fn(),
  getProjectListById: jest.fn(),
  getProjectListWithDetails: jest.fn(),
  insertProjectList: jest.fn(),
  insertProjectListSteps: jest.fn(),
  insertProjectListFields: jest.fn(),
  updateProjectList: jest.fn(),
  setProjectListStatus: jest.fn(),
  deleteProjectList: jest.fn(),
  countProjectListMembers: jest.fn(),
}));

jest.mock("@/models/crm/projectListMembers", () => ({
  listProjectListMembers: jest.fn(),
  findProjectListMember: jest.fn(),
  getProjectListMemberById: jest.fn(),
  insertProjectListMember: jest.fn(),
  updateProjectListMember: jest.fn(),
  setProjectListMemberStatus: jest.fn(),
  getContactEmailByCid: jest.fn(),
}));

jest.mock("@/models/contactIdentity", () => ({
  resolvePersonIdentity: jest.fn(),
  resolveOrCreateContactIdentity: jest.fn(),
  addContactEmail: jest.fn(),
  listContactEmails: jest.fn(),
  normalizeEmail: (v) => String(v || "").trim().toLowerCase(),
}));

jest.mock("@/lib/db", () => ({
  __esModule: true,
  default: { execute: jest.fn() },
}));

const { writeAuditLog } = require("@/models/auditLog");
const listsModel = require("@/models/crm/projectLists");
const membersModel = require("@/models/crm/projectListMembers");
const identity = require("@/models/contactIdentity");
const db = require("@/lib/db").default;

const {
  createProjectList,
  deleteProjectListById,
} = require("@/services/crm/projectLists");
const {
  addListMember,
  removeListMember,
} = require("@/services/crm/projectListMembers");

const ACTOR = { cid: "USR_ADMIN", name: "Admin" };

beforeEach(() => {
  jest.clearAllMocks();
  identity.listContactEmails.mockResolvedValue([]);
});

describe("project lists service", () => {
  test("creating a list with step templates stores steps in order (positions 1..n)", async () => {
    listsModel.insertProjectList.mockResolvedValue({ id: "list-1", name: "Sponsors" });
    listsModel.getProjectListWithDetails.mockResolvedValue({
      id: "list-1",
      name: "Sponsors",
      steps: [
        { position: 1, title: "First contact" },
        { position: 2, title: "Follow-up" },
      ],
      fields: [],
    });

    const out = await createProjectList({
      projectId: "proj-1",
      name: "Sponsors",
      description: "d",
      steps: [
        { title: "First contact", kind: "contact" },
        { title: "Follow-up", kind: "follow_up" },
      ],
      fields: [],
      actor: ACTOR,
    });

    expect(out.ok).toBe(true);
    expect(listsModel.insertProjectListSteps).toHaveBeenCalledTimes(1);
    const [listId, steps] = listsModel.insertProjectListSteps.mock.calls[0];
    expect(listId).toBe("list-1");
    expect(steps.map((s) => s.title)).toEqual(["First contact", "Follow-up"]);
    // positions are assigned by the model insert loop as 1..n
    expect(listsModel.insertProjectListSteps.mock.calls[0][1]).toHaveLength(2);
  });

  test("deleting an active list is refused (409)", async () => {
    listsModel.getProjectListById.mockResolvedValue({ id: "l1", name: "A", status: "active" });

    const out = await deleteProjectListById({ listId: "l1", actor: ACTOR });

    expect(out).toEqual({ ok: false, status: 409, error: "crm.projectLists.errors.listActive" });
    expect(listsModel.deleteProjectList).not.toHaveBeenCalled();
    expect(writeAuditLog).not.toHaveBeenCalled();
  });

  test("deleting an archived list with people is refused (409)", async () => {
    listsModel.getProjectListById.mockResolvedValue({ id: "l1", name: "A", status: "archived" });
    listsModel.countProjectListMembers.mockResolvedValue(2);

    const out = await deleteProjectListById({ listId: "l1", actor: ACTOR });

    expect(out).toEqual({ ok: false, status: 409, error: "crm.projectLists.errors.listHasPeople" });
    expect(listsModel.deleteProjectList).not.toHaveBeenCalled();
  });

  test("deleting an archived empty list deletes and writes audit (action delete)", async () => {
    listsModel.getProjectListById.mockResolvedValue({ id: "l1", name: "A", status: "archived" });
    listsModel.countProjectListMembers.mockResolvedValue(0);
    listsModel.deleteProjectList.mockResolvedValue(undefined);

    const out = await deleteProjectListById({ listId: "l1", actor: ACTOR });

    expect(out).toEqual({ ok: true, status: 200 });
    expect(listsModel.deleteProjectList).toHaveBeenCalledWith("l1");
    expect(writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        entityType: "crm_project_list",
        entityId: "l1",
        action: "delete",
        userId: "USR_ADMIN",
        details: "A",
      }),
    );
  });
});

describe("project list members service", () => {
  const LIST = { id: "list-1", status: "active", fields: [] };

  test("adding the same contact twice to one list is refused (409)", async () => {
    listsModel.getProjectListWithDetails.mockResolvedValue(LIST);
    identity.resolvePersonIdentity.mockResolvedValue({ status: "matched", contact_cid: "C1", sources: ["primary_email"] });
    membersModel.findProjectListMember.mockResolvedValue({ id: "m1", contact_cid: "C1" });
    membersModel.getContactEmailByCid.mockResolvedValue({ cid: "C1", email: "a@b.com" });

    const out = await addListMember({
      listId: "list-1",
      person: { email: "a@b.com", name: "A" },
      actor: ACTOR,
    });

    expect(out).toEqual({ ok: false, status: 409, error: "crm.projectLists.errors.alreadyOnList" });
    expect(membersModel.findProjectListMember).toHaveBeenCalledWith("list-1", "C1");
    expect(membersModel.getContactEmailByCid).not.toHaveBeenCalled();
    expect(identity.listContactEmails).not.toHaveBeenCalled();
    expect(identity.addContactEmail).not.toHaveBeenCalled();
    expect(membersModel.insertProjectListMember).not.toHaveBeenCalled();
  });

  test("an email already on the contact is not added again", async () => {
    listsModel.getProjectListWithDetails.mockResolvedValue(LIST);
    identity.resolvePersonIdentity.mockResolvedValue({ status: "matched", contact_cid: "C1", sources: ["phone"] });
    membersModel.findProjectListMember.mockResolvedValue(null);
    membersModel.getContactEmailByCid.mockResolvedValue({ cid: "C1", email: "A@B.com" });
    identity.listContactEmails.mockResolvedValue([{ email: "other@b.com" }]);
    membersModel.insertProjectListMember.mockResolvedValue({ id: "m1", contact_cid: "C1" });

    const out = await addListMember({
      listId: "list-1",
      person: { email: "a@b.com", phone: "999", name: "A" },
      actor: ACTOR,
    });

    expect(out.ok).toBe(true);
    expect(identity.addContactEmail).not.toHaveBeenCalled();
    expect(membersModel.insertProjectListMember).toHaveBeenCalledWith(
      expect.objectContaining({ contactCid: "C1" }),
    );
  });

  test("an alternate email already on the contact is not added again", async () => {
    listsModel.getProjectListWithDetails.mockResolvedValue(LIST);
    identity.resolvePersonIdentity.mockResolvedValue({ status: "matched", contact_cid: "C1", sources: ["phone"] });
    membersModel.findProjectListMember.mockResolvedValue(null);
    membersModel.getContactEmailByCid.mockResolvedValue({ cid: "C1", email: "old@b.com" });
    identity.listContactEmails.mockResolvedValue([{ email: "NEW@B.COM" }]);
    membersModel.insertProjectListMember.mockResolvedValue({ id: "m1", contact_cid: "C1" });

    const out = await addListMember({
      listId: "list-1",
      person: { email: "new@b.com", phone: "999", name: "A" },
      actor: ACTOR,
    });

    expect(out.ok).toBe(true);
    expect(identity.addContactEmail).not.toHaveBeenCalled();
  });

  test("any addContactEmail refusal is an identity conflict", async () => {
    listsModel.getProjectListWithDetails.mockResolvedValue(LIST);
    identity.resolvePersonIdentity.mockResolvedValue({ status: "matched", contact_cid: "C1", sources: ["phone"] });
    membersModel.findProjectListMember.mockResolvedValue(null);
    membersModel.getContactEmailByCid.mockResolvedValue({ cid: "C1", email: "old@b.com" });
    identity.listContactEmails.mockResolvedValue([]);
    identity.addContactEmail.mockResolvedValue({ ok: false, error: "Unexpected wording" });

    const out = await addListMember({
      listId: "list-1",
      person: { email: "new@b.com", phone: "999", name: "A" },
      actor: ACTOR,
    });

    expect(out).toEqual({ ok: false, status: 409, error: "crm.projectLists.errors.identityConflict" });
    expect(membersModel.insertProjectListMember).not.toHaveBeenCalled();
  });

  test("email match links existing contact; new email added when different from primary", async () => {
    listsModel.getProjectListWithDetails.mockResolvedValue(LIST);
    identity.resolvePersonIdentity.mockResolvedValue({ status: "matched", contact_cid: "C1", sources: ["phone"] });
    membersModel.findProjectListMember.mockResolvedValue(null);
    membersModel.insertProjectListMember.mockResolvedValue({ id: "m1", contact_cid: "C1" });
    membersModel.getContactEmailByCid.mockResolvedValue({ cid: "C1", email: "old@b.com" });
    identity.addContactEmail.mockResolvedValue({ ok: true });

    const out = await addListMember({
      listId: "list-1",
      person: { email: "new@b.com", phone: "999", name: "A" },
      actor: ACTOR,
    });

    expect(out.ok).toBe(true);
    expect(identity.addContactEmail).toHaveBeenCalledWith(
      expect.objectContaining({ contactCid: "C1", email: "new@b.com", source: "crm_list" }),
    );
    expect(identity.resolveOrCreateContactIdentity).not.toHaveBeenCalled();
    expect(membersModel.insertProjectListMember).toHaveBeenCalledWith(
      expect.objectContaining({ listId: "list-1", contactCid: "C1" }),
    );
  });

  test("no match creates a new contact as member (email required)", async () => {
    listsModel.getProjectListWithDetails.mockResolvedValue(LIST);
    identity.resolvePersonIdentity.mockResolvedValue({ status: "new" });
    identity.resolveOrCreateContactIdentity.mockResolvedValue("C_NEW");
    membersModel.findProjectListMember.mockResolvedValue(null);
    membersModel.insertProjectListMember.mockResolvedValue({ id: "m2", contact_cid: "C_NEW" });

    const out = await addListMember({
      listId: "list-1",
      person: { email: "fresh@b.com", name: "Fresh", phone: "123" },
      actor: ACTOR,
    });

    expect(out.ok).toBe(true);
    expect(identity.resolveOrCreateContactIdentity).toHaveBeenCalledWith(
      expect.objectContaining({ email: "fresh@b.com", name: "Fresh", phone: "123", role: "member" }),
    );
    expect(membersModel.insertProjectListMember).toHaveBeenCalledWith(
      expect.objectContaining({ contactCid: "C_NEW" }),
    );
  });

  test("no match without email is refused (400)", async () => {
    listsModel.getProjectListWithDetails.mockResolvedValue(LIST);
    identity.resolvePersonIdentity.mockResolvedValue({ status: "new" });

    const out = await addListMember({
      listId: "list-1",
      person: { name: "No Email", phone: "123" },
      actor: ACTOR,
    });

    expect(out).toEqual({ ok: false, status: 400, error: "crm.projectLists.errors.emailRequired" });
    expect(identity.resolveOrCreateContactIdentity).not.toHaveBeenCalled();
  });

  test("a new contact without a name is refused (400)", async () => {
    listsModel.getProjectListWithDetails.mockResolvedValue(LIST);
    identity.resolvePersonIdentity.mockResolvedValue({ status: "new" });

    const out = await addListMember({
      listId: "list-1",
      person: { email: "fresh@b.com", phone: "123" },
      actor: ACTOR,
    });

    expect(out).toEqual({ ok: false, status: 400, error: "crm.projectLists.errors.nameRequired" });
    expect(identity.resolveOrCreateContactIdentity).not.toHaveBeenCalled();
  });

  test("WhatsApp is used as the phone only when no phone is given", async () => {
    listsModel.getProjectListWithDetails.mockResolvedValue(LIST);
    identity.resolvePersonIdentity.mockResolvedValue({ status: "new" });
    identity.resolveOrCreateContactIdentity.mockResolvedValue("C_NEW");
    membersModel.findProjectListMember.mockResolvedValue(null);
    membersModel.insertProjectListMember.mockResolvedValue({ id: "m2", contact_cid: "C_NEW" });

    const out = await addListMember({
      listId: "list-1",
      person: { email: "fresh@b.com", name: "Fresh", whatsapp: "+1 555 1234" },
      actor: ACTOR,
    });

    expect(out.ok).toBe(true);
    expect(identity.resolvePersonIdentity).toHaveBeenCalledWith({ email: "fresh@b.com", phone: "+1 555 1234" }, { flagConflicts: true });
    expect(identity.resolveOrCreateContactIdentity).toHaveBeenCalledWith(
      expect.objectContaining({ phone: "+1 555 1234", name: "Fresh" }),
    );
  });

  test("an explicit phone takes precedence over WhatsApp", async () => {
    listsModel.getProjectListWithDetails.mockResolvedValue(LIST);
    identity.resolvePersonIdentity.mockResolvedValue({ status: "new" });
    identity.resolveOrCreateContactIdentity.mockResolvedValue("C_NEW");
    membersModel.findProjectListMember.mockResolvedValue(null);
    membersModel.insertProjectListMember.mockResolvedValue({ id: "m2", contact_cid: "C_NEW" });

    const out = await addListMember({
      listId: "list-1",
      person: { email: "fresh@b.com", name: "Fresh", phone: "111", whatsapp: "222" },
      actor: ACTOR,
    });

    expect(out.ok).toBe(true);
    expect(identity.resolvePersonIdentity).toHaveBeenCalledWith({ email: "fresh@b.com", phone: "111" }, { flagConflicts: true });
  });

  test("conflict is refused and nothing is inserted", async () => {
    listsModel.getProjectListWithDetails.mockResolvedValue(LIST);
    identity.resolvePersonIdentity.mockResolvedValue({ status: "conflict", matches: [{ contact_cid: "A" }, { contact_cid: "B" }] });

    const out = await addListMember({
      listId: "list-1",
      person: { email: "x@y.com", phone: "555" },
      actor: ACTOR,
    });

    expect(out).toEqual({ ok: false, status: 409, error: "crm.projectLists.errors.identityConflict" });
    expect(membersModel.insertProjectListMember).not.toHaveBeenCalled();
    expect(identity.resolveOrCreateContactIdentity).not.toHaveBeenCalled();
    expect(identity.addContactEmail).not.toHaveBeenCalled();
  });

  test("removing a person archives the member row and never touches the contact", async () => {
    listsModel.getProjectListById.mockResolvedValue({ id: "list-1", status: "active" });
    membersModel.getProjectListMemberById.mockResolvedValue({ id: "m1", list_id: "list-1", contact_cid: "C1" });
    membersModel.setProjectListMemberStatus.mockResolvedValue({ id: "m1", status: "archived" });

    const out = await removeListMember({ listId: "list-1", memberId: "m1" });

    expect(out.ok).toBe(true);
    expect(membersModel.setProjectListMemberStatus).toHaveBeenCalledWith("m1", "archived");
    expect(db.execute).not.toHaveBeenCalled();
    expect(identity.addContactEmail).not.toHaveBeenCalled();
    expect(identity.resolveOrCreateContactIdentity).not.toHaveBeenCalled();
  });
});
