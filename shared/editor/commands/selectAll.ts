import type { NodeType } from "prosemirror-model";
import type { Command } from "prosemirror-state";
import { TextSelection } from "prosemirror-state";
import { findParentNode } from "../queries/findParentNode";

/**
 * Selects the content of the current textblock. Returns false when it is
 * already fully selected (or empty) so a default select-all can follow.
 *
 * @returns A prosemirror command.
 */
export function selectTextblockContent(): Command {
  return (state, dispatch) => {
    const { selection } = state;
    const { $from, $to } = selection;

    if (
      !(selection instanceof TextSelection) ||
      !$from.sameParent($to) ||
      !$from.parent.isTextblock
    ) {
      return false;
    }

    const start = $from.start();
    const end = $from.end();
    if (start === end || (start === $from.pos && end === $to.pos)) {
      return false;
    }

    dispatch?.(
      state.tr.setSelection(TextSelection.create(state.doc, start, end))
    );
    return true;
  };
}

/**
 * Selects all the content of the given node type.
 *
 * @param type The node type
 * @returns A prosemirror command.
 */
export function selectAll(type: NodeType): Command {
  return (state, dispatch) => {
    const code = findParentNode((node) => node.type === type)(state.selection);

    if (code) {
      const start = code.pos;
      const end = code.pos + code.node.nodeSize;

      if (
        start === state.selection.from - 1 &&
        end === state.selection.to + 1
      ) {
        return false;
      }

      dispatch?.(
        state.tr.setSelection(
          TextSelection.between(
            state.doc.resolve(start),
            state.doc.resolve(end)
          )
        )
      );
      return true;
    }

    return false;
  };
}
