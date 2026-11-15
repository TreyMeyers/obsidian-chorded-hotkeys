import { describe, expect, it } from "vitest";
import { EditorSelection, EditorState, TransactionSpec } from "@codemirror/state";
import { getEditorInput } from "./editor-input";

const state = EditorState.create({
	doc: "hello",
	selection: EditorSelection.create([EditorSelection.cursor(5), EditorSelection.cursor(0)]),
	extensions: EditorState.allowMultipleSelections.of(true),
});

const classify = (spec: TransactionSpec) => getEditorInput(state.update(spec));

describe("getEditorInput", () => {
	it("returns a single typed character", () => {
		expect(classify({ changes: { from: 5, insert: "h" }, userEvent: "input.type" }))
			.toEqual({ kind: "character", character: "h" });
	});

	it("counts typing over a selection as a typed character", () => {
		expect(classify({ changes: { from: 0, to: 5, insert: "h" }, userEvent: "input.type" }))
			.toEqual({ kind: "character", character: "h" });
	});

	it("ignores transactions that aren't user actions", () => {
		expect(classify({ changes: { from: 5, insert: "h" } })).toEqual({ kind: "none" });
	});

	it("counts composition that adds one character as typing it", () => {
		expect(classify({ changes: { from: 5, insert: "h" }, userEvent: "input.type.compose" }))
			.toEqual({ kind: "character", character: "h" });
		expect(classify({ changes: { from: 5, insert: "h" }, userEvent: "input.type.compose.start" }))
			.toEqual({ kind: "character", character: "h" });
	});

	it("interrupts on composition that replaces text, like autocorrect", () => {
		expect(classify({ changes: { from: 4, to: 5, insert: "h" }, userEvent: "input.type.compose" })).toEqual({ kind: "other" });
		expect(classify({ changes: { from: 0, to: 5, insert: "Hello" }, userEvent: "input.type.compose" })).toEqual({ kind: "other" });
	});

	it("interrupts on deletion, paste, and cursor movement", () => {
		expect(classify({ changes: { from: 4, to: 5 }, userEvent: "delete.backward" })).toEqual({ kind: "other" });
		expect(classify({ changes: { from: 5, insert: "h" }, userEvent: "input.paste" })).toEqual({ kind: "other" });
		expect(classify({ selection: { anchor: 1 }, userEvent: "select" })).toEqual({ kind: "other" });
	});

	it("interrupts on auto-inserted text and multi-cursor typing", () => {
		expect(classify({ changes: { from: 5, insert: "()" }, userEvent: "input.type" })).toEqual({ kind: "other" });
		expect(classify({ changes: [{ from: 0, insert: "h" }, { from: 5, insert: "h" }], userEvent: "input.type" }))
			.toEqual({ kind: "other" });
	});
});
