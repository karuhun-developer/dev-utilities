import { PDFDocument } from "@cantoo/pdf-lib";
import {
	MM_TO_PT,
	PAGE_SIZES,
	baseName,
	errorMessage,
	formatBytes,
	pdfBlob,
	savePdf,
	type PageSizeKey,
} from "../../../lib/pdf/engine";
import { measureImage, normalizeImage } from "../../../lib/pdf/image";
import { isImageFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

interface ImageItem {
	id: number;
	file: File;
	name: string;
	size: number;
	width: number;
	height: number;
	previewUrl: string;
	error: string;
}

let nextId = 1;
type Orientation = "auto" | "portrait" | "landscape";

export function registerImagesToPdfTool(): void {
	registerTool("imagesToPdfTool", () => ({
		items: [] as ImageItem[],
		loading: false,
		isDragging: false,
		processing: false,
		pageSize: "a4" as PageSizeKey | "match",
		orientation: "auto" as Orientation,
		margin: 10,
		error: "",
		status: "",
		progress: 0,
		result: null as ResultFile | null,
		resultSummary: "",

		get validItems() {
			return this.items.filter((item) => !item.error);
		},

		get canCreate() {
			return this.validItems.length > 0 && !this.loading && !this.processing;
		},

		get marginValid() {
			return Number.isFinite(Number(this.margin)) && Number(this.margin) >= 0;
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
			await this.addFiles(Array.from(event.dataTransfer?.files ?? []));
		},

		async onFileChange(event: Event) {
			const input = event.target as HTMLInputElement;
			await this.addFiles(Array.from(input.files ?? []));
			input.value = "";
		},

		async addFiles(files: File[]) {
			if (files.length === 0) return;
			const images = files.filter(isImageFile);
			this.error = "";
			if (images.length === 0) {
				this.error = "Choose image files: JPG, PNG, WebP, GIF, or BMP.";
				return;
			}
			this.clearResult();
			this.loading = true;
			for (const file of images) {
				const item: ImageItem = {
					id: nextId++,
					file,
					name: file.name,
					size: file.size,
					width: 0,
					height: 0,
					previewUrl: URL.createObjectURL(file),
					error: "",
				};
				try {
					const size = await measureImage(file);
					item.width = size.width;
					item.height = size.height;
				} catch (error) {
					item.error = errorMessage(error, "This image could not be read.");
				}
				this.items.push(item);
			}
			this.loading = false;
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

		remove(index: number) {
			const [item] = this.items.splice(index, 1);
			if (item) URL.revokeObjectURL(item.previewUrl);
			this.clearResult();
		},

		clearAll() {
			if (this.processing) return;
			for (const item of this.items) URL.revokeObjectURL(item.previewUrl);
			this.items = [];
			this.clearResult();
			this.error = "";
		},

		async create() {
			if (!this.canCreate) return;
			if (!this.marginValid) {
				this.error = "Enter a margin of 0 or more millimetres.";
				return;
			}
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.progress = 0;

			try {
				const output = await PDFDocument.create();
				const margin = Number(this.margin) * MM_TO_PT;
				const valid = this.validItems;
				let placed = 0;

				for (let index = 0; index < valid.length; index += 1) {
					const item = valid[index];
					this.status = `Placing image ${index + 1} of ${valid.length}`;
					this.progress = Math.round((index / valid.length) * 100);
					const normalized = await normalizeImage(item.file);
					const bytes = new Uint8Array(await normalized.blob.arrayBuffer());
					const embedded =
						normalized.mime === "image/png" ? await output.embedPng(bytes) : await output.embedJpg(bytes);

					const imageW = normalized.width * 0.75;
					const imageH = normalized.height * 0.75;
					let pageW: number;
					let pageH: number;
					let drawW: number;
					let drawH: number;
					let drawX: number;
					let drawY: number;

					if (this.pageSize === "match") {
						pageW = imageW + margin * 2;
						pageH = imageH + margin * 2;
						drawW = imageW;
						drawH = imageH;
						drawX = margin;
						drawY = margin;
					} else {
						const preset = PAGE_SIZES[this.pageSize];
						let width = preset[0];
						let height = preset[1];
						const useLandscape =
							this.orientation === "landscape" ||
							(this.orientation === "auto" && imageW > imageH);
						if (useLandscape) {
							width = preset[1];
							height = preset[0];
						}
						if (margin * 2 >= width - 24 || margin * 2 >= height - 24) {
							throw new Error("The margin is too large for this page size. Use a smaller margin.");
						}
						const scale = Math.min((width - margin * 2) / imageW, (height - margin * 2) / imageH);
						drawW = imageW * scale;
						drawH = imageH * scale;
						pageW = width;
						pageH = height;
						drawX = (width - drawW) / 2;
						drawY = (height - drawH) / 2;
					}

					const page = output.addPage([pageW, pageH]);
					page.drawImage(embedded, { x: drawX, y: drawY, width: drawW, height: drawH });
					placed += 1;
					await new Promise((resolve) => window.setTimeout(resolve, 0));
				}

				this.status = "Saving the PDF";
				this.progress = 96;
				const bytes = await savePdf(output);
				const first = valid[0];
				const name =
					valid.length === 1
						? `${baseName(first.name)}-image.pdf`
						: `${baseName(first.name)}-images.pdf`;
				this.result = makeResult(name, pdfBlob(bytes));
				this.resultSummary = `${placed} ${placed === 1 ? "image" : "images"} placed on ${placed} ${placed === 1 ? "page" : "pages"}.`;
				this.progress = 100;
			} catch (error) {
				this.error = errorMessage(error, "The images could not be turned into a PDF.");
			} finally {
				this.status = "";
				this.processing = false;
			}
		},
	}));
}
