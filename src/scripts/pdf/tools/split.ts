import { PDFDocument } from "@cantoo/pdf-lib";
import {
	baseName,
	errorMessage,
	flattenRanges,
	formatBytes,
	loadPdf,
	makeZip,
	parseRangeList,
	pdfBlob,
	savePdf,
} from "../../../lib/pdf/engine";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

type SplitMode = "ranges" | "each" | "every";

export function registerSplitPdfTool(): void {
	registerTool("splitPdfTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		mode: "ranges" as SplitMode,
		rangeInput: "1-3",
		chunkSize: 2,
		error: "",
		notice: "",
		status: "",
		result: null as ResultFile | null,
		resultSummary: "",

		get canSplit() {
			return Boolean(this.file) && !this.loading && !this.processing && this.pageCount > 0;
		},

		formatSize: formatBytes,

		clearResult() {
			if (this.result) releaseResult(this.result);
			this.result = null;
			this.resultSummary = "";
			this.status = "";
		},

		resetFile() {
			this.clearResult();
			this.file = null;
			this.pageCount = 0;
			this.error = "";
			this.notice = "";
		},

		setMode(mode: SplitMode) {
			this.mode = mode;
			this.error = "";
			this.clearResult();
		},

		async onDrop(event: DragEvent) {
			this.isDragging = false;
			const files = Array.from(event.dataTransfer?.files ?? []);
			await this.addFile(files);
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
			this.notice = "";
			if (!chosen) {
				this.error = "Choose a PDF file. Other file types cannot be split here.";
				return;
			}
			if (files.length > 1) this.notice = "Only the first PDF was used.";
			this.clearResult();
			this.file = chosen;
			this.loading = true;
			this.pageCount = 0;
			try {
				const loaded = await loadPdf(chosen);
				this.pageCount = loaded.pageCount;
				this.rangeInput = this.pageCount > 1 ? `1-${Math.min(3, this.pageCount)}` : "1";
				this.chunkSize = Math.min(2, this.pageCount);
			} catch (error) {
				this.file = null;
				this.error = errorMessage(error);
			} finally {
				this.loading = false;
			}
		},

		async split() {
			if (!this.file || !this.canSplit) return;
			this.processing = true;
			this.error = "";
			this.status = "Reading pages";
			this.clearResult();

			try {
				const loaded = await loadPdf(this.file);
				const base = baseName(this.file.name);

				if (this.mode === "ranges") {
					const ranges = parseRangeList(this.rangeInput, loaded.pageCount);
					const pages = flattenRanges(ranges);
					const output = await PDFDocument.create();
					const copied = await output.copyPages(
						loaded.doc,
						pages.map((page) => page - 1),
					);
					for (const page of copied) output.addPage(page);
					const bytes = await savePdf(output);
					const name = `${base}-extracted.pdf`;
					this.result = makeResult(name, pdfBlob(bytes));
					this.resultSummary = `${pages.length} ${pages.length === 1 ? "page" : "pages"} extracted from ${loaded.pageCount}.`;
				} else if (this.mode === "each") {
					if (loaded.pageCount === 1) {
						this.result = makeResult(`${base}-page-1.pdf`, pdfBlob(loaded.bytes));
						this.resultSummary = "This PDF has one page, so it is returned as a single file.";
					} else {
						const entries: { name: string; data: Blob }[] = [];
						const pad = String(loaded.pageCount).length;
						for (let index = 0; index < loaded.pageCount; index += 1) {
							this.status = `Splitting page ${index + 1} of ${loaded.pageCount}`;
							const single = await PDFDocument.create();
							const [page] = await single.copyPages(loaded.doc, [index]);
							single.addPage(page);
							const bytes = await savePdf(single);
							entries.push({
								name: `${base}-page-${String(index + 1).padStart(pad, "0")}.pdf`,
								data: pdfBlob(bytes),
							});
						}
						this.status = "Packing files into a ZIP archive";
						const zip = await makeZip(entries);
						this.result = makeResult(`${base}-split-pages.zip`, zip);
						this.resultSummary = `${loaded.pageCount} single-page PDFs packed into one ZIP.`;
					}
				} else {
					const chunk = Math.floor(Number(this.chunkSize));
					if (!Number.isFinite(chunk) || chunk < 1) {
						throw new Error("Pages per file must be at least 1.");
					}
					if (chunk >= loaded.pageCount) {
						throw new Error(`This PDF has ${loaded.pageCount} pages. Choose a number smaller than that to split it.`);
					}
					const entries: { name: string; data: Blob }[] = [];
					let part = 0;
					for (let start = 0; start < loaded.pageCount; start += chunk) {
						part += 1;
						const end = Math.min(start + chunk, loaded.pageCount);
						this.status = `Building part ${part}`;
						const indices = [];
						for (let index = start; index < end; index += 1) indices.push(index);
						const piece = await PDFDocument.create();
						const copied = await piece.copyPages(loaded.doc, indices);
						for (const page of copied) piece.addPage(page);
						const bytes = await savePdf(piece);
						entries.push({
							name: `${base}-part-${String(part).padStart(2, "0")}.pdf`,
							data: pdfBlob(bytes),
						});
					}
					this.status = "Packing files into a ZIP archive";
					const zip = await makeZip(entries);
					this.result = makeResult(`${base}-split-parts.zip`, zip);
					this.resultSummary = `${loaded.pageCount} pages split into ${part} PDFs of ${chunk} ${chunk === 1 ? "page" : "pages"} each.`;
				}
			} catch (error) {
				this.error = errorMessage(error, "The PDF could not be split.");
			} finally {
				this.status = "";
				this.processing = false;
			}
		},
	}));
}
