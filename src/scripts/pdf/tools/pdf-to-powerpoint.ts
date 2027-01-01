import PptxGenJS from "pptxgenjs";
import { baseName, errorMessage, formatBytes, loadPdf } from "../../../lib/pdf/engine";
import { openPdfForRender, renderPage } from "../../../lib/pdf/render";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

const SLIDE_LAYOUT_NAME = "PDF_PAGE";

export function registerPdfToPowerPointTool(): void {
	registerTool("pdfToPowerPointTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		dpi: 150,
		error: "",
		status: "",
		progress: 0,
		result: null as ResultFile | null,
		resultSummary: "",

		get canConvert() {
			return Boolean(this.file) && !this.loading && !this.processing && this.pageCount > 0;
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
				this.error = "Choose a PDF file to turn into slides.";
				return;
			}
			this.clearResult();
			this.file = chosen;
			this.pageCount = 0;
			this.loading = true;
			try {
				const loaded = await loadPdf(chosen);
				if (loaded.doc.isEncrypted) {
					this.file = null;
					this.error = "This PDF is password protected. Unlock it first, then convert it to PowerPoint.";
					return;
				}
				if (loaded.pageCount < 1) {
					this.file = null;
					this.error = "This PDF has no pages to convert.";
					return;
				}
				this.pageCount = loaded.pageCount;
			} catch (error) {
				this.file = null;
				this.error = errorMessage(error, "The PDF could not be opened for conversion.");
			} finally {
				this.loading = false;
			}
		},

		removeFile() {
			if (this.processing) return;
			this.clearResult();
			this.file = null;
			this.pageCount = 0;
			this.progress = 0;
			this.error = "";
		},

		async convert() {
			if (!this.file || !this.canConvert) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.progress = 3;
			this.status = "Opening the PDF";

			let renderDoc: Awaited<ReturnType<typeof openPdfForRender>> | null = null;
			try {
				const loaded = await loadPdf(this.file);
				if (loaded.doc.isEncrypted) {
					throw new Error("This PDF is password protected. Unlock it first, then convert it to PowerPoint.");
				}
				renderDoc = await openPdfForRender(loaded.bytes);
				const pptx = new PptxGenJS();
				pptx.author = "Karuhun DevUtils";
				pptx.company = "Karuhun DevUtils";
				pptx.subject = "PDF pages converted to slides";
				pptx.title = baseName(this.file.name);
				pptx.layout = "LAYOUT_16x9";

				const total = loaded.pageCount;
				const scale = this.dpi / 72;
				const firstPage = await renderDoc.getPage(1);
				const firstViewport = firstPage.getViewport({ scale: 1 });
				const slideWidth = Math.min(56, Math.max(1, firstViewport.width / 72));
				const slideHeight = Math.min(56, Math.max(1, firstViewport.height / 72));
				firstPage.cleanup();
				pptx.defineLayout({ name: SLIDE_LAYOUT_NAME, width: slideWidth, height: slideHeight });
				pptx.layout = SLIDE_LAYOUT_NAME;

				let mixedSizes = 0;
				for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
					this.status = `Rendering page ${pageNumber} of ${total}`;
					this.progress = Math.max(this.progress, Math.min(92, Math.round(4 + ((pageNumber - 1) / total) * 88)));
					const pdfPage = await renderDoc.getPage(pageNumber);
					const viewport = pdfPage.getViewport({ scale: 1 });
					pdfPage.cleanup();
					const pageWidth = viewport.width;
					const pageHeight = viewport.height;
					if (Math.abs(pageWidth / Math.max(pageHeight, 1) - slideWidth / slideHeight) > 0.02) {
						mixedSizes += 1;
					}

					const rendered = await renderPage(renderDoc, pageNumber, scale);
					const dataUrl = rendered.canvas.toDataURL("image/jpeg", 0.88);
					rendered.canvas.width = 0;
					rendered.canvas.height = 0;

					const slide = pptx.addSlide();
					slide.background = { color: "FFFFFF" };
					const fit = Math.min(slideWidth / Math.max(pageWidth, 1), slideHeight / Math.max(pageHeight, 1));
					const imageWidth = pageWidth * fit;
					const imageHeight = pageHeight * fit;
					slide.addImage({
						data: dataUrl,
						x: (slideWidth - imageWidth) / 2,
						y: (slideHeight - imageHeight) / 2,
						w: imageWidth,
						h: imageHeight,
					});
					slide.addNotes(`Page ${pageNumber} of ${total}`);
				}

				this.status = "Building the PowerPoint file";
				this.progress = 96;
				const output = await pptx.write({ outputType: "blob", compression: true });
				const blob = new Blob([output as BlobPart], {
					type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
				});
				const name = `${baseName(this.file.name)}-slides.pptx`;
				this.result = makeResult(name, blob);
				this.progress = 100;

				const parts = [
					`${total} ${total === 1 ? "slide" : "slides"} created from ${total} ${total === 1 ? "page" : "pages"} at ${this.dpi} DPI.`,
					"Each slide is an image of the page, so the look is preserved but the text is not editable.",
				];
				if (mixedSizes > 0) {
					parts.push(
						mixedSizes === 1
							? "1 page has a different shape and was fitted inside the slide size of page 1."
							: `${mixedSizes} pages have a different shape and were fitted inside the slide size of page 1.`,
					);
				}
				this.resultSummary = parts.join(" ");
			} catch (error) {
				this.error = errorMessage(error, "The PDF could not be converted to PowerPoint.");
			} finally {
				if (renderDoc) {
					try {
						await renderDoc.loadingTask.destroy();
					} catch {
						// Already closed.
					}
				}
				this.status = "";
				this.processing = false;
			}
		},
	}));
}
