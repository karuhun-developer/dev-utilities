export type ToolIconName =
	| "search"
	| "upload"
	| "download"
	| "menu"
	| "close"
	| "arrow-left"
	| "arrow-right"
	| "arrow-up"
	| "arrow-down"
	| "rotate-left"
	| "rotate-right"
	| "trash"
	| "copy"
	| "check"
	| "warning"
	| "external"
	| "chevron-down"
	| "plus"
	| "file"
	| "image"
	| "lock"
	| "shield"
	| "github"
	| "sun"
	| "moon"
	| "film"
	| "type"
	| "braces"
	| "key"
	| "qr"
	| "camera"
	| "scissors"
	| "droplet"
	| "merge"
	| "split"
	| "compress"
	| "grid"
	| "crop"
	| "resize"
	| "book"
	| "wrench"
	| "list"
	| "presentation"
	| "scan"
	| "code"
	| "compare"
	| "form"
	| "pen"
	| "unlock"
	| "redact"
	| "eraser"
	| "swap"
	| "expand"
	| "contrast"
	| "vector"
	| "frames"
	| "audio"
	| "template"
	| "table"
	| "clock"
	| "link"
	| "hash"
	| "shuffle"
	| "id"
	| "barcode"
	| "send"
	| "heart";

export type Tint = "indigo" | "cyan" | "plum" | "amber" | "teal" | "rose" | "lime";

export interface ToolVisual {
	icon: ToolIconName;
	tint: Tint;
}

export const categoryTints: Record<string, Tint> = {
	pdf: "indigo",
	images: "cyan",
	media: "plum",
	text: "amber",
	data: "teal",
	security: "rose",
	qr: "lime",
};

export const groupTints: Record<string, Tint> = {
	organize: "indigo",
	convert: "teal",
	edit: "amber",
	secure: "rose",
};

const defaultVisual: ToolVisual = { icon: "file", tint: "indigo" };

export const toolVisuals: Record<string, ToolVisual> = {
	"/merge-pdf": { icon: "merge", tint: "indigo" },
	"/split-pdf": { icon: "split", tint: "indigo" },
	"/compress-pdf": { icon: "compress", tint: "indigo" },
	"/organize-pdf": { icon: "grid", tint: "indigo" },
	"/rotate-pdf": { icon: "rotate-right", tint: "indigo" },
	"/crop-pdf": { icon: "crop", tint: "indigo" },
	"/resize-pdf": { icon: "resize", tint: "indigo" },
	"/booklet-pdf": { icon: "book", tint: "indigo" },
	"/repair-pdf": { icon: "wrench", tint: "indigo" },
	"/page-numbers-pdf": { icon: "list", tint: "indigo" },
	"/images-to-pdf": { icon: "image", tint: "teal" },
	"/pdf-to-images": { icon: "image", tint: "teal" },
	"/pdf-to-text": { icon: "type", tint: "teal" },
	"/pdf-to-powerpoint": { icon: "presentation", tint: "teal" },
	"/ocr-pdf": { icon: "scan", tint: "teal" },
	"/html-to-pdf": { icon: "code", tint: "teal" },
	"/text-to-pdf": { icon: "type", tint: "teal" },
	"/compare-pdf": { icon: "compare", tint: "amber" },
	"/fill-form-pdf": { icon: "form", tint: "amber" },
	"/watermark-pdf": { icon: "droplet", tint: "amber" },
	"/sign-pdf": { icon: "pen", tint: "amber" },
	"/protect-pdf": { icon: "lock", tint: "rose" },
	"/unlock-pdf": { icon: "unlock", tint: "rose" },
	"/redact-pdf": { icon: "redact", tint: "rose" },
	"/remove-bg": { icon: "eraser", tint: "cyan" },
	"/image-converter": { icon: "swap", tint: "cyan" },
	"/resize-image": { icon: "resize", tint: "cyan" },
	"/scale-image": { icon: "expand", tint: "cyan" },
	"/grayscale-image": { icon: "contrast", tint: "cyan" },
	"/image-base64": { icon: "code", tint: "cyan" },
	"/trim-image": { icon: "crop", tint: "cyan" },
	"/crop-image": { icon: "crop", tint: "cyan" },
	"/image-to-svg": { icon: "vector", tint: "cyan" },
	"/merge-images": { icon: "merge", tint: "cyan" },
	"/add-watermark": { icon: "droplet", tint: "cyan" },
	"/placeholder-generator": { icon: "image", tint: "cyan" },
	"/remove-video-bg": { icon: "film", tint: "plum" },
	"/video-to-frames": { icon: "frames", tint: "plum" },
	"/audio-to-srt": { icon: "audio", tint: "plum" },
	"/word-counter": { icon: "type", tint: "amber" },
	"/text-template": { icon: "template", tint: "amber" },
	"/json-formatter": { icon: "braces", tint: "teal" },
	"/json-csv-converter": { icon: "table", tint: "teal" },
	"/timestamp-converter": { icon: "clock", tint: "teal" },
	"/url-encode-decode": { icon: "link", tint: "teal" },
	"/hash-generator": { icon: "hash", tint: "rose" },
	"/bcrypt-generator": { icon: "key", tint: "rose" },
	"/random-string": { icon: "shuffle", tint: "rose" },
	"/uuid-generator": { icon: "id", tint: "rose" },
	"/qr-generator": { icon: "qr", tint: "lime" },
	"/qr-reader": { icon: "scan", tint: "lime" },
	"/barcode-generator": { icon: "barcode", tint: "lime" },
};

export function toolVisual(href: string): ToolVisual {
	return toolVisuals[href] ?? defaultVisual;
}

export function groupTint(groupId: string): Tint {
	return groupTints[groupId] ?? "indigo";
}

export function categoryTint(categoryId: string): Tint {
	return categoryTints[categoryId] ?? "indigo";
}
