import { observable, action } from "mobx";
import { PlusIcon } from "outline-icons";
import type { Node } from "prosemirror-model";
import { NodeSelection, Plugin, TextSelection } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { createRoot } from "react-dom/client";
import { t } from "i18next";
import Extension from "@shared/editor/lib/Extension";
import { getTopLevelBlock } from "@shared/editor/queries/getTopLevelBlock";
import { isMobile, isTouchDevice } from "@shared/utils/browser";
import { BlockHandleMenu } from "../components/BlockHandleMenu";
import BlockMenuExtension from "./BlockMenu";

const HANDLE_WIDTH = 52;
const BUTTON_SIZE = 24;
const HIDE_DELAY = 150;

const gripSvg = `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9.5" cy="7" r="1.5"/><circle cx="14.5" cy="7" r="1.5"/><circle cx="9.5" cy="12" r="1.5"/><circle cx="14.5" cy="12" r="1.5"/><circle cx="9.5" cy="17" r="1.5"/><circle cx="14.5" cy="17" r="1.5"/></svg>`;

/**
 * Shows a Notion-style handle next to the top-level block under the pointer:
 * a "+" button that inserts a block, and a grip that drags the block or opens
 * a menu of block actions.
 */
export default class BlockHandleExtension extends Extension {
  get name() {
    return "block-handle";
  }

  get plugins() {
    return [
      new Plugin({
        view: (view) => {
          this.mount(view);
          return {
            update: (v, prevState) => {
              if (!v.state.doc.eq(prevState.doc)) {
                this.hide();
              }
            },
            destroy: () => this.unmount(),
          };
        },
        props: {
          handleDOMEvents: {
            mousemove: (view, event) => {
              this.handleMouseMove(view, event);
              return false;
            },
            mouseleave: () => {
              this.scheduleHide();
              return false;
            },
            keydown: () => {
              this.hide();
              return false;
            },
          },
        },
      }),
    ];
  }

  widget = () => (
    <BlockHandleMenu
      open={this.menu.open}
      left={this.menu.left}
      top={this.menu.top}
      onClose={this.handleMenuClose}
    />
  );

  private menu = observable({ open: false, left: 0, top: 0 });

  private element?: HTMLDivElement;

  private grip?: HTMLButtonElement;

  private block: { node: Node; pos: number } | null = null;

  private frame = 0;

  private hideTimer = 0;

  private isDragging = false;

  private mount(view: EditorView) {
    const container = view.dom.parentElement;
    if (!container) {
      return;
    }
    if (getComputedStyle(container).position === "static") {
      container.style.position = "relative";
    }

    const element = document.createElement("div");
    element.className = "block-handle";
    element.contentEditable = "false";
    element.addEventListener("mouseenter", this.cancelHide);
    element.addEventListener("mouseleave", this.scheduleHide);

    const add = document.createElement("button");
    add.type = "button";
    add.tabIndex = -1;
    add.setAttribute("aria-label", t("Add block"));
    add.title = t("Click to add below, Alt-click to add above");
    createRoot(add).render(<PlusIcon />);
    add.addEventListener("mousedown", (ev) => ev.preventDefault());
    add.addEventListener("click", this.handleAddClick);

    const grip = document.createElement("button");
    grip.type = "button";
    grip.tabIndex = -1;
    grip.draggable = true;
    grip.className = "block-handle-grip";
    grip.setAttribute("aria-label", t("Drag to move, click for options"));
    grip.title = t("Drag to move, click for options");
    // Static markup with no user input.
    grip.innerHTML = gripSvg;
    grip.addEventListener("click", this.handleGripClick);
    grip.addEventListener("dragstart", this.handleDragStart);
    grip.addEventListener("dragend", this.handleDragEnd);

    element.append(add, grip);
    container.appendChild(element);
    this.element = element;
    this.grip = grip;
  }

  private unmount() {
    cancelAnimationFrame(this.frame);
    window.clearTimeout(this.hideTimer);
    this.element?.remove();
    this.element = undefined;
    this.grip = undefined;
  }

  private get isDisabled() {
    const { view, props } = this.editor;
    return !!props.readOnly || !view.editable || isMobile() || isTouchDevice();
  }

  private handleMouseMove(view: EditorView, event: MouseEvent) {
    if (this.isDisabled || this.menu.open || this.isDragging) {
      return;
    }
    this.cancelHide();
    cancelAnimationFrame(this.frame);
    const { clientY } = event;
    this.frame = requestAnimationFrame(() => this.update(view, clientY));
  }

