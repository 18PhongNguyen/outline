import type { Node } from "prosemirror-model";
import type { Command } from "prosemirror-state";
import { NodeSelection, TextSelection } from "prosemirror-state";

const regeneratedIdNodes = ["container_toggle", "checkbox_list"];

/**
 * Copies a node, resetting the id of toggle blocks and checkbox lists to its
 * default so the plugins that fill missing ids assign fresh ones.
 */
function copyWithFreshIds(node: Node): Node {
  if (node.isText) {
    return node;
  }

  const attrs = regeneratedIdNodes.includes(node.type.name)
    ? { ...node.attrs, id: node.type.spec.attrs?.id?.default }
    : node.attrs;
  return node.type.create(
    attrs,
    node.content.childCount
      ? Array.from({ length: node.childCount }, (_, i) =>
          copyWithFreshIds(node.child(i))
        )
      : undefined,
    node.marks
  );
}

/**
 * Duplicates the selected node, or the top-level block containing the cursor,
 * inserting the copy directly after the original and moving the selection
 * into the copy.
 *
 * @returns true if the block was duplicated.
 */
export const duplicateBlock: Command = (state, dispatch) => {
  const { selection } = state;
  const isNodeSelection = selection instanceof NodeSelection;

  if (!isNodeSelection && selection.$from.depth < 1) {
    return false;
  }

  const node = isNodeSelection ? selection.node : selection.$from.node(1);
  const pos = isNodeSelection ? selection.from : selection.$from.before(1);
  const insertPos = pos + node.nodeSize;

  if (dispatch) {
    const tr = state.tr.insert(insertPos, copyWithFreshIds(node));
    tr.setSelection(
      isNodeSelection
        ? NodeSelection.create(tr.doc, insertPos)
        : TextSelection.create(
            tr.doc,
            selection.anchor + node.nodeSize,
            selection.head + node.nodeSize
          )
    );
    dispatch(tr.scrollIntoView());
  }
  return true;
};
