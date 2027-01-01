import {
	baseName,
	errorMessage,
	formatBytes,
	loadPdf,
	makeZip,
} from "../../../lib/pdf/engine";
import { openPdfForRender, renderPageToBlob } from "../../../lib/pdf/render";
import {
	isPdfFile,
	makeResult,
	releaseResult,
	releaseResults,
	registerTool,
	type ResultFile,
} from "../runtime";

const FORMATS = {
	png: { mime: "image/png", ext: "png", label: "PNG" },
	jpg: { mime: "image/jpeg", ext: "jpg", label: "JPG" },
	webp: { mime: "image/webp", ext: "webp", label: "WebP" },
} as const;

type FormatKey = keyof typeof FORMATS;

export function registerPdfToImagesTool(): void {
	registerTool("pdfToImagesTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		format: "png" as FormatKey,
		dpi: 150,
		quality: 0.92,
		error: "",
		status: "",
		progress: 0,
		resultFiles: [] as ResultFile[],
		zip: null as ResultFile | null,
		resultSummary: "",

		get canExport() {
			return Boolean(this.file) && !this.loading && !this.processing && this.pageCount > 0;
		},

		get formatLabel() {
			return FORMATS[this.format].label;
		},

		get qualityVisible() {
			return this.format !== "png";
		},

		formatSize: formatBytes,

		clearResult() {
			releaseResults(this.resultFiles);
			this.resultFiles = [];
			if (this.zip) releaseResult(this.zip);
			this.zip = null;
			this.resultSummary = "";
			this.status = "";
			this.progress = 0;
		},

		async onDrop(event: DragEvent) {
			this.isDragging = false;
			await this.addFile(Array.from(event.dataTransfer?.files ?? []));
		},

		async onFileChange(event: Event) {
			const input = event.target as HTMLInputElement;
			await this.addFile(Array.from(input.files ?? []));
			input.value = "";
		},

		async addFile(files: File[]) {
			if (files.length === 0) return;
			const chosen = files.find(isPdfFile);
			this.error = "";
			if (!chosen) {
				this.error = "Choose a PDF file to export.";
				return;
			}
			this.clearResult();
			this.file = chosen;
			this.pageCount = 0;
			this.loading = true;
			try {
				const loaded = await loadPdf(chosen);
				this.pageCount = loaded.pageCount;
			} catch (error) {
				this.file = null;
				this.error = errorMessage(error);
			} finally {
				this.loading = false;
			}
		},

		removeFile() {
			if (this.processing) return;
			this.clearResult();
			this.file = null;
			this.pageCount = 0;
			this.error = "";
		},

		async exportImages() {
			if (!this.file || !this.canExport) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.progress = 0;

			let renderDoc: Awaited<ReturnType<typeof openPdfForRender>> | null = null;
			try {
				const loaded = await loadPdf(this.file);
				renderDoc = await openPdfForRender(loaded.bytes);
				const format = FORMATS[this.format];
				const scale = Number(this.dpi) / 72;
				const quality = Math.min(1, Math.max(0.1, Number(this.quality)));
				const base = baseName(this.file.name);
				const pad = String(loaded.pageCount).length;
				const made: ResultFile[] = [];
				const entries: { name: string; data: Blob }[] = [];

				for (let page = 1; page <= loaded.pageCount; page += 1) {
					this.status = `Rendering page ${page} of ${loaded.pageCount}`;
					this.progress = Math.round(((page - 1) / loaded.pageCount) * 100);
					const blob = await renderPageToBlob(renderDoc, page, scale, format.mime, quality);
					const name = `${base}-page-${String(page).padStart(pad, "0")}.${format.ext}`;
					made.push(makeResult(name, blob));
					entries.push({ name, data: blob });
					this.resultFiles = [...made];
					await new Promise((resolve) => window.setTimeout(resolve, 0));
				}

				if (entries.length > 1) {
					this.status = "Packing the images into a ZIP archive";
					this.progress = 96;
					const zipBlob = await makeZip(entries);
					this.zip = makeResult(`${base}-pages.zip`, zipBlob);
				}

				this.resultSummary = `${made.length} ${made.length === 1 ? "page" : "pages"} exported as ${format.label} at ${this.dpi} DPI.`;
				this.progress = 100;
			} catch (error) {
				this.error = errorMessage(error, "The PDF pages could not be exported as images.");
			} finally {
				this.status = "";
				if (renderDoc) {
					try {
						await renderDoc.loadingTask.destroy();
					} catch {
						// Already closed.
					}
				}
				this.processing = false;
			}
		},
	}));
}
