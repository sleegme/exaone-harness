export function formatVersionCheckError(error) {
	return error instanceof Error && error.message ? error.message : String(error);
}
export function comparePackageVersions(leftVersion, rightVersion) {
	const parts = (version) => version.trim().split(/[.-]/).map(Number);
	const left = parts(leftVersion);
	const right = parts(rightVersion);
	if ([...left, ...right].some(Number.isNaN)) return undefined;
	for (let i = 0; i < 3; i++) if (left[i] !== right[i]) return left[i] < right[i] ? -1 : 1;
	return 0;
}
export function isNewerPackageVersion(candidateVersion, currentVersion) {
	const comparison = comparePackageVersions(candidateVersion, currentVersion);
	return comparison !== undefined ? comparison > 0 : candidateVersion.trim() !== currentVersion.trim();
}
export async function getLatestPiRelease() {
	return undefined;
}
export async function getLatestPiVersion() {
	return undefined;
}
export async function checkForNewPiVersion() {
	return undefined;
}
