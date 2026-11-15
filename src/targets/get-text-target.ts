import { ContentEditableTarget } from "./content-editable-target";
import { InputTarget } from "./input-target";
import { CODEMIRROR_CONTENT_SELECTOR, NO_CHORDS_CLASS, TextTarget } from "./text-target";

/**
 * Finds the text field (outside the Markdown editor) that an input event is typing into
 * @param event beforeinput event
 * @returns the target, or null if the event isn't typing into a supported text field
 */
export function getFieldTarget(event: Event): TextTarget | null {
	// Compare tag names rather than using instanceof: elements in popout windows
	// belong to a different window, so instanceof checks against this window's classes fail
	const el = event.target as HTMLElement | null;
	if (!el?.tagName || el.closest(`.${NO_CHORDS_CLASS}`)) return null;

	switch (el.tagName) {
		case "INPUT":
		case "TEXTAREA":
			return InputTarget.from(el as HTMLInputElement | HTMLTextAreaElement);
		default:
			return ContentEditableTarget.from(el);
	}
}

/**
 * Checks if an input event comes from CodeMirror's editable content, whose typing is read from transactions instead.
 * Checks `.cm-content` rather than `.cm-editor`: in editing view, Obsidian renders the inline title and properties
 * inside `.cm-editor`, but they're ordinary fields outside the content CodeMirror manages.
 * @param event beforeinput event
 */
export function isFromCodeMirror(event: Event): boolean {
	const el = event.target as HTMLElement | null;
	return Boolean(el?.tagName && el.closest(CODEMIRROR_CONTENT_SELECTOR));
}
