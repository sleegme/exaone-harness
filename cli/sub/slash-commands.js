import { APP_NAME } from "pi:config.js";

export const BUILTIN_SLASH_COMMANDS = [
	{ name: "new", description: "새 대화 시작" },
	{ name: "resume", description: "다른 대화 이어서 하기" },
	{ name: "thinking", description: "사고 수준 설정", argumentHint: "<level>" },
	{ name: "compact", description: "대화 맥락 수동 압축" },
	{ name: "session", description: "대화 정보와 통계 보기" },
	{ name: "name", description: "대화 이름 설정" },
	{ name: "fork", description: "이전 메시지에서 갈래 만들기" },
	{ name: "clone", description: "현재 대화 복제" },
	{ name: "tree", description: "대화 트리 탐색 (갈래 전환)" },
	{ name: "export", description: "대화 내보내기 (HTML, 또는 경로: .html/.jsonl)" },
	{ name: "import", description: "JSONL 대화 가져오기" },
	{ name: "copy", description: "마지막 답변을 클립보드에 복사" },
	{ name: "settings", description: "설정 메뉴" },
	{ name: "hotkeys", description: "단축키 목록" },
	{ name: "trust", description: "이 프로젝트의 로컬 설정을 신뢰할지 저장" },
	{ name: "reload", description: "설정·테마·컨텍스트 파일 다시 불러오기" },
	{ name: "quit", description: `${APP_NAME} 종료` },
];
