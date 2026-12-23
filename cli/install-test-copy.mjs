// Builds the test copy (fixed mock URL) and the production copy, packs and installs each into a fresh prefix with an
// empty HOME under a new run directory, then runs the CLI tests once against both installed copies.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MOCK_URL } from "./test/mock-url.mjs";

const CLI = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(CLI);
const VERSION = JSON.parse(readFileSync(join(CLI, "package.json"), "utf8")).version;
const EVIDENCE = process.env.EXAONE_EVIDENCE ?? join(ROOT, "..", "exaone-cli-evidence");
const RUN = join(EVIDENCE, "runs", `${new Date().toISOString().replace(/[:.]/g, "-")}-${process.pid}`);

/** @param {string} command @param {readonly string[]} args @param {import("node:child_process").ExecFileSyncOptions} [options] */
function run(command, args, options = {}) {
	execFileSync(command, args, { stdio: "inherit", ...options });
}

/** Builds, checks and installs the exact tarball into a fresh prefix and HOME.
 * @param {string} name
 * @param {readonly string[]} buildArgs
 * @param {string} destination
 * @param {string | undefined} testUrl
 */
function installCopy(name, buildArgs, destination, testUrl) {
	run(process.execPath, [join(CLI, "build.mjs"), ...buildArgs], { cwd: ROOT });
	mkdirSync(destination);
	run("npm", ["pack", "./cli", "--pack-destination", destination], { cwd: ROOT });
	const tgz = join(destination, `exaone-${VERSION}.tgz`);
	if (!existsSync(tgz)) throw new Error(`npm pack did not produce ${tgz}`);
	const bundle = execFileSync("tar", ["-xOzf", tgz, "package/dist/exaone.js"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
	for (const needle of [process.env.HOME, "/home/", "__EXAONE_TEST_API_URL__", ...(testUrl ? [] : ["127.0.0.1:43117"])]) {
		if (needle && bundle.includes(needle)) throw new Error(`${tgz} contains ${needle}`);
	}
	if (!bundle.includes(testUrl ?? "api.exaone.ai")) throw new Error(`${tgz} lost its API address`);
	const prefix = join(RUN, `install-${name}`);
	const home = join(RUN, `home-${name}`);
	mkdirSync(home);
	run("npm", ["install", "-g", "--prefix", prefix, tgz], {
		cwd: destination,
		env: { PATH: process.env.PATH, HOME: home, npm_config_cache: join(home, ".npm"), npm_config_update_notifier: "false" },
	});
	return { bin: join(prefix, "bin", "exaone"), tgz, package: join(prefix, "lib", "node_modules", "exaone") };
}

mkdirSync(RUN, { recursive: true });
const test = installCopy("test", ["--test", MOCK_URL], join(RUN, "test-copy"), MOCK_URL);
const production = installCopy("production", [], join(RUN, "production"), undefined);
writeFileSync(
	join(RUN, "sizes.txt"),
	`${statSync(production.tgz).size} bytes tgz\n${execFileSync("du", ["-sb", production.package]).toString().split("\t")[0]} bytes installed\n`,
);
console.log(`test copy ${test.bin}\nproduction ${production.bin}`);

const tests = spawnSync(process.execPath, ["--test", join(CLI, "cli.test.ts")], {
	cwd: ROOT,
	encoding: "utf8",
	env: { ...process.env, EXAONE_BIN: test.bin, EXAONE_PROD_BIN: production.bin },
});
writeFileSync(join(RUN, "test-cli.log"), tests.stdout + tests.stderr);
process.stdout.write(tests.stdout);
process.stderr.write(tests.stderr);
console.log(`run directory ${RUN}`);
process.exit(tests.status ?? 1);
