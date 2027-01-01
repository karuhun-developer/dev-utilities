import {
	MM_TO_PT,
	baseName,
	displayedSize,
	errorMessage,
	formatBytes,
	loadPdf,
	pageRotation,
	pdfBlob,
	savePdf,
} from "../../../lib/pdf/engine";
import { openPdfForRender, renderPreview, type PagePreview } from "../../../lib/pdf/render";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

export function registerCropPdfTool(): void {
	registerTool("cropPdfTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		top: 10,
		right: 10,
		bottom: 10,
		left: 10,
		preview: null as PagePreview | null,
		previewLoading: false,
		error: "",
		status: "",
		result: null as ResultFile | null,
		resultSummary: "",

		get canCrop() {
			return Boolean(this.file) && !this.loading && !this.previewLoading && !this.processing && this.cropValid;
		},

		get marginValues() {
			return [this.top, this.right, this.bottom, this.left].map((value) => Number(value));
		},

		get marginValid() {
			return this.marginValues.every((value) => Number.isFinite(value) && value >= 0);
		},

		get cropValid() {
			if (!this.preview || !this.marginValid) return false;
			const [top, right, bottom, left] = this.marginValues.map((value) => value * MM_TO_PT);
			return left + right < this.preview.displayWidth - 1 && top + bottom < this.preview.displayHeight - 1;
		},

		get overlayStyle() {
			if (!this.preview || !this.cropValid) return "display: none";
			const [top, right, bottom, left] = this.marginValues.map((value) => value * MM_TO_PT);
			const w = this.preview.displayWidth;
			const h = this.preview.displayHeight;
			return `left: ${(left / w) * 100}%; top: ${(top / h) * 100}%; width: ${((w - left - right) / w) * 100}%; height: ${((h - top - bottom) / h) * 100}%;`;
		},

		formatSize: formatBytes,

		clearResult() {
			if (this.result) releaseResult(this.result);
			this.result = null;
			this.resultSummary = "";
			this.status = "";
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
				this.error = "Choose a PDF file to crop.";
				return;
			}
			this.clearResult();
			this.file = chosen;
			this.preview = null;
			this.loading = true;
			this.pageCount = 0;
			try {
				const loaded = await loadPdf(chosen);
				this.pageCount = loaded.pageCount;
				this.loading = false;
				this.previewLoading = true;
				const renderDoc = await openPdfForRender(loaded.bytes);
				this.preview = await renderPreview(renderDoc, 1, 680);
				await renderDoc.loadingTask.destroy();
			} catch (error) {
				this.file = null;
				this.error = errorMessage(error, "The PDF preview could not be prepared.");
			} finally {
				this.loading = false;
				this.previewLoading = false;
			}
		},

		removeFile() {
			if (this.processing) return;
			this.clearResult();
			this.file = null;
			this.pageCount = 0;
			this.preview = null;
			this.error = "";
		},

		async crop() {
			if (!this.file || !this.canCrop) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Cropping pages";

			try {
				const loaded = await loadPdf(this.file);
				const top = Number(this.top) * MM_TO_PT;
				const right = Number(this.right) * MM_TO_PT;
				const bottom = Number(this.bottom) * MM_TO_PT;
				const left = Number(this.left) * MM_TO_PT;

				for (let index = 0; index < loaded.pageCount; index += 1) {
					const page = loaded.doc.getPage(index);
					const size = page.getSize();
					const rotation = pageRotation(page);
					const display = displayedSize(size.width, size.height, rotation);
					if (left + right >= display.width - 1 || top + bottom >= display.height - 1) {
						throw new Error(
							`The margins leave no visible area on page ${index + 1}. Use smaller margins, or crop only the pages that fit.`,
						);
					}
					let x: number;
					let y: number;
					let width: number;
					let height: number;
					if (rotation === 90) {
						x = top;
						y = left;
						width = size.width - top - bottom;
						height = size.height - left - right;
					} else if (rotation === 180) {
						x = right;
						y = top;
						width = size.width - right - left;
						height = size.height - top - bottom;
					} else if (rotation === 270) {
						x = bottom;
						y = right;
						width = size.width - bottom - top;
						height = size.height - right - left;
					} else {
						x = left;
						y = bottom;
						width = size.width - left - right;
						height = size.height - top - bottom;
					}
					page.setCropBox(x, y, width, height);
				}

				this.status = "Saving the cropped PDF";
				const bytes = await savePdf(loaded.doc);
				const name = `${baseName(this.file.name)}-cropped.pdf`;
				this.result = makeResult(name, pdfBlob(bytes));
				this.resultSummary = `${loaded.pageCount} ${loaded.pageCount === 1 ? "page" : "pages"} cropped by ${this.top}/${this.right}/${this.bottom}/${this.left} mm (top/right/bottom/left).`;
			} catch (error) {
				this.error = errorMessage(error, "The PDF could not be cropped.");
			} finally {
				this.status = "";
				this.processing = false;
			}
		},
	}));
}
