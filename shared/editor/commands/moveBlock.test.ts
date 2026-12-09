import { NodeSelection } from "prosemirror-state";
import type { Command } from "prosemirror-state";
import { createEditorStateWithSelection, doc, p } from "@shared/test/editor";
import { moveBlockDown, moveBlockUp } from "./moveBlock";

function run(testDoc: ReturnType<typeof doc>, pos: number, command: Command) {
  let state = createEditorStateWithSelection(testDoc, pos);
  command(state, (tr) => {
    state = state.apply(tr);
  });
  return state;
}

describe("moveBlock", () => {
  it("moves a text cursor block down", () => {
    const state = run(doc([p("one"), p("two")]), 2, moveBlockDown);
    expect(state.doc.child(1).textContent).toBe("one");
  });

  it("preserves the cursor offset within the block", () => {
    // cursor after "tw" in "two" (block starts at 5, so pos 8)
    let state = run(doc([p("one"), p("three")]), 8, moveBlockUp);
    expect(state.doc.child(0).textContent).toBe("three");
    expect(state.selection.head).toBe(3);
    state = run(doc([p("three"), p("two")]), 3, moveBlockDown);
    expect(state.doc.child(1).textContent).toBe("three");
    expect(state.selection.head).toBe(8);
  });

  it("moves a node selection up and keeps it selected", () => {
    let state = createEditorStateWithSelection(doc([p("one"), p("two")]), 2);
    state = state.apply(
      state.tr.setSelection(NodeSelection.create(state.doc, 5))
    );
    moveBlockUp(state, (tr) => {
      state = state.apply(tr);
    });
    expect(state.doc.child(0).textContent).toBe("two");
    expect(state.selection instanceof NodeSelection).toBe(true);
    expect(state.selection.from).toBe(0);
  });
});
