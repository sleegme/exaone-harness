export function createShareTrailingEntries() {
	return [];
}
export function exportSessionForShare() {
	throw new Error("exaone에서는 대화 공유를 지원하지 않습니다.");
}
export async function shareSession(context) {
	context.showError("exaone에서는 /share를 지원하지 않습니다.");
}
