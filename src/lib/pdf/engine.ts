import { PDFDocument, rgb, type PDFFont, type PDFPage } from "@cantoo/pdf-lib";

export const MM_TO_PT = 72 / 25.4;
export const PAGE_SIZES = {
	a4: [595.28, 841.89],
	letter: [612, 792],
} as const;

export type PageSizeKey = keyof typeof PAGE_SIZES;

export interface LoadedPdf {
	file: File;
	bytes: Uint8Array;
	doc: PDFDocument;
	pageCount: number;
}

export interface ZipFile {
	name: string;
	data: Blob | Uint8Array | string;
}

export async function loadPdf(file: File): Promise<LoadedPdf> {
	const bytes = new Uint8Array(await file.arrayBuffer());
	try {
		const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
		return { file, bytes, doc, pageCount: doc.getPageCount() };
	} catch {
		throw new Error(
			`"${file.name}" could not be read. It may be damaged or password protected. Unlock it first, then try again.`,
		);
	}
}

export async function loadPdfBytes(bytes: Uint8Array, name = "document.pdf"): Promise<LoadedPdf> {
	try {
		const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
		return { file: new File([bytes as unknown as BlobPart], name, { type: "application/pdf" }), bytes, doc, pageCount: doc.getPageCount() };
	} catch {
		throw new Error(`"${name}" could not be read. It may be damaged or password protected.`);
	}
}

export async function savePdf(doc: PDFDocument): Promise<Uint8Array> {
	return doc.save({ useObjectStreams: true });
}

export function pdfBlob(bytes: Uint8Array): Blob {
	return new Blob([bytes as unknown as BlobPart], { type: "application/pdf" });
}

export function formatBytes(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
	if (bytes < 1024) return `${bytes} B`;
	const units = ["KB", "MB", "GB"];
	let value = bytes / 1024;
	let index = 0;
	while (value >= 1024 && index < units.length - 1) {
		value /= 1024;
		index += 1;
	}
	return `${value.toFixed(value >= 10 ? 1 : 2)} ${units[index]}`;
}

export function formatNumber(value: number, digits = 1): string {
	return Number(value.toFixed(digits)).toString();
}

export function baseName(filename: string): string {
	const cleaned = filename.replace(/[/\\?%*:|"<>]/g, "-").trim();
	const stem = cleaned.replace(/\.[^.]+$/, "");
	return stem || "document";
}

export function saveBlob(blob: Blob, filename: string): void {
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	document.body.appendChild(link);
	link.click();
	link.remove();
	window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function parseRangeList(input: string, totalPages: number): number[][] {
	const parts = input
		.split(",")
		.map((part) => part.trim())
		.filter(Boolean);

	if (parts.length === 0) {
		throw new Error("Enter at least one page or range, for example 1-3, 5.");
	}
	if (totalPages < 1) {
		throw new Error("This PDF has no pages.");
	}

	const ranges: number[][] = [];

	for (const part of parts) {
		const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
		if (!match) {
			throw new Error(`"${part}" is not a page or range. Use numbers such as 1-3, 5.`);
		}
		const start = Number(match[1]);
		const end = match[2] ? Number(match[2]) : start;
		if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
			throw new Error(`Pages must be between 1 and ${totalPages}.`);
		}
		if (start > end) {
			throw new Error(`Range ${part} starts after it ends.`);
		}
		const pages: number[] = [];
		for (let page = start; page <= end; page += 1) pages.push(page);
		ranges.push(pages);
	}

	return ranges;
}

export function flattenRanges(ranges: number[][]): number[] {
	return ranges.flat();
}

export async function makeZip(files: ZipFile[]): Promise<Blob> {
	const { default: JSZip } = await import("jszip");
	const zip = new JSZip();
	for (const file of files) {
		zip.file(file.name, file.data);
	}
	return zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
}

export function hexToRgb(hex: string) {
	const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
	if (!match) throw new Error("Pick a valid colour.");
	let value = match[1];
	if (value.length === 3) value = value.split("").map((part) => part + part).join("");
	const int = Number.parseInt(value, 16);
	return rgb(((int >> 16) & 255) / 255, ((int >> 8) & 255) / 255, (int & 255) / 255);
}

export function pageRotation(page: PDFPage): number {
	const angle = page.getRotation().angle % 360;
	return angle < 0 ? angle + 360 : angle;
}

export function sanitizeForFont(text: string, font: PDFFont): { text: string; replaced: number } {
	const supported = new Set(font.getCharacterSet());
	let output = "";
	let replaced = 0;
	for (const char of text) {
		const code = char.codePointAt(0) ?? 0;
		if (char === "\n" || char === "\t" || char === "\r") {
			output += char === "\t" ? "    " : char;
		} else if (supported.has(code)) {
			output += char;
		} else {
			output += "?";
			replaced += 1;
		}
	}
	return { text: output, replaced };
}

/**
 * Map a point from the displayed page (origin bottom-left, rotation applied)
 * back into unrotated PDF user space.
 */
export function displayPointToPdf(
	u: number,
	v: number,
	pageWidth: number,
	pageHeight: number,
	rotation: number,
): { x: number; y: number } {
	switch (rotation) {
		case 90:
			return { x: pageWidth - v, y: u };
		case 180:
			return { x: pageWidth - u, y: pageHeight - v };
		case 270:
			return { x: v, y: pageHeight - u };
		default:
			return { x: u, y: v };
	}
}

/** Displayed page size in points after applying page rotation. */
export function displayedSize(pageWidth: number, pageHeight: number, rotation: number): { width: number; height: number } {
	return rotation === 90 || rotation === 270
		? { width: pageHeight, height: pageWidth }
		: { width: pageWidth, height: pageHeight };
}

export function errorMessage(error: unknown, fallback = "Something went wrong while processing the file."): string {
	if (error instanceof Error && error.message) return error.message;
	if (typeof error === "string" && error) return error;
	return fallback;
}
