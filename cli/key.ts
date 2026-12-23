/**
 * The API key: the first-run prompt, and the check against the API before it is stored.
 *
 * Stored through pi's own credential store (~/.exaone/agent/auth.json, mode 0600). pi's rule then applies: a stored key
 * is used even when EXAONE_API_KEY is set; the variable is read only when nothing is stored.
 */
import { AuthStorage, readStoredCredential } from "pi:core/auth-storage.js";
import { getAgentDir } from "pi:config.js";

// Set by `cli/build.mjs --test <url>` in the test copy only; the shipped program always talks to api.exaone.ai.
declare const __EXAONE_TEST_API_URL__: string | undefined;

const BASE_URL = typeof __EXAONE_TEST_API_URL__ === "string" ? __EXAONE_TEST_API_URL__ : "https://api.exaone.ai/v1";
const UNVERIFIED = "API가 키 확인 기능을 제공하지 않아 키를 확인하지 못했습니다. 입력한 키를 그대로 저장합니다.";

export type KeyCheck = "ok" | "missing" | "cancelled";
export type Verdict = { kind: "ok" } | { kind: "rejected"; status: number } | { kind: "unverified" } | { kind: "unreachable"; detail: string };

const NO_PROMPT = ["-p", "--print", "--mode", "--export", "--list-models", "-v", "--version"];
const NO_KEY_NEEDED = ["--list-models", "-v", "--version", "--export"];

export async function ensureKey(args: string[]): Promise<KeyCheck> {
	const separator = args.indexOf("--");
	const flags = separator === -1 ? args : args.slice(0, separator);
	// pi's own flag would leave the key in the shell history and the process list.
	if (flags.some((arg) => arg === "--api-key" || arg.startsWith("--api-key="))) {
		console.error("--api-key는 지원하지 않습니다. exaone login으로 저장하거나 EXAONE_API_KEY 환경변수를 설정하세요.");
		return "missing";
	}
	const envKey = process.env.EXAONE_API_KEY?.trim();
	const stored = readStoredCredential("exaone");
	if (envKey) {
		if (stored?.type === "api_key" && stored.key && stored.key !== envKey) {
			console.error(
				"저장된 API 키가 있어 환경변수 EXAONE_API_KEY 대신 저장된 키를 사용합니다. 환경변수를 쓰려면 exaone logout으로 저장된 키를 지우세요.",
			);
		}
		return "ok";
	}
	if (stored?.type === "api_key" && stored.key) return "ok";
	if (flags.some((arg) => NO_KEY_NEEDED.includes(arg))) return "ok";
	if (!flags.some((arg) => NO_PROMPT.includes(arg)) && process.stdin.isTTY && process.stdout.isTTY) return promptAndStoreKey();
	console.error("API 키가 없습니다. 터미널에서 exaone을 한 번 실행해 키를 입력하거나, EXAONE_API_KEY 환경변수를 설정하세요.");
	return "missing";
}

async function promptAndStoreKey(): Promise<KeyCheck> {
	const authPath = `${getAgentDir()}/auth.json`;
	process.stdout.write(
		[
			"",
			"exaone - K-EXAONE 2.5로 일하는 터미널 코딩 에이전트",
			"(LG AI Research가 만들지 않은 서드파티 도구입니다)",
			"",
			"처음 실행이라 API 키가 필요합니다.",
			"- 저장 위치 (권한 600, 나만 읽을 수 있음):",
			`  ${authPath}`,
			"- 입력하는 동안 화면에 보이지 않고, api.exaone.ai 인증에만 쓰입니다.",
			"- 바꾸려면 exaone login, 지우려면 exaone logout. EXAONE_API_KEY로도 됩니다.",
			"",
			"주의: 모델이 요청한 셸 명령을 샌드박스 없이 내 권한으로",
			"그대로 실행합니다.",
			"",
		].join("\n"),
	);
	for (;;) {
		const key = (await promptHidden("API 키: "))?.trim();
		if (key === undefined) {
			console.error("취소했습니다. 키는 저장하지 않았습니다.");
			return "cancelled";
		}
		if (!key) continue;
		if (process.env.PI_OFFLINE) {
			await storeKey(key);
			break;
		}
		const verdict = await checkKey(key);
		if (verdict.kind === "rejected" || verdict.kind === "unreachable") {
			console.error(explain(verdict, false));
			continue;
		}
		if (verdict.kind === "unverified") console.error(explain(verdict, false));
		await storeKey(key);
		break;
	}
	console.log(`키를 저장했습니다: ${authPath}`);
	return "ok";
}

