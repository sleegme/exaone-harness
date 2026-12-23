export function isWaylandSession(env = process.env) {
	return Boolean(env.WAYLAND_DISPLAY) || env.XDG_SESSION_TYPE === "wayland";
}
export function extensionForImageMimeType() {
	return null;
}
export async function readClipboardImage() {
	return undefined;
}
