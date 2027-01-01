import { PDFDocument, degrees } from "@cantoo/pdf-lib";
import { baseName, errorMessage, formatBytes, loadPdf, pdfBlob, savePdf } from "../../../lib/pdf/engine";
import { openPdfForRender, renderThumbnail } from "../../../lib/pdf/render";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

interface PageItem {
	uid: number;
	sourceIndex: number;
	rotation: number;
}

let nextUid = 1;

export function registerOrganizePdfTool(): void {
	registerTool("organizePdfTool", () => {
		let renderDoc: Awaited<ReturnType<typeof openPdfForRender>> | null = null;
		return {
		file: null as File | null,
		pageCount: 0,
		loading: false,
		processing: false,
		error: "",
		status: "",
		progress: 0,
		isDragging: false,
		items: [] as PageItem[],
		thumbs: {} as Record<number, string>,
		result: null as ResultFile | null,
		resultSummary: "",

		get canOrganize() {
			return Boolean(this.file) && !this.loading && !this.processing && this.items.length > 0;
		},

		get changed() {
			if (this.items.length !== this.pageCount) return true;
			return this.items.some((item, position) => item.sourceIndex !== position || item.rotation % 360 !== 0);
		},

		formatSize: formatBytes,

		clearResult() {
			if (this.result) releaseResult(this.result);
			this.result = null;
			this.resultSummary = "";
			this.status = "";
		},

		async closeSource() {
			if (renderDoc) {
				try {
					await renderDoc.loadingTask.destroy();
				} catch {
					// Already closed.
				}
				renderDoc = null;
			}
		},

		async resetAll() {
			await this.closeSource();
			this.clearResult();
			this.file = null;
			this.pageCount = 0;
			this.items = [];
			this.thumbs = {};
			this.error = "";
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
				this.error = "Choose a PDF file to organize.";
				return;
			}
			await this.closeSource();
			this.clearResult();
			this.file = chosen;
			this.items = [];
			this.thumbs = {};
			this.pageCount = 0;
			this.loading = true;
			this.progress = 0;

			try {
				const loaded = await loadPdf(chosen);
				if (loaded.pageCount < 1) throw new Error("This PDF has no pages.");
				this.pageCount = loaded.pageCount;
				this.items = loaded.doc.getPageIndices().map((sourceIndex) => ({
					uid: nextUid++,
					sourceIndex,
					rotation: 0,
				}));
				renderDoc = await openPdfForRender(loaded.bytes);
				for (let index = 0; index < loaded.pageCount; index += 1) {
					const url = await renderThumbnail(renderDoc, index + 1, 180);
					this.thumbs = { ...this.thumbs, [index]: url };
					this.progress = Math.round(((index + 1) / loaded.pageCount) * 100);
				}
			} catch (error) {
				this.error = errorMessage(error, "The PDF preview could not be prepared.");
			} finally {
				this.loading = false;
			}
		},

		resetOrder() {
			if (this.loading || this.processing) return;
			this.items = Array.from({ length: this.pageCount }, (_, sourceIndex) => ({
				uid: nextUid++,
				sourceIndex,
				rotation: 0,
			}));
			this.clearResult();
		},

		move(index: number, direction: -1 | 1) {
			const target = index + direction;
			if (target < 0 || target >= this.items.length) return;
			const next = [...this.items];
			const [item] = next.splice(index, 1);
			next.splice(target, 0, item);
			this.items = next;
			this.clearResult();
		},

		rotate(index: number, delta: -90 | 90) {
			const next = [...this.items];
			const item = next[index];
			next[index] = { ...item, rotation: (item.rotation + delta + 360) % 360 };
			this.items = next;
			this.clearResult();
		},

		remove(index: number) {
			this.items = this.items.filter((_, position) => position !== index);
			this.clearResult();
		},

		async organize() {
			if (!this.file || !this.canOrganize) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Rebuilding the PDF in the new order";
			this.progress = 25;

			try {
				const loaded = await loadPdf(this.file);
				const output = await PDFDocument.create();
				const order = [...this.items];
				const copied = await output.copyPages(
					loaded.doc,
					order.map((item) => item.sourceIndex),
				);
				this.progress = 65;
				copied.forEach((page, index) => {
					const item = order[index];
					if (item.rotation) {
						const current = page.getRotation().angle;
						page.setRotation(degrees(((current + item.rotation) % 360 + 360) % 360));
					}
					output.addPage(page);
				});
				this.status = "Saving the result";
				const bytes = await savePdf(output);
				const name = `${baseName(this.file.name)}-organized.pdf`;
				this.result = makeResult(name, pdfBlob(bytes));
				this.resultSummary = `${order.length} of ${this.pageCount} pages kept, in the order shown above.`;
				this.progress = 100;
			} catch (error) {
				this.error = errorMessage(error, "The PDF pages could not be rebuilt.");
			} finally {
				this.status = "";
				this.processing = false;
			}
		},
		};
	});
}
