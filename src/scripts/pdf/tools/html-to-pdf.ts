import html2canvas from "html2canvas-pro";
import { PDFDocument } from "@cantoo/pdf-lib";
import {
	MM_TO_PT,
	PAGE_SIZES,
	baseName,
	errorMessage,
	formatBytes,
	pdfBlob,
	savePdf,
	type PageSizeKey,
} from "../../../lib/pdf/engine";
import { makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

type Orientation = "portrait" | "landscape";

const CSS_PX_PER_PT = 96 / 72;
const MAX_HTML_BYTES = 5 * 1024 * 1024;
const MAX_CONTENT_HEIGHT = 20000;

let resizeObserver: ResizeObserver | null = null;
let previewTimer: number | undefined;

function getPagePoints(size: PageSizeKey, orientation: Orientation): [number, number] {
	const [width, height] = PAGE_SIZES[size];
	return orientation === "landscape" ? [height, width] : [width, height];
}

function buildHtmlDocument(html: string): string {
	const trimmed = html.trim();
	if (!trimmed) return "";
	if (/<html[\s>]/i.test(trimmed) || /<body[\s>]/i.test(trimmed) || /^<!doctype/i.test(trimmed)) {
		return trimmed;
	}
	return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>html,body{margin:0;padding:0}body{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;color:#1d1b16;line-height:1.5}*,*::before,*::after{box-sizing:border-box}img{max-width:100%;height:auto}</style></head><body>${trimmed}</body></html>`;
}

function waitForImages(doc: Document): Promise<void> {
	const images = Array.from(doc.images ?? []);
	if (images.length === 0) return Promise.resolve();
	return Promise.all(
		images.map(
			(image) =>
				new Promise<void>((resolve) => {
					if (image.complete) {
						image.decode?.().then(resolve).catch(resolve) ?? resolve();
						return;
					}
					const finish = () => resolve();
					image.addEventListener("load", finish, { once: true });
					image.addEventListener("error", finish, { once: true });
					window.setTimeout(finish, 5000);
				}),
		),
	).then(() => undefined);
}

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) => {
				if (blob) resolve(blob);
				else reject(new Error("A page image could not be encoded."));
			},
			"image/jpeg",
			0.92,
		);
	});
}

