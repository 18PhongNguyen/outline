import {
  BoldIcon,
  CodeIcon,
  Heading1Icon,
  Heading2Icon,
  BlockQuoteIcon,
  LinkIcon,
  StrikethroughIcon,
  OrderedListIcon,
  BulletedListIcon,
  TodoListIcon,
  InputIcon,
  HighlightIcon,
  CommentIcon,
  ItalicIcon,
  OutdentIcon,
  IndentIcon,
  CopyIcon,
  Heading3Icon,
  TableMergeCellsIcon,
  TableSplitCellsIcon,
  PaletteIcon,
  AlignLeftIcon,
  CollapseIcon,
} from "outline-icons";
import { v4 as uuidv4 } from "uuid";
import CellBackgroundColorPicker from "../components/CellBackgroundColorPicker";
import HighlightColorPicker from "../components/HighlightColorPicker";

import { getDocumentHighlightColors } from "@shared/editor/queries/getDocumentHighlightColors";
import { getMarksBetween } from "@shared/editor/queries/getMarksBetween";
import { isInList } from "@shared/editor/queries/isInList";
import { isListActive } from "@shared/editor/queries/isListActive";
import { isMarkActive } from "@shared/editor/queries/isMarkActive";
import { isNodeActive } from "@shared/editor/queries/isNodeActive";
import {
  MenuItemGroup,
  type MenuItem,
  type SelectionContext,
} from "@shared/editor/types";
import { turnIntoDisplay } from "@shared/editor/lib/turnIntoKey";
import { metaDisplay } from "@shared/utils/keyboard";
import { t } from "i18next";
import CircleIcon from "~/components/Icons/CircleIcon";
import {
  getColorSetForSelectedCells,
  getDocumentTableBackgroundColors,
  hasNodeAttrMarkCellSelection,
  hasNodeAttrMarkWithAttrsCellSelection,
  isMergedCellSelection,
  isMultipleCellSelection,
} from "@shared/editor/queries/table";
import type { CellSelection } from "prosemirror-tables";
import type { EditorState } from "prosemirror-state";
import TableCell from "@shared/editor/nodes/TableCell";
import Highlight from "@shared/editor/marks/Highlight";
import { textColors } from "@shared/editor/marks/TextColor";
import { DottedCircleIcon } from "~/components/Icons/DottedCircleIcon";

/**
 * Returns the "Turn into" block type items, shared by the selection toolbar
 * and the block handle menu.
 *
 * @param state - the current editor state.
 * @param isTableCell - whether the selection is inside a table cell.
 * @returns the items, including those hidden in the current context.
 */
export function getTurnIntoTypes(
  state: EditorState,
  isTableCell: boolean
): (MenuItem & { label: string })[] {
  const { schema } = state;

  return [
    {
      name: "paragraph",
      label: t("Text"),
      icon: <AlignLeftIcon />,
      shortcut: turnIntoDisplay(0, "+"),
      active: isNodeActive(schema.nodes.paragraph),
      visible: true,
    },
    ...([1, 2, 3] as const).map((level) => ({
      name: "heading",
      label: t(`Heading ${level}`),
      icon: [<Heading1Icon />, <Heading2Icon />, <Heading3Icon />][level - 1],
      shortcut: turnIntoDisplay(level, "+"),
      active: isNodeActive(schema.nodes.heading, { level }),
      attrs: { level },
      visible: true,
    })),
    {
      name: "checkbox_list",
      label: t("To-do list"),
      icon: <TodoListIcon />,
      shortcut: turnIntoDisplay(4, "+"),
      active: isListActive(schema.nodes.checkbox_list),
      visible: !isTableCell,
    },
    {
      name: "bullet_list",
      label: t("Bulleted list"),
      icon: <BulletedListIcon />,
      shortcut: turnIntoDisplay(5, "+"),
      active: isListActive(schema.nodes.bullet_list),
      visible: !isTableCell,
    },
    {
      name: "ordered_list",
      label: t("Numbered list"),
      icon: <OrderedListIcon />,
      shortcut: turnIntoDisplay(6, "+"),
      active: isListActive(schema.nodes.ordered_list),
      visible: !isTableCell,
    },
    {
      name: "container_toggle",
      label: t("Toggle"),
      icon: <CollapseIcon />,
      shortcut: turnIntoDisplay(7, "+"),
      active: isNodeActive(schema.nodes.container_toggle),
      attrs: { id: uuidv4() },
      visible: true,
    },
    {
      name: "blockquote",
      label: t("Quote"),
      icon: <BlockQuoteIcon />,
      shortcut: `${metaDisplay}+]`,
      active: isNodeActive(schema.nodes.blockquote),
      attrs: { level: 2 },
      visible: !isTableCell,
    },
    {
      name: "code_block",
      label: t("Code"),
      icon: <CodeIcon />,
      shortcut: turnIntoDisplay(8, "+"),
      active: isNodeActive(schema.nodes.code_fence),
      visible: !isTableCell,
    },
  ];
}

