// the entry turns those subcommands away before main() runs.
export function cleanupManagedInstall() {}
export async function handleConfigCommand() {
	return false;
}
export async function handlePackageCommand() {
	return false;
}
