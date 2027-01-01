import {
	baseName,
	errorMessage,
	formatBytes,
	loadPdf,
} from "../../../lib/pdf/engine";
import { openPdfForRender } from "../../../lib/pdf/render";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

interface DiffLine {
	kind: "same" | "add" | "remove";
	text: string;
}

interface PageComparison {
	page: number;
	status: "same" | "changed" | "added" | "removed";
	lines: DiffLine[];
}

const MAX_DIFF_CELLS = 1_500_000;
const VISIBLE_LINE_LIMIT = 300;

const STATUS_LABELS: Record<PageComparison["status"], string> = {
	same: "Unchanged",
	changed: "Changed",
	added: "Page added",
	removed: "Page removed",
};

function normalizeLines(items: unknown[]): string[] {
	const lines: string[] = [];
	let current = "";
	for (const entry of items) {
		if (!entry || typeof entry !== "object" || !("str" in entry)) continue;
		const item = entry as { str?: unknown; hasEOL?: unknown };
		if (typeof item.str !== "string") continue;
		current += item.str;
		if (item.hasEOL) {
			const cleaned = current.replace(/\s+/g, " ").trim();
			if (cleaned) lines.push(cleaned);
			current = "";
		}
	}
	const cleaned = current.replace(/\s+/g, " ").trim();
	if (cleaned) lines.push(cleaned);
	return lines;
}

async function extractLines(doc: Awaited<ReturnType<typeof openPdfForRender>>, pageNumber: number): Promise<string[]> {
	const page = await doc.getPage(pageNumber);
	try {
		const content = await page.getTextContent();
		return normalizeLines(content.items);
	} finally {
		page.cleanup();
	}
}

