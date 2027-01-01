import { OEM, createWorker } from "tesseract.js";
import { PDFDocument, StandardFonts, TextRenderingMode, degrees } from "@cantoo/pdf-lib";
import {
	baseName,
	errorMessage,
	formatBytes,
	loadPdf,
	pdfBlob,
	sanitizeForFont,
	savePdf,
} from "../../../lib/pdf/engine";
import { openPdfForRender, renderPage } from "../../../lib/pdf/render";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

interface OcrBBox {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

interface OcrWord {
	text: string;
	confidence: number;
	bbox: OcrBBox;
}

interface OcrLine {
	text: string;
	confidence: number;
	bbox: OcrBBox;
	words: OcrWord[];
}

interface OcrBlock {
	paragraphs: { lines: OcrLine[] }[];
}

interface OcrPageData {
	blocks: OcrBlock[] | null;
	text: string;
	confidence: number;
}

interface OcrWorker {
	recognize(
		image: HTMLCanvasElement,
		options?: Record<string, unknown>,
		output?: Record<string, boolean>,
	): Promise<{ data: OcrPageData }>;
	terminate(): Promise<unknown>;
}

const OCR_BASE = "/ocr";
const LANGUAGES: Record<string, string> = {
	eng: "English",
	ind: "Indonesian",
	"eng+ind": "English and Indonesian",
};

let ocrWorker: OcrWorker | null = null;
let ocrWorkerKey = "";
let ocrProgress: ((message: { status: string; progress: number }) => void) | null = null;

async function getWorker(language: string): Promise<OcrWorker> {
	if (ocrWorker && ocrWorkerKey === language) return ocrWorker;
	if (ocrWorker) {
		await ocrWorker.terminate().catch(() => undefined);
		ocrWorker = null;
		ocrWorkerKey = "";
	}
	const worker = (await createWorker(language, OEM.LSTM_ONLY, {
		workerPath: `${OCR_BASE}/worker.min.js`,
		corePath: `${OCR_BASE}/core`,
		langPath: `${OCR_BASE}/lang`,
		workerBlobURL: false,
		logger: (message: { status: string; progress: number }) => ocrProgress?.(message),
		errorHandler: (error: unknown) => console.warn("OCR worker error", error),
	})) as unknown as OcrWorker;
	ocrWorker = worker;
	ocrWorkerKey = language;
	return worker;
}

export function registerOcrPdfTool(): void {
	registerTool("ocrPdfTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		language: "eng",
		dpi: 200,
		skipTextPages: true,
		error: "",
		status: "",
		progress: 0,
		result: null as ResultFile | null,
		resultSummary: "",

		get canOcr() {
			return Boolean(this.file) && !this.loading && !this.processing && this.pageCount > 0;
		},

		get languageLabel() {
			return LANGUAGES[this.language] ?? this.language;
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
				this.error = "Choose a PDF file to scan for text.";
				return;
			}
			this.clearResult();
			this.file = chosen;
			this.pageCount = 0;
			this.loading = true;
			try {
				const loaded = await loadPdf(chosen);
				if (loaded.doc.isEncrypted) {
					this.file = null;
					this.error = "This PDF is password protected. Unlock it first, then run OCR.";
					return;
				}
				if (loaded.pageCount < 1) {
					this.file = null;
					this.error = "This PDF has no pages to scan.";
					return;
				}
				this.pageCount = loaded.pageCount;
			} catch (error) {
				this.file = null;
				this.error = errorMessage(error, "The PDF could not be opened for OCR.");
			} finally {
				this.loading = false;
			}
		},

		removeFile() {
			if (this.processing) return;
			this.clearResult();
			this.file = null;
			this.pageCount = 0;
			this.progress = 0;
			this.error = "";
		},

		async runOcr() {
			if (!this.file || !this.canOcr) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.progress = 2;

			let renderDoc: Awaited<ReturnType<typeof openPdfForRender>> | null = null;
			try {
				const loaded = await loadPdf(this.file);
				if (loaded.doc.isEncrypted) {
					throw new Error("This PDF is password protected. Unlock it first, then run OCR.");
				}
				renderDoc = await openPdfForRender(loaded.bytes);
				const outputDoc = await PDFDocument.create();
				const font = await outputDoc.embedFont(StandardFonts.Helvetica);
				const total = loaded.pageCount;
				const scale = this.dpi / 72;

				let processed = 0;
				let skipped = 0;
				let emptyPages = 0;
				let warnings = 0;
				let wordsAdded = 0;
				let confidenceSum = 0;

				this.status = "Preparing the OCR engine";
				const worker = await getWorker(this.language);

				for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
					const pdfPage = await renderDoc.getPage(pageNumber);
					const viewport = pdfPage.getViewport({ scale: 1 });
					let alreadyHasText = false;
					if (this.skipTextPages) {
						const content = await pdfPage.getTextContent();
						alreadyHasText = content.items.some(
							(item) => "str" in item && typeof item.str === "string" && item.str.trim().length > 0,
						);
					}

					if (alreadyHasText) {
						pdfPage.cleanup();
						const [copied] = await outputDoc.copyPages(loaded.doc, [pageNumber - 1]);
						outputDoc.addPage(copied);
						skipped += 1;
						this.progress = Math.round((pageNumber / total) * 100);
						continue;
					}

					const pageWidth = viewport.width;
					const pageHeight = viewport.height;
					pdfPage.cleanup();

					this.status = `Reading page ${pageNumber} of ${total}`;
					ocrProgress = (message) => {
						if (!this.processing) return;
						if (message.status === "recognizing text") {
							const pageFraction = Math.max(0, Math.min(1, message.progress || 0));
							const overall = ((pageNumber - 1 + pageFraction) / total) * 94 + 4;
							this.progress = Math.max(this.progress, Math.min(98, Math.round(overall)));
						}
					};

					const rendered = await renderPage(renderDoc, pageNumber, scale);
					const ratioX = pageWidth / rendered.width;
					const ratioY = pageHeight / rendered.height;
					let recognized: { data: OcrPageData };
					try {
						recognized = await worker.recognize(
							rendered.canvas,
							{},
							{ text: true, blocks: true },
						);
					} finally {
						rendered.canvas.width = 0;
						rendered.canvas.height = 0;
					}

					const [copied] = await outputDoc.copyPages(loaded.doc, [pageNumber - 1]);
					const targetPage = outputDoc.addPage(copied);
					processed += 1;

					const pageText = recognized.data?.text ?? "";
					if (!pageText.trim()) {
						emptyPages += 1;
						this.progress = Math.round((pageNumber / total) * 100);
						continue;
					}

					const blocks = recognized.data?.blocks ?? null;
					if (!blocks) {
						warnings += 1;
						this.progress = Math.round((pageNumber / total) * 100);
						continue;
					}

					let pageWords = 0;
					for (const block of blocks) {
						for (const paragraph of block.paragraphs ?? []) {
							for (const line of paragraph.lines ?? []) {
								const words = (line.words ?? []).filter((word) => word.text.trim().length > 0);
								const rawText = (words.length > 0 ? words.map((word) => word.text).join(" ") : line.text).trim();
								if (!rawText) continue;
								const cleaned = sanitizeForFont(rawText.replace(/\s+/g, " "), font).text.trim();
								if (!cleaned) continue;

								const bbox = line.bbox;
								const cssX0 = bbox.x0 * ratioX;
								const cssX1 = bbox.x1 * ratioX;
								const cssTop = bbox.y0 * ratioY;
								const cssBottom = bbox.y1 * ratioY;
								const [startX, startY] = viewport.convertToPdfPoint(cssX0, cssBottom) as [number, number];
								const [endX, endY] = viewport.convertToPdfPoint(cssX1, cssBottom) as [number, number];
								const [topX, topY] = viewport.convertToPdfPoint(cssX0, cssTop) as [number, number];
								const height = Math.hypot(topX - startX, topY - startY);
								const angle = (Math.atan2(endY - startY, endX - startX) * 180) / Math.PI;
								const size = Math.max(4, height * 0.82);

								targetPage.drawText(cleaned, {
									x: startX,
									y: startY,
									size,
									font,
									rotate: degrees(angle),
									renderMode: TextRenderingMode.Invisible,
								});
								pageWords += words.length > 0 ? words.length : cleaned.split(/\s+/).length;
							}
						}
					}

					if (pageWords === 0) {
						warnings += 1;
					} else {
						wordsAdded += pageWords;
						confidenceSum += Number.isFinite(recognized.data.confidence) ? recognized.data.confidence : 0;
					}
					this.progress = Math.round((pageNumber / total) * 100);
				}

				this.status = "Saving the searchable PDF";
				this.progress = 99;
				const output = await savePdf(outputDoc);
				const name = `${baseName(this.file.name)}-ocr.pdf`;
				this.result = makeResult(name, pdfBlob(output));

				const parts: string[] = [];
				if (processed === total && skipped === 0) {
					parts.push(`${processed} ${processed === 1 ? "page" : "pages"} scanned at ${this.dpi} DPI.`);
				} else if (processed === 0) {
					parts.push(`All ${total} ${total === 1 ? "page already has" : "pages already have"} selectable text, so no OCR was needed. The PDF is saved unchanged.`);
				} else {
					parts.push(`${processed} of ${total} pages scanned at ${this.dpi} DPI, ${skipped} skipped because text already existed.`);
				}
				if (wordsAdded > 0) {
					parts.push(`${wordsAdded} ${wordsAdded === 1 ? "word" : "words"} added to the hidden text layer.`);
				}
				const confidencePages = processed - emptyPages - warnings;
				if (confidencePages > 0) {
					const average = Math.round(confidenceSum / confidencePages);
					parts.push(`Average confidence ${average}%.`);
					if (average < 70) {
						parts.push("Some pages read poorly. Try a higher DPI or check that the language matches the scan.");
					}
				}
				if (warnings > 0) {
					parts.push(`${warnings} ${warnings === 1 ? "page" : "pages"} had no text placed in the hidden layer.`);
				}
				if (emptyPages > 0) {
					parts.push(`${emptyPages} ${emptyPages === 1 ? "page" : "pages"} appeared blank.`);
				}
				parts.push("Original page graphics were kept; the text layer is invisible and searchable.");
				this.resultSummary = parts.join(" ");
			} catch (error) {
				const raw = errorMessage(error, "OCR could not finish. Try a lower DPI or a smaller PDF.");
				this.error = /fetch|network|failed to load|importscripts/i.test(raw)
					? "The local OCR engine files could not load. Reload the page and try again."
					: raw;
			} finally {
				ocrProgress = null;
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
