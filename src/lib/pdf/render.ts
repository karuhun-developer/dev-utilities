import * as pdfjsLib from "pdfjs-dist";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export async function openPdfForRender(bytes: Uint8Array): Promise<PDFDocumentProxy> {
	return pdfjsLib.getDocument({ data: new Uint8Array(bytes) }).promise;
}

export interface RenderedPage {
	canvas: HTMLCanvasElement;
	width: number;
	height: number;
}

export async function renderPage(pdf: PDFDocumentProxy, pageNumber: number, scale: number): Promise<RenderedPage> {
	const page: PDFPageProxy = await pdf.getPage(pageNumber);
	const viewport = page.getViewport({ scale });
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, Math.floor(viewport.width));
	canvas.height = Math.max(1, Math.floor(viewport.height));
	const context = canvas.getContext("2d");
	if (!context) throw new Error("Your browser could not create a canvas for rendering this page.");
	context.fillStyle = "#ffffff";
	context.fillRect(0, 0, canvas.width, canvas.height);
	await page.render({ canvas, viewport }).promise;
	page.cleanup();
	return { canvas, width: canvas.width, height: canvas.height };
}

export async function renderPageToBlob(
	pdf: PDFDocumentProxy,
	pageNumber: number,
	scale: number,
	mime: string,
	quality = 0.9,
): Promise<Blob> {
	const rendered = await renderPage(pdf, pageNumber, scale);
	const blob = await new Promise<Blob | null>((resolve) => {
		rendered.canvas.toBlob(resolve, mime, mime === "image/png" ? undefined : quality);
	});
	rendered.canvas.width = 0;
	rendered.canvas.height = 0;
	if (!blob) throw new Error(`Page ${pageNumber} could not be exported as ${mime}.`);
	return blob;
}

export async function renderThumbnail(
	pdf: PDFDocumentProxy,
	pageNumber: number,
	targetWidth = 180,
): Promise<string> {
	const page = await pdf.getPage(pageNumber);
	const base = page.getViewport({ scale: 1 });
	const scale = targetWidth / Math.max(base.width, 1);
	const viewport = page.getViewport({ scale });
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, Math.round(viewport.width));
	canvas.height = Math.max(1, Math.round(viewport.height));
	const context = canvas.getContext("2d");
	if (!context) throw new Error("Your browser could not create a canvas for page previews.");
	context.fillStyle = "#ffffff";
	context.fillRect(0, 0, canvas.width, canvas.height);
	await page.render({ canvas, viewport }).promise;
	page.cleanup();
	const url = canvas.toDataURL("image/jpeg", 0.74);
	canvas.width = 0;
	canvas.height = 0;
	return url;
}

export interface PagePreview {
	url: string;
	displayWidth: number;
	displayHeight: number;
}

export async function renderPreview(
	pdf: PDFDocumentProxy,
	pageNumber: number,
	targetWidth = 640,
): Promise<PagePreview> {
	const page = await pdf.getPage(pageNumber);
	const base = page.getViewport({ scale: 1 });
	const scale = targetWidth / Math.max(base.width, 1);
	const viewport = page.getViewport({ scale });
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, Math.round(viewport.width));
	canvas.height = Math.max(1, Math.round(viewport.height));
	const context = canvas.getContext("2d");
	if (!context) throw new Error("Your browser could not create a canvas for page previews.");
	context.fillStyle = "#ffffff";
	context.fillRect(0, 0, canvas.width, canvas.height);
	await page.render({ canvas, viewport }).promise;
	page.cleanup();
	const url = canvas.toDataURL("image/jpeg", 0.82);
	const displayWidth = base.width;
	const displayHeight = base.height;
	canvas.width = 0;
	canvas.height = 0;
	return { url, displayWidth, displayHeight };
}
