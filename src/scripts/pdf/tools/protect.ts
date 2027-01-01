import { PDFDocument } from "@cantoo/pdf-lib";
import { baseName, errorMessage, formatBytes, loadPdf, pdfBlob, savePdf } from "../../../lib/pdf/engine";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

function randomOwnerPassword(): string {
	const bytes = new Uint8Array(24);
	crypto.getRandomValues(bytes);
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function registerProtectPdfTool(): void {
	registerTool("protectPdfTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		password: "",
		confirmPassword: "",
		showPassword: false,
		error: "",
		status: "",
		result: null as ResultFile | null,
		resultSummary: "",

		get passwordsMatch() {
			return this.password.length > 0 && this.password === this.confirmPassword;
		},

		get canProtect() {
			return (
				Boolean(this.file) &&
				!this.loading &&
				!this.processing &&
				this.pageCount > 0 &&
				this.passwordsMatch &&
				this.password.length >= 4
			);
		},

		get passwordHint() {
			if (!this.password) return "Use at least 4 characters. A longer phrase is stronger than a short password.";
			if (this.password.length < 4) return "Use at least 4 characters.";
			if (this.confirmPassword && this.password !== this.confirmPassword) return "The two passwords do not match.";
			return "A longer phrase is stronger than a short password.";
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
				this.error = "Choose a PDF file to protect.";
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
			this.password = "";
			this.confirmPassword = "";
			this.showPassword = false;
			this.error = "";
		},

		async protect() {
			if (!this.file || !this.canProtect) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Encrypting the PDF with AES-256";

			try {
				const bytes = new Uint8Array(await this.file.arrayBuffer());
				const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
				if (doc.isEncrypted) {
					throw new Error("This PDF is already password protected. Unlock it first, then protect it again.");
				}
				doc.encrypt({
					userPassword: this.password,
					ownerPassword: randomOwnerPassword(),
					algorithm: "AES-256",
				});
				const encrypted = await savePdf(doc);
				const name = `${baseName(this.file.name)}-protected.pdf`;
				this.result = makeResult(name, pdfBlob(encrypted));
				this.resultSummary =
					"AES-256 encryption applied. The file will ask for this password when opened. Store the password safely; it cannot be recovered from the file.";
				this.password = "";
				this.confirmPassword = "";
			} catch (error) {
				this.error = errorMessage(error, "The PDF could not be encrypted.");
			} finally {
				this.status = "";
				this.processing = false;
			}
		},
	}));
}
