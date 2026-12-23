import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { MOCK_URL } from "./test/mock-url.mjs";

type Reply = { content?: string; bash?: string; status?: number; headers?: Record<string, string> };
type Payload = { model: string; reasoning_effort?: string; messages: { role: string; content: unknown }[] };
type Env = Record<string, string | undefined>;
type Run = { code: number; stdout: string; stderr: string };

// The installed copies: EXAONE_BIN is the test copy that talks to MOCK_URL, EXAONE_PROD_BIN the shipped program.
const REAL_BIN = realpathSync(process.env.EXAONE_BIN ?? fileURLToPath(new URL("./dist/exaone.js", import.meta.url)));
const PROD_BIN = realpathSync(process.env.EXAONE_PROD_BIN ?? REAL_BIN);
const GUIDE = readFileSync(join(dirname(REAL_BIN), "..", "guide.txt"), "utf8").trim();
const GUARD = fileURLToPath(new URL("./test/connect-guard.cjs", import.meta.url));
const GOOD_KEY = "good-key";
const MOCK_PORT = Number(/:(\d+)\//.exec(MOCK_URL)?.[1]);

function sse(reply: Reply, index: number): string {
	const delta = reply.bash
		? { tool_calls: [{ index: 0, id: `c${index}`, type: "function", function: { name: "bash", arguments: JSON.stringify({ command: reply.bash }) } }] }
		: { content: reply.content ?? "" };
	const chunk = (choice: object) => `data: ${JSON.stringify({ id: "r", object: "chat.completion.chunk", choices: [{ index: 0, ...choice }] })}\n\n`;
	return `${chunk({ delta: { role: "assistant", ...delta } })}${chunk({ delta: {}, finish_reason: reply.bash ? "tool_calls" : "stop" })}data: [DONE]\n\n`;
}

/** A temp HOME with no key, and a server on MOCK_URL whose `replies` are the model's turns in order. */
async function setup(t: TestContext, replies: Reply[] = [], options: { modelsStatus?: number } = {}) {
	const requests: Payload[] = [];
	const auths: string[] = [];
	const hits: { method: string; url: string }[] = [];
	const server = createServer(async (request, response) => {
		let body = "";
		for await (const chunk of request) body += chunk;
		hits.push({ method: request.method ?? "", url: request.url ?? "" });
		if (request.url === "/v1/models") {
			const status = options.modelsStatus ?? (request.headers.authorization === `Bearer ${GOOD_KEY}` ? 200 : 401);
			response.writeHead(status).end("{}");
			return;
		}
		auths.push(request.headers.authorization ?? "");
		requests.push(JSON.parse(body));
		const reply = replies[requests.length - 1];
		if (!reply) return void response.writeHead(400).end("no reply scripted");
		if (reply.status !== undefined) {
			const message = reply.status === 429 ? "rate limit exceeded" : reply.status === 401 ? "Incorrect API key provided" : "scripted failure";
			response.writeHead(reply.status, reply.headers).end(JSON.stringify({ error: { message, type: "scripted_error" } }));
			return;
		}
		response.writeHead(200, { "content-type": "text/event-stream" }).end(sse(reply, requests.length));
	});
	await new Promise<void>((resolve, reject) => {
		server.once("error", reject);
		server.listen(MOCK_PORT, "127.0.0.1", resolve);
	});
	const home = mkdtempSync(join(tmpdir(), "exaone-home-"));
	const work = join(home, "work");
	mkdirSync(work);
	t.after(() => {
		server.closeAllConnections();
		server.close();
		rmSync(home, { recursive: true, force: true });
	});
	const env: Env = { PATH: process.env.PATH, HOME: home, TERM: "xterm-256color" };
	return { requests, auths, hits, home, work, env };
}

/** Runs an installed copy; a closed pipe on stdin means "no terminal". */
function exe(bin: string, args: string[], env: Env, cwd: string, input?: string): Promise<Run> {
	return new Promise((resolve) => {
		const child = execFile(process.execPath, [bin, ...args], { cwd, env, timeout: 90_000, maxBuffer: 16 * 1024 * 1024 }, (error, stdout, stderr) =>
			resolve({ code: error ? ((error as { code?: number | string }).code as number) : 0, stdout, stderr }),
		);
		child.stdin?.end(input);
	});
}
const run = (args: string[], env: Env, cwd: string, input?: string) => exe(REAL_BIN, args, env, cwd, input);
const runProduction = (args: string[], env: Env, cwd: string, input?: string) => exe(PROD_BIN, args, env, cwd, input);

/** Drives the test copy inside a pseudo-terminal (util-linux `script`); `until` waits for text after the last match. */
function pty(env: Env, cwd: string) {
	const child = spawn("script", ["-qec", `stty cols 80 rows 24; exec '${process.execPath}' '${REAL_BIN}'`, "/dev/null"], { cwd, env, stdio: ["pipe", "pipe", "ignore"] });
	let screen = "";
	let cursor = 0;
	let waiter: { text: string; resolve: () => void } | undefined;
	const check = () => {
		if (!waiter) return;
		const index = screen.indexOf(waiter.text, cursor);
		if (index === -1) return;
		cursor = index + waiter.text.length;
		const done = waiter;
		waiter = undefined;
		done.resolve();
	};
	child.stdout.on("data", (chunk: Buffer) => {
		screen += chunk.toString("utf8");
		check();
	});
	return {
		child,
		screen: () => screen,
		write: (input: string) => void child.stdin.write(input),
		until: (text: string) =>
			new Promise<void>((resolve, reject) => {
				const timer = setTimeout(() => reject(new Error(`never saw ${text}; screen:\n${screen}`)), 60_000);
				waiter = { text, resolve: () => void (clearTimeout(timer), resolve()) };
				check();
			}),
	};
}

const authPath = (home: string) => join(home, ".exaone", "agent", "auth.json");
const text = (content: unknown): string => (typeof content === "string" ? content : JSON.stringify(content));
const system = (request: Payload) => request.messages.filter((m) => m.role === "system").map((m) => text(m.content)).join("\n");
const toolResults = (request: Payload) => request.messages.filter((m) => m.role === "tool").map((m) => text(m.content));
const withKey = (env: Env, key = "test"): Env => ({ ...env, EXAONE_API_KEY: key });
const guarded = (env: Env, log: string): Env => ({ ...env, EXAONE_CONNECT_LOG: log, NODE_OPTIONS: `--require ${GUARD}` });

test("the harness is built in: guide, an accepted effort, and no rerun of an unchanged command", async (t) => {
	const count = "echo ran >> ../count; echo output";
	const { requests, home, work, env } = await setup(t, [{ bash: count }, { bash: count }, { content: "done" }]);
	const result = await run(["-p", "--no-session", "do the task"], withKey(env), work);
	assert.equal(result.code, 0, result.stderr);
	assert.equal(result.stdout.trim(), "done");
	assert.ok(system(requests[0]).includes(GUIDE));
	assert.equal(requests[0].reasoning_effort, "high");
	assert.match(toolResults(requests[2])[1], /^UNCHANGED: .*Previous result:\noutput/s);
	assert.equal(readFileSync(join(home, "count"), "utf8"), "ran\n");
});

test("only the exaone provider exists", async (t) => {
	const { work, env } = await setup(t);
	const result = await run(["--list-models"], withKey(env), work);
	assert.equal(result.code, 0, result.stderr);
	assert.match(result.stdout, /exaone\s+k-exaone_v2\.5/);
	assert.doesNotMatch(result.stdout, /anthropic|openai|google|bedrock|groq|mistral|xai|huggingface|radius/i);
});

test("thinking is high by default and only low, high and max reach the API", async (t) => {
	const { requests, work, env } = await setup(t, [{ content: "a" }, { content: "b" }, { content: "c" }, { content: "d" }]);
	for (const flag of [[], ["--thinking", "max"], ["--thinking", "medium"], ["--thinking", "off"]]) {
		const result = await run(["-p", "--no-session", ...flag, "x"], withKey(env), work);
		assert.equal(result.code, 0, result.stderr);
	}
	assert.deepEqual(requests.map((r) => r.reasoning_effort), ["high", "max", "high", "low"]);
});

test("a 429 is retried until the API accepts the request", async (t) => {
	const { requests, work, env } = await setup(t, [{ status: 429, headers: { "retry-after": "1" } }, { content: "done" }]);
	const result = await run(["-p", "--no-session", "do the task"], withKey(env), work);
	assert.equal(result.code, 0, result.stderr);
	assert.equal(result.stdout.trim(), "done");
	assert.equal(requests.length, 2);
});

test("a rejected key gets a Korean explanation without echoing the API's text", async (t) => {
	const { work, env } = await setup(t, [{ status: 401 }]);
	const result = await run(["-p", "--no-session", "do the task"], withKey(env, "wrong"), work);
	assert.equal(result.code, 1);
	assert.match(result.stderr, /^API 키가 거부되었습니다 \(HTTP 401\)\. 키를 확인한 뒤 다시 시도하세요\./m);
	assert.ok(!result.stderr.includes("Incorrect API key"));
});

test("without a terminal and without a key it explains in Korean and exits 1 without a request", async (t) => {
	const { hits, work, env } = await setup(t);
	const result = await run(["-p", "do the task"], env, work);
	assert.equal(result.code, 1);
	assert.match(result.stderr, /API 키가 없습니다/);
	assert.equal(hits.length, 0);
});

test("--api-key is turned away without a request and without echoing the key", async (t) => {
	const { hits, home, work, env } = await setup(t);
	for (const flag of [["--api-key", "flag-key"], ["--api-key=flag-key"]]) {
		const result = await run(["-p", "--no-session", ...flag, "x"], withKey(env), work);
		assert.equal(result.code, 1);
		assert.match(result.stderr, /--api-key는 지원하지 않습니다/);
		assert.ok(!result.stderr.includes("flag-key"));
	}
	assert.ok(!existsSync(authPath(home)));
	assert.equal(hits.length, 0);
});

test("exaone login rejects a wrong key and stores nothing", async (t) => {
	const { home, work, env } = await setup(t);
	const result = await run(["login"], env, work, "wrong-key\n");
	assert.equal(result.code, 1);
	assert.match(result.stderr, /키가 거부되었습니다\(HTTP 401\)\. 저장하지 않았습니다/);
	assert.ok(!existsSync(authPath(home)));
});

test("exaone login reports the API's own status for a forbidden key", async (t) => {
	const { home, work, env } = await setup(t, [], { modelsStatus: 403 });
	const result = await run(["login"], env, work, "forbidden-key\n");
	assert.equal(result.code, 1);
	assert.match(result.stderr, /키가 거부되었습니다\(HTTP 403\)\. 저장하지 않았습니다/);
	assert.ok(!result.stderr.includes("forbidden-key"));
	assert.ok(!existsSync(authPath(home)));
});

test("exaone login never sends a completion: without /models the key is stored as unverified", async (t) => {
	const { hits, home, work, env } = await setup(t, [], { modelsStatus: 404 });
	const result = await run(["login"], env, work, "any-key\n");
	assert.equal(result.code, 0, result.stderr);
	assert.match(result.stderr, /키를 확인하지 못했습니다/);
	assert.deepEqual(hits.map((hit) => `${hit.method} ${hit.url}`), ["GET /v1/models"]);
	assert.equal(JSON.parse(readFileSync(authPath(home), "utf8")).exaone.key, "any-key");
});

test("a stored key is used without the environment and wins over EXAONE_API_KEY; logout removes it", async (t) => {
	const { auths, home, work, env } = await setup(t, [{ content: "a" }, { content: "b" }, { content: "c" }]);
	const login = await run(["login"], env, work, `${GOOD_KEY}\n`);
	assert.equal(login.code, 0, login.stderr);
	assert.deepEqual(JSON.parse(readFileSync(authPath(home), "utf8")), { exaone: { type: "api_key", key: GOOD_KEY } });
	await run(["-p", "--no-session", "x"], env, work);
	const withEnv = await run(["-p", "--no-session", "x"], withKey(env, "env-key"), work);
	assert.match(withEnv.stderr, /저장된 API 키가 있어 환경변수 EXAONE_API_KEY 대신/);
	const logout = await run(["logout"], env, work);
	assert.equal(logout.code, 0, logout.stderr);
	assert.match(logout.stdout, /저장된 키를 지웠습니다/);
	await run(["-p", "--no-session", "x"], withKey(env, "env-key"), work);
	assert.deepEqual(auths, [`Bearer ${GOOD_KEY}`, `Bearer ${GOOD_KEY}`, "Bearer env-key"]);
	const noKey = await run(["-p", "x"], env, work);
	assert.equal(noKey.code, 1);
});

test("hidden commands are turned away in Korean without touching the network", async (t) => {
	const { hits, work, env } = await setup(t);
	for (const args of [["install", "x"], ["update"], ["mcp", "list"], ["auth", "login"], ["config"], ["list"], ["remove", "x"]]) {
		const result = await run(args, withKey(env), work);
		assert.equal(result.code, 1, args.join(" "));
		assert.match(result.stderr, /exaone에는 '[a-z]+' 명령이 없습니다/);
	}
	const help = await run(["--help"], env, work);
	assert.equal(help.code, 0);
	assert.match(help.stdout, /사용법:/);
	assert.match(help.stdout, /exaone login/);
	assert.doesNotMatch(help.stdout, /install|--provider|--model/);
	assert.equal(hits.length, 0);
});

test("the test copy connects to nothing but its mock URL", async (t) => {
	const { home, work, env } = await setup(t, [{ content: "done" }]);
	const log = join(home, "connects.log");
	await run(["-p", "--no-session", "do the task"], guarded(withKey(env), log), work);
	await run(["--help"], guarded(env, log), work);
	const targets = readFileSync(log, "utf8").trim().split("\n").filter((target) => !target.startsWith("?:"));
	assert.deepEqual(targets, [`127.0.0.1:${MOCK_PORT}`]);
});

test("the shipped bundle carries no build-machine path, no test global and no mock address", () => {
	const production = readFileSync(PROD_BIN, "utf8");
	assert.ok(production.includes("api.exaone.ai"));
	for (const needle of [process.env.HOME ?? "", "/home/", "__EXAONE_TEST_API_URL__", "127.0.0.1:43117"]) {
		if (needle) assert.ok(!production.includes(needle), `production bundle contains ${needle}`);
	}
	const testCopy = readFileSync(REAL_BIN, "utf8");
	assert.ok(testCopy.includes("127.0.0.1:43117"));
	assert.ok(!testCopy.includes("__EXAONE_TEST_API_URL__"));
	assert.ok(!testCopy.includes("/home/"));
});

test("the shipped copy ignores EXAONE_BASE_URL and would reach api.exaone.ai, sending nothing offline", async (t) => {
	const { hits, home, work, env } = await setup(t);
	const overridden = { ...withKey(env), EXAONE_BASE_URL: MOCK_URL };
	const log = join(home, "connects.log");
	const blocked = await runProduction(["-p", "--no-session", "do the task"], { ...guarded(overridden, log), EXAONE_CONNECT_BLOCK: "1" }, work);
	assert.equal(blocked.code, 1);
	assert.match(blocked.stderr, /Connection error/);
	const targets = readFileSync(log, "utf8").trim().split("\n").filter((target) => !target.startsWith("?:"));
	assert.deepEqual([...new Set(targets)], ["api.exaone.ai:443"]);
	const noKey = await runProduction(["-p", "do the task"], { ...env, EXAONE_BASE_URL: MOCK_URL }, work);
	assert.equal(noKey.code, 1);
	assert.match(noKey.stderr, /API 키가 없습니다/);
	assert.equal(hits.length, 0);
});

test("first run asks for the key in Korean, hides the input, checks it and stores it with mode 0600", async (t) => {
	const { home, work, env } = await setup(t, []);
	const term = pty(env, work);
	t.after(() => term.child.kill());
	const exited = once(term.child, "close");
	await term.until(authPath(home));
	await term.until("샌드박스 없이");
	await term.until("API 키:");
	term.write("wrong-key\r");
	await term.until("키가 거부되었습니다(HTTP 401)");
	await term.until("API 키:");
	term.write(`\u001b[A\u001bOB${GOOD_KEY}\u001b[1;5D\r`);
	await term.until("키를 저장했습니다");
	await term.until("exaone · K-EXAONE 2.5 · 사고 수준: high");
	term.write("/quit\r");
	await Promise.race([exited, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("/quit did not exit")), 30_000))]);
	const screen = term.screen();
	assert.ok(!screen.includes("wrong-key") && !screen.includes(GOOD_KEY), "the key was echoed");
	assert.equal(statSync(authPath(home)).mode & 0o777, 0o600);
	assert.equal(statSync(dirname(authPath(home))).mode & 0o777, 0o700);
	assert.equal(JSON.parse(readFileSync(authPath(home), "utf8")).exaone.key, GOOD_KEY);
});