function diffLines(left: string[], right: string[]): DiffLine[] {
	const n = left.length;
	const m = right.length;
	if (n * m > MAX_DIFF_CELLS) {
		return [
			...left.map((text): DiffLine => ({ kind: "remove", text })),
			...right.map((text): DiffLine => ({ kind: "add", text })),
		];
	}
	const table: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
	for (let i = n - 1; i >= 0; i -= 1) {
		for (let j = m - 1; j >= 0; j -= 1) {
			table[i][j] = left[i] === right[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
		}
	}
	const out: DiffLine[] = [];
	let i = 0;
	let j = 0;
	while (i < n && j < m) {
		if (left[i] === right[j]) {
			out.push({ kind: "same", text: left[i] });
			i += 1;
			j += 1;
		} else if (table[i + 1][j] >= table[i][j + 1]) {
			out.push({ kind: "remove", text: left[i] });
			i += 1;
		} else {
			out.push({ kind: "add", text: right[j] });
			j += 1;
		}
	}
	while (i < n) {
		out.push({ kind: "remove", text: left[i] });
		i += 1;
	}
	while (j < m) {
		out.push({ kind: "add", text: right[j] });
		j += 1;
	}
	return out;
}

function comparePage(left: string[] | null, right: string[] | null, page: number): PageComparison {
	if (left && right) {
		const lines = diffLines(left, right);
		const changed = lines.some((line) => line.kind !== "same");
		return { page, status: changed ? "changed" : "same", lines };
	}
	if (right) {
		return { page, status: "added", lines: right.map((text) => ({ kind: "add", text })) };
	}
	return {
		page,
		status: "removed",
		lines: (left ?? []).map((text) => ({ kind: "remove", text })),
	};
}

function buildReport(
	originalName: string,
	revisedName: string,
	originalPages: number,
	revisedPages: number,
	pages: PageComparison[],
): string {
	const counts = { same: 0, changed: 0, added: 0, removed: 0 };
	for (const page of pages) counts[page.status] += 1;
	const lines: string[] = [
		"PDF comparison report",
		`Original: ${originalName} (${originalPages} ${originalPages === 1 ? "page" : "pages"})`,
		`Revised: ${revisedName} (${revisedPages} ${revisedPages === 1 ? "page" : "pages"})`,
		"",
		`Summary: ${counts.same} unchanged, ${counts.changed} changed, ${counts.added} added, ${counts.removed} removed.`,
		"Note: this compares page count and selectable text only. Images and layout are not compared.",
		"",
	];
	for (const page of pages) {
		lines.push(`Page ${page.page}: ${STATUS_LABELS[page.status]}`);
		for (const line of page.lines) {
			if (line.kind === "same") continue;
			lines.push(`${line.kind === "add" ? "+" : "-"} ${line.text}`);
		}
		lines.push("");
	}
	return lines.join("\n");
}

export function registerComparePdfTool(): void {
	registerTool("comparePdfTool", () => ({
		original: null as File | null,
		revised: null as File | null,
		originalPages: 0,
		revisedPages: 0,
		loadingOriginal: false,
		loadingRevised: false,
		draggingOriginal: false,
		draggingRevised: false,
		processing: false,
		error: "",
		status: "",
		pages: [] as PageComparison[],
		selectedPage: 1,
		result: null as ResultFile | null,
		resultSummary: "",

		get canCompare() {
			return (
				Boolean(this.original) &&
				Boolean(this.revised) &&
				!this.loadingOriginal &&
				!this.loadingRevised &&
				!this.processing &&
				this.originalPages > 0 &&
				this.revisedPages > 0
			);
		},

		get attentionPages() {
			return this.pages.filter((page: PageComparison) => page.status !== "same");
		},

		get selectedDetail() {
			return this.pages.find((page: PageComparison) => page.page === this.selectedPage) ?? null;
		},

		get visibleLines() {
			const detail = this.selectedDetail as PageComparison | null;
			return detail ? detail.lines.slice(0, VISIBLE_LINE_LIMIT) : [];
		},

		get hiddenLineCount() {
			const detail = this.selectedDetail as PageComparison | null;
			return detail ? Math.max(0, detail.lines.length - VISIBLE_LINE_LIMIT) : 0;
		},

		get counts() {
			const totals = { same: 0, changed: 0, added: 0, removed: 0 };
			for (const page of this.pages as PageComparison[]) totals[page.status] += 1;
			return totals;
		},

		formatSize: formatBytes,

		statusLabel(status: string) {
			return STATUS_LABELS[status as PageComparison["status"]] ?? status;
		},

		markFor(kind: string) {
			return kind === "add" ? "+" : kind === "remove" ? "-" : " ";
		},

		clearResult() {
			if (this.result) releaseResult(this.result);
			this.result = null;
			this.resultSummary = "";
			this.pages = [];
			this.selectedPage = 1;
			this.status = "";
		},

		async loadSide(side: "original" | "revised", files: File[]) {
			if (files.length === 0) return;
			const chosen = files.find(isPdfFile);
			this.error = "";
			if (!chosen) {
				this.error = side === "original" ? "Choose a PDF for the original version." : "Choose a PDF for the revised version.";
				return;
			}
			this.clearResult();
			if (side === "original") {
				this.original = chosen;
				this.originalPages = 0;
				this.loadingOriginal = true;
			} else {
				this.revised = chosen;
				this.revisedPages = 0;
				this.loadingRevised = true;
			}
			try {
				const loaded = await loadPdf(chosen);
				if (loaded.doc.isEncrypted) {
					throw new Error("This PDF is password protected. Unlock it first, then compare.");
				}
				if (loaded.pageCount < 1) {
					throw new Error("This PDF has no pages to compare.");
				}
				if (side === "original") this.originalPages = loaded.pageCount;
				else this.revisedPages = loaded.pageCount;
			} catch (error) {
				if (side === "original") {
					this.original = null;
					this.originalPages = 0;
				} else {
					this.revised = null;
					this.revisedPages = 0;
				}
				this.error = errorMessage(error, "The PDF could not be opened for comparison.");
			} finally {
				if (side === "original") this.loadingOriginal = false;
				else this.loadingRevised = false;
			}
		},

		async onDrop(side: "original" | "revised", event: DragEvent) {
			if (side === "original") this.draggingOriginal = false;
			else this.draggingRevised = false;
			if (this.processing) return;
			await this.loadSide(side, Array.from(event.dataTransfer?.files ?? []));
		},

		async onFileChange(side: "original" | "revised", event: Event) {
			const input = event.target as HTMLInputElement;
			await this.loadSide(side, Array.from(input.files ?? []));
			input.value = "";
		},

		removeSide(side: "original" | "revised") {
			if (this.processing) return;
			this.clearResult();
			if (side === "original") {
				this.original = null;
				this.originalPages = 0;
			} else {
				this.revised = null;
				this.revisedPages = 0;
			}
			this.error = "";
		},

		resetAll() {
			if (this.processing) return;
			this.clearResult();
			this.original = null;
			this.revised = null;
			this.originalPages = 0;
			this.revisedPages = 0;
			this.error = "";
		},

		async compare() {
			if (!this.original || !this.revised || !this.canCompare) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Opening both PDFs";

			let renderOriginal: Awaited<ReturnType<typeof openPdfForRender>> | null = null;
			let renderRevised: Awaited<ReturnType<typeof openPdfForRender>> | null = null;
			try {
				const originalLoaded = await loadPdf(this.original);
				const revisedLoaded = await loadPdf(this.revised);
				if (originalLoaded.doc.isEncrypted || revisedLoaded.doc.isEncrypted) {
					throw new Error("A PDF is password protected. Unlock it first, then compare.");
				}
				renderOriginal = await openPdfForRender(originalLoaded.bytes);
				renderRevised = await openPdfForRender(revisedLoaded.bytes);
				const total = Math.max(originalLoaded.pageCount, revisedLoaded.pageCount);
				const pages: PageComparison[] = [];

				for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
					this.status = `Comparing page ${pageNumber} of ${total}`;
					const left = pageNumber <= originalLoaded.pageCount ? await extractLines(renderOriginal, pageNumber) : null;
					const right = pageNumber <= revisedLoaded.pageCount ? await extractLines(renderRevised, pageNumber) : null;
					pages.push(comparePage(left, right, pageNumber));
				}

				this.pages = pages;
				const first = pages.find((page) => page.status !== "same");
				this.selectedPage = first ? first.page : pages[0]?.page ?? 1;

				let same = 0;
				let changed = 0;
				let added = 0;
				let removed = 0;
				for (const page of pages) {
					if (page.status === "same") same += 1;
					else if (page.status === "changed") changed += 1;
					else if (page.status === "added") added += 1;
					else removed += 1;
				}
				const totalParts: string[] = [];
				if (same > 0) totalParts.push(`${same} unchanged`);
				if (changed > 0) totalParts.push(`${changed} changed`);
				if (added > 0) totalParts.push(`${added} added`);
				if (removed > 0) totalParts.push(`${removed} removed`);
				this.resultSummary = `${pages.length} ${pages.length === 1 ? "page" : "pages"} compared: ${totalParts.join(", ")}. Selectable text and page count were checked.`;

				const report = buildReport(
					this.original.name,
					this.revised.name,
					originalLoaded.pageCount,
					revisedLoaded.pageCount,
					pages,
				);
				const reportName = `${baseName(this.original.name)}-vs-${baseName(this.revised.name)}-report.txt`;
				this.result = makeResult(reportName, new Blob([report], { type: "text/plain;charset=utf-8" }));
			} catch (error) {
				this.error = errorMessage(error, "The PDFs could not be compared.");
			} finally {
				for (const doc of [renderOriginal, renderRevised]) {
					if (!doc) continue;
					try {
						await doc.loadingTask.destroy();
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
