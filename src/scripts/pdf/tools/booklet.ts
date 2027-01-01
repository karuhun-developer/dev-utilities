import { PDFDocument } from "@cantoo/pdf-lib";
import { PAGE_SIZES, baseName, errorMessage, formatBytes, loadPdf, pdfBlob, savePdf, type PageSizeKey } from "../../../lib/pdf/engine";
import { openPdfForRender, renderPage } from "../../../lib/pdf/render";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

export function registerBookletPdfTool(): void {
	registerTool("bookletPdfTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		pageSize: "a4" as PageSizeKey,
		error: "",
		status: "",
		result: null as ResultFile | null,
		resultSummary: "",

		get canMake() {
			return Boolean(this.file) && !this.loading && !this.processing && this.pageCount > 1;
		},

		get sheetCount() {
			return Math.ceil(this.pageCount / 4);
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
				this.error = "Choose a PDF file for the booklet.";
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

		async make() {
			if (!this.file || !this.canMake) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Laying out booklet sheets";

			let renderDoc: Awaited<ReturnType<typeof openPdfForRender>> | null = null;
			try {
				const loaded = await loadPdf(this.file);
				renderDoc = await openPdfForRender(loaded.bytes);
				const [shortSide, longSide] = PAGE_SIZES[this.pageSize];
				const sheetW = longSide;
				const sheetH = shortSide;
				const scale = 2;
				const pxW = Math.round(sheetW * scale);
				const pxH = Math.round(sheetH * scale);
				const slotW = pxW / 2;
				const padded = Math.ceil(loaded.pageCount / 4) * 4;
				const sheet = document.createElement("canvas");
				sheet.width = pxW;
				sheet.height = pxH;
				const ctx = sheet.getContext("2d");
				if (!ctx) throw new Error("Your browser could not create a canvas for the booklet.");

				const output = await PDFDocument.create();
				const totalSides = padded / 2;

				for (let side = 0; side < totalSides; side += 1) {
					const sheetIndex = Math.floor(side / 2);
					const isBack = side % 2 === 1;
					const leftPage = isBack ? 2 + sheetIndex * 2 : padded - sheetIndex * 2;
					const rightPage = isBack ? padded - 1 - sheetIndex * 2 : 1 + sheetIndex * 2;
					const slots: Array<{ slot: number; page: number }> = [
						{ slot: 0, page: leftPage },
						{ slot: 1, page: rightPage },
					];
					this.status = `Building sheet ${sheetIndex + 1} of ${padded / 4}`;
					ctx.fillStyle = "#ffffff";
					ctx.fillRect(0, 0, pxW, pxH);

					for (const item of slots) {
						if (item.page < 1 || item.page > loaded.pageCount) continue;
						const pdfPage = await renderDoc.getPage(item.page);
						const base = pdfPage.getViewport({ scale: 1 });
						pdfPage.cleanup();
						const fit = Math.min(slotW / base.width, pxH / base.height);
						const rendered = await renderPage(renderDoc, item.page, fit);
						const dx = item.slot * slotW + (slotW - rendered.width) / 2;
						const dy = (pxH - rendered.height) / 2;
						ctx.drawImage(rendered.canvas, dx, dy);
						rendered.canvas.width = 0;
						rendered.canvas.height = 0;
					}

					const blob = await new Promise<Blob | null>((resolve) => sheet.toBlob(resolve, "image/jpeg", 0.9));
					if (!blob) throw new Error("A booklet sheet could not be encoded.");
					const image = await output.embedJpg(await blob.arrayBuffer());
					const page = output.addPage([sheetW, sheetH]);
					page.drawImage(image, { x: 0, y: 0, width: sheetW, height: sheetH });
				}

				sheet.width = 0;
				sheet.height = 0;
				const bytes = await savePdf(output);
				const name = `${baseName(this.file.name)}-booklet.pdf`;
				this.result = makeResult(name, pdfBlob(bytes));
				this.resultSummary = `${loaded.pageCount} pages arranged on ${totalSides} booklet sides (${padded / 4} sheets, printed double-sided and folded).`;
			} catch (error) {
				this.error = errorMessage(error, "The booklet could not be built.");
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
