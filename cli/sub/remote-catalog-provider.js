export const REMOTE_CATALOG_REFRESH_INTERVAL_MS = 4 * 60 * 60 * 1000;
export const REMOTE_CATALOG_MODEL_TYPES = ["chat", "image", "classifier"];
export function withRemoteCatalog(provider) {
	return provider;
}
export function withPersonalizedCatalog(provider) {
	return provider;
}
