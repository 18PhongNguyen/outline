import type { NodeType } from "prosemirror-model";
import type { Command } from "prosemirror-state";
import { TextSelection } from "prosemirror-state";

/**
 * Runs the given lift command when backspace is pressed at the start of the
 * first textblock inside a node of the given type.
 *
 * @param wrapper The wrapping node type (blockquote, list item, etc).
 * @param lift The command that lifts the textblock out of the wrapper.
 * @returns A prosemirror command.
 */
export default function backspaceLift(
  wrapper: NodeType,
  lift: Command
): Command {
  return (state, dispatch, view) => {
    const { selection } = state;
    if (!(selection instanceof TextSelection) || !selection.$cursor) {
      return false;
    }

    const { $cursor } = selection;
    if (
      $cursor.parentOffset !== 0 ||
      $cursor.depth < 2 ||
      $cursor.node(-1).type !== wrapper ||
      $cursor.index(-1) !== 0
    ) {
      return false;
    }

    return lift(state, dispatch, view);
  };
}
