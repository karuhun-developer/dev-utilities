import { baseName, errorMessage, formatBytes, loadPdf, saveBlob } from "../../../lib/pdf/engine";
import { openPdfForRender } from "../../../lib/pdf/render";
import { isPdfFile, registerTool } from "../runtime";

export function registerPdfToTextTool(): void {
	registerTool("pdfToTextTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		pages: [] as string[],
		labelPages: true,
		extracted: false,
		copied: false,
		warning: "",
		error: "",
		status: "",

		get canExtract() {
			return Boolean(this.file) && !this.loading && !this.processing && this.pageCount > 0;
		},

		get output() {
			if (!this.extracted) return "";
			return this.pages
				.map((text, index) => (this.labelPages ? `--- Page ${index + 1} ---\n${text}` : text))
				.join("\n\n")
				.trim();
		},

		get characterCount() {
			return this.output.length;
		},

		get textReady() {
			return this.extracted;
		},

		get hasText() {
			return this.pages.some((text) => text.trim().length > 0);
		},

		formatSize: formatBytes,

		clearOutput() {
			this.pages = [];
			this.extracted = false;
			this.copied = false;
			this.warning = "";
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
				this.error = "Choose a PDF file to read text from.";
				return;
			}
			this.clearOutput();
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
			this.clearOutput();
			this.file = null;
			this.pageCount = 0;
			this.error = "";
		},

		async extract() {
			if (!this.file || !this.canExtract) return;
			this.processing = true;
			this.error = "";
			this.clearOutput();

			let renderDoc: Awaited<ReturnType<typeof openPdfForRender>> | null = null;
			try {
				const loaded = await loadPdf(this.file);
				renderDoc = await openPdfForRender(loaded.bytes);
				const collected: string[] = [];

				for (let pageNumber = 1; pageNumber <= loaded.pageCount; pageNumber += 1) {
					this.status = `Reading text from page ${pageNumber} of ${loaded.pageCount}`;
					const page = await renderDoc.getPage(pageNumber);
					const content = await page.getTextContent();
					let text = "";
					for (const item of content.items) {
						if ("str" in item && typeof item.str === "string") {
							text += item.str;
							if (item.hasEOL) text += "\n";
						}
					}
					collected.push(text.replace(/[ \t]+\n/g, "\n").trim());
					page.cleanup();
					await new Promise((resolve) => window.setTimeout(resolve, 0));
				}

				this.pages = collected;
				this.extracted = true;
				if (collected.every((text) => text.length === 0)) {
					this.warning = "No selectable text was found. This PDF is probably a scan or photos of pages. OCR is not available on this page.";
				}
			} catch (error) {
				this.error = errorMessage(error, "Text could not be extracted from this PDF.");
			} finally {
				this.status = "";
				if (renderDoc) {
					try {
						await renderDoc.loadingTask.destroy();
					} catch {
						// Already closed.
					}
				}
				this.processing = false;
			}
		},

		async copyText() {
			if (!this.textReady) return;
			try {
				await navigator.clipboard.writeText(this.output);
				this.copied = true;
				window.setTimeout(() => {
					this.copied = false;
				}, 2000);
			} catch {
				this.error = "Your browser blocked clipboard access. Select the text and copy it manually, or download the .txt file.";
			}
		},

		downloadText() {
			if (!this.textReady || !this.file) return;
			const blob = new Blob([this.output], { type: "text/plain;charset=utf-8" });
			saveBlob(blob, `${baseName(this.file.name)}.txt`);
		},
	}));
}
