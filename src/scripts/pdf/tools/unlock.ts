import { PDFDocument } from "@cantoo/pdf-lib";
import { baseName, errorMessage, formatBytes, pdfBlob, savePdf } from "../../../lib/pdf/engine";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

export function registerUnlockPdfTool(): void {
	registerTool("unlockPdfTool", () => ({
		file: null as File | null,
		isDragging: false,
		processing: false,
		password: "",
		showPassword: false,
		error: "",
		status: "",
		result: null as ResultFile | null,
		resultSummary: "",

		get canUnlock() {
			return Boolean(this.file) && !this.processing;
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
				this.error = "Choose a PDF file to unlock.";
				return;
			}
			this.clearResult();
			this.file = chosen;
		},

		removeFile() {
			if (this.processing) return;
			this.clearResult();
			this.file = null;
			this.password = "";
			this.showPassword = false;
			this.error = "";
		},

		async unlock() {
			if (!this.file || !this.canUnlock) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Checking the password and removing protection";

			try {
				const bytes = new Uint8Array(await this.file.arrayBuffer());
				let probe: PDFDocument;
				try {
					probe = await PDFDocument.load(bytes, { ignoreEncryption: true });
				} catch {
					throw new Error("This file could not be read as a PDF.");
				}
				if (!probe.isEncrypted) {
					throw new Error("This PDF is not password protected. There is nothing to unlock.");
				}

				let opened: PDFDocument;
				try {
					opened = await PDFDocument.load(bytes, { password: this.password });
				} catch (error) {
					if (/password/i.test(errorMessage(error))) {
						throw new Error("That password is incorrect. Check it and try again.");
					}
					throw new Error("This PDF could not be decrypted. Check the password and try again.");
				}

				const clean = await PDFDocument.create();
				const copied = await clean.copyPages(opened, opened.getPageIndices());
				for (const page of copied) clean.addPage(page);
				const decrypted = await savePdf(clean);
				const name = `${baseName(this.file.name)}-unlocked.pdf`;
				this.result = makeResult(name, pdfBlob(decrypted));
				this.resultSummary = "Password protection removed. The output PDF opens without a password.";
				this.password = "";
			} catch (error) {
				this.error = errorMessage(error, "This PDF could not be unlocked. Check the password and try again.");
			} finally {
				this.status = "";
				this.processing = false;
			}
		},
	}));
}