/**
 * Returns menu items for the default formatting selection toolbar.
 *
 * @param ctx - the current selection context.
 * @returns an array of menu items.
 */
export default function formattingMenuItems(ctx: SelectionContext): MenuItem[] {
  const {
    schema,
    state,
    isTemplate,
    isMobile,
    isTouch,
    isEmpty,
    isInCode,
    isInCodeBlock,
    isTableCell,
  } = ctx;

  // With a cursor rather than a range the highlight that matters is the one
  // that will be applied to the text typed next, which is not in the document.
  const highlight = isEmpty
    ? (state.storedMarks || state.selection.$from.marks()).find(
        (mark) => mark.type === schema.marks.highlight
      )
    : getMarksBetween(state.selection.from, state.selection.to, state).find(
        ({ mark }) => mark.type === schema.marks.highlight
      )?.mark;

  const textColorMark = isEmpty
    ? (state.storedMarks || state.selection.$from.marks()).find(
        (mark) => mark.type === schema.marks.text_color
      )
    : getMarksBetween(state.selection.from, state.selection.to, state).find(
        ({ mark }) => mark.type === schema.marks.text_color
      )?.mark;
  const textColor = textColors.find(
    (c) => c.key === textColorMark?.attrs.color
  );

  const cellSelectionHasBackground = isTableCell
    ? hasNodeAttrMarkCellSelection(
        state.selection as CellSelection,
        "background"
      )
    : false;

  const selectedCellsColorSet = getColorSetForSelectedCells(state.selection);
  const canFormat = !isInCodeBlock;

  const turnIntoTypes = getTurnIntoTypes(state, isTableCell);
  // Later entries win so that a list or quote around a paragraph reads as such.
  const currentType =
    [...turnIntoTypes].reverse().find((item) => item.active?.(state)) ??
    turnIntoTypes[0];
  const turnIntoItems = turnIntoTypes.filter((item) => item.visible);

  const backgroundItems = (): MenuItem[] => {
    const documentHighlightColors = getDocumentHighlightColors(state);

    const currentHighlightColor = highlight?.attrs.color;
    const nonPresetDocumentColors = documentHighlightColors.filter(
      (color: string) =>
        !Highlight.isPresetColor(color) && color !== currentHighlightColor
    );

    return [
      ...(highlight
        ? [
            {
              name: "highlight",
              label: t("None"),
              icon: <DottedCircleIcon retainColor color="transparent" />,
              active: () => false,
              attrs: { color: highlight.attrs.color },
            },
          ]
        : []),
      ...Highlight.presetColors.map((preset) => ({
        name: "highlight",
        label: preset.name,
        icon: <CircleIcon retainColor color={preset.hex} />,
        active: isMarkActive(schema.marks.highlight, { color: preset.hex }),
        attrs: { color: preset.hex },
      })),
      ...(highlight &&
      highlight.attrs.color &&
      !Highlight.isPresetColor(highlight.attrs.color)
        ? [
            {
              name: "highlight",
              label: highlight.attrs.color,
              icon: <CircleIcon retainColor color={highlight.attrs.color} />,
              active: isMarkActive(schema.marks.highlight, {
                color: highlight.attrs.color,
              }),
              attrs: { color: highlight.attrs.color },
            },
          ]
        : []),
      ...nonPresetDocumentColors.map((color: string) => ({
        name: "highlight",
        label: color,
        icon: <CircleIcon retainColor color={color} />,
        active: () => currentHighlightColor === color,
        attrs: { color },
      })),
      {
        icon: <CircleIcon retainColor color="rainbow" />,
        label: "Custom",
        children: [
          {
            content: (
              <HighlightColorPicker
                activeColor={
                  highlight?.attrs.color || Highlight.presetColors[0].hex
                }
              />
            ),
            preventCloseCondition: () =>
              !!document.activeElement?.matches(
                ".ProseMirror.ProseMirror-focused"
              ),
          },
        ],
      },
    ];
  };

  // The block controls come first, so they are the ones on screen with a bare
  // cursor and the bar scrolls right to the text controls for a selection.
  return [
    {
      group: MenuItemGroup.block,
      tooltip: t("Turn into"),
      label: currentType.label,
      skipIcon: true,
      visible: canFormat,
      align: "start",
      children: turnIntoItems,
    },
    {
      name: "separator",
    },
    {
      name: "mergeCells",
      group: MenuItemGroup.block,
      tooltip: t("Merge cells"),
      icon: <TableMergeCellsIcon />,
      visible: isMultipleCellSelection(state),
    },
    {
      name: "splitCell",
      group: MenuItemGroup.block,
      tooltip: t("Split cell"),
      icon: <TableSplitCellsIcon />,
      visible: isMergedCellSelection(state),
    },
    {
      name: "outdentList",
      group: MenuItemGroup.block,
      tooltip: t("Outdent"),
      shortcut: `⇧+Tab`,
      icon: <OutdentIcon />,
      visible:
        (isTouch || isMobile) &&
        isInList(state, { types: ["ordered_list", "bullet_list"] }),
    },
    {
      name: "indentList",
      group: MenuItemGroup.block,
      tooltip: t("Indent"),
      shortcut: `Tab`,
      icon: <IndentIcon />,
      visible:
        (isTouch || isMobile) &&
        isInList(state, { types: ["ordered_list", "bullet_list"] }),
    },
    {
      name: "outdentCheckboxList",
      group: MenuItemGroup.block,
      tooltip: t("Outdent"),
      shortcut: `⇧+Tab`,
      icon: <OutdentIcon />,
      visible:
        (isTouch || isMobile) && isInList(state, { types: ["checkbox_list"] }),
    },
    {
      name: "indentCheckboxList",
      group: MenuItemGroup.block,
      tooltip: t("Indent"),
      shortcut: `Tab`,
      icon: <IndentIcon />,
      visible:
        (isTouch || isMobile) && isInList(state, { types: ["checkbox_list"] }),
    },
    {
      name: "separator",
      visible: !isInCodeBlock,
    },
    {
      name: "placeholder",
      group: MenuItemGroup.inline,
      tooltip: t("Placeholder"),
      icon: <InputIcon />,
      active: isMarkActive(schema.marks.placeholder),
      visible: isTemplate,
    },
    {
      name: "separator",
      visible: isTemplate,
    },
    {
      name: "strong",
      group: MenuItemGroup.inline,
      tooltip: t("Bold"),
      shortcut: `${metaDisplay}+B`,
      icon: <BoldIcon />,
      active: isMarkActive(schema.marks.strong),
      visible: canFormat,
    },
    {
      name: "em",
      group: MenuItemGroup.inline,
      tooltip: t("Italic"),
      shortcut: `${metaDisplay}+I`,
      icon: <ItalicIcon />,
      active: isMarkActive(schema.marks.em),
      visible: canFormat,
    },
    {
      name: "strikethrough",
      group: MenuItemGroup.inline,
      tooltip: t("Strikethrough"),
      shortcut: `${metaDisplay}+⇧+S`,
      icon: <StrikethroughIcon />,
      active: isMarkActive(schema.marks.strikethrough),
      visible: canFormat,
    },
    {
      group: MenuItemGroup.inline,
      tooltip: t("Background color"),
      icon:
        getColorSetForSelectedCells(state.selection).size > 1 ? (
          <CircleIcon color="rainbow" />
        ) : getColorSetForSelectedCells(state.selection).size === 1 ? (
          <CircleIcon
            color={
              getColorSetForSelectedCells(state.selection).values().next().value
            }
          />
        ) : (
          <PaletteIcon />
        ),
      visible: !isInCode && isTableCell,
      children: (): MenuItem[] => {
        const documentTableColors = getDocumentTableBackgroundColors(state);

        const nonPresetDocumentColors = documentTableColors.filter(
          (color: string) =>
            !TableCell.isPresetColor(color) && !selectedCellsColorSet.has(color)
        );

        return [
          {
            name: "toggleCellSelectionBackgroundAndCollapseSelection",
            label: t("None"),
            icon: <DottedCircleIcon retainColor color="transparent" />,
            active: () => (cellSelectionHasBackground ? false : true),
            attrs: { color: null },
          },
          ...TableCell.presetColors.map((preset) => ({
            name: "toggleCellSelectionBackgroundAndCollapseSelection",
            label: preset.name,
            icon: <CircleIcon retainColor color={preset.hex} />,
            active: () =>
              hasNodeAttrMarkWithAttrsCellSelection(
                state.selection as CellSelection,
                "background",
                { color: preset.hex }
              ),
            attrs: { color: preset.hex },
          })),
          ...(selectedCellsColorSet.size === 1 &&
          !TableCell.isPresetColor(selectedCellsColorSet.values().next().value)
            ? [
                {
                  name: "toggleCellSelectionBackgroundAndCollapseSelection",
                  label: selectedCellsColorSet.values().next().value,
                  icon: (
                    <CircleIcon
                      retainColor
                      color={selectedCellsColorSet.values().next().value}
                    />
                  ),
                  active: () => true,
                  attrs: { color: selectedCellsColorSet.values().next().value },
                },
              ]
            : []),
          ...nonPresetDocumentColors.map((color: string) => ({
            name: "toggleCellSelectionBackgroundAndCollapseSelection",
            label: color,
            icon: <CircleIcon retainColor color={color} />,
            active: () => selectedCellsColorSet.has(color),
            attrs: { color },
          })),
          {
            icon: <CircleIcon retainColor color="rainbow" />,
            label: "Custom",
            children: [
              {
                content: (
                  <CellBackgroundColorPicker
                    command="toggleCellSelectionBackground"
                    activeColor={
                      selectedCellsColorSet.size === 1
                        ? selectedCellsColorSet.values().next().value
                        : ""
                    }
                  />
                ),
                preventCloseCondition: () =>
                  !!document.activeElement?.matches(
                    ".ProseMirror.ProseMirror-focused"
                  ),
              },
            ],
          },
        ];
      },
    },
    {
      group: MenuItemGroup.inline,
      tooltip: t("Color"),
      shortcut: `${metaDisplay}+⇧+H`,
      icon: highlight ? (
        <CircleIcon
          color={highlight.attrs.color || Highlight.presetColors[0].hex}
        />
      ) : textColor ? (
        <CircleIcon color={textColor.light} />
      ) : (
        <HighlightIcon />
      ),
      active: () => !!highlight || !!textColor,
      visible: !isInCode && !isTableCell,
      children: (): MenuItem[] => [
        {
          label: t("Color"),
          icon: <PaletteIcon />,
          children: [
            {
              name: "text_color",
              label: t("Default"),
              icon: <DottedCircleIcon retainColor color="transparent" />,
              active: () => !textColor,
              attrs: { color: "default" },
            },
            ...textColors.map((c) => ({
              name: "text_color",
              label: t(c.name),
              icon: <CircleIcon retainColor color={c.light} />,
              active: () => textColor?.key === c.key,
              attrs: { color: c.key },
            })),
          ],
        },
        {
          label: t("Background"),
          icon: <HighlightIcon />,
          children: backgroundItems,
        },
      ],
    },
    {
      name: "code_inline",
      group: MenuItemGroup.inline,
      tooltip: t("Code"),
      shortcut: `${metaDisplay}+E`,
      icon: <CodeIcon />,
      active: isMarkActive(schema.marks.code_inline),
      visible: canFormat,
    },
    {
      name: "separator",
      visible: !isInCodeBlock,
    },
    {
      name: "addLink",
      group: MenuItemGroup.inline,
      tooltip: t("Create link"),
      shortcut: `${metaDisplay}+K`,
      icon: <LinkIcon />,
      attrs: { href: "" },
      active: isMarkActive(schema.marks.link, undefined, { exact: true }),
      // A link cannot be made without text to attach it to.
      visible: canFormat && !isEmpty,
    },
    {
      name: "comment",
      group: MenuItemGroup.inline,
      tooltip: t("Comment"),
      shortcut: `${metaDisplay}+⌥+M`,
      icon: <CommentIcon />,
      label: isInCodeBlock ? t("Comment") : undefined,
      active: isMarkActive(
        schema.marks.comment,
        { resolved: false },
        { exact: true }
      ),
    },
    {
      name: "separator",
      visible: isInCode && !isInCodeBlock && (!isMobile || !isEmpty),
    },
    {
      name: "copyToClipboard",
      group: MenuItemGroup.inline,
      icon: <CopyIcon />,
      tooltip: t("Copy"),
      shortcut: `${metaDisplay}+C`,
      // Copy acts on the selected text, so it has nothing to do without one.
      visible: isInCode && !isInCodeBlock && (!isMobile || !isEmpty),
    },
  ];
}
