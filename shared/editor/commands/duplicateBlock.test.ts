import type { Command } from "prosemirror-state";
import {
  blockquote,
  createEditorStateWithSelection,
  doc,
  p,
} from "@shared/test/editor";
import backspaceLift from "./backspaceLift";
import { duplicateBlock } from "./duplicateBlock";
import { lift } from "prosemirror-commands";
import { schema } from "@shared/test/editor";

function run(testDoc: ReturnType<typeof doc>, pos: number, command: Command) {
  let state = createEditorStateWithSelection(testDoc, pos);
  command(state, (tr) => {
    state = state.apply(tr);
  });
  return state;
}

describe("duplicateBlock", () => {
  it("inserts a copy after the block and moves the cursor into it", () => {
    const state = run(doc([p("one"), p("two")]), 2, duplicateBlock);

    expect(state.doc.childCount).toBe(3);
    expect(state.doc.child(1).textContent).toBe("one");
    expect(state.selection.$from.index(0)).toBe(1);
  });

  it("does not reuse toggle block ids in the copy", () => {
    const toggle = schema.nodes.container_toggle.create({ id: "abc" }, [
      schema.nodes.paragraph.create(null, schema.text("title")),
    ]);
    const state = run(doc([toggle]), 3, duplicateBlock);

    expect(state.doc.childCount).toBe(2);
    expect(state.doc.child(0).attrs.id).toBe("abc");
    expect(state.doc.child(1).attrs.id).not.toBe("abc");
  });
});

describe("backspaceLift", () => {
  const command = backspaceLift(schema.nodes.blockquote, lift);

  it("lifts the first textblock out of a blockquote at its start", () => {
    const state = run(doc([blockquote("quoted")]), 2, command);

    expect(state.doc.firstChild?.type.name).toBe("paragraph");
  });

  it("does nothing when the cursor is not at the start", () => {
    const state = run(doc([blockquote("quoted")]), 4, command);

    expect(state.doc.firstChild?.type.name).toBe("blockquote");
  });
});
