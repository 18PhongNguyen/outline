import { DOMParser } from "prosemirror-model";
import { schema } from "@shared/test/editor";
import { isTextColorKey } from "./TextColor";

describe("isTextColorKey", () => {
  it("accepts whitelisted keys only", () => {
    expect(isTextColorKey("red")).toBe(true);
    expect(isTextColorKey("default")).toBe(false);
    expect(isTextColorKey("red; background:url(x)")).toBe(false);
    expect(isTextColorKey(undefined)).toBe(false);
  });
});

describe.runIf(typeof document !== "undefined")("text_color parsing", () => {
  const parse = (html: string) => {
    const element = document.createElement("div");
    element.innerHTML = html;
    return DOMParser.fromSchema(schema).parse(element).toJSON();
  };

  it("parses a whitelisted color", () => {
    const doc = parse(
      `<p><span class="text-color" data-color="blue">a</span></p>`
    );
    expect(doc.content[0].content[0].marks).toEqual([
      { type: "text_color", attrs: { color: "blue" } },
    ]);
  });

  it("drops an unknown color", () => {
    const doc = parse(
      `<p><span class="text-color" data-color="evil">a</span></p>`
    );
    expect(doc.content[0].content[0].marks).toBeUndefined();
  });
});
