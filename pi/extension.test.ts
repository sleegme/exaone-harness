/** Runs the real pi CLI with this package against a local server that speaks the EXAONE wire format. */

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

type Reply = { content?: string; bash?: string };
type Payload = {
	model: string;
	max_tokens?: number;
	reasoning_effort?: string;
	messages: { role: string; content: unknown }[];
};

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PI = join(ROOT, "node_modules/@earendil-works/pi-coding-agent/dist/cli.js");
const GUIDE = readFileSync(join(ROOT, "guide.txt"), "utf8").trim();
const NUDGE = "Your last reply was empty.";

function sse(reply: Reply, index: number): string {
	const delta = reply.bash
		? { tool_calls: [{ index: 0, id: `c${index}`, type: "function", function: { name: "bash", arguments: JSON.stringify({ command: reply.bash }) } }] }
		: { content: reply.content ?? "" };
	const chunk = (choice: object) => `data: ${JSON.stringify({ id: "r", object: "chat.completion.chunk", choices: [{ index: 0, ...choice }] })}\n\n`;
	return `${chunk({ delta: { role: "assistant", ...delta } })}${chunk({ delta: {}, finish_reason: reply.bash ? "tool_calls" : "stop" })}data: [DONE]\n\n`;
}

/** Sends one prompt; `replies` are the model's turns in order. Returns the requests pi made. */
async function runPi(t: TestContext, replies: Reply[], provider = "exaone") {
	const requests: Payload[] = [];
	const server = createServer(async (request, response) => {
		let body = "";
		for await (const chunk of request) body += chunk;
		requests.push(JSON.parse(body));
		const reply = replies[requests.length - 1];
		if (!reply) return void response.writeHead(400).end("no reply scripted");
		response.writeHead(200, { "content-type": "text/event-stream" }).end(sse(reply, requests.length));
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const home = mkdtempSync(join(tmpdir(), "exaone-pi-"));
	t.after(() => {
		server.closeAllConnections();
		server.close();
		rmSync(home, { recursive: true, force: true });
	});
	const work = join(home, "work");
	const agent = join(home, "agent");
	mkdirSync(work);
	mkdirSync(agent);
	const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
	writeFileSync(join(agent, "models.json"), JSON.stringify({
		providers: {
			other: { baseUrl, apiKey: "test", api: "openai-completions", models: [{ id: "other-model" }] },
		},
	}));
	const redirect = join(home, "redirect.ts");
	writeFileSync(redirect, `export default (pi) => pi.registerProvider("exaone", { baseUrl: ${JSON.stringify(baseUrl)} });`);
	const model = provider === "exaone" ? "k-exaone_v2.5" : "other-model";
	const args = [PI, "-p", "--no-session", "-e", ROOT, "-e", redirect, "--provider", provider, "--model", model, "do the task"];
	const child = promisify(execFile)(process.execPath, args, {
		cwd: work,
		timeout: 60_000,
		env: { PATH: process.env.PATH, HOME: home, PI_CODING_AGENT_DIR: agent, PI_OFFLINE: "1", EXAONE_API_KEY: "test" },
	});
	child.child.stdin?.end();
	const { stdout } = await child;
	return { requests, stdout: stdout.trim(), home };
}

const text = (content: unknown): string => (typeof content === "string" ? content : JSON.stringify(content));
const system = (request: Payload) => request.messages.filter((m) => m.role === "system").map((m) => text(m.content)).join("\n");
const toolResults = (request: Payload) => request.messages.filter((m) => m.role === "tool").map((m) => text(m.content));

test("sends the guide and an effort the API accepts", async (t) => {
	const { requests, stdout } = await runPi(t, [{ content: "done" }]);
	assert.equal(stdout, "done");
	assert.ok(system(requests[0]).includes(GUIDE));
	// pi's own default is "medium", which the API rejects.
	assert.equal(requests[0].reasoning_effort, "high");
	assert.ok(requests[0].max_tokens);
});

test("an identical command is answered from its previous result once, then runs", async (t) => {
	const count = { bash: "echo ran >> ../count; echo output" };
	const { requests, home } = await runPi(t, [count, count, count, { content: "done" }]);
	const [first, second, third] = toolResults(requests[3]);
	assert.equal(first.trim(), "output");
	assert.match(second, /^UNCHANGED: .*Previous result:\noutput/s);
	assert.equal(third.trim(), "output");
	assert.equal(readFileSync(join(home, "count"), "utf8"), "ran\nran\n");
});

test("a changed project file makes the same command run again", async (t) => {
	const check = { bash: "cat a.txt || true" };
	const { requests } = await runPi(t, [check, { bash: "echo new > a.txt" }, check, { content: "done" }]);
	assert.equal(toolResults(requests[3])[2].trim(), "new");
});

test("empty replies are nudged three times in a row, then the run ends", async (t) => {
	const { requests } = await runPi(t, [{}, {}, {}, {}, { content: "never requested" }]);
	assert.equal(requests.length, 4);
	assert.equal(requests[3].messages.filter((m) => text(m.content).includes(NUDGE)).length, 3);
});

test("a nudged run can still finish", async (t) => {
	const { stdout } = await runPi(t, [{}, { content: "recovered" }]);
	assert.equal(stdout, "recovered");
});

test("other models are left alone", async (t) => {
	const count = { bash: "echo ran >> ../count" };
	const { requests, home } = await runPi(t, [count, count, {}, { content: "never requested" }], "other");
	assert.equal(requests.length, 3);
	assert.ok(!system(requests[0]).includes(GUIDE));
	assert.equal(readFileSync(join(home, "count"), "utf8"), "ran\nran\n");
});
