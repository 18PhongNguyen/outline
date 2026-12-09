import type { MarkSpec, MarkType } from "prosemirror-model";
import type { Command } from "prosemirror-state";
import type { CommandFactory } from "../lib/Extension";
import Mark from "./Mark";

/** The text colors available, with a swatch for each theme. */
export const textColors = [
  { key: "gray", name: "Gray", light: "#9B9A97", dark: "#979A9B" },
  { key: "brown", name: "Brown", light: "#64473A", dark: "#937264" },
  { key: "orange", name: "Orange", light: "#D9730D", dark: "#FFA344" },
  { key: "yellow", name: "Yellow", light: "#DFAB01", dark: "#FFDC49" },
  { key: "green", name: "Green", light: "#0F7B6C", dark: "#4DAB9A" },
  { key: "blue", name: "Blue", light: "#0B6E99", dark: "#529CCA" },
  { key: "purple", name: "Purple", light: "#6940A5", dark: "#9A6DD7" },
  { key: "pink", name: "Pink", light: "#AD1A72", dark: "#E255A1" },
  { key: "red", name: "Red", light: "#E03E3E", dark: "#FF7369" },
] as const;

/**
 * Whether a value is the key of a non-default text color. Only these keys are
 * ever stored or rendered, never raw CSS.
 *
 * @param key - the value to check.
 * @returns true if the key is in the whitelist.
 */
export function isTextColorKey(key: unknown): key is string {
  return textColors.some((c) => c.key === key);
}

export default class TextColor extends Mark {
  get name() {
    return "text_color";
  }

  get schema(): MarkSpec {
    return {
      attrs: {
        color: {
          default: "default",
          validate: "string",
        },
      },
      parseDOM: [
        {
          tag: "span.text-color[data-color]",
          getAttrs: (dom) => {
            const color = dom.getAttribute("data-color");
            return isTextColorKey(color) ? { color } : false;
          },
        },
      ],
      toDOM: (mark) =>
        isTextColorKey(mark.attrs.color)
          ? ["span", { class: "text-color", "data-color": mark.attrs.color }, 0]
          : ["span", 0],
    };
  }

  commands({ type }: { type: MarkType }): CommandFactory {
    return (attrs) => {
      const color =
        typeof attrs === "object" && attrs && "color" in attrs
          ? attrs.color
          : undefined;
      const command: Command = (state, dispatch) => {
        const { from, to, empty } = state.selection;
        if (!isTextColorKey(color) && color !== "default") {
          return false;
        }
        if (empty) {
          if (dispatch) {
            dispatch(
              state.tr.setStoredMarks(
                color === "default"
                  ? type.removeFromSet(
                      state.storedMarks ?? state.selection.$from.marks()
                    )
                  : type
                      .create({ color })
                      .addToSet(
                        state.storedMarks ?? state.selection.$from.marks()
                      )
              )
            );
          }
          return true;
        }
        if (dispatch) {
          const tr = state.tr.removeMark(from, to, type);
          if (color !== "default") {
            tr.addMark(from, to, type.create({ color }));
          }
          dispatch(tr);
        }
        return true;
      };
      return command;
    };
  }

  toMarkdown() {
    return {
      open: "",
      close: "",
      mixable: true,
      expelEnclosingWhitespace: true,
    };
  }

  parseMarkdown() {
    return undefined;
  }
}
