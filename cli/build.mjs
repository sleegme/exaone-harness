// Builds cli/dist/exaone.js: pi 1.11.0's modules plus the harness, with the modules below swapped for ours.
// Run from a clean checkout with `npm ci && npm run build`; `npm run pack` also produces the .tgz.
import { build } from "esbuild";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, copyFileSync, chmodSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { MOCK_URL } from "./test/mock-url.mjs";

const CLI = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(CLI);
const DIST = join(CLI, "dist");
// pi's packages export ESM only, so Node's own import resolution finds them.
const PI = dirname(fileURLToPath(import.meta.resolve("@earendil-works/pi-coding-agent")));
const AI = dirname(fileURLToPath(import.meta.resolve("@earendil-works/pi-ai")));
const PI_VERSION = JSON.parse(readFileSync(join(PI, "..", "package.json"), "utf8")).version;

/**
 * [pi module, replacement, the module's exports]. A replacement is a file under sub/, or "api" for a module
 * synthesized from the export names whose every API fails. The build stops when a module is missing or its
 * exports differ, so a pi upgrade cannot silently keep code exaone means to leave out.
 */
/** @type {readonly (readonly [string, string, readonly string[]])[]} */
const SUBSTITUTIONS = [
	// The built-in provider catalog and every chat API but openai-completions.
	[`${AI}/providers/all.js`, "pi-ai/providers-all.js", ["googleAiUltraProvider", "radiusProvider", "getBuiltinModelDataGeneratedAt", "getBuiltinModel", "getBuiltinImageModel", "getBuiltinClassifierModel", "getBuiltinProviders", "getBuiltinModels", "getBuiltinImageModels", "getBuiltinClassifierModels", "getAllBuiltinModels", "builtinProviders", "builtinModels"]],
	[`${AI}/providers/openrouter.js`, "pi-ai/providers-openrouter.js", ["personalizeOpenRouterCatalog", "openrouterProvider"]],
	[`${AI}/image-models.js`, "pi-ai/image-models.js", ["getImageModel", "getImageProviders", "getImageModels"]],
	[`${AI}/providers/images/register-builtins.js`, "pi-ai/images-register-builtins.js", ["generateChatImagesOpenRouter", "generateImagesOpenRouter", "registerBuiltInImagesApiProviders"]],
	[`${AI}/providers/classifiers/register-builtins.js`, "pi-ai/classifiers-register-builtins.js", ["registerBuiltInClassifierApiProviders"]],
	[`${AI}/api/anthropic-messages.lazy.js`, "api", ["anthropicMessagesApi"]],
	[`${AI}/api/azure-openai-responses.lazy.js`, "api", ["azureOpenAIResponsesApi"]],
	[`${AI}/api/bedrock-converse-stream.lazy.js`, "api", ["setBedrockProviderModule", "setBedrockProviderLoader", "bedrockConverseStreamApi"]],
	[`${AI}/api/google-generative-ai.lazy.js`, "api", ["googleGenerativeAIApi"]],
	[`${AI}/api/google-interactions.lazy.js`, "api", ["googleInteractionsApi"]],
	[`${AI}/api/google-vertex.lazy.js`, "api", ["googleVertexApi"]],
	[`${AI}/api/mistral-conversations.lazy.js`, "api", ["mistralConversationsApi"]],
	[`${AI}/api/openai-codex-responses.lazy.js`, "api", ["openAICodexResponsesApi"]],
	[`${AI}/api/openai-responses.lazy.js`, "api", ["openAIResponsesApi"]],
	[`${AI}/api/pi-messages.lazy.js`, "api", ["piMessagesApi"]],
	[`${AI}/legacy-api-aliases.js`, "api", ["streamAnthropic", "streamSimpleAnthropic", "streamAzureOpenAIResponses", "streamSimpleAzureOpenAIResponses", "streamGoogle", "streamSimpleGoogle", "streamGoogleVertex", "streamSimpleGoogleVertex", "streamMistral", "streamSimpleMistral", "streamOpenAICodexResponses", "streamSimpleOpenAICodexResponses", "streamOpenAICompletions", "streamSimpleOpenAICompletions", "streamOpenAIResponses", "streamSimpleOpenAIResponses"]],
	// Built-in extensions, MCP, extension loading, and the package manager commands.
	[`${PI}/extensions/index.js`, "extensions-index.js", ["builtInExtensions"]],
	[`${PI}/extensions/mcp/cli.lazy.js`, "mcp-cli-lazy.js", ["loadMcpCommand"]],
	[`${PI}/core/extensions/jiti-loader.js`, "jiti-loader.js", ["createJiti"]],
	[`${PI}/core/extensions/jiti-static-loader.js`, "jiti-loader.js", ["createJiti"]],
	[`${PI}/core/extensions/virtual-modules.js`, "virtual-modules.js", ["VIRTUAL_MODULES"]],
	[`${PI}/package-manager-cli.js`, "package-manager-cli.js", ["cleanupManagedInstall", "handleConfigCommand", "handlePackageCommand"]],
	// Commands exaone hides, and the pi.dev version check and catalog refresh.
	[`${PI}/core/slash-commands.js`, "slash-commands.js", ["BUILTIN_SLASH_COMMANDS"]],
	[`${PI}/modes/interactive/session-share.js`, "session-share.js", ["createShareTrailingEntries", "exportSessionForShare", "shareSession"]],
	[`${PI}/modes/interactive/bug-report.js`, "bug-report.js", ["reportBug"]],
	[`${PI}/utils/changelog.js`, "changelog.js", ["normalizeChangelogLinks", "parseChangelog", "compareVersions", "getNewEntries", "getChangelogPath"]],
	[`${PI}/utils/version-check.js`, "version-check.js", ["formatVersionCheckError", "comparePackageVersions", "isNewerPackageVersion", "getLatestPiRelease", "getLatestPiVersion", "checkForNewPiVersion"]],
	[`${PI}/core/remote-catalog-provider.js`, "remote-catalog-provider.js", ["REMOTE_CATALOG_REFRESH_INTERVAL_MS", "REMOTE_CATALOG_MODEL_TYPES", "withRemoteCatalog", "withPersonalizedCatalog"]],
	// Downloads and images: fd/ripgrep are never fetched, and the text-only model gets no image pipeline.
	[`${PI}/utils/tools-manager.js`, "tools-manager.js", ["getToolPath", "getLatestVersion", "ensureTool"]],
	[`${PI}/utils/image-process.js`, "image-process.js", ["processImage"]],
	[`${PI}/utils/image-convert.js`, "image-convert.js", ["convertImageBytesToPng", "convertToPng", "loadPngTranscoder", "ensurePngTranscoder"]],
	[`${PI}/utils/clipboard-image.js`, "clipboard-image.js", ["isWaylandSession", "extensionForImageMimeType", "readClipboardImage"]],
	[`${PI}/modes/interactive/components/mermaid.js`, "mermaid.js", ["createMermaidMarkdownTransformer"]],
];

