import { StandardFonts, degrees } from "@cantoo/pdf-lib";
import {
	MM_TO_PT,
	baseName,
	displayPointToPdf,
	displayedSize,
	errorMessage,
	formatBytes,
	hexToRgb,
	loadPdf,
	pageRotation,
	pdfBlob,
	sanitizeForFont,
	savePdf,
} from "../../../lib/pdf/engine";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

type Position = "bottom-center" | "bottom-left" | "bottom-right" | "top-center" | "top-left" | "top-right";

export function registerPageNumbersPdfTool(): void {
	registerTool("pageNumbersPdfTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		position: "bottom-center" as Position,
		format: "{n} / {total}",
		start: 1,
		fontSize: 11,
		margin: 12,
		color: "#1d1b16",
		error: "",
		status: "",
		result: null as ResultFile | null,
		resultSummary: "",

		get canNumber() {
			return Boolean(this.file) && !this.loading && !this.processing && this.pageCount > 0;
		},

		get numericValid() {
			return (
				Number.isFinite(Number(this.start)) &&
				Number.isFinite(Number(this.fontSize)) &&
				Number.isFinite(Number(this.margin)) &&
				Number(this.fontSize) >= 6 &&
				Number(this.fontSize) <= 72 &&
				Number(this.margin) >= 0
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
				this.error = "Choose a PDF file to number.";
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

		async addNumbers() {
			if (!this.file || !this.canNumber) return;
			if (!this.numericValid) {
				this.error = "Use a font size between 6 and 72 pt and a margin of 0 or more.";
				return;
			}
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Stamping page numbers";

			try {
				const loaded = await loadPdf(this.file);
				const font = await loaded.doc.embedFont(StandardFonts.Helvetica);
				const size = Number(this.fontSize);
				const margin = Number(this.margin) * MM_TO_PT;
				const start = Math.trunc(Number(this.start));
				const colour = hexToRgb(this.color);
				let replaced = 0;

				for (let index = 0; index < loaded.pageCount; index += 1) {
					const page = loaded.doc.getPage(index);
					const pageSize = page.getSize();
					const rotation = pageRotation(page);
					const display = displayedSize(pageSize.width, pageSize.height, rotation);
					const n = start + index;
					const raw = this.format.replaceAll("{n}", String(n)).replaceAll("{total}", String(loaded.pageCount));
					const clean = sanitizeForFont(raw, font);
					replaced += clean.replaced;
					const label = clean.text || String(n);
					const width = font.widthOfTextAtSize(label, size);
					const marginTop = Number(this.margin) * MM_TO_PT;

					let u: number;
					if (this.position.endsWith("left")) u = margin;
					else if (this.position.endsWith("right")) u = display.width - margin - width;
					else u = Math.max(margin, (display.width - width) / 2);

					let v: number;
					if (this.position.startsWith("top")) {
						v = display.height - marginTop - size * 0.78;
					} else {
						v = marginTop;
					}

					const point = displayPointToPdf(u, v, pageSize.width, pageSize.height, rotation);
					page.drawText(label, {
						x: point.x,
						y: point.y,
						size,
						font,
						color: colour,
						rotate: degrees(rotation),
					});
				}

				this.status = "Saving the numbered PDF";
				const bytes = await savePdf(loaded.doc);
				const name = `${baseName(this.file.name)}-numbered.pdf`;
				this.result = makeResult(name, pdfBlob(bytes));
				this.resultSummary = `${loaded.pageCount} ${loaded.pageCount === 1 ? "page" : "pages"} numbered, starting at ${start}.`;
				if (replaced > 0) {
					this.resultSummary += ` ${replaced} character${replaced === 1 ? "" : "s"} in the format were not supported by the font and were replaced with "?".`;
				}
			} catch (error) {
				this.error = errorMessage(error, "Page numbers could not be added.");
			} finally {
				this.status = "";
				this.processing = false;
			}
		},
	}));
}
