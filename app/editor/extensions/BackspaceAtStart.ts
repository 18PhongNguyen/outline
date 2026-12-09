import { Plugin, Selection } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import Extension from "@shared/editor/lib/Extension";

/**
 * Calls `onBackspaceAtStart` when Backspace is pressed with the cursor at the
 * very start of the document. A leading empty paragraph is removed first
 * (when other blocks follow), text is never merged.
 */
export default class BackspaceAtStart extends Extension {
  get name() {
    return "backspaceAtStart";
  }

  get plugins() {
    return [
      new Plugin({
        props: {
          handleKeyDown: (view: EditorView, event: KeyboardEvent) => {
            const { onBackspaceAtStart } = this.editor.props;
            if (event.key !== "Backspace" || !onBackspaceAtStart) {
              return false;
            }

            const { state } = view;
            const { doc, selection } = state;
            // Only a top-level paragraph jumps to the title, other blocks
            // (heading, list, quote, toggle) convert to paragraph first.
            if (
              !selection.empty ||
              selection.from !== Selection.atStart(doc).from ||
              selection.$from.depth !== 1 ||
              selection.$from.parent.type.name !== "paragraph"
            ) {
              return false;
            }

            const first = doc.firstChild;
            if (
              first &&
              doc.childCount > 1 &&
              first.type.name === "paragraph" &&
              first.content.size === 0
            ) {
              view.dispatch(state.tr.delete(0, first.nodeSize));
            }

            onBackspaceAtStart();
            return true;
          },
        },
      }),
    ];
  }
}