/** `exaone login`: a new key, typed hidden in a terminal or read as the first line of piped stdin. */
export async function login(): Promise<number> {
	if (process.stdin.isTTY) {
		if (readStoredCredential("exaone")?.type === "api_key") console.error("저장된 키가 있습니다. 새 키를 입력하면 바뀝니다.");
	} else {
		process.stdin.resume();
		process.stdin.setEncoding("utf8");
	}
	const key = process.stdin.isTTY ? (await promptHidden("API 키: "))?.trim() : (await readStdin()).split("\n").map((l) => l.trim()).find(Boolean);
	if (!key) {
		console.error("키를 입력하지 않았습니다.");
		return 1;
	}
	const verdict: Verdict = process.env.PI_OFFLINE ? { kind: "ok" } : await checkKey(key);
	if (verdict.kind === "rejected" || verdict.kind === "unreachable") {
		console.error(explain(verdict, true));
		return 1;
	}
	if (verdict.kind === "unverified") console.error(explain(verdict, true));
	await storeKey(key);
	console.log(`키를 저장했습니다: ${getAgentDir()}/auth.json`);
	return 0;
}

export async function logout(): Promise<number> {
	if (readStoredCredential("exaone")?.type !== "api_key") {
		console.log("저장된 키가 없습니다.");
		return 0;
	}
	await AuthStorage.create().delete("exaone");
	console.log("저장된 키를 지웠습니다.");
	return 0;
}

async function readStdin(): Promise<string> {
	let text = "";
	for await (const chunk of process.stdin) text += chunk;
	return text;
}

async function storeKey(key: string): Promise<void> {
	await AuthStorage.create().modify("exaone", async () => ({ type: "api_key" as const, key }));
}

/** Asks the API whether the key is accepted: GET /models costs no tokens. Without /models the key stays unverified; nothing chargeable is ever sent for a check. */
export async function checkKey(key: string): Promise<Verdict> {
	try {
		const response = await fetch(`${BASE_URL}/models`, {
			headers: { Authorization: `Bearer ${key}` },
			signal: AbortSignal.timeout(15_000),
		});
		if (response.ok) return { kind: "ok" };
		if (response.status === 401 || response.status === 403) return { kind: "rejected", status: response.status };
		if (response.status === 404 || response.status === 405) return { kind: "unverified" };
		return { kind: "unreachable", detail: `HTTP ${response.status}` };
	} catch (error) {
		const detail = error instanceof Error ? error.message : String(error);
		return { kind: "unreachable", detail: detail.split(key).join("<key>") };
	}
}

/** The Korean sentence for a check that did not pass; `storing` picks the wording of `exaone login`. */
function explain(verdict: Exclude<Verdict, { kind: "ok" }>, storing: boolean): string {
	switch (verdict.kind) {
		case "rejected":
			return `키가 거부되었습니다(HTTP ${verdict.status}). ${storing ? "저장하지 않았습니다." : "키를 다시 확인하고 입력하세요."}`;
		case "unverified":
			return UNVERIFIED;
		case "unreachable":
			return `api.exaone.ai에 연결할 수 없습니다(${verdict.detail}). ${storing ? "저장하지 않았습니다." : "네트워크를 확인하고 다시 입력하세요."}`;
	}
}

/** Reads one line with the terminal in raw mode, so nothing is echoed. Enter accepts, Ctrl-C cancels. */
export function promptHidden(prompt: string): Promise<string | undefined> {
	return new Promise((resolve) => {
		process.stdout.write(prompt);
		process.stdin.setRawMode(true);
		process.stdin.resume();
		let value = "";
		const finish = (result: string | undefined) => {
			process.stdin.off("data", onData);
			process.stdin.setRawMode(false);
			process.stdin.pause();
			process.stdout.write("\n");
			resolve(result);
		};
		const onData = (chunk: Buffer) => {
			// Arrow and function keys arrive as escape sequences; they are not part of the key.
			for (const char of chunk.toString("utf8").replace(/\u001b(?:\[[0-?]*[ -/]*[@-~]|O.)/g, "")) {
				if (char === "\r" || char === "\n") return void finish(value);
				if (char === "\u0003") return void finish(undefined);
				if (char === "\u007f" || char === "\b") value = value.slice(0, -1);
				else if (char >= " ") value += char;
			}
		};
		process.stdin.on("data", onData);
	});
}
