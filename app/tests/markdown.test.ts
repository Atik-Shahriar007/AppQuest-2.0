import { describe, expect, it } from "vitest";
import { parseInline, parseMarkdown, toPlainText } from "../lib/markdown";

describe("Nouri markdown", () => {
  it("renders bold, lists and headings without raw symbols", () => {
    const md = "### Sugar\n**PranMango** has **13 g sugar**.\n\n- one\n* two\n1. first\n2. second";
    const blocks = parseMarkdown(md);
    expect(blocks.map((b) => b.type)).toEqual(["heading", "paragraph", "bullets", "numbers"]);
    expect(toPlainText(md)).not.toMatch(/\*|#/);
  });
  it("hides half-streamed markers", () => {
    expect(parseInline("Choose **Pran").map((i) => i.text).join("")).toBe("Choose Pran");
    expect(parseInline("a * b").map((i) => i.text).join("")).toBe("a * b");
  });
  it("turns Bottom line into a takeaway block", () => {
    const b = parseMarkdown("Text.\n\nBottom line: drink water.");
    expect(b[1]).toMatchObject({ type: "takeaway", label: "Bottom line" });
    expect(parseMarkdown("**Bottom line:** less sugar")[0].type).toBe("takeaway");
  });
  it("replaces em dashes and flattens tables", () => {
    expect(toPlainText("caution — suitable")).toBe("caution, suitable");
    const b = parseMarkdown("| Product | Sugar |\n|---|---|\n| A | 5 g |");
    expect(b[0].type).toBe("bullets");
  });
  it("keeps product names with apostrophes and decimals", () => {
    expect(toPlainText("**Lay's** scores 52.0 and 3*4 stays")).toBe("Lay's scores 52.0 and 3*4 stays");
  });
});

import { hideTrailingMarker, splitFollowups } from "../shared/nouri-text";

describe("Nouri follow-up line", () => {
  it("splits the [[next]] line off the answer", () => {
    const r = splitFollowups("**7up** has no sugar.\n\n[[next]] Is aspartame safe? | Lowest sugar cola?");
    expect(r.body).toBe("**7up** has no sugar.");
    expect(r.followups).toEqual(["Is aspartame safe?", "Lowest sugar cola?"]);
  });
  it("accepts the [[a | b]] variant and keeps leading digits", () => {
    const r = splitFollowups("Answer.\n[[7up or Max Cola? | কোনটা ভালো?]]");
    expect(r.followups).toEqual(["7up or Max Cola?", "কোনটা ভালো?"]);
  });
  it("drops tool-call markup printed as text", () => {
    expect(splitFollowups("Answer.\n<｜DSML｜ calls>\n<invoke>").body).toBe("Answer.");
  });
  it("hides a half-written marker while streaming", () => {
    expect(hideTrailingMarker("Answer.\n\n[[ne")).toBe("Answer.");
    expect(hideTrailingMarker("Answer.\n[")).toBe("Answer.");
    expect(hideTrailingMarker("Score [50] ok")).toBe("Score [50] ok");
  });
});
