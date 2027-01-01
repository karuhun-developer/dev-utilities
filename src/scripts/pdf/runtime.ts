import Alpine from "alpinejs";

export interface ResultFile {
	name: string;
	size: number;
	url: string;
	type: string;
}

export function registerTool<T extends object>(name: string, factory: () => T): void {
	Alpine.data(name, factory as never);
}

export function makeResult(name: string, blob: Blob): ResultFile {
	return {
		name,
		size: blob.size,
		url: URL.createObjectURL(blob),
		type: blob.type,
	};
}

export function releaseResult(file: ResultFile | null): void {
	if (file?.url) URL.revokeObjectURL(file.url);
}

export function releaseResults(files: ResultFile[]): void {
	for (const file of files) releaseResult(file);
}

export function isPdfFile(file: File): boolean {
	return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

export function isImageFile(file: File): boolean {
	return file.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name);
}

export function humanList(files: FileList | File[]): File[] {
	return Array.from(files);
}

export function clampNumber(value: number, min: number, max: number, fallback: number): number {
	if (!Number.isFinite(value)) return fallback;
	return Math.min(max, Math.max(min, value));
}
