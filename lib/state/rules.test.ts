import type { Spec } from "@json-render/core";
import { describe, expect, it } from "vitest";

import { checkStateWrite, SHARED_TYPES } from "./rules";

const spec = {
  root: "root",
  elements: {
    root: { type: "Specimen", props: {}, children: ["dd", "sw", "cb", "sl", "tabs", "acc", "cal", "range", "cp", "rate", "combo", "multi", "num", "tb", "dp", "time", "pg", "lb", "lbm", "in", "off"] },
    dd: { type: "Dropdown", props: { options: ["Small", "Large"] }, children: [] },
    sw: { type: "Toggle", props: {}, children: [] },
    cb: { type: "Checkbox", props: { label: "Agree" }, children: [] },
    sl: { type: "Slider", props: {}, children: [] },
    tabs: { type: "Tabs", props: { tabs: [{ label: "One", content: "a" }, { label: "Two", content: "b" }] }, children: [] },
    acc: { type: "Accordion", props: { items: [{ title: "Q1", content: "a" }, { title: "Q2", content: "b" }] }, children: [] },
    cal: { type: "Calendar", props: { month: 5, year: 2026, selected: 3 }, children: [] },
    range: { type: "Calendar", props: { month: 5, year: 2026, selected: 3, rangeEnd: 9 }, children: [] },
    cp: { type: "ColorPicker", props: { swatches: ["#000000", "#ffffff", "#ff0000"] }, children: [] },
    rate: { type: "Rating", props: { max: 5, value: 3 }, children: [] },
    combo: { type: "Combobox", props: { options: ["a", "b", "c"] }, children: [] },
    multi: { type: "Combobox", props: { options: ["a", "b", "c"], multiple: true }, children: [] },
    num: { type: "NumberInput", props: { min: 0, max: 10 }, children: [] },
    tb: { type: "Toolbar", props: { items: [{ label: "Bold", toggle: true }, { label: "Cut" }] }, children: [] },
    dp: { type: "DatePicker", props: {}, children: [] },
    time: { type: "TimeInput", props: {}, children: [] },
    pg: { type: "Pagination", props: { pageCount: 7 }, children: [] },
    lb: { type: "Listbox", props: { items: [{ label: "Inbox" }, { label: "Drafts" }] }, children: [] },
    lbm: { type: "Listbox", props: { items: [{ label: "Inbox" }, { label: "Drafts" }], multiple: true }, children: [] },
    in: { type: "Input", props: { label: "Name" }, children: [] },
    off: { type: "Toggle", props: { disabled: true }, children: [] },
  },
} as unknown as Spec;

const yes = (el: string, key: string, v: unknown) => expect(checkStateWrite(spec, el, key, v)).toEqual({ ok: true, value: v });
const no = (el: string, key: string, v: unknown) => expect(checkStateWrite(spec, el, key, v).ok).toBe(false);

describe("checkStateWrite", () => {
  it("accepts values the specimen offers", () => {
    yes("dd", "value", "Large");
    yes("dd", "value", null);
    yes("sw", "checked", true);
    yes("cb", "checked", false);
    yes("sl", "value", 73);
    yes("tabs", "value", "Two");
    yes("acc", "value", ["Q2"]);
    yes("acc", "value", []);
    yes("cal", "value", "2026-05-17");
    yes("range", "value", ["2026-05-02", "2026-05-20"]);
    yes("cp", "value", "#12ab9f");
    yes("rate", "value", 4.5);
    yes("combo", "value", "b");
    yes("multi", "value", ["a", "c"]);
    yes("num", "value", 7);
    yes("tb", "pressed.0", true);
    yes("dp", "value", "2026-07-04");
    yes("time", "value", "09:30");
    yes("pg", "page", 7);
    yes("lb", "value", "Drafts");
    yes("lbm", "value", ["Inbox", "Drafts"]);
  });

  it("rejects anything else", () => {
    no("dd", "value", "Huge");
    no("dd", "value", 3);
    no("sw", "checked", "yes");
    no("cb", "checked", "indeterminate");
    no("sl", "value", 101);
    no("sl", "value", "50");
    no("tabs", "value", "Three");
    no("acc", "value", ["Q1", "Q1"]);
    no("acc", "value", ["Q3"]);
    no("cal", "value", ["2026-05-02", "2026-05-20"]);
    no("range", "value", "2026-05-02");
    no("cp", "value", "red");
    no("rate", "value", 6);
    no("multi", "value", "a");
    no("num", "value", 11);
    no("tb", "pressed.1", true); // not a toggle
    no("tb", "pressed.9", true);
    no("dp", "value", "July 4th");
    no("time", "value", "half past nine");
    no("pg", "page", 8);
    no("pg", "page", 2.5);
    no("lbm", "value", ["Spam"]);
  });

  it("never shares free text, unknown keys, disabled or missing elements", () => {
    no("in", "value", "hello");
    no("sw", "value", true);
    no("off", "checked", true);
    no("nope", "value", 1);
    no("bad key!", "value", 1);
  });

  it("covers the choice-type components", () => {
    expect(SHARED_TYPES).toEqual(
      ["Accordion", "Calendar", "Checkbox", "ColorPicker", "Combobox", "DatePicker", "Dropdown", "Listbox", "NumberInput", "Pagination", "RadioGroup", "Rating", "SegmentedControl", "Slider", "Tabs", "TimeInput", "Toggle", "Toolbar"].sort(),
    );
  });
});
