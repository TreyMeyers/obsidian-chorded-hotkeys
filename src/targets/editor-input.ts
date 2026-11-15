import { Transaction } from "@codemirror/state";

/**
 * What a CodeMirror transaction means for chord input
 * - character: the user typed a single character
 * - other: some other user action (deleting, moving the cursor, pasting, autocorrect, ...) that interrupts a chord
 * - none: not a user action (sync, other plugins, ...), doesn't affect chords
 */
export type EditorInput =
	| { kind: "character"; character: string }
	| { kind: "other" }
	| { kind: "none" };

/**
 * Classifies a CodeMirror transaction as chord input.
 *
 * Reading typed text from transactions works the same on every platform. DOM events don't: on Android, CodeMirror
 * uses the EditContext API and the editor fires no `beforeinput` events, and on-screen keyboards report most
 * `keydown` events as "Unidentified".
 *
 * Predictive keyboards such as Gboard compose every word, so each letter typed on them arrives as an
 * `input.type.compose` transaction. Composition that adds exactly one character counts as typing it;
 * composition that replaces text (autocorrect, picking a suggestion) doesn't.
 * @param tr transaction
 * @returns how the transaction affects chord input
 */
export function getEditorInput(tr: Transaction): EditorInput {
	if (tr.annotation(Transaction.userEvent) === undefined) return { kind: "none" };
	if (!tr.isUserEvent("input.type")) return { kind: "other" };

	const composing = tr.isUserEvent("input.type.compose");

	let changeCount = 0;
	let replaces = false;
	let inserted = "";
	tr.changes.iterChanges((fromA, toA, _fromB, _toB, text) => {
		changeCount++;
		replaces ||= fromA !== toA;
		inserted += text.toString();
	});

	// A single insertion of one character; multiple cursors or auto-inserted text (like closing brackets) don't count
	return changeCount === 1 && inserted.length === 1 && !(composing && replaces)
		? { kind: "character", character: inserted }
		: { kind: "other" };
}
