import { StandardFonts, degrees } from "@cantoo/pdf-lib";
import {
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

type Layout = "diagonal" | "horizontal";
type Weight = "bold" | "regular";

export function registerWatermarkPdfTool(): void {
	registerTool("watermarkPdfTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		text: "CONFIDENTIAL",
		layout: "diagonal" as Layout,
		weight: "bold" as Weight,
		fontSize: 56,
		opacity: 0.18,
		color: "#1d1b16",
		error: "",
		status: "",
		result: null as ResultFile | null,
		resultSummary: "",

		get canWatermark() {
			return (
				Boolean(this.file) &&
				!this.loading &&
				!this.processing &&
				this.pageCount > 0 &&
				this.text.trim().length > 0 &&
				Number.isFinite(Number(this.fontSize)) &&
				Number(this.fontSize) >= 8 &&
				Number(this.fontSize) <= 200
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
				this.error = "Choose a PDF file to watermark.";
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

		async apply() {
			if (!this.file || !this.canWatermark) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Placing the watermark on each page";

			try {
				const loaded = await loadPdf(this.file);
				const font = await loaded.doc.embedFont(
					this.weight === "bold" ? StandardFonts.HelveticaBold : StandardFonts.Helvetica,
				);
				const clean = sanitizeForFont(this.text.trim(), font);
				const label = clean.text.trim();
				if (!label) throw new Error("The watermark text needs at least one supported character.");
				const colour = hexToRgb(this.color);
				const opacity = Math.min(0.6, Math.max(0.02, Number(this.opacity)));
				const requestedSize = Number(this.fontSize);
				const angle = this.layout === "diagonal" ? 35 : 0;
				const radians = (angle * Math.PI) / 180;
				const dirX = Math.cos(radians);
				const dirY = Math.sin(radians);
				const perpX = -Math.sin(radians);
				const perpY = Math.cos(radians);

				for (let index = 0; index < loaded.pageCount; index += 1) {
					const page = loaded.doc.getPage(index);
					const size = page.getSize();
					const rotation = pageRotation(page);
					const display = displayedSize(size.width, size.height, rotation);

					let fontSize = requestedSize;
					let textWidth = font.widthOfTextAtSize(label, fontSize);
					const maxWidth = display.width * 0.86;
					if (textWidth > maxWidth) {
						fontSize = fontSize * (maxWidth / textWidth);
						textWidth = maxWidth;
					}

					const centerU = display.width / 2;
					const centerV = display.height / 2;
					const startU = centerU - dirX * (textWidth / 2) - perpX * (fontSize * 0.35);
					const startV = centerV - dirY * (textWidth / 2) - perpY * (fontSize * 0.35);
					const point = displayPointToPdf(startU, startV, size.width, size.height, rotation);

					page.drawText(label, {
						x: point.x,
						y: point.y,
						size: fontSize,
						font,
						color: colour,
						opacity,
						rotate: degrees(rotation + angle),
					});
				}

				this.status = "Saving the watermarked PDF";
				const bytes = await savePdf(loaded.doc);
				const name = `${baseName(this.file.name)}-watermarked.pdf`;
				const shown = label.length > 32 ? `${label.slice(0, 32)}...` : label;
				this.result = makeResult(name, pdfBlob(bytes));
				this.resultSummary = `${loaded.pageCount} ${loaded.pageCount === 1 ? "page" : "pages"} watermarked with "${shown}".`;
				if (clean.replaced > 0) {
					this.resultSummary += ` ${clean.replaced} unsupported character${clean.replaced === 1 ? " was" : "s were"} replaced with "?".`;
				}
			} catch (error) {
				this.error = errorMessage(error, "The watermark could not be added.");
			} finally {
				this.status = "";
				this.processing = false;
			}
		},
	}));
}
