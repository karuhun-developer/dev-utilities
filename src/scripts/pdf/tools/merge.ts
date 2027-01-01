import { PDFDocument } from "@cantoo/pdf-lib";
import { baseName, errorMessage, formatBytes, loadPdf, pdfBlob, savePdf } from "../../../lib/pdf/engine";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

interface MergeItem {
	id: number;
	file: File;
	name: string;
	size: number;
	pages: number | null;
	error: string;
}

let nextId = 1;

export function registerMergePdfTool(): void {
	registerTool("mergePdfTool", () => ({
		items: [] as MergeItem[],
		isDragging: false,
		loading: false,
		processing: false,
		error: "",
		notice: "",
		status: "",
		result: null as ResultFile | null,

		get validItems() {
			return this.items.filter((item) => item.pages !== null && !item.error);
		},

		get validCount() {
			return this.validItems.length;
		},

		get canMerge() {
			return !this.processing && !this.loading && this.validCount >= 2;
		},

		formatSize: formatBytes,

		clearResult() {
			if (this.result) releaseResult(this.result);
			this.result = null;
			this.status = "";
		},

		async onDrop(event: DragEvent) {
			this.isDragging = false;
			const files = Array.from(event.dataTransfer?.files ?? []);
			await this.addFiles(files);
		},

		async onFileChange(event: Event) {
			const input = event.target as HTMLInputElement;
			await this.addFiles(Array.from(input.files ?? []));
			input.value = "";
		},

		async addFiles(files: File[]) {
			if (files.length === 0) return;
			const pdfFiles = files.filter(isPdfFile);
			const skipped = files.length - pdfFiles.length;
			this.error = "";
			this.notice = skipped > 0 ? `${skipped} non-PDF ${skipped === 1 ? "file was" : "files were"} ignored.` : "";
			if (pdfFiles.length === 0) {
				this.error = "Only PDF files can be merged. Choose one or more .pdf files.";
				return;
			}

			this.clearResult();
			this.loading = true;

			for (const file of pdfFiles) {
				const item: MergeItem = {
					id: nextId++,
					file,
					name: file.name,
					size: file.size,
					pages: null,
					error: "",
				};
				try {
					const loaded = await loadPdf(file);
					item.pages = loaded.pageCount;
				} catch (error) {
					item.error = errorMessage(error);
				}
				this.items.push(item);
			}

			this.loading = false;
		},

		move(index: number, direction: -1 | 1) {
			const target = index + direction;
			if (target < 0 || target >= this.items.length) return;
			const [item] = this.items.splice(index, 1);
			this.items.splice(target, 0, item);
			this.clearResult();
		},

		remove(index: number) {
			this.items.splice(index, 1);
			this.clearResult();
		},

		clearAll() {
			if (this.processing) return;
			this.items = [];
			this.clearResult();
			this.error = "";
			this.notice = "";
		},

		async merge() {
			if (!this.canMerge) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Reading files and merging pages";

			try {
				const output = await PDFDocument.create();
				const valid = this.validItems;
				for (let index = 0; index < valid.length; index += 1) {
					this.status = `Merging file ${index + 1} of ${valid.length}`;
					const loaded = await loadPdf(valid[index].file);
					const copied = await output.copyPages(loaded.doc, loaded.doc.getPageIndices());
					for (const page of copied) output.addPage(page);
					await new Promise((resolve) => window.setTimeout(resolve, 0));
				}
				const bytes = await savePdf(output);
				const name = `${baseName(valid[0].name)}-merged.pdf`;
				this.result = makeResult(name, pdfBlob(bytes));
				this.status = `${valid.length} files merged into ${output.getPageCount()} pages.`;
			} catch (error) {
				this.error = errorMessage(error, "The PDF files could not be merged.");
				this.status = "";
			} finally {
				this.processing = false;
			}
		},
	}));
}