  private update(view: EditorView, clientY: number) {
    const { element } = this;
    const container = view.dom.parentElement;
    if (!element || !container) {
      return;
    }

    const rect = view.dom.getBoundingClientRect();
    const result = view.posAtCoords({ left: rect.left + 24, top: clientY });
    const block = result
      ? getTopLevelBlock(
          view.state.doc,
          result.inside >= 0 ? result.inside : result.pos
        )
      : null;
    if (!block) {
      this.hide();
      return;
    }

    const dom = view.nodeDOM(block.pos);
    if (!(dom instanceof HTMLElement)) {
      this.hide();
      return;
    }

    // Aim at the middle of the block's first line.
    let node = block.node;
    let pos = block.pos + 1;
    while (!node.isTextblock && node.firstChild) {
      node = node.firstChild;
      pos += 1;
    }
    const domRect = dom.getBoundingClientRect();
    let middle: number;
    if (node.isTextblock) {
      const coords = view.coordsAtPos(pos);
      middle = (coords.top + coords.bottom) / 2;
    } else {
      middle = domRect.top + Math.min(domRect.height, BUTTON_SIZE) / 2;
    }

    const rtl = getComputedStyle(view.dom).direction === "rtl";
    const containerRect = container.getBoundingClientRect();
    const x = rtl ? domRect.right + 4 : domRect.left - HANDLE_WIDTH;

    this.block = block;
    element.style.left = `${x - containerRect.left + container.scrollLeft}px`;
    element.style.top = `${
      middle - BUTTON_SIZE / 2 - containerRect.top + container.scrollTop
    }px`;
    element.dataset.visible = "true";
  }

  private hide() {
    cancelAnimationFrame(this.frame);
    if (this.element) {
      delete this.element.dataset.visible;
    }
    this.block = null;
  }

  private cancelHide = () => {
    window.clearTimeout(this.hideTimer);
  };

  private scheduleHide = () => {
    if (this.menu.open || this.isDragging) {
      return;
    }
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.hide(), HIDE_DELAY);
  };

  private handleAddClick = (event: MouseEvent) => {
    const { view } = this.editor;
    const { block } = this;
    if (!block) {
      return;
    }

    const insertPos = event.altKey
      ? block.pos
      : block.pos + block.node.nodeSize;
    const tr = view.state.tr.insert(
      insertPos,
      view.state.schema.nodes.paragraph.create()
    );
    tr.setSelection(TextSelection.create(tr.doc, insertPos + 1));
    view.dispatch(tr.scrollIntoView());
    view.focus();

    const blockMenu = this.editor.extensions.extensions.find(
      (ext) => ext instanceof BlockMenuExtension
    );
    if (blockMenu instanceof BlockMenuExtension) {
      blockMenu.openMenu();
    }
  };

  private handleGripClick = () => {
    const { view } = this.editor;
    const { block, grip } = this;
    if (!block || !grip) {
      return;
    }

    view.dispatch(
      view.state.tr.setSelection(
        NodeSelection.create(view.state.doc, block.pos)
      )
    );
    const rect = grip.getBoundingClientRect();
    action(() => {
      this.menu.left = rect.left;
      this.menu.top = rect.bottom;
      this.menu.open = true;
    })();
  };

  private handleMenuClose = action(() => {
    this.menu.open = false;
    this.editor.view.focus();
  });

  private handleDragStart = (event: DragEvent) => {
    const { view } = this.editor;
    const { block } = this;
    const { dataTransfer } = event;
    if (!block || !dataTransfer) {
      event.preventDefault();
      return;
    }

    const selection = NodeSelection.create(view.state.doc, block.pos);
    view.dispatch(view.state.tr.setSelection(selection));
    const slice = selection.content();
    const { dom, text } = view.serializeForClipboard(slice);

    dataTransfer.clearData();
    dataTransfer.setData("text/html", dom.innerHTML);
    dataTransfer.setData("text/plain", text);
    dataTransfer.effectAllowed = "copyMove";
    const blockDom = view.nodeDOM(block.pos);
    if (blockDom instanceof HTMLElement) {
      dataTransfer.setDragImage(blockDom, 0, 0);
    }

    view.dragging = { slice, move: true };
    this.isDragging = true;
  };

  private handleDragEnd = () => {
    this.editor.view.dragging = null;
    this.isDragging = false;
    this.hide();
  };
}
