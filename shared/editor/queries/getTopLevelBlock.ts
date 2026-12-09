import type { Node } from "prosemirror-model";

/**
 * Resolves the top-level block of the document that a position falls in or
 * directly before.
 *
 * @param doc - the document node.
 * @param pos - the document position.
 * @returns the block node and its start position, or null if there is none.
 */
export function getTopLevelBlock(
  doc: Node,
  pos: number
): { node: Node; pos: number } | null {
  if (pos < 0 || pos > doc.content.size) {
    return null;
  }

  const $pos = doc.resolve(pos);
  if ($pos.depth >= 1) {
    return { node: $pos.node(1), pos: $pos.before(1) };
  }

  const node = $pos.nodeAfter ?? $pos.nodeBefore;
  if (!node) {
    return null;
  }
  return { node, pos: $pos.nodeAfter ? pos : pos - node.nodeSize };
}