export function registerHtmlToPdfTool(): void {
	registerTool("htmlToPdfTool", () => ({
		html: "",
		previewDocument: "",
		sourceName: "",
		pageSize: "a4" as PageSizeKey,
		orientation: "portrait" as Orientation,
		margin: 10,
		previewHeight: 300,
		previewScale: 1,
		previewShellWidth: 0,
		processing: false,
		progress: 0,
		error: "",
		status: "",
		result: null as ResultFile | null,
		resultSummary: "",

		init() {
			const shell = document.getElementById("html-preview-shell");
			if (shell && typeof ResizeObserver !== "undefined") {
				resizeObserver?.disconnect();
				resizeObserver = new ResizeObserver(() => this.updatePreviewScale());
				resizeObserver.observe(shell);
			}
			this.updatePreviewScale();
		},

		get hasHtml() {
			return this.html.trim().length > 0;
		},

		get characterCount() {
			return this.html.length;
		},

		get pageSizeLabel() {
			const size = this.pageSize === "letter" ? "Letter" : "A4";
			return `${size} ${this.orientation}`;
		},

		get settingsValid() {
			const margin = Number(this.margin);
			return Number.isFinite(margin) && margin >= 0 && margin <= 25;
		},

		get usableWidthPx() {
			const [pageWidth] = getPagePoints(this.pageSize, this.orientation);
			const margin = Number.isFinite(Number(this.margin)) ? Math.max(0, Math.min(25, Number(this.margin))) : 10;
			const widthPt = Math.max(72, pageWidth - margin * 2 * MM_TO_PT);
			return Math.floor(widthPt * CSS_PX_PER_PT);
		},

		get usableHeightPx() {
			const [, pageHeight] = getPagePoints(this.pageSize, this.orientation);
			const margin = Number.isFinite(Number(this.margin)) ? Math.max(0, Math.min(25, Number(this.margin))) : 10;
			const heightPt = Math.max(72, pageHeight - margin * 2 * MM_TO_PT);
			return Math.max(1, Math.floor(heightPt * CSS_PX_PER_PT));
		},

		get estimatedPages() {
			if (!this.hasHtml) return 0;
			return Math.max(1, Math.ceil(this.previewHeight / this.usableHeightPx));
		},

		get previewPageWidth() {
			return this.usableWidthPx * this.previewScale;
		},

		get previewPageHeight() {
			return Math.max(120, this.previewHeight) * this.previewScale;
		},

		get canConvert() {
			return this.hasHtml && !this.processing && this.settingsValid;
		},

		formatSize: formatBytes,

		clearResult() {
			if (this.result) releaseResult(this.result);
			this.result = null;
			this.resultSummary = "";
			this.status = "";
		},

		openHtmlFile() {
			if (this.processing) return;
			(document.getElementById("html-file-input") as HTMLInputElement | null)?.click();
		},

		onHtmlInput() {
			this.clearResult();
			this.error = "";
			if (previewTimer !== undefined) window.clearTimeout(previewTimer);
			previewTimer = window.setTimeout(() => {
				this.previewDocument = buildHtmlDocument(this.html);
			}, 250);
		},

		async onHtmlFile(event: Event) {
			const input = event.target as HTMLInputElement;
			const file = input.files?.[0];
			input.value = "";
			if (!file) return;
			this.clearResult();
			this.error = "";
			if (!/\.html?$/i.test(file.name) && file.type !== "text/html") {
				this.error = "Choose an .html or .htm file.";
				return;
			}
			if (file.size > MAX_HTML_BYTES) {
				this.error = "This HTML file is larger than 5 MB. Trim the file before converting.";
				return;
			}
			try {
				this.html = await file.text();
				this.sourceName = file.name;
				this.previewDocument = buildHtmlDocument(this.html);
				this.refreshPreview();
			} catch {
				this.error = "The HTML file could not be read.";
			}
		},

		refreshPreview() {
			window.requestAnimationFrame(() => {
				this.updatePreviewScale();
				this.measurePreview();
			});
			window.setTimeout(() => {
				this.updatePreviewScale();
				this.measurePreview();
			}, 120);
		},

		onPreviewLoad() {
			this.measurePreview();
		},

		measurePreview() {
			const frame = document.getElementById("html-preview-frame") as HTMLIFrameElement | null;
			if (!frame) return;
			try {
				const doc = frame.contentDocument;
				if (!doc) return;
				frame.style.height = "1px";
				const height = Math.max(
					120,
					Math.ceil(doc.documentElement.scrollHeight),
					Math.ceil(doc.body?.scrollHeight ?? 0),
				);
				const clamped = Math.min(MAX_CONTENT_HEIGHT, height);
				frame.style.height = `${clamped}px`;
				this.previewHeight = clamped;
			} catch {
				// The preview frame is unavailable.
			}
			this.updatePreviewScale();
		},

		updatePreviewScale() {
			const shell = document.getElementById("html-preview-shell");
			const width = shell?.clientWidth ?? 0;
			this.previewShellWidth = width;
			const pageWidth = this.usableWidthPx;
			this.previewScale = width > 0 ? Math.min(1, width / pageWidth) : 1;
		},

		async convert() {
			if (!this.canConvert) return;
			this.processing = true;
			this.progress = 4;
			this.error = "";
			this.clearResult();
			this.status = "Rendering the HTML";

			let frame: HTMLIFrameElement | null = null;
			try {
				const documentHtml = buildHtmlDocument(this.html);
				const [pageWidthPt, pageHeightPt] = getPagePoints(this.pageSize, this.orientation);
				const marginPt = Math.max(0, Number(this.margin)) * MM_TO_PT;
				const usableWidthPt = pageWidthPt - marginPt * 2;
				const usableHeightPt = pageHeightPt - marginPt * 2;
				if (usableWidthPt < 72 || usableHeightPt < 72) {
					throw new Error("These margins leave too little space on the page. Use a smaller margin.");
				}
				const contentWidthPx = Math.max(120, Math.floor(usableWidthPt * CSS_PX_PER_PT));

				frame = document.createElement("iframe");
				frame.setAttribute("sandbox", "allow-same-origin");
				frame.setAttribute("aria-hidden", "true");
				frame.tabIndex = -1;
				frame.style.cssText = `position:fixed;left:-100000px;top:0;width:${contentWidthPx}px;height:1px;border:0;pointer-events:none;`;
				const loaded = new Promise<void>((resolve, reject) => {
					const timer = window.setTimeout(() => reject(new Error("The HTML preview did not finish loading.")), 15000);
					frame?.addEventListener(
						"load",
						() => {
							window.clearTimeout(timer);
							resolve();
						},
						{ once: true },
					);
				});
				frame.srcdoc = documentHtml;
				document.body.appendChild(frame);
				await loaded;

				const frameDoc = frame.contentDocument;
				if (!frameDoc || !frameDoc.body) {
					throw new Error("The HTML could not be read inside the browser.");
				}
				try {
					await frameDoc.fonts?.ready;
				} catch {
					// Web fonts are optional.
				}
				await waitForImages(frameDoc);
				await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
				this.progress = 18;

				const body = frameDoc.body;
				const contentHeight = Math.ceil(
					Math.max(
						body.scrollHeight,
						Math.ceil(body.getBoundingClientRect().height),
						frameDoc.documentElement.scrollHeight,
					),
				);
				if (contentHeight < 1 || !this.html.trim()) {
					throw new Error("The HTML has no visible content to convert.");
				}
				if (contentHeight > MAX_CONTENT_HEIGHT) {
					throw new Error("This HTML is too long for one PDF. Split it into shorter documents and convert them separately.");
				}

				this.status = "Capturing the page image";
				const canvas = await html2canvas(body, {
					backgroundColor: "#ffffff",
					scale: 2,
					useCORS: true,
					allowTaint: false,
					logging: false,
					imageTimeout: 5000,
					windowWidth: contentWidthPx,
					windowHeight: contentHeight,
					scrollX: 0,
					scrollY: 0,
				});
				frame.remove();
				frame = null;

				const captureWidth = canvas.width;
				const captureHeight = canvas.height;
				if (captureWidth < 1 || captureHeight < 1) {
					canvas.width = 0;
					canvas.height = 0;
					throw new Error("The HTML produced an empty image.");
				}

				this.status = "Building PDF pages";
				const sliceHeight = Math.max(1, Math.round((captureWidth * usableHeightPt) / usableWidthPt));
				const pageCount = Math.max(1, Math.ceil(captureHeight / sliceHeight));
				if (pageCount > 200) {
					canvas.width = 0;
					canvas.height = 0;
					throw new Error("This HTML needs more than 200 pages. Split it into shorter documents first.");
				}

				const doc = await PDFDocument.create();
				const scaleX = usableWidthPt / captureWidth;
				for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
					const sourceY = pageIndex * sliceHeight;
					const sourceHeight = Math.min(sliceHeight, Math.max(1, captureHeight - sourceY));
					const slice = document.createElement("canvas");
					slice.width = captureWidth;
					slice.height = sourceHeight;
					const context = slice.getContext("2d");
					if (!context) throw new Error("Your browser could not create a canvas for this page.");
					context.fillStyle = "#ffffff";
					context.fillRect(0, 0, captureWidth, sourceHeight);
					context.drawImage(canvas, 0, sourceY, captureWidth, sourceHeight, 0, 0, captureWidth, sourceHeight);
					const jpeg = await canvasToJpeg(slice);
					slice.width = 0;
					slice.height = 0;
					const imageBytes = new Uint8Array(await jpeg.arrayBuffer());
					const image = await doc.embedJpg(imageBytes);
					const placedWidth = usableWidthPt;
					const placedHeight = sourceHeight * scaleX;
					const page = doc.addPage([pageWidthPt, pageHeightPt]);
					page.drawImage(image, {
						x: marginPt,
						y: pageHeightPt - marginPt - placedHeight,
						width: placedWidth,
						height: placedHeight,
					});
					this.progress = Math.max(this.progress, Math.round(20 + ((pageIndex + 1) / pageCount) * 74));
				}
				canvas.width = 0;
				canvas.height = 0;

				this.status = "Saving the PDF";
				this.progress = 98;
				const bytes = await savePdf(doc);
				const pdfBytes = pdfBlob(bytes);
				const name = this.sourceName ? `${baseName(this.sourceName)}.pdf` : "html-page.pdf";
				this.result = makeResult(name, pdfBytes);
				this.progress = 100;
				const marginLabel = Number(this.margin) === 0 ? "no margins" : `${Number(this.margin)} mm margins`;
				this.resultSummary = `${pageCount} ${pageCount === 1 ? "page" : "pages"} at ${this.pageSizeLabel} with ${marginLabel}. Each page is a rendered image of the HTML, so the text is not selectable. Run OCR PDF afterwards if you need searchable text.`;
			} catch (error) {
				const raw = errorMessage(error, "The HTML could not be converted to PDF.");
				if (/tainted|cross-origin|SecurityError|insecure/i.test(raw)) {
					this.error = "An image or stylesheet blocked the capture. Use images that allow cross-origin access, or embed them as data URLs.";
				} else if (/canvas|memory|size|too large/i.test(raw) && !/too long/i.test(raw)) {
					this.error = "The HTML was too large to render in one pass. Shorten it and try again.";
				} else {
					this.error = raw;
				}
			} finally {
				if (frame) frame.remove();
				this.status = "";
				this.processing = false;
			}
		},
	}));
}
