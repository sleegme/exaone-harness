/**
 * The harness's stop rules as a pi extension. Everything except the provider is active only while an EXAONE
 * model is selected.
 *
 * - `exaone` provider for K-EXAONE 2.5 (`EXAONE_API_KEY`, or `/login`)
 * - guide.txt as a system prompt section
 * - an identical shell command on an unchanged workspace returns its previous result once instead of running
 * - 60-second default shell timeout; the model can ask for more
 * - up to three consecutive empty replies are nudged to continue
 */

import { createHash } from "node:crypto";
import { type Dirent, lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

const SHELL_TIMEOUT_SECONDS = 60;
const MAX_NUDGES = 3;
const PREVIOUS_RESULT_CHARS = 1200;
/** Larger workspaces run every command: walking them would cost more than the repeats it saves. */
const MAX_WORKSPACE_ENTRIES = 20_000;
/** Installing or removing a package changes the folder itself, so its contents are not walked. */
const DEPENDENCY_DIRS = new Set(["node_modules", ".venv", "venv"]);
const CACHE_DIRS = new Set(["__pycache__", ".pytest_cache", ".mypy_cache", ".ruff_cache"]);
/** Staging, commits, checkouts and fetches each touch one of these. */
const GIT_STATE = ["HEAD", "index", "logs/HEAD", "FETCH_HEAD"];
const TIMEOUT_GUIDELINE = `Commands are stopped after ${SHELL_TIMEOUT_SECONDS} seconds unless you set a longer timeout.`;
const EMPTY_REPLY_NUDGE =
	"Your last reply was empty. Continue the task: call a tool, or give the final answer if you have it.";

/** Names, modes, sizes and modification times under `root`, or undefined when it is too large to walk. */
function workspaceState(root: string): string | undefined {
	const digest = createHash("sha256");
	let entries = 0;
	const addError = (path: string, error: unknown) => {
		digest.update(`${path}\0${(error as NodeJS.ErrnoException).code}\0`);
	};
	const add = (path: string) => {
		try {
			const stat = lstatSync(path, { throwIfNoEntry: false });
			if (stat) digest.update(`${path}\0${stat.mode}\0${stat.size}\0${stat.mtimeMs}\0`);
		} catch (error) {
			addError(path, error);
		}
	};
	const pending = [root];
	for (let directory = pending.pop(); directory !== undefined; directory = pending.pop()) {
		let children: Dirent[];
		try {
			children = readdirSync(directory, { withFileTypes: true });
		} catch (error) {
			addError(directory, error);
			continue;
		}
		entries += children.length;
		if (entries > MAX_WORKSPACE_ENTRIES) return undefined;
		for (const child of children) {
			const path = join(directory, child.name);
			if (!child.isDirectory()) add(path);
			else if (child.name === ".git") for (const file of GIT_STATE) add(join(path, file));
			else if (DEPENDENCY_DIRS.has(child.name)) add(path);
			else if (!CACHE_DIRS.has(child.name)) {
				// The name alone: a directory's own mtime also moves when a cache folder appears inside it.
				digest.update(`${path}\0`);
				pending.push(path);
			}
		}
	}
	return digest.digest("hex");
}

function isExaone(ctx: ExtensionContext): boolean {
	return ctx.model !== undefined && /exaone/i.test(ctx.model.id);
}

export default function exaoneHarness(pi: ExtensionAPI) {
	const guide = readFileSync(new URL("../guide.txt", import.meta.url), "utf8").trim();
	const results = new Map<string, string>();
	const running = new Map<string, string>();
	let emptyReply = false;
	let nudges = 0;

	pi.registerProvider("exaone", {
		name: "EXAONE",
		baseUrl: "https://api.exaone.ai/v1",
		apiKey: "$EXAONE_API_KEY",
		api: "openai-completions",
		models: [
			{
				id: "k-exaone_v2.5",
				name: "K-EXAONE 2.5",
				reasoning: true,
				// The API rejects every other effort, and turning thinking off, with a 400.
				thinkingLevelMap: { off: null, minimal: null, low: "low", medium: null, high: "high", xhigh: null, max: "max" },
				input: ["text"],
				cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
				contextWindow: 524_288,
				maxTokens: 262_144,
				compat: {
					supportsDeveloperRole: false,
					supportsReasoningEffort: true,
					supportsStore: false,
					maxTokensField: "max_tokens",
				},
			},
		],
	});

	pi.on("before_agent_start", (event, ctx) => {
		if (!isExaone(ctx)) return;
		const options = event.systemPromptOptions;
		options.sections = { ...options.sections, stop_rules: guide };
		options.toolGuidelines = {
			...options.toolGuidelines,
			bash: [...(options.toolGuidelines?.bash ?? []), TIMEOUT_GUIDELINE],
		};
	});

	pi.on("tool_call", (event, ctx) => {
		if (event.toolName !== "bash" || !isExaone(ctx)) return;
		const input = event.input as { command: string; timeout?: number };
		input.timeout ??= SHELL_TIMEOUT_SECONDS;
		const state = workspaceState(ctx.cwd);
		if (state === undefined) return;
		const check = `${state}\0${input.timeout}\0${input.command}`;
		const previous = results.get(check);
		if (previous === undefined) {
			running.set(event.toolCallId, check);
			return;
		}
		// Blocked once: a command can also depend on the network or files elsewhere, so asking again runs it.
		results.delete(check);
		return {
			block: true,
			reason: `UNCHANGED: you already ran this command and no project file changed since. Previous result:\n${previous}\n\nIf something outside the project changed, send the same command again to run it.`,
		};
	});

	pi.on("tool_result", (event) => {
		const check = running.get(event.toolCallId);
		if (check === undefined) return;
		running.delete(event.toolCallId);
		const output = event.content.map((block) => (block.type === "text" ? block.text : "")).join("");
		results.set(check, output.slice(-PREVIOUS_RESULT_CHARS));
	});

	pi.on("message_end", (event) => {
		const message = event.message;
		if (message.role === "user") {
			// The user may be asking for a rerun, and time has passed: nothing from before this message counts as known.
			// Messages sent during a command arrive here after its result.
			results.clear();
			nudges = 0;
		}
		if (message.role !== "assistant") return;
		emptyReply =
			message.stopReason === "stop" &&
			!message.content.some((block) => block.type === "toolCall" || (block.type === "text" && block.text.trim() !== ""));
		if (!emptyReply) nudges = 0;
	});

	pi.on("agent_before_settle", (event, ctx) => {
		if (!emptyReply || nudges >= MAX_NUDGES || !isExaone(ctx)) return;
		nudges += 1;
		return {
			entries: [
				...event.entries,
				{ type: "custom_message", customType: "exaone-harness", content: EMPTY_REPLY_NUDGE, display: true },
			],
			continue: true,
		};
	});
}
