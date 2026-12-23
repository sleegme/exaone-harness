/**
 * What the terminal shows in Korean: the start-up header and the API failures a user can act on. The stop rules in
 * pi/extension.ts are bundled exactly as published; this extension only adds to the display.
 */
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

// Set by `cli/build.mjs --test <url>` in the test copy only; the shipped program always talks to api.exaone.ai.
declare const __EXAONE_TEST_API_URL__: string | undefined;

function isExaone(ctx: ExtensionContext): boolean {
	return ctx.model?.provider === "exaone";
}

function headerLines(ctx: ExtensionContext): string[] {
	return [
		`exaone · ${ctx.model?.name ?? "K-EXAONE 2.5"} · 사고 수준: ${ctx.thinkingLevel ?? "high"}`,
		"셸 명령은 샌드박스 없이 내 권한으로 그대로 실행됩니다.",
		"/new 새 대화 · /thinking 사고 수준 · /hotkeys 단축키 · /quit 종료",
	];
}

/** The API's own error text stays out of the terminal: it can echo request details. Connection errors are left as pi writes them: pi decides whether to retry from this text. */
function koreanError(errorMessage: string): string | undefined {
	const status = /\b(40[13]|429)\b/.exec(errorMessage)?.[1];
	if (status === "401" || status === "403" || /invalid[ _-]?api[ _-]?key|unauthori[sz]ed|authentication/i.test(errorMessage)) {
		return `API 키가 거부되었습니다 (HTTP ${status ?? 401}). 키를 확인한 뒤 다시 시도하세요.`;
	}
	if (status === "429" || /rate.?limit|too many requests/i.test(errorMessage)) {
		return "요청이 너무 많아 거부되었습니다 (HTTP 429). 잠시 후 다시 시도하세요.";
	}
	return undefined;
}

export default function exaoneUi(pi: ExtensionAPI) {
	if (typeof __EXAONE_TEST_API_URL__ === "string") pi.registerProvider("exaone", { baseUrl: __EXAONE_TEST_API_URL__ });
	const setHeader = (ctx: ExtensionContext) =>
		ctx.ui.setHeader((_tui, theme) => {
			const [first, ...rest] = headerLines(ctx);
			return { render: () => [theme.fg("accent", first), ...rest], invalidate() {} };
		});
	// Outside the terminal UI setHeader does nothing, so this is safe in every mode.
	pi.on("session_start", (_event, ctx) => {
		if (isExaone(ctx)) setHeader(ctx);
	});
	pi.on("thinking_level_select", (_event, ctx) => {
		if (isExaone(ctx)) setHeader(ctx);
	});
	pi.on("message_end", (event, ctx) => {
		const message = event.message;
		if (message.role !== "assistant" || message.stopReason !== "error" || !isExaone(ctx)) return;
		const korean = koreanError(message.errorMessage ?? "");
		if (korean !== undefined) return { message: { ...message, errorMessage: korean } };
	});
}
