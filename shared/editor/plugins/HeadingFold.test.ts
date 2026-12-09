import { doc, heading, p } from "@shared/test/editor";
import { getFoldedRange } from "./HeadingFold";

function hiddenTexts(testDoc: ReturnType<typeof doc>, headingIndex: number) {
  let pos = 0;
  for (let i = 0; i < headingIndex; i++) {
    pos += testDoc.child(i).nodeSize;
  }
  return getFoldedRange(testDoc, pos).map(
    ({ from }) => testDoc.nodeAt(from)?.textContent
  );
}

describe("getFoldedRange", () => {
  const d = doc([
    heading("a", 1),
    p("a1"),
    heading("b", 2),
    p("b1"),
    heading("c", 3),
    p("c1"),
    heading("d", 2),
    p("d1"),
    heading("e", 1),
    p("e1"),
  ]);

  it("includes lower level headings and stops at a same level one", () => {
    expect(hiddenTexts(d, 2)).toEqual(["b1", "c", "c1"]);
  });

  it("stops at a higher level heading", () => {
    expect(hiddenTexts(d, 4)).toEqual(["c1"]);
  });

  it("includes everything up to the next same level heading", () => {
    expect(hiddenTexts(d, 0)).toEqual(["a1", "b", "b1", "c", "c1", "d", "d1"]);
  });

  it("runs to the end of the document", () => {
    expect(hiddenTexts(d, 8)).toEqual(["e1"]);
  });

  it("returns nothing for a non heading", () => {
    expect(hiddenTexts(d, 1)).toEqual([]);
  });
});
