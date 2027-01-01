import { PDFDocument } from "@cantoo/pdf-lib";
import {
	baseName,
	errorMessage,
	formatBytes,
	loadPdf,
	pdfBlob,
	savePdf,
} from "../../../lib/pdf/engine";
import { openPdfForRender, renderPageToBlob } from "../../../lib/pdf/render";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

type CompressPreset = "small" | "balanced" | "detail";

const PRESETS: Record<CompressPreset, { dpi: number; quality: number }> = {
	small: { dpi: 96, quality: 0.55 },
	balanced: { dpi: 130, quality: 0.72 },
	detail: { dpi: 180, quality: 0.85 },
};

export function registerCompressPdfTool(): void {
	registerTool("compressPdfTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		preset: "balanced" as CompressPreset,
		error: "",
		status: "",
		progress: 0,
		result: null as ResultFile | null,
		originalSize: 0,
		resultSize: 0,
		summary: "",
		savedPercent: 0,

		get canCompress() {
			return Boolean(this.file) && !this.loading && !this.processing && this.pageCount > 0;
		},

		get sizeLine() {
			if (!this.result) return "";
			if (this.resultSize < this.originalSize) {
				return `${formatBytes(this.originalSize)} to ${formatBytes(this.resultSize)}, about ${this.savedPercent}% smaller.`;
			}
			return `${formatBytes(this.originalSize)} to ${formatBytes(this.resultSize)}. The rebuilt file is not smaller.`;
		},

		formatSize: formatBytes,

		clearResult() {
			if (this.result) releaseResult(this.result);
			this.result = null;
			this.status = "";
			this.progress = 0;
		},

		setPreset(preset: CompressPreset) {
			this.preset = preset;
			this.clearResult();
			this.error = "";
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
				this.error = "Choose a PDF file to compress.";
				return;
			}
			this.clearResult();
			this.file = chosen;
			this.loading = true;
			this.pageCount = 0;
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

		async compress() {
			if (!this.file || !this.canCompress) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.progress = 0;

			let renderDoc: Awaited<ReturnType<typeof openPdfForRender>> | null = null;
			try {
				const loaded = await loadPdf(this.file);
				renderDoc = await openPdfForRender(loaded.bytes);
				const settings = PRESETS[this.preset];
				const scale = settings.dpi / 72;
				const output = await PDFDocument.create();
				const total = this.pageCount;

				for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
					this.status = `Rendering page ${pageNumber} of ${total}`;
					this.progress = Math.round(((pageNumber - 1) / total) * 100);
					const source = await renderDoc.getPage(pageNumber);
					const base = source.getViewport({ scale: 1 });
					const pageWidth = base.width;
					const pageHeight = base.height;
					source.cleanup();

					const jpgBlob = await renderPageToBlob(
						renderDoc,
						pageNumber,
						scale,
						"image/jpeg",
						settings.quality,
					);
					const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
					const image = await output.embedJpg(jpgBytes);
					const page = output.addPage([pageWidth, pageHeight]);
					page.drawImage(image, { x: 0, y: 0, width: pageWidth, height: pageHeight });
					await new Promise((resolve) => window.setTimeout(resolve, 0));
				}

				this.status = "Saving the compressed file";
				this.progress = 96;
				const bytes = await savePdf(output);
				const name = `${baseName(this.file.name)}-compressed.pdf`;
				this.originalSize = this.file.size;
				this.resultSize = bytes.length;
				this.savedPercent = Math.max(0, Math.round((1 - this.resultSize / this.originalSize) * 100));
				this.result = makeResult(name, pdfBlob(bytes));
				this.progress = 100;
			} catch (error) {
				this.error = errorMessage(error, "The PDF could not be compressed.");
			} finally {
				this.status = "";
				if (renderDoc) {
					try {
						await renderDoc.loadingTask.destroy();
					} catch {
						// The renderer is already closed.
					}
				}
				this.processing = false;
			}
		},
	}));
}
