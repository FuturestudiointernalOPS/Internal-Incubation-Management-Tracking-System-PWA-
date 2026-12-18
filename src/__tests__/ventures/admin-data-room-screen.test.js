/**
 * @jest-environment jsdom
 *
 * The admin Data Room tab, played as a person uses it: no link → add one →
 * change it → remove it. The server is a small stand-in that remembers the
 * link, so each step proves the screen re-read what it had just saved.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

jest.mock("next/navigation", () => ({
  useParams: () => ({ id: "VNT-1" }),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => "/admin/ventures/VNT-1",
  useSearchParams: () => new URLSearchParams("tab=dataRoom"),
}));

const { I18nProvider } = require("@/lib/i18n");
const { clearResponseCache } = require("@/lib/hooks/useApi");
const { DialogProvider } = require("@/components/ui/DialogProvider");
const VentureDataRoomView = require("@/spaces/admin/components/ventures/views/VentureDataRoomView").default;

const LINK_API = "/api/ventures/VNT-1/data-room/link";
let stored;
let canEdit;
let puts;

beforeEach(() => {
  clearResponseCache();
  stored = null;
  canEdit = true;
  puts = [];
  global.fetch = jest.fn(async (url, options = {}) => {
    const answer = (body) => ({ ok: true, status: 200, json: async () => body });
    if (url !== LINK_API) return answer({ success: false });
    if (options.method === "PUT") {
      const { url: next } = JSON.parse(options.body);
      puts.push(next);
      stored = next ? { url: next, label: null } : null;
      return answer({ success: true, link: stored });
    }
    return answer({ success: true, can_edit: canEdit, link: stored });
  });
});

const view = () =>
  render(
    <I18nProvider>
      <DialogProvider>
        <VentureDataRoomView />
      </DialogProvider>
    </I18nProvider>,
  );

const fillAndAccept = async (value) => {
  const input = await screen.findByRole("textbox");
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: "Enter" });
};

test("a link is added, changed, then removed", async () => {
  view();

  fireEvent.click(await screen.findByRole("button", { name: /add/i }));
  await fillAndAccept("https://drive.example.com/one");
  await waitFor(() => expect(puts).toEqual(["https://drive.example.com/one"]));
  const link = await screen.findByRole("link");
  expect(link.getAttribute("href")).toBe("https://drive.example.com/one");
  expect(link.getAttribute("rel")).toContain("noopener");

  fireEvent.click(screen.getByRole("button", { name: /change/i }));
  await fillAndAccept("https://drive.example.com/two");
  await waitFor(() =>
    expect(screen.getByRole("link").getAttribute("href")).toBe("https://drive.example.com/two"),
  );

  fireEvent.click(screen.getByRole("button", { name: /remove/i }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click([...dialog.querySelectorAll("button")].pop());
  await waitFor(() => expect(screen.queryByRole("link")).toBeNull());
  expect(puts).toEqual(["https://drive.example.com/one", "https://drive.example.com/two", ""]);
});

test("an address that is not http(s) is refused before it is sent", async () => {
  view();
  fireEvent.click(await screen.findByRole("button", { name: /add/i }));
  await fillAndAccept("drive.example.com");
  expect(puts).toEqual([]);
  expect(screen.getByRole("dialog")).toBeTruthy();
});

test("someone who may not set the link reads it, with no button", async () => {
  canEdit = false;
  stored = { url: "https://drive.example.com/one", label: null };
  view();
  expect((await screen.findByRole("link")).getAttribute("href")).toBe("https://drive.example.com/one");
  expect(screen.queryAllByRole("button")).toEqual([]);
});

test("the document catalogue is not read any more", async () => {
  view();
  await screen.findByRole("button", { name: /add/i });
  expect(global.fetch.mock.calls.map(([url]) => url)).toEqual([LINK_API]);
});
