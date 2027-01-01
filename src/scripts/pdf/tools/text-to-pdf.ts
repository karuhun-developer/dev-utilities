import { PDFDocument, StandardFonts, type PDFFont } from "@cantoo/pdf-lib";
import {
	MM_TO_PT,
	PAGE_SIZES,
	errorMessage,
	formatBytes,
	pdfBlob,
	sanitizeForFont,
	savePdf,
	type PageSizeKey,
} from "../../../lib/pdf/engine";
import { makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

type FontKey = "helvetica" | "times" | "courier";

const FONTS: Record<FontKey, typeof StandardFonts[keyof typeof StandardFonts]> = {
	helvetica: StandardFonts.Helvetica,
	times: StandardFonts.TimesRoman,
	courier: StandardFonts.Courier,
};

function wrapParagraph(
	paragraph: string,
	maxWidth: number,
	font: PDFFont,
	size: number,
): string[] {
	if (paragraph.trim().length === 0) return [""];
	const words = paragraph.trim().split(/\s+/);
	const lines: string[] = [];
	let current = "";

	const pushWord = (word: string) => {
		const candidate = current ? `${current} ${word}` : word;
		if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
			current = candidate;
			return;
		}
		if (current) {
			lines.push(current);
			current = "";
		}
		if (font.widthOfTextAtSize(word, size) <= maxWidth) {
			current = word;
			return;
		}
		let chunk = "";
		for (const char of word) {
			if (chunk && font.widthOfTextAtSize(chunk + char, size) > maxWidth) {
				lines.push(chunk);
				chunk = char;
			} else {
				chunk += char;
			}
		}
		current = chunk;
	};

	for (const word of words) pushWord(word);
	if (current) lines.push(current);
	return lines;
}

export function registerTextToPdfTool(): void {
	registerTool("textToPdfTool", () => ({
		text: "",
		pageSize: "a4" as PageSizeKey,
		fontKey: "helvetica" as FontKey,
		fontSize: 11,
		lineHeight: 1.45,
		margin: 18,
		processing: false,
		error: "",
		result: null as ResultFile | null,
		resultSummary: "",

		get characterCount() {
			return this.text.length;
		},

		get canCreate() {
			return this.text.trim().length > 0 && !this.processing;
		},

		get settingsValid() {
			const size = Number(this.fontSize);
			const leading = Number(this.lineHeight);
			const margin = Number(this.margin);
			return (
				Number.isFinite(size) &&
				size >= 6 &&
				size <= 36 &&
				Number.isFinite(leading) &&
				leading >= 1 &&
				leading <= 2.5 &&
				Number.isFinite(margin) &&
				margin >= 0
			);
		},

		formatSize: formatBytes,

		clearResult() {
			if (this.result) releaseResult(this.result);
			this.result = null;
			this.resultSummary = "";
		},

		async create() {
			if (!this.canCreate) return;
			if (!this.settingsValid) {
				this.error = "Use a font size from 6 to 36 pt, a line spacing from 1 to 2.5, and a margin of 0 or more.";
				return;
			}
			this.processing = true;
			this.error = "";
			this.clearResult();

			try {
				const doc = await PDFDocument.create();
				const font = await doc.embedFont(FONTS[this.fontKey]);
				const size = Number(this.fontSize);
				const leading = Number(this.lineHeight);
				const margin = Number(this.margin) * MM_TO_PT;
				const [pageWidth, pageHeight] = PAGE_SIZES[this.pageSize];
				const usableWidth = pageWidth - margin * 2;
				const lineStep = size * leading;

				if (usableWidth < 60 || pageHeight - margin * 2 < lineStep * 2) {
					throw new Error("These margins are too large for the page. Use a smaller margin or a larger page size.");
				}

				const clean = sanitizeForFont(this.text.replace(/\r\n?/g, "\n"), font);

				let page = doc.addPage([pageWidth, pageHeight]);
				let y = pageHeight - margin - size;
				let linesDrawn = 0;
				let pageCount = 1;

				for (const paragraph of clean.text.split("\n")) {
					const wrapped = wrapParagraph(paragraph, usableWidth, font, size);
					for (const line of wrapped) {
						if (y < margin) {
							page = doc.addPage([pageWidth, pageHeight]);
							pageCount += 1;
							y = pageHeight - margin - size;
						}
						if (line) {
							page.drawText(line, { x: margin, y, font, size });
							linesDrawn += 1;
						}
						y -= lineStep;
					}
				}

				const bytes = await savePdf(doc);
				this.result = makeResult("text-document.pdf", pdfBlob(bytes));
				this.resultSummary = `${linesDrawn} ${linesDrawn === 1 ? "line" : "lines"} across ${pageCount} ${pageCount === 1 ? "page" : "pages"}.`;
				if (clean.replaced > 0) {
					this.resultSummary += ` ${clean.replaced} unsupported character${clean.replaced === 1 ? " was" : "s were"} replaced with "?".`;
				}
			} catch (error) {
				this.error = errorMessage(error, "The text could not be turned into a PDF.");
			} finally {
				this.processing = false;
			}
		},
	}));
}
