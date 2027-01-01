import { degrees } from "@cantoo/pdf-lib";
import {
	baseName,
	errorMessage,
	flattenRanges,
	formatBytes,
	loadPdf,
	parseRangeList,
	pdfBlob,
	savePdf,
} from "../../../lib/pdf/engine";
import { openPdfForRender, renderThumbnail } from "../../../lib/pdf/render";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

export function registerRotatePdfTool(): void {
	registerTool("rotatePdfTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		angle: 90,
		scope: "all" as "all" | "range",
		rangeInput: "1",
		preview: "",
		previewLoading: false,
		error: "",
		status: "",
		result: null as ResultFile | null,
		resultSummary: "",

		get canRotate() {
			return Boolean(this.file) && !this.loading && !this.processing && this.pageCount > 0;
		},

		formatSize: formatBytes,

		clearResult() {
			if (this.result) releaseResult(this.result);
			this.result = null;
			this.resultSummary = "";
			this.status = "";
		},

		setAngle(angle: number) {
			this.angle = angle;
			this.clearResult();
		},

		setScope(scope: "all" | "range") {
			this.scope = scope;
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
				this.error = "Choose a PDF file to rotate.";
				return;
			}
			this.clearResult();
			this.file = chosen;
			this.pageCount = 0;
			this.preview = "";
			this.loading = true;
			try {
				const loaded = await loadPdf(chosen);
				this.pageCount = loaded.pageCount;
				this.rangeInput = `1-${loaded.pageCount}`;
				this.loading = false;
				this.previewLoading = true;
				const renderDoc = await openPdfForRender(loaded.bytes);
				this.preview = await renderThumbnail(renderDoc, 1, 300);
				await renderDoc.loadingTask.destroy();
			} catch (error) {
				this.file = null;
				this.error = errorMessage(error);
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
			this.preview = "";
			this.error = "";
		},

		async rotate() {
			if (!this.file || !this.canRotate) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Rotating pages";

			try {
				const loaded = await loadPdf(this.file);
				let indices: number[];
				if (this.scope === "all") {
					indices = loaded.doc.getPageIndices();
				} else {
					const pages = flattenRanges(parseRangeList(this.rangeInput, loaded.pageCount));
					indices = Array.from(new Set(pages)).map((page) => page - 1);
				}
				for (const index of indices) {
					const page = loaded.doc.getPage(index);
					const current = page.getRotation().angle;
					page.setRotation(degrees(((current + this.angle) % 360 + 360) % 360));
				}
				this.status = "Saving the rotated PDF";
				const bytes = await savePdf(loaded.doc);
				const direction = this.angle === 90 ? "90 degrees clockwise" : this.angle === -90 ? "90 degrees counterclockwise" : "180 degrees";
				const name = `${baseName(this.file.name)}-rotated.pdf`;
				this.result = makeResult(name, pdfBlob(bytes));
				this.resultSummary = `${indices.length} ${indices.length === 1 ? "page" : "pages"} turned ${direction}.`;
			} catch (error) {
				this.error = errorMessage(error, "The PDF could not be rotated.");
			} finally {
				this.status = "";
				this.processing = false;
			}
		},
	}));
}
