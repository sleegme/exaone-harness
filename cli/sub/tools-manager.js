import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { platform } from "node:os";
import { join } from "node:path";
import { getBinDir } from "pi:config.js";

const TOOLS = {
	fd: { binary: "fd", system: ["fd", "fdfind"], label: "fd" },
	rg: { binary: "rg", system: ["rg"], label: "ripgrep (rg)" },
};

export function getToolPath(tool) {
	const config = TOOLS[tool];
	if (!config) return null;
	const local = join(getBinDir(), config.binary + (platform() === "win32" ? ".exe" : ""));
	if (existsSync(local)) return local;
	for (const name of config.system) {
		if (!spawnSync(name, ["--version"], { stdio: "pipe" }).error) return name;
	}
	return null;
}

export async function getLatestVersion() {
	throw new Error("exaone does not download tools");
}

export async function ensureTool(tool, onStatus) {
	const existing = getToolPath(tool);
	if (existing) return existing;
	onStatus?.({
		type: "warning",
		message: `${TOOLS[tool].label}을(를) 찾지 못했습니다. exaone은 내려받지 않으므로 모델은 bash의 grep/find로 대신합니다.`,
	});
	return undefined;
}
