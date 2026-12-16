/**
 * renderLinkedText — author text becomes safe HTML with links.
 *
 * The rule: only `[words](https://…)` and bare http(s) URLs become anchors;
 * everything else is escaped, and the shared sanitiser validates the result.
 */

const { renderLinkedText } = require("@/lib/platform/linkedText");

describe("renderLinkedText", () => {
  it("returns empty for blank input", () => {
    expect(renderLinkedText("")).toBe("");
    expect(renderLinkedText("   ")).toBe("");
    expect(renderLinkedText(null)).toBe("");
  });

  it("keeps plain text unchanged", () => {
    expect(renderLinkedText("By continuing you agree.")).toBe("By continuing you agree.");
  });

  it("turns [words](url) into a safe link", () => {
    const html = renderLinkedText("See our [privacy policy](https://futurestudio.bj/privacy).");
    expect(html).toContain(
      '<a href="https://futurestudio.bj/privacy" target="_blank" rel="noopener noreferrer">privacy policy</a>',
    );
    expect(html).toContain("See our ");
    expect(html).toContain(".");
  });

  it("escapes a query string once, not twice", () => {
    const html = renderLinkedText("[see](https://example.com/a?b=1&c=2)");
    expect(html).toContain('href="https://example.com/a?b=1&amp;c=2"');
    expect(html).not.toContain("&amp;amp;");
  });

  it("linkifies a bare URL and leaves sentence punctuation outside", () => {
    const html = renderLinkedText("Open https://example.com/apply.");
    expect(html).toContain('href="https://example.com/apply"');
    expect(html).toContain("</a>.");
  });

  it("never linkifies a non-http scheme", () => {
    const html = renderLinkedText("[click](javascript:alert(1))");
    expect(html).not.toContain("<a");
    expect(html).toContain("javascript:alert(1)");
  });

  it("escapes markup typed into the text", () => {
    const html = renderLinkedText("<script>alert(1)</script>");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("keeps line breaks", () => {
    expect(renderLinkedText("line one\nline two")).toBe("line one<br>line two");
  });
});
