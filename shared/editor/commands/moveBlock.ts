import type { Node } from "prosemirror-model";
import type { Command } from "prosemirror-state";
import { NodeSelection, TextSelection } from "prosemirror-state";
import { getCurrentBlock } from "../queries/getCurrentBlock";

function move(direction: "up" | "down"): Command {
  return (state, dispatch) => {
    const { selection } = state;
    const isNodeSelection =
      selection instanceof NodeSelection && selection.$from.depth === 0;

    let block: Node;
    let pos: number;
    if (isNodeSelection) {
      block = selection.node;
      pos = selection.from;
    } else {
      if (!selection.empty) {
        return false;
      }
      const result = getCurrentBlock(state);
      if (!result) {
        return false;
      }
      [block, pos] = result;
    }

    const end = pos + block.nodeSize;
    const sibling =
      direction === "up"
        ? state.doc.resolve(pos).nodeBefore
        : state.doc.resolve(end).nodeAfter;
    if (!sibling || !sibling.isBlock) {
      return false;
    }
    if (!dispatch) {
      return true;
    }

    const { tr } = state;
    const offset = Math.max(selection.head - pos, 1);
    const newPos =
      direction === "up" ? pos - sibling.nodeSize : pos + sibling.nodeSize;
    if (direction === "up") {
      tr.delete(pos, end).insert(newPos, block);
    } else {
      tr.insert(end + sibling.nodeSize, block).delete(pos, end);
    }
    tr.setSelection(
      isNodeSelection
        ? NodeSelection.create(tr.doc, newPos)
        : TextSelection.near(
            tr.doc.resolve(newPos + Math.min(offset, block.nodeSize - 1))
          )
    );
    dispatch(tr);
    return true;
  };
}

/**
 * Moves the current block (or the top-level node selection) above its
 * previous sibling.
 *
 * @param state the editor state.
 * @param dispatch optional dispatch function.
 * @returns true if the block was moved.
 */
export const moveBlockUp: Command = move("up");

/**
 * Moves the current block (or the top-level node selection) below its next
 * sibling.
 *
 * @param state the editor state.
 * @param dispatch optional dispatch function.
 * @returns true if the block was moved.
 */
export const moveBlockDown: Command = move("down");
