import { GapCursor } from "prosemirror-gapcursor";
import type { EditorState, Command, Transaction } from "prosemirror-state";
import {
  Plugin,
  Selection,
  AllSelection,
  NodeSelection,
  TextSelection,
} from "prosemirror-state";
import { duplicateBlock } from "@shared/editor/commands/duplicateBlock";
import { selectTextblockContent } from "@shared/editor/commands/selectAll";
import Extension from "@shared/editor/lib/Extension";
import { getCurrentBlock } from "@shared/editor/queries/getCurrentBlock";
import { moveBlockDown, moveBlockUp } from "@shared/editor/commands/moveBlock";
import { isInCode } from "@shared/editor/queries/isInCode";

const isTopLevelNodeSelection = (state: EditorState) =>
  state.selection instanceof NodeSelection && state.selection.$from.depth === 0;

const selectSibling =
  (direction: "up" | "down"): Command =>
  (state, dispatch) => {
    const { selection } = state;
    if (!isTopLevelNodeSelection(state)) {
      return false;
    }
    const sibling =
      direction === "up" ? selection.$from.nodeBefore : selection.$to.nodeAfter;
    if (!sibling || !NodeSelection.isSelectable(sibling)) {
      return false;
    }
    const pos =
      direction === "up" ? selection.from - sibling.nodeSize : selection.to;
    dispatch?.(
      state.tr
        .setSelection(NodeSelection.create(state.doc, pos))
        .scrollIntoView()
    );
    return true;
  };

const enterSelectedBlock: Command = (state, dispatch) => {
  if (!isTopLevelNodeSelection(state)) {
    return false;
  }
  const { from, to } = state.selection;
  const end = TextSelection.findFrom(state.doc.resolve(to), -1, true);
  if (!end || end.from < from) {
    return false;
  }
  dispatch?.(state.tr.setSelection(end).scrollIntoView());
  return true;
};

const nodeSelectionKeys: Record<string, Command> = {
  ArrowUp: selectSibling("up"),
  ArrowDown: selectSibling("down"),
  Enter: enterSelectedBlock,
};

export default class Keys extends Extension {
  get name() {
    return "keys";
  }

  keys(): Record<string, Command> {
    const onCancel = () => {
      if (this.editor.props.onCancel) {
        this.editor.props.onCancel();
        return true;
      }
      return false;
    };

    return {
      // Shortcuts for when editor has separate edit mode
      "Mod-Escape": onCancel,
      "Shift-Escape": onCancel,
      "Mod-s": () => {
        if (this.editor.props.onSave) {
          this.editor.props.onSave({ done: false });
          return true;
        }
        return false;
      },
      "Mod-Enter": (state: EditorState) => {
        if (!isInCode(state) && this.editor.props.onSave) {
          this.editor.props.onSave({ done: true });
          return true;
        }
        return false;
      },
      Escape: (state, dispatch) => {
        if (state.selection instanceof TextSelection) {
          const { $from } = state.selection;
          const node = $from.depth >= 1 ? $from.node(1) : undefined;
          if (node && NodeSelection.isSelectable(node)) {
            dispatch?.(
              state.tr.setSelection(
                NodeSelection.create(state.doc, $from.before(1))
              )
            );
            return true;
          }
        }
        (this.editor.view.dom as HTMLElement).blur();
        return true;
      },
      "Mod-d": duplicateBlock,
      "Mod-a": selectTextblockContent(),
      // Block movement shortcuts
      "Mod-Shift-ArrowUp": moveBlockUp,
      "Mod-Shift-ArrowDown": moveBlockDown,
    };
  }

  get plugins() {
    return [
      new Plugin({
        props: {
          // we can't use the keys bindings for this as we want to preventDefault
          // on the original keyboard event when handled
          handleKeyDown: (view, event) => {
            // runs before node keymaps, which would otherwise act on the
            // selected node (eg. insert a paragraph on Enter)
            const nodeSelectionKey = nodeSelectionKeys[event.key];
            if (
              nodeSelectionKey &&
              !event.shiftKey &&
              !event.ctrlKey &&
              !event.altKey &&
              !event.metaKey &&
              nodeSelectionKey(view.state, view.dispatch)
            ) {
              event.preventDefault();
              return true;
            }

            if (view.state.selection instanceof AllSelection) {
              if (event.key === "ArrowUp") {
                const selection = Selection.atStart(view.state.doc);
                view.dispatch(view.state.tr.setSelection(selection));
                return true;
              }
              if (event.key === "ArrowDown") {
                const selection = Selection.atEnd(view.state.doc);
                view.dispatch(view.state.tr.setSelection(selection));
                return true;
              }
            }

            // edge case where horizontal gap cursor does nothing if Enter key
            // is pressed. Insert a newline and then move the cursor into it.
            if (view.state.selection instanceof GapCursor) {
              if (event.key === "Enter") {
                view.dispatch(
                  view.state.tr.insert(
                    view.state.selection.from,
                    view.state.schema.nodes.paragraph.create({})
                  )
                );
                view.dispatch(
                  view.state.tr.setSelection(
                    TextSelection.near(
                      view.state.doc.resolve(view.state.selection.from),
                      -1
                    )
                  )
                );
                return true;
              }
            }

            return false;
          },
        },
      }),
    ];
  }
}
