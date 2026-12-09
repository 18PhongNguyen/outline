import { t } from "i18next";
import { action } from "mobx";
import type { WidgetProps } from "@shared/editor/lib/Extension";
import { PlaceholderPlugin } from "@shared/editor/plugins/PlaceholderPlugin";
import Suggestion from "~/editor/extensions/Suggestion";
import BlockMenu from "../components/BlockMenu";

export default class BlockMenuExtension extends Suggestion {
  get defaultOptions() {
    return {
      trigger: "/",
      allowSpaces: false,
      requireSearchTerm: false,
      enabledInCode: false,
      enabledInMarks: false,
    };
  }

  get name() {
    return "block-menu";
  }

  get plugins() {
    return [
      ...super.plugins,
      new PlaceholderPlugin([
        {
          condition: ({ node, parent, textContent, state }) =>
            !this.editor.props.readOnly &&
            state.selection.empty &&
            state.selection.$from.parent === node &&
            node.content.size === 0 &&
            // The whole-document placeholder covers a fully empty doc, and
            // toggles have their own placeholders.
            !(textContent === "" && state.doc.childCount === 1) &&
            parent?.type.name !== "container_toggle",
          text: `${t("Type '/' to insert")}…`,
        },
        {
          condition: ({ node, $start, state }) =>
            $start.depth === 1 &&
            state.selection.$from.pos === $start.pos + node.content.size &&
            node.textContent === "/" &&
            node.firstChild?.marks.length === 0,
          text: `  ${t("Keep typing to filter")}…`,
        },
      ]),
    ];
  }

  /** Opens the menu with an empty query, as if the trigger had been typed. */
  openMenu = action(() => {
    this.state.query = "";
    this.state.trigger = null;
    this.state.triggerPos = null;
    this.state.open = true;
  });

  private handleClose = action((insertNewLine: boolean) => {
    const { view } = this.editor;

    if (insertNewLine) {
      const transaction = view.state.tr.split(view.state.selection.to);
      view.dispatch(transaction);
      view.focus();
    }

    this.state.open = false;
  });

  widget = ({ rtl }: WidgetProps) => {
    const { props } = this.editor;

    return (
      <BlockMenu
        rtl={rtl}
        trigger={this.options.trigger}
        isActive={this.state.open}
        search={this.state.query}
        onClose={this.handleClose}
        uploadFile={props.uploadFile}
        onFileUploadStart={props.onFileUploadStart}
        onFileUploadStop={props.onFileUploadStop}
        onFileUploadProgress={props.onFileUploadProgress}
        embeds={props.embeds}
      />
    );
  };
}
