import { Schema } from "prosemirror-model";
import { getTopLevelBlock } from "./getTopLevelBlock";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { group: "block", content: "text*" },
    list: { group: "block", content: "paragraph+" },
    text: {},
  },
});

const doc = schema.node("doc", null, [
  schema.node("paragraph", null, [schema.text("ab")]),
  schema.node("list", null, [
    schema.node("paragraph", null, [schema.text("c")]),
  ]),
]);

describe("getTopLevelBlock", () => {
  it("resolves a position inside a nested block to its top-level ancestor", () => {
    const result = getTopLevelBlock(doc, 6);
    expect(result?.node.type.name).toBe("list");
    expect(result?.pos).toBe(4);
  });

  it("resolves a position between blocks to the following block", () => {
    expect(getTopLevelBlock(doc, 4)?.node.type.name).toBe("list");
  });

  it("resolves the end of the document to the last block", () => {
    const result = getTopLevelBlock(doc, doc.content.size);
    expect(result?.node.type.name).toBe("list");
    expect(result?.pos).toBe(4);
  });

  it("returns null for out of range positions", () => {
    expect(getTopLevelBlock(doc, -1)).toBeNull();
  });
});
