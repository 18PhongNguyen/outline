import { isMac } from "../../utils/browser";
import { altDisplay, metaDisplay } from "../../utils/keyboard";

/**
 * Returns the keymap key for a "turn into" shortcut (Notion style): Mod-Alt-n
 * on Mac and Ctrl-Shift-n elsewhere.
 *
 * @param n The digit key.
 * @returns A prosemirror keymap string.
 */
export const turnIntoKey = (n: number) =>
  isMac ? `Mod-Alt-${n}` : `Shift-Ctrl-${n}`;

/**
 * Returns the display label for a "turn into" shortcut, matching turnIntoKey.
 *
 * @param n The digit key.
 * @param separator The string placed between keys.
 * @returns A human readable shortcut label.
 */
export const turnIntoDisplay = (n: number, separator = " ") =>
  (isMac ? [metaDisplay, altDisplay, n] : ["Ctrl", "⇧", n]).join(separator);
