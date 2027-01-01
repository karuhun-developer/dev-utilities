import { PDFDocument } from "@cantoo/pdf-lib";
import { baseName, errorMessage, formatBytes, loadPdf, pdfBlob, savePdf } from "../../../lib/pdf/engine";
import { openPdfForRender, renderPage, renderPreview, type PagePreview } from "../../../lib/pdf/render";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

export interface RedactRegion {
	page: number;
	x: number;
	y: number;
	w: number;
	h: number;
}

export function registerRedactPdfTool(): void {
	let previewToken = 0;
	registerTool("redactPdfTool", () => ({
		file: null as File | null,
		pageCount: 0,
		selectedPage: 1,
		loading: false,
		isDragging: false,
		previewLoading: false,
		processing: false,
		preview: null as PagePreview | null,
		regions: [] as RedactRegion[],
		draft: null as RedactRegion | null,
		drawing: false,
		error: "",
		status: "",
		result: null as ResultFile | null,
		resultSummary: "",

		get canRedact() {
			return Boolean(this.file) && !this.loading && !this.previewLoading && !this.processing && this.regions.length > 0;
		},

		get pageRegions() {
			return this.regions.filter((region) => region.page === this.selectedPage);
		},

		formatSize: formatBytes,

		clearResult() {
			if (this.result) releaseResult(this.result);
			this.result = null;
			this.resultSummary = "";
			this.status = "";
		},

		regionStyle(region: { x: number; y: number; w: number; h: number }) {
			return `left:${region.x * 100}%;top:${region.y * 100}%;width:${region.w * 100}%;height:${region.h * 100}%;`;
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
				this.error = "Choose a PDF file to redact.";
				return;
			}
			this.clearResult();
			this.file = chosen;
			this.pageCount = 0;
			this.selectedPage = 1;
			this.regions = [];
			this.draft = null;
			this.preview = null;
			this.loading = true;
			try {
				const loaded = await loadPdf(chosen);
				if (loaded.doc.isEncrypted) {
					this.file = null;
					this.error = "This PDF is password protected. Unlock it first, then redact the copy.";
					return;
				}
				this.pageCount = loaded.pageCount;
				this.loading = false;
				await this.loadPreview();
			} catch (error) {
				this.file = null;
				this.error = errorMessage(error, "The PDF could not be opened for redaction.");
			} finally {
				this.loading = false;
			}
		},

		removeFile() {
			if (this.processing) return;
			previewToken += 1;
			this.clearResult();
			this.file = null;
			this.pageCount = 0;
			this.selectedPage = 1;
			this.regions = [];
			this.draft = null;
			this.preview = null;
			this.error = "";
		},

		async loadPreview() {
			if (!this.file) return;
			const token = ++previewToken;
			this.previewLoading = true;
			this.preview = null;
			let renderDoc: Awaited<ReturnType<typeof openPdfForRender>> | null = null;
			try {
				const loaded = await loadPdf(this.file);
				renderDoc = await openPdfForRender(loaded.bytes);
				const preview = await renderPreview(renderDoc, this.selectedPage, 680);
				if (token === previewToken) this.preview = preview;
			} catch (error) {
				if (token === previewToken) this.error = errorMessage(error, "The page preview could not be rendered.");
			} finally {
				if (renderDoc) {
					try {
						await renderDoc.loadingTask.destroy();
					} catch {
						// Already closed.
					}
				}
				if (token === previewToken) this.previewLoading = false;
			}
		},

		async changePage(page: number) {
			const next = Math.min(this.pageCount, Math.max(1, Math.round(Number(page) || 1)));
			if (next === this.selectedPage) return;
			this.selectedPage = next;
			this.draft = null;
			await this.loadPreview();
		},

		async previousPage() {
			await this.changePage(this.selectedPage - 1);
		},

		async nextPage() {
			await this.changePage(this.selectedPage + 1);
		},

		normalizedPoint(event: PointerEvent) {
			const el = event.currentTarget as HTMLElement;
			const rect = el.getBoundingClientRect();
			return {
				x: Math.min(1, Math.max(0, (event.clientX - rect.left) / Math.max(1, rect.width))),
				y: Math.min(1, Math.max(0, (event.clientY - rect.top) / Math.max(1, rect.height))),
			};
		},

		startDraw(event: PointerEvent) {
			if (!this.preview || this.processing) return;
			const p = this.normalizedPoint(event);
			this.drawing = true;
			this.draft = { page: this.selectedPage, x: p.x, y: p.y, w: 0, h: 0 };
			(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
		},

		moveDraw(event: PointerEvent) {
			if (!this.drawing || !this.draft) return;
			const p = this.normalizedPoint(event);
			const start = this.draft;
			const x = Math.min(start.x, p.x);
			const y = Math.min(start.y, p.y);
			this.draft = { page: this.selectedPage, x, y, w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
		},

		endDraw(event: PointerEvent) {
			if (!this.drawing) return;
			this.drawing = false;
			(event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
			const region = this.draft;
			this.draft = null;
			if (region && region.w > 0.005 && region.h > 0.005) {
				this.regions = [...this.regions, region];
				this.clearResult();
			}
		},

		removeRegion(index: number) {
			this.regions = this.regions.filter((_, i) => i !== index);
			this.clearResult();
		},

		clearPage() {
			this.regions = this.regions.filter((region) => region.page !== this.selectedPage);
			this.clearResult();
		},

		clearAll() {
			this.regions = [];
			this.draft = null;
			this.clearResult();
		},

		async redact() {
			if (!this.file || !this.canRedact) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Applying redactions";

			let renderDoc: Awaited<ReturnType<typeof openPdfForRender>> | null = null;
			try {
				const loaded = await loadPdf(this.file);
				renderDoc = await openPdfForRender(loaded.bytes);
				const output = await PDFDocument.create();
				let flattened = 0;

				for (let index = 0; index < loaded.pageCount; index += 1) {
					const pageNumber = index + 1;
					const pageRegions = this.regions.filter((region) => region.page === pageNumber);
					if (pageRegions.length === 0) {
						const [copied] = await output.copyPages(loaded.doc, [index]);
						output.addPage(copied);
						continue;
					}
					this.status = `Rasterizing redacted page ${pageNumber} of ${loaded.pageCount}`;
					const pdfPage = await renderDoc.getPage(pageNumber);
					const viewport = pdfPage.getViewport({ scale: 1 });
					pdfPage.cleanup();
					const rendered = await renderPage(renderDoc, pageNumber, 2);
					const ctx = rendered.canvas.getContext("2d");
					if (!ctx) throw new Error("Your browser could not draw the redaction boxes.");
					ctx.fillStyle = "#000000";
					for (const region of pageRegions) {
						ctx.fillRect(
							region.x * rendered.width,
							region.y * rendered.height,
							region.w * rendered.width,
							region.h * rendered.height,
						);
					}
					const blob = await new Promise<Blob | null>((resolve) => rendered.canvas.toBlob(resolve, "image/png"));
					rendered.canvas.width = 0;
					rendered.canvas.height = 0;
					if (!blob) throw new Error(`Redacted page ${pageNumber} could not be encoded.`);
					const image = await output.embedPng(await blob.arrayBuffer());
					const page = output.addPage([viewport.width, viewport.height]);
					page.drawImage(image, { x: 0, y: 0, width: viewport.width, height: viewport.height });
					flattened += 1;
				}

				this.status = "Saving the redacted PDF";
				const bytes = await savePdf(output);
				const name = `${baseName(this.file.name)}-redacted.pdf`;
				this.result = makeResult(name, pdfBlob(bytes));
				this.resultSummary = `${this.regions.length} ${this.regions.length === 1 ? "area" : "areas"} blacked out across ${flattened} ${flattened === 1 ? "page" : "pages"}. Redacted pages are flattened images, so text under the boxes and on those pages is removed.`;
			} catch (error) {
				this.error = errorMessage(error, "The redactions could not be applied.");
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
