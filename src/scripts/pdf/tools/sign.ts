import { degrees } from "@cantoo/pdf-lib";
import {
	baseName,
	displayPointToPdf,
	displayedSize,
	errorMessage,
	formatBytes,
	loadPdf,
	pageRotation,
	pdfBlob,
	savePdf,
} from "../../../lib/pdf/engine";
import { canvasToBlob, decodeImage } from "../../../lib/pdf/image";
import { openPdfForRender, renderPreview, type PagePreview } from "../../../lib/pdf/render";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";
import type { PDFDocumentProxy } from "pdfjs-dist";

type SignatureKind = "type" | "draw" | "upload";
type SignatureSource = SignatureKind | null;

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

export function registerSignPdfTool(): void {
	registerTool("signPdfTool", () => {
		let sourceBytes: Uint8Array | null = null;
		let renderDoc: PDFDocumentProxy | null = null;
		let signatureBlob: Blob | null = null;
		let signatureUrl: string | null = null;
		let signatureRequest = 0;
		let previewRequest = 0;
		let sourceRequest = 0;

		return {
			file: null as File | null,
			pageCount: 0,
			loading: false,
			isDragging: false,
			processing: false,
			selectedPage: 1,
			preview: null as PagePreview | null,
			previewLoading: false,
			signatureKind: "type" as SignatureKind,
			signatureSource: null as SignatureSource,
			typedName: "",
			signatureFont: "script" as "script" | "serif",
			signatureReady: false,
			signatureUrl: "",
			signatureWidth: 0,
			signatureHeight: 0,
			uploadedName: "",
			drawing: false,
			hasDrawing: false,
			posX: 78,
			posY: 82,
			widthPct: 26,
			error: "",
			status: "",
			result: null as ResultFile | null,
			resultSummary: "",

			init() {},

			destroy() {
				sourceRequest += 1;
				previewRequest += 1;
				signatureRequest += 1;
				if (renderDoc) void renderDoc.loadingTask.destroy().catch(() => undefined);
				if (signatureUrl) URL.revokeObjectURL(signatureUrl);
			},

			formatSize: formatBytes,

			get canSign() {
				return (
					Boolean(this.file) &&
					this.signatureReady &&
					Boolean(this.preview) &&
					!this.previewLoading &&
					!this.loading &&
					!this.processing
				);
			},

			get placement() {
				if (!this.preview || !this.signatureReady) return null;
				const aspect = this.signatureHeight / Math.max(1, this.signatureWidth);
				let widthPt = (Number(this.widthPct) / 100) * this.preview.displayWidth;
				let heightPt = widthPt * aspect;
				const maxHeight = this.preview.displayHeight * 0.6;
				if (heightPt > maxHeight) {
					heightPt = maxHeight;
					widthPt = heightPt / aspect;
				}
				const halfWidthPct = (widthPt / 2 / this.preview.displayWidth) * 100;
				const halfHeightPct = (heightPt / 2 / this.preview.displayHeight) * 100;
				const left = clamp(Number(this.posX), halfWidthPct, 100 - halfWidthPct);
				const top = clamp(Number(this.posY), halfHeightPct, 100 - halfHeightPct);
				return { left, top, widthPct: (widthPt / this.preview.displayWidth) * 100 };
			},

			get overlayStyle() {
				const p = this.placement;
				if (!p) return "display: none";
				return `left: ${p.left}%; top: ${p.top}%; width: ${p.widthPct}%;`;
			},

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
					this.error = "Choose a PDF file to sign.";
					return;
				}
				sourceRequest += 1;
				const token = sourceRequest;
				this.clearResult();
				if (renderDoc) {
					try {
						await renderDoc.loadingTask.destroy();
					} catch {
						// Already closed.
					}
					renderDoc = null;
				}
				sourceBytes = null;
				this.file = chosen;
				this.pageCount = 0;
				this.selectedPage = 1;
				this.preview = null;
				this.loading = true;

				try {
					const loaded = await loadPdf(chosen);
					if (token !== sourceRequest) return;
					sourceBytes = loaded.bytes;
					this.pageCount = loaded.pageCount;
					this.selectedPage = Math.min(1, loaded.pageCount);
					renderDoc = await openPdfForRender(loaded.bytes);
					if (token !== sourceRequest) {
						try {
							await renderDoc.loadingTask.destroy();
						} catch {
							// Already closed.
						}
						renderDoc = null;
						return;
					}
					this.loading = false;
					await this.loadPreview();
				} catch (error) {
					if (token === sourceRequest) {
						this.file = null;
						this.error = errorMessage(error, "The PDF preview could not be prepared.");
					}
				} finally {
					if (token === sourceRequest) this.loading = false;
				}
			},

			async loadPreview() {
				if (!renderDoc) return;
				const token = ++previewRequest;
				this.previewLoading = true;
				try {
					const page = clamp(Math.trunc(Number(this.selectedPage)) || 1, 1, this.pageCount);
					this.selectedPage = page;
					const preview = await renderPreview(renderDoc, page, 620);
					if (token !== previewRequest) return;
					this.preview = preview;
				} catch (error) {
					if (token === previewRequest) {
						this.preview = null;
						this.error = errorMessage(error, "This page preview could not be rendered.");
					}
				} finally {
					if (token === previewRequest) this.previewLoading = false;
				}
			},

			async changePage(value: number) {
				if (!this.file) return;
				const next = clamp(Math.trunc(Number(value)) || 1, 1, this.pageCount);
				this.selectedPage = next;
				this.clearResult();
				await this.loadPreview();
			},

			async previousPage() {
				if (this.selectedPage <= 1) return;
				await this.changePage(this.selectedPage - 1);
			},

			async nextPage() {
				if (this.selectedPage >= this.pageCount) return;
				await this.changePage(this.selectedPage + 1);
			},

			removeFile() {
				if (this.processing) return;
				sourceRequest += 1;
				previewRequest += 1;
				this.clearResult();
				if (renderDoc) {
					void renderDoc.loadingTask.destroy().catch(() => undefined);
					renderDoc = null;
				}
				sourceBytes = null;
				this.file = null;
				this.pageCount = 0;
				this.preview = null;
				this.selectedPage = 1;
				this.error = "";
			},

			placeAt(event: MouseEvent) {
				const element = event.currentTarget as HTMLElement;
				const rect = element.getBoundingClientRect();
				if (rect.width === 0 || rect.height === 0) return;
				const x = clamp(((event.clientX - rect.left) / rect.width) * 100, 2, 98);
				const y = clamp(((event.clientY - rect.top) / rect.height) * 100, 2, 98);
				this.posX = Math.round(x * 10) / 10;
				this.posY = Math.round(y * 10) / 10;
				this.clearResult();
			},

			setSignature(blob: Blob, width: number, height: number, source: SignatureKind) {
				if (signatureUrl) URL.revokeObjectURL(signatureUrl);
				signatureBlob = blob;
				signatureUrl = URL.createObjectURL(blob);
				this.signatureUrl = signatureUrl;
				this.signatureWidth = width;
				this.signatureHeight = height;
				this.signatureReady = true;
				this.signatureSource = source;
				this.clearResult();
			},

			clearSignature() {
				signatureRequest += 1;
				if (signatureUrl) URL.revokeObjectURL(signatureUrl);
				signatureUrl = null;
				signatureBlob = null;
				this.signatureUrl = "";
				this.signatureReady = false;
				this.signatureSource = null;
				this.clearResult();
			},

			resetSignature() {
				this.typedName = "";
				this.uploadedName = "";
				this.clearPad();
				this.clearSignature();
			},

			setKind(kind: SignatureKind) {
				this.signatureKind = kind;
				this.error = "";
				this.clearResult();
				if (kind === "type" && this.typedName.trim()) {
					void this.updateTypedSignature();
				}
			},

			async updateTypedSignature() {
				const text = this.typedName.trim();
				if (!text) {
					if (this.signatureSource === "type" || !this.signatureSource) this.clearSignature();
					return;
				}
				const token = ++signatureRequest;
				const spec =
					this.signatureFont === "serif"
						? 'italic 140px Georgia, "Times New Roman", serif'
						: '140px "Segoe Script", "Brush Script MT", "Lucida Handwriting", cursive';

				const probe = document.createElement("canvas").getContext("2d");
				if (!probe) {
					this.error = "Your browser could not create a canvas for the typed signature.";
					return;
				}
				probe.font = spec;
				let metrics = probe.measureText(text);
				let fontSize = 140;
				const maxWidth = 1700;
				if (metrics.width > maxWidth) {
					fontSize = Math.max(48, Math.floor((fontSize * maxWidth) / metrics.width));
				}
				const finalSpec =
					this.signatureFont === "serif"
						? `italic ${fontSize}px Georgia, "Times New Roman", serif`
						: `${fontSize}px "Segoe Script", "Brush Script MT", "Lucida Handwriting", cursive`;
				probe.font = finalSpec;
				metrics = probe.measureText(text);
				const ascent = metrics.actualBoundingBoxAscent || fontSize * 0.78;
				const descent = metrics.actualBoundingBoxDescent || fontSize * 0.28;
				const padding = 24;
				const width = Math.max(1, Math.ceil(metrics.width + padding * 2));
				const height = Math.max(1, Math.ceil(ascent + descent + padding * 2));

				const canvas = document.createElement("canvas");
				canvas.width = width;
				canvas.height = height;
				const context = canvas.getContext("2d");
				if (!context) return;
				context.font = finalSpec;
				context.fillStyle = "#111111";
				context.textBaseline = "alphabetic";
				context.fillText(text, padding, padding + ascent);
				const blob = await canvasToBlob(canvas, "image/png");
				if (token !== signatureRequest) return;
				this.setSignature(blob, width, height, "type");
			},

			startDraw(event: PointerEvent) {
				const canvas = this.$refs.pad as HTMLCanvasElement | undefined;
				if (!canvas) return;
				const context = canvas.getContext("2d");
				if (!context) return;
				const rect = canvas.getBoundingClientRect();
				if (!rect.width || !rect.height) return;
				const x = (event.clientX - rect.left) * (canvas.width / rect.width);
				const y = (event.clientY - rect.top) * (canvas.height / rect.height);
				this.drawing = true;
				this.clearResult();
				try {
					canvas.setPointerCapture(event.pointerId);
				} catch {
					// Pointer capture is optional.
				}
				context.strokeStyle = "#111111";
				context.lineWidth = 5;
				context.lineCap = "round";
				context.lineJoin = "round";
				context.beginPath();
				context.moveTo(x, y);
				context.lineTo(x + 0.01, y + 0.01);
				context.stroke();
			},

			moveDraw(event: PointerEvent) {
				if (!this.drawing) return;
				const canvas = this.$refs.pad as HTMLCanvasElement | undefined;
				if (!canvas) return;
				const context = canvas.getContext("2d");
				if (!context) return;
				const rect = canvas.getBoundingClientRect();
				if (!rect.width || !rect.height) return;
				const x = (event.clientX - rect.left) * (canvas.width / rect.width);
				const y = (event.clientY - rect.top) * (canvas.height / rect.height);
				context.lineTo(x, y);
				context.stroke();
			},

			endDraw(event: PointerEvent) {
				if (!this.drawing) return;
				this.drawing = false;
				const canvas = this.$refs.pad as HTMLCanvasElement | undefined;
				if (canvas) {
					try {
						canvas.releasePointerCapture(event.pointerId);
					} catch {
						// Pointer capture was not set.
					}
				}
				void this.exportPad();
			},

			async exportPad() {
				const canvas = this.$refs.pad as HTMLCanvasElement | undefined;
				if (!canvas) return;
				const context = canvas.getContext("2d");
				if (!context) return;
				const image = context.getImageData(0, 0, canvas.width, canvas.height);
				const data = image.data;
				let minX = canvas.width;
				let minY = canvas.height;
				let maxX = -1;
				let maxY = -1;
				for (let y = 0; y < canvas.height; y += 1) {
					for (let x = 0; x < canvas.width; x += 1) {
						if (data[(y * canvas.width + x) * 4 + 3] > 8) {
							if (x < minX) minX = x;
							if (x > maxX) maxX = x;
							if (y < minY) minY = y;
							if (y > maxY) maxY = y;
						}
					}
				}
				if (maxX < minX || maxY < minY) {
					this.hasDrawing = false;
					return;
				}
				const pad = 18;
				const sx = Math.max(0, minX - pad);
				const sy = Math.max(0, minY - pad);
				const sw = Math.min(canvas.width, maxX + pad) - sx;
				const sh = Math.min(canvas.height, maxY + pad) - sy;
				const trimmed = document.createElement("canvas");
				trimmed.width = Math.max(1, sw);
				trimmed.height = Math.max(1, sh);
				const target = trimmed.getContext("2d");
				if (!target) return;
				target.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
				this.hasDrawing = true;
				const token = ++signatureRequest;
				const blob = await canvasToBlob(trimmed, "image/png");
				if (token !== signatureRequest) return;
				this.setSignature(blob, trimmed.width, trimmed.height, "draw");
			},

			clearPad() {
				const canvas = this.$refs.pad as HTMLCanvasElement | undefined;
				if (canvas) {
					const context = canvas.getContext("2d");
					context?.clearRect(0, 0, canvas.width, canvas.height);
				}
				this.hasDrawing = false;
				this.drawing = false;
				if (this.signatureSource === "draw") this.clearSignature();
			},

			async onUpload(event: Event) {
				const input = event.target as HTMLInputElement;
				const chosen = input.files?.[0];
				input.value = "";
				if (!chosen) return;
				this.error = "";
				const token = ++signatureRequest;
				let decoded: Awaited<ReturnType<typeof decodeImage>> | null = null;
				try {
					decoded = await decodeImage(chosen);
					const maxSide = 1200;
					const scale = Math.min(1, maxSide / Math.max(decoded.width, decoded.height));
					const width = Math.max(1, Math.round(decoded.width * scale));
					const height = Math.max(1, Math.round(decoded.height * scale));
					const canvas = document.createElement("canvas");
					canvas.width = width;
					canvas.height = height;
					const context = canvas.getContext("2d");
					if (!context) throw new Error("Your browser could not create a canvas for this signature image.");
					context.drawImage(decoded.source, 0, 0, width, height);
					const blob = await canvasToBlob(canvas, "image/png");
					if (token !== signatureRequest) return;
					this.uploadedName = chosen.name;
					this.setSignature(blob, width, height, "upload");
				} catch (error) {
					if (token === signatureRequest) {
						this.error = errorMessage(error, "That signature image could not be read. Try a PNG or JPG file.");
					}
				} finally {
					decoded?.close();
				}
			},

			async sign() {
				if (!this.file || !this.canSign || !sourceBytes || !signatureBlob || !this.preview) return;
				this.processing = true;
				this.error = "";
				this.clearResult();
				this.status = "Embedding the signature and saving the PDF";

				try {
					const loaded = await loadPdf(this.file);
					const page = loaded.doc.getPage(this.selectedPage - 1);
					const size = page.getSize();
					const rotation = pageRotation(page);
					const display = displayedSize(size.width, size.height, rotation);
					const aspect = this.signatureHeight / Math.max(1, this.signatureWidth);

					let widthPt = (Number(this.widthPct) / 100) * display.width;
					let heightPt = widthPt * aspect;
					const maxHeight = display.height * 0.6;
					if (heightPt > maxHeight) {
						heightPt = maxHeight;
						widthPt = heightPt / aspect;
					}
					const halfWidthPct = (widthPt / 2 / display.width) * 100;
					const halfHeightPct = (heightPt / 2 / display.height) * 100;
					const leftPct = clamp(Number(this.posX), halfWidthPct, 100 - halfWidthPct);
					const topPct = clamp(Number(this.posY), halfHeightPct, 100 - halfHeightPct);

					const u = (leftPct / 100) * display.width;
					const v = (1 - topPct / 100) * display.height;
					const center = displayPointToPdf(u, v, size.width, size.height, rotation);
					const theta = (rotation * Math.PI) / 180;
					const halfX = Math.cos(theta) * (widthPt / 2) - Math.sin(theta) * (heightPt / 2);
					const halfY = Math.sin(theta) * (widthPt / 2) + Math.cos(theta) * (heightPt / 2);

					const pngBytes = new Uint8Array(await signatureBlob.arrayBuffer());
					const image = await loaded.doc.embedPng(pngBytes);
					page.drawImage(image, {
						x: center.x - halfX,
						y: center.y - halfY,
						width: widthPt,
						height: heightPt,
						rotate: degrees(rotation),
					});

					const bytes = await savePdf(loaded.doc);
					const name = `${baseName(this.file.name)}-signed.pdf`;
					this.result = makeResult(name, pdfBlob(bytes));
					this.resultSummary = `Signature placed on page ${this.selectedPage} of ${this.pageCount}.`;
				} catch (error) {
					this.error = errorMessage(error, "The signature could not be placed on the PDF.");
				} finally {
					this.status = "";
					this.processing = false;
				}
			},
		};
	});
}