/** @type {Readonly<Record<string, string>>} */
const BARE = {
	"@earendil-works/pi-ai/providers/all": `${AI}/providers/all.js`,
	"@earendil-works/pi-ai/providers/openrouter": `${AI}/providers/openrouter.js`,
};

// Files pi reads from its package at run time: the /export HTML template and the built-in themes.
const ASSETS = [
	...["template.html", "template.css", "template.js", "vendor/marked.min.js", "vendor/marked-cjk-friendly.min.js", "vendor/highlight.min.js"].map((f) => `core/export-html/${f}`),
	...readdirSync(join(PI, "modes", "interactive", "theme")).filter((f) => f.endsWith(".json")).map((f) => `modes/interactive/theme/${f}`),
];

/** @param {string} module @param {readonly string[]} names */
function apiStub(module, names) {
	// The public specifier, so no build-machine path ends up in the shipped file.
	const id = module.replace(/^.*\/node_modules\//, "").replace("/dist/", "/");
	/** @param {string} what */
	const fail = (what) => `throw new Error("${id} is not available in exaone: ${what}");`;
	return [
		...names.map((name) => {
			if (name.startsWith("set")) return `export const ${name} = () => {};`;
			if (name.endsWith("Api")) return `export const ${name} = () => ({ stream: () => { ${fail("stream")} }, streamSimple: () => { ${fail("streamSimple")} } });`;
			return `export const ${name} = () => { ${fail(name)} };`;
		}),
	].join("\n");
}

/** @param {string} path @param {string} [contents] */
async function exportNames(path, contents) {
	const { metafile } = await build({
		...(contents === undefined ? { entryPoints: [path] } : { stdin: { contents, loader: "js", resolveDir: CLI } }),
		bundle: false,
		format: "esm",
		write: false,
		metafile: true,
		logLevel: "silent",
	});
	const [output] = Object.values(metafile.outputs);
	/** @param {string | {readonly name: string}} entry */
	const exportName = (entry) => typeof entry === "string" ? entry : entry.name;
	return output.exports.map(exportName);
}

/** @typedef {{readonly file: string} | {readonly contents: string}} Replacement */
async function resolveSubstitutions() {
	/** @type {Map<string, Replacement>} */
	const replacements = new Map();
	for (const [module, replacement, expected] of SUBSTITUTIONS) {
		if (!existsSync(module)) throw new Error(`${module} is gone: pi ${PI_VERSION} moved it. Update cli/build.mjs.`);
		const actual = await exportNames(module);
		const changed = [...expected.filter((name) => !actual.includes(name)).map((name) => `-${name}`), ...actual.filter((name) => !expected.includes(name)).map((name) => `+${name}`)];
		if (changed.length > 0) throw new Error(`${module} exports changed (${changed.join(" ")}). Update its replacement in cli/build.mjs.`);
		const contents = replacement === "api" ? apiStub(module, expected) : undefined;
		const file = replacement === "api" ? module : join(CLI, "sub", replacement);
		const provided = await exportNames(file, contents);
		const lacking = expected.filter((name) => !provided.includes(name));
		if (lacking.length > 0) throw new Error(`${replacement} does not export ${lacking.join(", ")}.`);
		replacements.set(module, contents === undefined ? { file } : { contents });
	}
	return replacements;
}

/** @param {ReadonlyMap<string, Replacement>} replacements @returns {import("esbuild").Plugin} */
function substitutionPlugin(replacements) {
	return {
		name: "exaone-substitutions",
		setup(builder) {
			builder.onResolve({ filter: /.*/ }, (args) => {
				const module = /^\.{0,2}\//.test(args.path) ? resolve(args.resolveDir, args.path) : BARE[args.path];
				const replacement = module && replacements.get(module);
				if (!replacement) return undefined;
				return "file" in replacement ? { path: replacement.file } : { path: module, namespace: "exaone-stub" };
			});
			builder.onLoad({ filter: /.*/, namespace: "exaone-stub" }, (args) => {
				const stub = replacements.get(args.path);
				if (!stub || !("contents" in stub)) throw new Error(`Missing API stub: ${args.path}`);
				return { contents: stub.contents, loader: "js" };
			});
		},
	};
}

// `import ... from "pi:<path>"` in cli/ names a module inside pi's dist.
/** @type {import("esbuild").Plugin} */
const piAliasPlugin = {
	name: "exaone-pi-alias",
	setup(builder) {
		builder.onResolve({ filter: /^pi:(.*)$/ }, (args) => ({ path: join(PI, args.path.slice(3)) }));
	},
};

/**
 * The licence text a package ships, plus the notices of code copied into it. pi's npm packages carry no licence file,
 * so theirs is the LICENSE of the pi repository at the same version, kept in licences/.
 * @param {string} name @param {string} dir @param {string} version
 */
function licenceText(name, dir, version) {
	const file = readdirSync(dir).find((f) => /^(licen[cs]e|copying)([.-]|$)/i.test(f));
	const path = file ? join(dir, file) : name.startsWith("@earendil-works/") ? join(CLI, "licences", `pi-${version}.txt`) : undefined;
	if (!path || !existsSync(path)) throw new Error(`${name} ${version} has no licence text. Add it to cli/licences/ and cli/build.mjs.`);
	const thirdParty = join(dir, "THIRD_PARTY_NOTICES");
	const copied = existsSync(thirdParty) ? readdirSync(thirdParty).sort().map((f) => join(thirdParty, f)) : [];
	return [path, ...copied].map((f) => readFileSync(f, "utf8").trim().replace(/^(#{1,6}) /gm, "\\$1 ")).join("\n\n");
}

// Every package that ends up in the bundle and the vendored export scripts, with their licence texts.
/** @param {import("esbuild").Metafile["inputs"]} inputs */
function writeNotices(inputs) {
	// The last node_modules in a path names the package, so one nested inside another gets its own notice.
	const dirs = new Map();
	for (const input of Object.keys(inputs)) {
		const match = /^.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(input.replace(/^exaone-stub:/, ""));
		if (match) dirs.set(match[0], match[1]);
	}
	const packages = new Set(dirs.values());
	const notices = new Map();
	for (const [dir, name] of dirs) {
		const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
		notices.set(`${name} ${pkg.version}`, `${pkg.license ?? "see licence file"}\n\n${licenceText(name, dir, pkg.version)}`);
	}
	const sections = [...notices].sort().map(([title, text]) => `## ${title}\n\n${text}\n`);
	for (const [vendor, name] of [["vendor/highlight.min.js", "highlight.js"], ["vendor/marked.min.js", "marked"], ["vendor/marked-cjk-friendly.min.js", "marked-cjk-friendly"]]) {
		const header = /\/\*[!*][\s\S]*?\*\//.exec(readFileSync(join(DIST, "core", "export-html", vendor), "utf8"))?.[0];
		if (!header || !packages.has(name)) throw new Error(`${vendor} lost its licence header, or ${name} is no longer bundled. Update cli/build.mjs.`);
		sections.push(`## ${vendor}\n\n${header}\n\nLicence text: see ${name} above.\n`);
	}
	writeFileSync(join(CLI, "NOTICES.md"), `# Notices\n\nexaone bundles these packages. ${PI_VERSION} of @earendil-works/pi-coding-agent and its libraries are MIT licensed.\n\n${sections.join("\n")}`);
}

async function main() {
	const testUrl = process.argv[2] === "--test" ? process.argv[3] : undefined;
	const replacements = await resolveSubstitutions();
	rmSync(DIST, { recursive: true, force: true });
	const { metafile } = await build({
		entryPoints: [join(CLI, "entry.ts")],
		outfile: join(DIST, "exaone.js"),
		bundle: true,
		platform: "node",
		target: "node22.19",
		format: "esm",
		banner: { js: '#!/usr/bin/env node\nimport { createRequire as __exaoneCreateRequire } from "node:module";\nconst require = __exaoneCreateRequire(import.meta.url);' },
		legalComments: "none",
		minify: true,
		// Production defines the test-only global away, so no runtime global can point the program elsewhere.
		define: { __EXAONE_TEST_API_URL__: testUrl ? JSON.stringify(testUrl) : "undefined" },
		logLevel: "warning",
		metafile: true,
		plugins: [piAliasPlugin, substitutionPlugin(replacements)],
	});
	chmodSync(join(DIST, "exaone.js"), 0o755);
	const bundle = readFileSync(join(DIST, "exaone.js"), "utf8");
	for (const [needle, why] of [
		[process.env.HOME ?? "", "the build machine's home path"],
		[ROOT, "the checkout path"],
		["__EXAONE_TEST_API_URL__", "the test-only global"],
		...(testUrl ? [] : [[MOCK_URL.replace("http://", "").replace(/\/v1$/, ""), "the mock address"]]),
	]) {
		if (needle && bundle.includes(needle)) throw new Error(`cli/dist/exaone.js contains ${needle} (${why}).`);
	}
	if (!testUrl && !bundle.includes("api.exaone.ai")) throw new Error("cli/dist/exaone.js lost api.exaone.ai.");
	if (testUrl && !bundle.includes(testUrl)) throw new Error("cli/dist/exaone.js lost the test URL.");
	for (const asset of ASSETS) {
		mkdirSync(dirname(join(DIST, asset)), { recursive: true });
		copyFileSync(join(PI, asset), join(DIST, asset));
	}
	for (const file of ["guide.txt", "README.md", "LICENSE"]) copyFileSync(join(ROOT, file), join(CLI, file));
	writeNotices(metafile.inputs);
	writeFileSync(join(DIST, "build-info.json"), `${JSON.stringify({ pi: PI_VERSION, esbuild: (await import("esbuild")).version }, null, "\t")}\n`);
	const modules = Object.keys(metafile.inputs).length;
	console.log(`cli/dist/exaone.js: ${modules} modules, pi ${PI_VERSION}, ${SUBSTITUTIONS.length} modules substituted, ${testUrl ? `test copy talking to ${testUrl}` : "production (api.exaone.ai)"}`);
}

main().catch((error) => {
	console.error(error.message);
	process.exit(1);
});
