import { createModels } from "@earendil-works/pi-ai";

export function googleAiUltraProvider() {
	return { id: "google-ai-ultra", name: "Google AI Ultra", auth: {}, getModels: () => [], getAllModels: () => [] };
}
export function radiusProvider() {
	throw new Error("radius is not available in exaone");
}
export function getBuiltinModelDataGeneratedAt() {
	return undefined;
}
export function getBuiltinModel() {
	return undefined;
}
export function getBuiltinImageModel() {
	return undefined;
}
export function getBuiltinClassifierModel() {
	return undefined;
}
export function getBuiltinProviders() {
	return [];
}
export function getBuiltinModels() {
	return [];
}
export function getBuiltinImageModels() {
	return [];
}
export function getBuiltinClassifierModels() {
	return [];
}
export function getAllBuiltinModels() {
	return [];
}
export function builtinProviders() {
	return [];
}
export function builtinModels(options) {
	return createModels(options);
}
