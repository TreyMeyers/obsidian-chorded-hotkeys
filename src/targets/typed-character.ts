/**
 * Gets the character an input event is typing.
 *
 * Uses `beforeinput` rather than `keydown` because it describes the text actually being inserted on every platform:
 * mobile on-screen keyboards often report `keydown` as "Unidentified", and `keydown` also fires for shortcuts that
 * insert nothing. Line breaks, deletions, pastes and autocorrect replacements aren't plain character input and
 * return null.
 *
 * Predictive keyboards such as Gboard compose every word: each `insertCompositionText` event carries the whole word
 * so far. One that extends the previous composition by exactly one character is typing that character.
 * @param event beforeinput event
 * @param composition text of the current composition before this event ("" if none)
 * @returns the typed character, or null if the event isn't typing a single character
 */
export function getTypedCharacter(event: InputEvent, composition = ""): string | null {
	const { data, inputType } = event;
	if (data === null) return null;

	if (inputType === "insertCompositionText") {
		return data.length === composition.length + 1 && data.startsWith(composition) ? data.slice(-1) : null;
	}

	if (inputType !== "insertText" || event.isComposing) return null;
	return data.length === 1 ? data : null;
}
