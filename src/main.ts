import { Plugin, editorInfoField } from "obsidian";
import { EditorView, ViewUpdate } from "@codemirror/view";
import { ChordsPluginSettings, DEFAULT_SETTINGS } from "./settings/settings";
import ChordsSettingTab from "./settings/settings-tab";
import ChordManager from "./chords/chord-manager";
import { EditorTarget } from "./targets/editor-target";
import { getEditorInput } from "./targets/editor-input";
import { getFieldTarget, isFromCodeMirror } from "./targets/get-text-target";
import type { TextTarget } from "./targets/text-target";
import { getTypedCharacter } from "./targets/typed-character";

export default class ChordsPlugin extends Plugin {
	public settings: ChordsPluginSettings = { ...DEFAULT_SETTINGS, chords: [], groups: [] };
	public chordManager!: ChordManager;

	/**
	 * Characters typed since the last pause longer than settings.delay
	 */
	private input = "";

	/**
	 * What the input was typed into (an editor view or a text field), a chord can't span sources
	 */
	private inputSource: object | null = null;

	private timeoutId: number | null = null;

	/**
	 * Text of the IME composition in progress in a text field, as of the last beforeinput event
	 */
	private composition = "";

	/**
	 * Documents (main window and popout windows) that already have an input listener
	 */
	private readonly listenedDocs = new WeakSet<Document>();

	public async onload(): Promise<void> {
		await this.loadSettings();

		this.chordManager = new ChordManager(this);
		this.chordManager.syncGroupCommands();

		this.addSettingTab(new ChordsSettingTab(this.app, this));

		// Notes: read typing from CodeMirror transactions, in every editor and window, on every platform
		this.registerEditorExtension(EditorView.updateListener.of(update => this.onEditorUpdate(update)));

		// Other text fields: listen in every window, i.e. the main window, popouts that are already open,
		// and popouts opened later. Mobile has a single window, so only the first call does anything there.
		this.listenForInput(activeDocument);
		this.app.workspace.onLayoutReady(() => {
			this.app.workspace.iterateAllLeaves(leaf => this.listenForInput(leaf.view.containerEl.doc));
		});
		this.registerEvent(this.app.workspace.on("window-open", win => this.listenForInput(win.doc)));

		this.register(() => this.resetInput());
	}

	public async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	private async loadSettings(): Promise<void> {
		const data = (await this.loadData()) as Partial<ChordsPluginSettings> | null;
		this.settings = {
			...DEFAULT_SETTINGS,
			...data,
			// Never share the default arrays, chords and groups are mutated in place
			chords: Array.isArray(data?.chords) ? data.chords : [],
			groups: Array.isArray(data?.groups) ? data.groups : [],
		};
	}

	private onEditorUpdate(update: ViewUpdate): void {
		for (const tr of update.transactions) {
			const input = getEditorInput(tr);
			if (input.kind === "none") continue;

			const editor = update.state.field(editorInfoField, false)?.editor;
			if (input.kind === "other" || !editor) {
				// Only the view being typed into can interrupt a chord. When a note is open in several panes or
				// windows, Obsidian copies each edit into the other views as a "set" user event, at the same time
				// as the chord is being typed. Those copies must not reset the input.
				if (update.view === this.inputSource) this.resetInput();
				continue;
			}

			this.onCharacterTyped(input.character, update.view, new EditorTarget(editor));
		}
	}

	private listenForInput(doc: Document): void {
		if (this.listenedDocs.has(doc)) return;

		this.listenedDocs.add(doc);
		this.registerDomEvent(doc, "beforeinput", event => this.onBeforeInput(event), { capture: true });
		this.registerDomEvent(doc, "compositionstart", () => (this.composition = ""), { capture: true });
	}

	private onBeforeInput(event: InputEvent): void {
		// Editors are handled by onEditorUpdate
		if (isFromCodeMirror(event)) return;

		const character = getTypedCharacter(event, this.composition);
		this.composition = event.inputType === "insertCompositionText" ? (event.data ?? "") : "";
		const target = this.settings.enableOutsideEditor ? getFieldTarget(event) : null;
		if (character === null || !target || !event.target) {
			this.resetInput();
			return;
		}

		this.onCharacterTyped(character, event.target, target);
	}

	/**
	 * Adds a typed character to the chord input, and checks for a chord once typing pauses
	 * @param character typed character
	 * @param source what the character was typed into, input from different sources is never combined
	 * @param target where the chord would be applied
	 */
	private onCharacterTyped(character: string, source: object, target: TextTarget): void {
		if (source !== this.inputSource) {
			this.resetInput();
			this.inputSource = source;
		}

		this.input += character;

		this.clearTimeout();
		this.timeoutId = window.setTimeout(() => {
			const input = this.input;
			this.resetInput();
			void this.chordManager.handleChord(input, target);
		}, this.settings.delay);
	}

	private resetInput(): void {
		this.input = "";
		this.inputSource = null;
		this.clearTimeout();
	}

	private clearTimeout(): void {
		if (this.timeoutId !== null) {
			window.clearTimeout(this.timeoutId);
			this.timeoutId = null;
		}
	}
}
