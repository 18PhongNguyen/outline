import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { Slot } from "@radix-ui/react-slot";
import {
  AlignLeftIcon,
  CopyIcon,
  LinkIcon,
  PaletteIcon,
  TrashIcon,
} from "outline-icons";
import { NodeSelection } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import * as React from "react";
import { useTranslation } from "react-i18next";
import { RemoveScroll } from "react-remove-scroll";
import EventBoundary from "@shared/components/EventBoundary";
import { duplicateBlock } from "@shared/editor/commands/duplicateBlock";
import { copyHeadingLink } from "@shared/editor/nodes/Heading";
import { textColors } from "@shared/editor/marks/TextColor";
import type { MenuItem } from "@shared/editor/types";
import { toMenuItems } from "~/components/Menu/transformer";
import CircleIcon from "~/components/Icons/CircleIcon";
import { DottedCircleIcon } from "~/components/Icons/DottedCircleIcon";
import * as Components from "~/components/primitives/components/Menu";
import { MenuProvider } from "~/components/primitives/Menu/MenuContext";
import type { Editor } from "../";
import { getTurnIntoTypes } from "../menus/formatting";
import { mapMenuItems } from "../menus/mapMenuItems";
import { useEditor } from "./EditorContext";

type Props = {
  /** Whether the menu is open. */
  open: boolean;
  /** Viewport coordinates of the handle the menu is anchored to. */
  left: number;
  top: number;
  onClose: () => void;
};

const anchorStyle = (left: number, top: number): React.CSSProperties => ({
  position: "fixed",
  left,
  top,
  width: 0,
  height: 0,
});

function getItems(
  view: EditorView,
  t: (key: string) => string,
  onNotice: Editor["props"]["onNotice"]
): MenuItem[] {
  const { state } = view;
  const { selection } = state;

  const headingDOM =
    selection instanceof NodeSelection && selection.node.type.name === "heading"
      ? view.nodeDOM(selection.from)
      : null;
  const headingContent =
    headingDOM instanceof Element
      ? headingDOM.querySelector(".heading-content")
      : null;

  return [
    ...(headingContent
      ? [
          {
            name: "headingCopyLink",
            label: t("Copy link"),
            icon: <LinkIcon />,
            onClick: () => copyHeadingLink(headingContent, onNotice),
          },
        ]
      : []),
    {
      label: t("Turn into"),
      icon: <AlignLeftIcon />,
      children: getTurnIntoTypes(state, false).filter((item) => item.visible),
    },
    {
      label: t("Color"),
      icon: <PaletteIcon />,
      children: [
        {
          name: "text_color",
          label: t("Default"),
          icon: <DottedCircleIcon retainColor color="transparent" />,
          attrs: { color: "default" },
        },
        ...textColors.map((c) => ({
          name: "text_color",
          label: t(c.name),
          icon: <CircleIcon retainColor color={c.light} />,
          attrs: { color: c.key },
        })),
      ],
    },
    {
      name: "blockDuplicate",
      label: t("Duplicate"),
      icon: <CopyIcon />,
      onClick: () => {
        duplicateBlock(view.state, view.dispatch);
        view.focus();
      },
    },
    { name: "separator" },
    {
      name: "blockDelete",
      label: t("Delete"),
      icon: <TrashIcon />,
      dangerous: true,
      onClick: () => {
        if (selection instanceof NodeSelection) {
          view.dispatch(view.state.tr.deleteSelection());
        }
        view.focus();
      },
    },
  ];
}

/**
 * The actions menu opened from the block handle's grip, anchored to the grip.
 */
export function BlockHandleMenu({ open, left, top, onClose }: Props) {
  const { t } = useTranslation();
  const { commands, view, props } = useEditor();

  const items = React.useMemo(
    () =>
      open
        ? mapMenuItems(
            getItems(view, t, props.onNotice),
            commands,
            view,
            view.state
          )
        : [],
    // Resolved once against the state at the moment the menu opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, commands]
  );

  const handleOpenChange = React.useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        onClose();
      }
    },
    [onClose]
  );

  const handleCloseAutoFocus = React.useCallback((ev: Event) => {
    ev.preventDefault();
  }, []);

  return (
    <MenuProvider variant="dropdown">
      <DropdownMenuPrimitive.Root
        key={`${left}-${top}`}
        open={open}
        onOpenChange={handleOpenChange}
        modal={false}
      >
        <DropdownMenuPrimitive.Trigger asChild>
          <div aria-hidden style={anchorStyle(left, top)} />
        </DropdownMenuPrimitive.Trigger>
        <DropdownMenuPrimitive.Portal>
          <DropdownMenuPrimitive.Content
            side="bottom"
            align="start"
            sideOffset={4}
            collisionPadding={6}
            aria-label={t("Block actions")}
            onCloseAutoFocus={handleCloseAutoFocus}
            asChild
          >
            <RemoveScroll as={Slot} allowPinchZoom>
              <Components.MenuContent
                maxHeightVar="--radix-dropdown-menu-content-available-height"
                transformOriginVar="--radix-dropdown-menu-content-transform-origin"
                hiddenScrollbars
              >
                <EventBoundary>{toMenuItems(items)}</EventBoundary>
              </Components.MenuContent>
            </RemoveScroll>
          </DropdownMenuPrimitive.Content>
        </DropdownMenuPrimitive.Portal>
      </DropdownMenuPrimitive.Root>
    </MenuProvider>
  );
}
