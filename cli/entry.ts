/**
 * exaone: pi with the EXAONE harness built in. The Korean help, the first-run key and the turned-away pi
 * subcommands live here because pi's main() has no hooks for them; the Korean screen texts are ui.ts's.
 */
import { ensureKey, login, logout } from "./key.ts";
import exaoneHarness from "../pi/extension.ts";
import exaoneUi from "./ui.ts";
import { applyAgentDirArg } from "pi:cli/agent-dir-arg.js";
import { getAgentDir, VERSION } from "pi:config.js";
import { main } from "pi:main.js";

const HIDDEN_COMMANDS = ["install", "remove", "uninstall", "update", "list", "config", "auth", "mcp"];

const HELP = `exaone ${VERSION} - K-EXAONE 2.5로 일하는 터미널 코딩 에이전트 (서드파티 도구)

사용법:
  exaone                     현재 폴더에서 대화 시작
  exaone "할 일"             첫 메시지로 시작
  exaone -p "질문"           답만 출력하고 끝냄 (파이프·스크립트용)
  exaone login               API 키 입력·변경
  exaone logout              저장한 API 키 삭제

자주 쓰는 옵션:
  -c, --continue             이 폴더의 최근 대화 이어서
  -r, --resume               대화를 골라 이어서
  --thinking <level>         사고 수준: low, high, max (기본 high)
  --no-session               대화를 저장하지 않음
  --mode json                JSON 이벤트로 출력 (스크립트용)
  -h, --help                 이 도움말

대화 중 명령: /new /resume /thinking /compact /export /settings /hotkeys /quit

API 키: 처음 실행하면 입력하고 ${getAgentDir()}/auth.json에 저장됩니다. EXAONE_API_KEY 환경변수로도 됩니다.
주의: 셸 명령은 샌드박스 없이 내 권한으로 그대로 실행됩니다.
`;

async function run(): Promise<number> {
	const args = process.argv.slice(2);
	const agentDir = applyAgentDirArg(args);
	if (agentDir.kind === "error") {
		console.error(`오류: ${agentDir.message}`);
		return 1;
	}
	const separator = args.indexOf("--");
	const flags = separator === -1 ? args : args.slice(0, separator);
	const [first] = flags;
	if (first === "login") return login();
	if (first === "logout") return logout();
	if (first !== undefined && HIDDEN_COMMANDS.includes(first)) {
		console.error(`exaone에는 '${first}' 명령이 없습니다. 확장 설치, 다른 회사 로그인, MCP는 지원하지 않습니다.`);
		return 1;
	}
	if (flags.includes("--help") || flags.includes("-h")) {
		process.stdout.write(HELP);
		return 0;
	}
	const key = await ensureKey(flags);
	if (key === "missing" || key === "cancelled") return 1;
	await main(args, {
		extensionFactories: [
			{ name: "exaone-harness", factory: exaoneHarness, hidden: true },
			{ name: "exaone-screen", factory: exaoneUi, hidden: true },
		],
	});
	return typeof process.exitCode === "number" ? process.exitCode : 0;
}

run().then(
	(code) => {
		process.exitCode = code;
	},
	(error) => {
		console.error(error instanceof Error ? error.stack ?? error.message : String(error));
		process.exitCode = 1;
	},
);
