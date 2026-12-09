import { t } from "i18next";
import type { Node as ProsemirrorNode } from "prosemirror-model";
import type { EditorState, Transaction } from "prosemirror-state";
import { Plugin, PluginKey, TextSelection } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { Decoration, DecorationSet } from "prosemirror-view";
import { LRUCache } from "../../utils/LRUCache";
import headingToSlug from "../lib/headingToSlug";

interface FoldMeta {
  pos: number;
  fold: boolean;
}

/** Plugin key for the set of folded heading positions. */
export const headingFoldPluginKey = new PluginKey<Set<number>>("headingFold");

/**
 * Folded state per heading anchor id, mirrored to local storage so that folds
 * survive a reload. Evicted headings fall back to expanded.
 */
const foldCache = new LRUCache<{ fold: boolean }>({
  max: 500,
  namespace: "headingFold",
  storage: "localStorage",
});

/**
 * Computes the top-level blocks hidden when a heading is folded: everything
 * after the heading up to the next heading of the same or a higher level.
 *
 * @param doc the document.
 * @param pos position of a top-level heading.
 * @returns the start and end of each hidden block, empty if pos is not a top-level heading.
 */
export function getFoldedRange(
  doc: ProsemirrorNode,
  pos: number
): { from: number; to: number }[] {
  const heading = doc.resolve(pos).nodeAfter;
  if (!heading || heading.type.name !== "heading" || doc.resolve(pos).depth) {
    return [];
  }

  const hidden: { from: number; to: number }[] = [];
  let done = false;
  doc.forEach((node, offset) => {
    if (done || offset <= pos) {
      return;
    }
    if (
      node.type.name === "heading" &&
      node.attrs.level <= heading.attrs.level
    ) {
      done = true;
      return;
    }
    hidden.push({ from: offset, to: offset + node.nodeSize });
  });
  return hidden;
}

/** The anchor id of the top-level heading at pos, which is stable across reloads. */
function storageKey(doc: ProsemirrorNode, pos: number) {
  const seen = new Map<string, number>();
  let key: string | undefined;
  doc.forEach((node, offset) => {
    if (node.type.name !== "heading" || key) {
      return;
    }
    const slug = headingToSlug(node);
    const index = seen.get(slug) ?? 0;
    seen.set(slug, index + 1);
    if (offset === pos) {
      key = headingToSlug(node, index);
    }
  });
  return key;
}

function persist(
  id: string | undefined,
  doc: ProsemirrorNode,
  pos: number,
  fold: boolean
) {
  const anchor = id ? storageKey(doc, pos) : undefined;
  const key = anchor ? `${id}:${anchor}` : undefined;
  if (key) {
    foldCache.set(key, { fold });
  }
}

function toggleFold(
  view: EditorView,
  pos: number,
  getId: () => string | undefined
) {
  const { state } = view;
  const fold = !headingFoldPluginKey.getState(state)?.has(pos);
  const tr = state.tr.setMeta(headingFoldPluginKey, { pos, fold });
  if (fold) {
    const hidden = getFoldedRange(state.doc, pos);
    const heading = state.doc.nodeAt(pos);
    const { from } = state.selection;
    if (heading && hidden.length && from >= hidden[0].from) {
      tr.setSelection(
        TextSelection.near(tr.doc.resolve(pos + heading.nodeSize - 1), -1)
      );
    }
  }
  persist(getId(), state.doc, pos, fold);
  view.dispatch(tr);
}

function createCaret(
  view: EditorView,
  pos: number,
  folded: boolean,
  getId: () => string | undefined
) {
  const caret = document.createElement("button");
  caret.type = "button";
  caret.contentEditable = "false";
  caret.className = "heading-fold";
  caret.setAttribute("aria-label", folded ? t("Expand") : t("Collapse"));
  caret.setAttribute("aria-expanded", String(!folded));
  caret.addEventListener("mousedown", (event) => event.preventDefault());
  caret.addEventListener("click", (event) => {
    event.preventDefault();
    toggleFold(view, pos, getId);
  });
  return caret;
}

/**
 * Notion-style collapsible headings. Fold state lives in plugin state and is
 * never written to the document, so it also works read-only and does not
 * affect collaborators. Folds persist per browser by document id and heading anchor id, and only when the editor has a document id.
 * @param getId returns the document id, if any.
 *
 * @returns the plugin.
 */
export function headingFoldPlugin(getId: () => string | undefined) {
  return new Plugin<Set<number>>({
    key: headingFoldPluginKey,
    state: {
      init: () => new Set<number>(),
      apply(tr: Transaction, folded: Set<number>) {
        const meta: FoldMeta | undefined = tr.getMeta(headingFoldPluginKey);
        let next = folded;

        if (tr.docChanged) {
          next = new Set<number>();
          const restore =
            !!getId() && folded.size === 0 && tr.before.childCount <= 1;
          for (const pos of folded) {
            const mapped = tr.mapping.mapResult(pos, 1);
            if (
              !mapped.deleted &&
              tr.doc.nodeAt(mapped.pos)?.type.name === "heading"
            ) {
              next.add(mapped.pos);
            }
          }
          if (restore) {
            // Initial sync: re-apply persisted folds once headings arrive.
            const seen = new Map<string, number>();
            tr.doc.forEach((node, offset) => {
              if (node.type.name !== "heading") {
                return;
              }
              const slug = headingToSlug(node);
              const index = seen.get(slug) ?? 0;
              seen.set(slug, index + 1);
              if (
                foldCache.get(`${getId()}:${headingToSlug(node, index)}`)?.fold
              ) {
                next.add(offset);
              }
            });
          }
        }

        if (meta) {
          next = new Set(next);
          if (meta.fold) {
            next.add(meta.pos);
          } else {
            next.delete(meta.pos);
          }
        }
        return next;
      },
    },
    appendTransaction(transactions, _oldState, newState: EditorState) {
      const folded = headingFoldPluginKey.getState(newState);
      if (
        !folded?.size ||
        transactions.some((tr) => tr.getMeta(headingFoldPluginKey))
      ) {
        return null;
      }
      const { from, to } = newState.selection;
      for (const pos of folded) {
        const hidden = getFoldedRange(newState.doc, pos);
        if (
          hidden.length &&
          to > hidden[0].from &&
          from < hidden[hidden.length - 1].to
        ) {
          persist(getId(), newState.doc, pos, false);
          return newState.tr.setMeta(headingFoldPluginKey, {
            pos,
            fold: false,
          });
        }
      }
      return null;
    },
    props: {
      decorations(state) {
        const folded =
          headingFoldPluginKey.getState(state) ?? new Set<number>();
        const decorations: Decoration[] = [];

        state.doc.forEach((node, pos) => {
          if (node.type.name !== "heading") {
            return;
          }
          const isFolded = folded.has(pos);
          decorations.push(
            Decoration.widget(
              pos + 1,
              (view) => createCaret(view, pos, isFolded, getId),
              {
                side: -2,
                ignoreSelection: true,
                relaxedSide: true,
                key: `fold-${pos}-${isFolded}`,
              }
            )
          );
          if (!isFolded) {
            return;
          }
          decorations.push(
            Decoration.node(pos, pos + node.nodeSize, {
              class: "folded-heading",
            })
          );
          for (const { from, to } of getFoldedRange(state.doc, pos)) {
            decorations.push(
              Decoration.node(from, to, { class: "folded-hidden" })
            );
          }
        });

        return DecorationSet.create(state.doc, decorations);
      },
    },
  });
}
