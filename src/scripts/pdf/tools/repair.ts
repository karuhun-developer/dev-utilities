import { PDFDocument } from "@cantoo/pdf-lib";
import { baseName, errorMessage, formatBytes, pdfBlob, savePdf } from "../../../lib/pdf/engine";
import { openPdfForRender, renderPage } from "../../../lib/pdf/render";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

export function registerRepairPdfTool(): void {
	registerTool("repairPdfTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		error: "",
		status: "",
		result: null as ResultFile | null,
		resultSummary: "",

		get canRepair() {
			return Boolean(this.file) && !this.loading && !this.processing;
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
				this.error = "Choose a PDF file to repair.";
				return;
			}
			this.clearResult();
			this.file = chosen;
			this.pageCount = 0;
			this.loading = true;
			try {
				const bytes = new Uint8Array(await chosen.arrayBuffer());
				const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
				if (doc.isEncrypted) {
					this.file = null;
					this.error = "This PDF is password protected. Unlock it first, then repair the copy.";
					return;
				}
				this.pageCount = doc.getPageCount();
			} catch {
				// Damaged files can still be inspected when the user runs repair.
				this.pageCount = 0;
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

		async repair() {
			if (!this.file || !this.canRepair) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Inspecting the PDF structure";

			let renderDoc: Awaited<ReturnType<typeof openPdfForRender>> | null = null;
			try {
				const bytes = new Uint8Array(await this.file.arrayBuffer());
				let recovered = 0;
				let mode = "Rebuilt a clean document from the recoverable pages.";

				try {
					const source = await PDFDocument.load(bytes, {
						ignoreEncryption: true,
						throwOnInvalidObject: false,
						updateMetadata: true,
					});
					if (source.isEncrypted) {
						throw new Error("This PDF is password protected. Unlock it first, then repair the copy.");
					}
					const clean = await PDFDocument.create();
					const pages = await clean.copyPages(source, source.getPageIndices());
					for (const page of pages) clean.addPage(page);
					recovered = clean.getPageCount();
					if (recovered === 0) throw new Error("No pages could be recovered from this PDF.");
					const output = await savePdf(clean);
					this.finish(output, mode, recovered);
					return;
				} catch (error) {
					if (error instanceof Error && /password protected/i.test(error.message)) throw error;
					this.status = "Trying to render each page for recovery";
				}

				try {
					renderDoc = await openPdfForRender(bytes);
				} catch {
					throw new Error("This PDF could not be recovered. It may be encrypted, empty, or missing too much data.");
				}
				const total = renderDoc.numPages;
				const clean = await PDFDocument.create();
				for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
					this.status = `Recovering page ${pageNumber} of ${total}`;
					const pdfPage = await renderDoc.getPage(pageNumber).catch(() => {
						throw new Error(`Page ${pageNumber} could not be recovered.`);
					});
					const viewport = pdfPage.getViewport({ scale: 1 });
					pdfPage.cleanup();
					const rendered = await renderPage(renderDoc, pageNumber, 2).catch(() => {
						throw new Error(`Page ${pageNumber} could not be recovered.`);
					});
					const blob = await new Promise<Blob | null>((resolve) => rendered.canvas.toBlob(resolve, "image/jpeg", 0.9));
					rendered.canvas.width = 0;
					rendered.canvas.height = 0;
					if (!blob) throw new Error(`Page ${pageNumber} could not be recovered.`);
					const image = await clean.embedJpg(await blob.arrayBuffer());
					const page = clean.addPage([viewport.width, viewport.height]);
					page.drawImage(image, { x: 0, y: 0, width: viewport.width, height: viewport.height });
				}
				if (total === 0) throw new Error("No pages could be recovered from this PDF.");
				recovered = clean.getPageCount();
				mode = "The file structure was too damaged for the normal reader, so pages were rebuilt from rendered images. Text on these pages is no longer selectable.";
				const output = await savePdf(clean);
				this.finish(output, mode, recovered);
			} catch (error) {
				this.error = errorMessage(
					error,
					"This PDF could not be recovered. It may be encrypted, empty, or missing too much data.",
				);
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

		finish(bytes: Uint8Array, mode: string, recovered: number) {
			if (!this.file) return;
			const name = `${baseName(this.file.name)}-repaired.pdf`;
			this.result = makeResult(name, pdfBlob(bytes));
			this.pageCount = recovered;
			this.resultSummary = `${recovered} ${recovered === 1 ? "page" : "pages"} recovered. ${mode}`;
		},
	}));
}
