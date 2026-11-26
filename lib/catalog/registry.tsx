"use client";

import { defineRegistry } from "@json-render/react";

import * as A from "@/components/specimen/parts/advanced";
import * as C from "@/components/specimen/parts/controls";
import * as D from "@/components/specimen/parts/display";
import * as I from "@/components/specimen/parts/inputs";
import * as P from "@/components/specimen/parts/pickers";
import * as L from "@/components/specimen/parts/layout";
import { Specimen } from "@/components/specimen/parts/root";

import { catalog } from "./catalog";

export const { registry } = defineRegistry(catalog, {
  components: {
    Specimen: ({ props, children }) => <Specimen {...props}>{children}</Specimen>,
    Stack: ({ props, children }) => <L.Stack {...props}>{children}</L.Stack>,
    Row: ({ props, children }) => <L.Row {...props}>{children}</L.Row>,
    Heading: ({ props }) => <L.Heading {...props} />,
    Text: ({ props }) => <L.Text {...props} />,
    Label: ({ props }) => <L.Label {...props} />,
    Divider: ({ props }) => <L.Divider {...props} />,
    Card: ({ props, children }) => <L.Card {...props}>{children}</L.Card>,
    Button: ({ props, emit }) => <C.Button {...props} onPress={() => emit("press")} />,
    ButtonGroup: ({ props, children }) => <C.ButtonGroup {...props}>{children}</C.ButtonGroup>,
    Badge: ({ props }) => <C.Badge {...props} />,
    Input: ({ props }) => <C.Input {...props} />,
    Dropdown: ({ props }) => <I.Dropdown {...props} />,
    Menu: ({ props }) => <I.Menu {...props} />,
    Listbox: ({ props }) => <I.Listbox {...props} />,
    Toggle: ({ props }) => <I.Toggle {...props} />,
    Checkbox: ({ props }) => <I.Checkbox {...props} />,
    RadioGroup: ({ props }) => <I.RadioGroup {...props} />,
    Slider: ({ props }) => <I.Slider {...props} />,
    Tabs: ({ props }) => <D.Tabs {...props} />,
    Accordion: ({ props }) => <D.Accordion {...props} />,
    Progress: ({ props }) => <D.Progress {...props} />,
    Tooltip: ({ props }) => <D.Tooltip {...props} />,
    ToastPreview: ({ props }) => <D.ToastPreview {...props} />,
    ModalPreview: ({ props }) => <D.ModalPreview {...props} />,
    Stepper: ({ props }) => <D.Stepper {...props} />,
    Calendar: ({ props }) => <P.Calendar {...props} />,
    ColorPicker: ({ props }) => <P.ColorPicker {...props} />,
    OtpInput: ({ props }) => <P.OtpInput {...props} />,
    Rating: ({ props }) => <P.Rating {...props} />,
    SegmentedControl: ({ props }) => <P.SegmentedControl {...props} />,
    Combobox: ({ props }) => <A.Combobox {...props} />,
    Command: ({ props }) => <A.Command {...props} />,
    NumberInput: ({ props }) => <A.NumberInput {...props} />,
    TokenInput: ({ props }) => <A.TokenInput {...props} />,
    Tree: ({ props }) => <A.Tree {...props} />,
    Toolbar: ({ props }) => <A.Toolbar {...props} />,
    DatePicker: ({ props }) => <A.DatePicker {...props} />,
    TimeInput: ({ props }) => <A.TimeInput {...props} />,
    Pagination: ({ props }) => <A.Pagination {...props} />,
    Resizable: ({ props }) => <A.Resizable {...props} />,
  },
});
