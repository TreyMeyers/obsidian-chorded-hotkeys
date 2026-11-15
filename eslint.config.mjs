import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

export default defineConfig([
	// Build output, Node build scripts and E2E scripts (run inside Obsidian over CDP) are not plugin code.
	globalIgnores(["node_modules", "main.js", "esbuild.config.mjs", "version-bump.mjs", "e2e"]),
	...obsidianmd.configs.recommended,
	{
		languageOptions: {
			parserOptions: {
				projectService: {
					allowDefaultProject: ["eslint.config.*"],
				},
			},
		},
	},
]);
