import {
	MM_TO_PT,
	PAGE_SIZES,
	baseName,
	displayedSize,
	errorMessage,
	formatBytes,
	loadPdf,
	pageRotation,
	pdfBlob,
	savePdf,
	type PageSizeKey,
} from "../../../lib/pdf/engine";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

type Orientation = "auto" | "portrait" | "landscape";

export function registerResizePdfTool(): void {
	registerTool("resizePdfTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		pageSize: "a4" as PageSizeKey,
		orientation: "auto" as Orientation,
		margin: 0,
		error: "",
		status: "",
		result: null as ResultFile | null,
		resultSummary: "",

		get canResize() {
			const margin = Number(this.margin);
			return (
				Boolean(this.file) &&
				!this.loading &&
				!this.processing &&
				this.pageCount > 0 &&
				Number.isFinite(margin) &&
				margin >= 0 &&
				margin <= 50
			);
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
				this.error = "Choose a PDF file to resize.";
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

		async resize() {
			if (!this.file || !this.canResize) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Scaling pages to the new size";

			try {
				const loaded = await loadPdf(this.file);
				const margin = Number(this.margin) * MM_TO_PT;
				const [shortSide, longSide] = PAGE_SIZES[this.pageSize];

				for (let index = 0; index < loaded.pageCount; index += 1) {
					const page = loaded.doc.getPage(index);
					const size = page.getSize();
					const rotation = pageRotation(page);
					const display = displayedSize(size.width, size.height, rotation);
					const landscape =
						this.orientation === "landscape" || (this.orientation === "auto" && display.width > display.height);
					const targetW = landscape ? longSide : shortSide;
					const targetH = landscape ? shortSide : longSide;
					const usableW = targetW - margin * 2;
					const usableH = targetH - margin * 2;
					if (usableW < 20 || usableH < 20) {
						throw new Error("The margin leaves no room for the page. Use a margin under 50 mm.");
					}

					const scale = Math.min(usableW / display.width, usableH / display.height);
					const scaledW = size.width * scale;
					const scaledH = size.height * scale;
					const boxW = rotation === 90 || rotation === 270 ? targetH : targetW;
					const boxH = rotation === 90 || rotation === 270 ? targetW : targetH;
					const dx = (boxW - scaledW) / 2;
					const dy = (boxH - scaledH) / 2;

					page.scaleContent(scale, scale);
					page.translateContent(dx, dy);
					page.setMediaBox(0, 0, boxW, boxH);
					page.setCropBox(0, 0, boxW, boxH);
					page.setBleedBox(0, 0, boxW, boxH);
					page.setTrimBox(0, 0, boxW, boxH);
					page.setArtBox(0, 0, boxW, boxH);
				}

				this.status = "Saving the resized PDF";
				const bytes = await savePdf(loaded.doc);
				const name = `${baseName(this.file.name)}-resized.pdf`;
				const sizeLabel = this.pageSize === "a4" ? "A4" : "Letter";
				const orientLabel =
					this.orientation === "auto" ? "matching each page's orientation" : this.orientation;
				this.result = makeResult(name, pdfBlob(bytes));
				this.resultSummary = `${loaded.pageCount} ${loaded.pageCount === 1 ? "page" : "pages"} fitted to ${sizeLabel}, ${orientLabel}, with ${this.margin} mm margins.`;
			} catch (error) {
				this.error = errorMessage(error, "The PDF could not be resized.");
			} finally {
				this.status = "";
				this.processing = false;
			}
		},
	}));
}
