export type PdfGroupId = "organize" | "convert" | "edit" | "secure";

export interface Tool {
	href: string;
	name: string;
	desc: string;
	tags: string;
	group?: PdfGroupId;
}

export interface PdfGroup {
	id: PdfGroupId;
	label: string;
	blurb: string;
}

export interface ToolCategory {
	id: string;
	slug: string;
	code: string;
	label: string;
	hubLabel: string;
	blurb: string;
	seoTitle: string;
	seoDescription: string;
	seoKeywords: string;
	faq: { q: string; a: string }[];
	tools: Tool[];
}

export const pdfGroups: PdfGroup[] = [
	{
		id: "organize",
		label: "Organize pages",
		blurb: "Merge, split, reorder, rotate, crop, resize, impose, repair, and number pages.",
	},
	{
		id: "convert",
		label: "Convert",
		blurb: "Make scans searchable and convert between PDF, HTML, PowerPoint, images, and text.",
	},
	{
		id: "edit",
		label: "Edit and review",
		blurb: "Compare versions, fill in forms, add a watermark, or place a signature on a page.",
	},
	{
		id: "secure",
		label: "Secure",
		blurb: "Encrypt, unlock, or black out sensitive areas in a PDF.",
	},
];

export const categories: ToolCategory[] = [
	{
		id: "images",
		slug: "/images",
		code: "IMG",
		label: "Images",
		hubLabel: "All Image tools",
		blurb: "Convert, crop, resize, and clean up still images.",
		seoTitle: "Free Online Image Tools — Remove BG, Convert, Resize & Crop",
		seoDescription: "12 free browser image tools: AI background remover, JPG/PNG/WebP/ICO converter, resizer, cropper, SVG tracer, image stitcher, watermark, and Base64 encoder. No uploads.",
		seoKeywords: "image tools, remove background, image converter, resize image, scale image, crop image, trim image, image to svg, image to base64, merge images, image watermark, placeholder generator, grayscale image",
		faq: [
			{ q: "Do these image tools upload photos to a server?", a: "No. Conversion, resizing, cropping, tracing, and AI background removal run locally on your device inside the browser tab." },
			{ q: "Which image formats are supported?", a: "The converter and tools support common formats including JPG, PNG, WebP, GIF, BMP, and ICO depending on browser canvas support." },
			{ q: "How does AI background removal work offline?", a: "It downloads a local model (~10MB) on first use and runs inference in your browser using WebGPU when available or CPU WebAssembly as fallback." },
		],
		tools: [
			{
				href: "/remove-bg",
				name: "Remove Background",
				desc: "Erase image backgrounds with a local model and CPU fallback.",
				tags: "remove background hapus latar belakang ai cutout",
			},
			{
				href: "/image-converter",
				name: "Image Converter",
				desc: "Convert between JPG, PNG, WebP, BMP, ICO, GIF, and more.",
				tags: "convert image gambar jpg png webp bmp ico gif format batch",
			},
			{
				href: "/resize-image",
				name: "Resize Image",
				desc: "Set exact pixel dimensions with an aspect ratio lock.",
				tags: "resize ubah ukuran dimensi width height",
			},
			{
				href: "/scale-image",
				name: "Scale Image",
				desc: "Scale up or down by percentage with a live preview.",
				tags: "scale skala persen zoom",
			},
			{
				href: "/grayscale-image",
				name: "Grayscale Image",
				desc: "Apply a black and white luminance filter.",
				tags: "grayscale hitam putih filter abu",
			},
			{
				href: "/image-base64",
				name: "Image to Base64",
				desc: "Convert images to Base64 text and back.",
				tags: "base64 encode decode image gambar",
			},
			{
				href: "/trim-image",
				name: "Trim Image Padding",
				desc: "Remove transparent or solid-colour borders with tolerance.",
				tags: "trim potong padding whitespace transparent border",
			},
			{
				href: "/crop-image",
				name: "Crop Image",
				desc: "Crop with a selection box, ratio presets, and live preview.",
				tags: "crop potong gambar aspect ratio",
			},
			{
				href: "/image-to-svg",
				name: "Image to SVG",
				desc: "Trace raster images into scalable vector graphics.",
				tags: "svg vector trace raster convert",
			},
			{
				href: "/merge-images",
				name: "Merge Images",
				desc: "Stitch photos together horizontally or vertically.",
				tags: "merge gabung stitch join combine foto",
			},
			{
				href: "/add-watermark",
				name: "Image Watermark",
				desc: "Add text or image watermarks with placement controls.",
				tags: "watermark gambar teks logo foto",
			},
			{
				href: "/placeholder-generator",
				name: "Placeholder Generator",
				desc: "Build mock images and export PNG, SVG, WebP, or Base64.",
				tags: "placeholder dummy mock image svg png webp base64",
			},
		],
	},
	{
		id: "pdf",
		slug: "/pdf",
		code: "PDF",
		label: "PDF workbench",
		hubLabel: "All PDF tools",
		blurb: "Every PDF tool runs in this tab. Files are not uploaded.",
		seoTitle: "Free Online PDF Tools — Merge, Split, Compress, OCR & Sign",
		seoDescription: "Use 24 free browser-based PDF tools to merge, split, compress, edit, OCR, sign, fill forms, redact, and protect PDFs locally with zero uploads or watermarks.",
		seoKeywords: "pdf tools, merge pdf, split pdf, compress pdf, ocr pdf, redact pdf, fill pdf form, sign pdf, protect pdf, unlock pdf, pdf to images, pdf to word, free pdf tools, no upload pdf",
		faq: [
			{ q: "Are my PDF files uploaded to a server?", a: "No. Every PDF tool processes the file directly inside your browser tab using local memory. Closing or refreshing the page clears all data." },
			{ q: "Is there a file count limit or watermark?", a: "No. All 24 PDF tools are free to use without accounts, daily quotas, ads, or watermarks added to output documents." },
			{ q: "Does OCR PDF support Indonesian and English?", a: "Yes. OCR runs locally in the browser with bundled English and Indonesian trained data to add a searchable text layer to scanned PDFs." },
		],
		tools: [
			{
				href: "/merge-pdf",
				name: "Merge PDF",
				desc: "Combine PDF files in the order you choose.",
				tags: "merge combine join gabung satukan pdf urutan",
				group: "organize",
			},
			{
				href: "/split-pdf",
				name: "Split PDF",
				desc: "Extract pages, split by ranges, or cut every N pages.",
				tags: "split pisah potong ekstrak halaman range extract",
				group: "organize",
			},
			{
				href: "/compress-pdf",
				name: "Compress PDF",
				desc: "Rebuild pages as smaller images when the result is lighter.",
				tags: "compress kompres perkecil ukuran optimize",
				group: "organize",
			},
			{
				href: "/organize-pdf",
				name: "Organize PDF",
				desc: "Reorder, duplicate, and delete pages from thumbnails.",
				tags: "organize atur urutkan sort hapus delete duplicate halaman",
				group: "organize",
			},
			{
				href: "/rotate-pdf",
				name: "Rotate PDF",
				desc: "Turn single pages or every page left or right.",
				tags: "rotate putar balik halaman",
				group: "organize",
			},
			{
				href: "/crop-pdf",
				name: "Crop PDF",
				desc: "Trim page margins by millimetres and preview the crop.",
				tags: "crop potong margin trim halaman",
				group: "organize",
			},
			{
				href: "/resize-pdf",
				name: "Resize PDF",
				desc: "Fit pages to A4 or Letter and add margins without flattening text.",
				tags: "resize ubah ukuran a4 letter scale skala margin halaman",
				group: "organize",
			},
			{
				href: "/booklet-pdf",
				name: "Booklet PDF",
				desc: "Arrange pages as a folded saddle-stitch booklet in print order.",
				tags: "booklet buat buku saddle stitch impose lipat cetak print",
				group: "organize",
			},
			{
				href: "/repair-pdf",
				name: "Repair PDF",
				desc: "Recover pages from a damaged PDF and save a clean copy.",
				tags: "repair perbaiki pdf rusak corrupt recover fix",
				group: "organize",
			},
			{
				href: "/page-numbers-pdf",
				name: "Page Numbers",
				desc: "Stamp page numbers in a corner with your format.",
				tags: "page numbers nomor halaman stamp",
				group: "organize",
			},
			{
				href: "/images-to-pdf",
				name: "Images to PDF",
				desc: "Turn JPG, PNG, WebP, GIF, or BMP files into one PDF.",
				tags: "jpg png webp gambar foto image to pdf ke pdf",
				group: "convert",
			},
			{
				href: "/pdf-to-images",
				name: "PDF to Images",
				desc: "Render pages as PNG, JPG, or WebP and download a ZIP.",
				tags: "pdf to jpg png webp gambar image export",
				group: "convert",
			},
			{
				href: "/pdf-to-text",
				name: "PDF to Text",
				desc: "Pull selectable text out of a PDF, page by page.",
				tags: "pdf to text ekstrak teks txt",
				group: "convert",
			},
			{
				href: "/pdf-to-powerpoint",
				name: "PDF to PowerPoint",
				desc: "Turn each PDF page into a PowerPoint slide image.",
				tags: "pdf to powerpoint pdf ke ppt pptx slide presentasi",
				group: "convert",
			},
			{
				href: "/ocr-pdf",
				name: "OCR PDF",
				desc: "Add a hidden searchable text layer to scanned PDF pages.",
				tags: "ocr scan pindai teks searchable pdf gambar jadi teks bahasa indonesia",
				group: "convert",
			},
			{
				href: "/html-to-pdf",
				name: "HTML to PDF",
				desc: "Render HTML markup or an .html file into A4 or Letter pages with a live preview.",
				tags: "html to pdf html ke pdf convert markup css page web",
				group: "convert",
			},
			{
				href: "/text-to-pdf",
				name: "Text to PDF",
				desc: "Lay out plain text on A4 or Letter pages.",
				tags: "text to pdf teks buat pdf tulis",
				group: "convert",
			},
			{
				href: "/compare-pdf",
				name: "Compare PDF",
				desc: "Compare two PDFs by page count and selectable text, then download a report.",
				tags: "compare diff bandingkan dua pdf versi periksa text",
				group: "edit",
			},
			{
				href: "/fill-form-pdf",
				name: "Fill PDF Form",
				desc: "Fill text, checkbox, dropdown, and radio fields in a PDF form.",
				tags: "fill form isi formulir pdf form field checkbox isian",
				group: "edit",
			},
			{
				href: "/watermark-pdf",
				name: "Watermark PDF",
				desc: "Place a text watermark on every page with your chosen opacity.",
				tags: "watermark cap air tanda air teks gambar",
				group: "edit",
			},
			{
				href: "/sign-pdf",
				name: "Sign PDF",
				desc: "Type, draw, or upload a signature and place it on a page.",
				tags: "sign tanda tangan signature ttd",
				group: "edit",
			},
			{
				href: "/protect-pdf",
				name: "Protect PDF",
				desc: "Encrypt a PDF with a password you set.",
				tags: "protect lindungi password sandi enkripsi encrypt",
				group: "secure",
			},
			{
				href: "/unlock-pdf",
				name: "Unlock PDF",
				desc: "Remove a PDF password when you know it.",
				tags: "unlock buka kunci password sandi decrypt",
				group: "secure",
			},
			{
				href: "/redact-pdf",
				name: "Redact PDF",
				desc: "Black out private areas and flatten the marked pages.",
				tags: "redact sensor hitamkan hapus data sensitif privasi",
				group: "secure",
			},
		],
	},
	{
		id: "media",
		slug: "/media",
		code: "AV",
		label: "Audio & Video",
		hubLabel: "All Audio & Video tools",
		blurb: "Work with video frames, backgrounds, and speech.",
		seoTitle: "Free Audio & Video Tools — Remove Video BG, Frames & SRT",
		seoDescription: "Browser-based audio and video tools: remove video backgrounds with chroma key or local matting, extract video frames as PNG/WebP, and transcribe audio to SRT subtitles with local Whisper.",
		seoKeywords: "audio video tools, remove video background, transparent webm, chroma key online, video to frames, extract video snapshots, audio to srt, whisper transcribe browser, subtitle generator",
		faq: [
			{ q: "Is audio or video sent to a cloud API for transcription?", a: "No. Audio to SRT runs Whisper locally inside a browser worker so recordings stay on your machine." },
			{ q: "Can I extract exact video frames without re-uploading?", a: "Yes. Load your video locally, capture single snapshots at the current timestamp, or extract frames in bulk as WebP, PNG, or JPG." },
			{ q: "What format does video background removal export?", a: "It exports transparent WebM directly in the browser using either local matting or chroma key settings." },
		],
		tools: [
			{
				href: "/remove-video-bg",
				name: "Remove Video Background",
				desc: "Use local matting or chroma key and export transparent WebM.",
				tags: "video remove background hapus latar webgpu chroma key green screen",
			},
			{
				href: "/video-to-frames",
				name: "Video to Frames",
				desc: "Extract frames and snapshots as WebP, PNG, or JPG.",
				tags: "video frames extract frame snapshot screenshot",
			},
			{
				href: "/audio-to-srt",
				name: "Audio to SRT",
				desc: "Transcribe audio with local Whisper and edit SRT subtitles.",
				tags: "audio subtitle srt whisper transcribe speech",
			},
		],
	},
	{
		id: "text",
		slug: "/text",
		code: "TXT",
		label: "Text & Writing",
		hubLabel: "All Text tools",
		blurb: "Count, shape, and reuse written text.",
		seoTitle: "Free Text & Writing Tools — Word Counter & Template Editor",
		seoDescription: "Free browser text utilities to count words, characters, sentences, paragraphs, and reading time, or build reusable text templates with dynamic variables saved locally.",
		seoKeywords: "text tools, word counter, character counter, reading time calculator, speaking time, text template editor, reusable message template, writing utilities",
		faq: [
			{ q: "Where are my saved text templates stored?", a: "Templates are stored locally inside your browser storage on this device and are never synced to an external server." },
			{ q: "How are reading and speaking times calculated?", a: "Word Counter estimates reading time at 238 words per minute and speaking time at 150 words per minute." },
		],
		tools: [
			{
				href: "/word-counter",
				name: "Word Counter",
				desc: "Count words, characters, sentences, and reading time.",
				tags: "word counter hitung kata karakter kalimat reading time",
			},
			{
				href: "/text-template",
				name: "Text Template Editor",
				desc: "Create reusable templates with [variables] saved on this device.",
				tags: "template variable placeholder text editor",
			},
		],
	},
	{
		id: "data",
		slug: "/developer",
		code: "DEV",
		label: "Data & Developer",
		hubLabel: "All Developer tools",
		blurb: "Format, convert, and inspect structured data.",
		seoTitle: "Free Developer & Data Tools — JSON, CSV, Timestamp & URL",
		seoDescription: "Fast local developer utilities: format and validate JSON, convert JSON arrays to CSV and back, translate Unix timestamps to UTC/local time, and encode or decode URL strings.",
		seoKeywords: "developer tools, dev utils, json formatter, json validator, json minify, json to csv, csv to json, unix timestamp converter, url encode decode, browser developer utilities",
		faq: [
			{ q: "Is sensitive JSON or payload data kept private?", a: "Yes. Formatting, minifying, CSV conversion, timestamp parsing, and URL encoding all happen strictly in client-side JavaScript." },
			{ q: "Can JSON to CSV convert in both directions?", a: "Yes. Convert structured JSON arrays into downloadable CSV tables and parse CSV back into formatted JSON." },
		],
		tools: [
			{
				href: "/json-formatter",
				name: "JSON Formatter",
				desc: "Format, minify, and validate JSON.",
				tags: "json format prettify validate minify",
			},
			{
				href: "/json-csv-converter",
				name: "JSON to CSV",
				desc: "Convert JSON arrays to CSV and back.",
				tags: "json csv convert table data",
			},
			{
				href: "/timestamp-converter",
				name: "Timestamp Converter",
				desc: "Convert Unix timestamps to UTC and local time.",
				tags: "unix timestamp date time convert utc",
			},
			{
				href: "/url-encode-decode",
				name: "URL Encode / Decode",
				desc: "Encode or decode URL strings and query components.",
				tags: "url encode decode percent encoding",
			},
		],
	},
	{
		id: "security",
		slug: "/security",
		code: "KEY",
		label: "Security & Generators",
		hubLabel: "All Security tools",
		blurb: "Hash, validate, and generate identifiers and secrets.",
		seoTitle: "Free Security & Generator Tools — Hash, Bcrypt, String & UUID",
		seoDescription: "Client-side security and identifier tools: compute MD5/SHA-1/SHA-256/SHA-512 hashes, generate and verify Bcrypt digests, create random passwords, and generate UUID v4.",
		seoKeywords: "security tools, hash generator, sha256 generator, md5 generator, bcrypt generator, bcrypt verify, random string generator, password generator, uuid generator v4, guid generator",
		faq: [
			{ q: "Are generated passwords, UUIDs, or Bcrypt inputs logged?", a: "No. Everything is computed locally inside your browser tab with zero network requests for your inputs or generated output." },
			{ q: "Which hash algorithms are included?", a: "Hash Generator supports MD5, SHA-1, SHA-256, and SHA-512 with digest comparison, and Bcrypt Generator supports custom salt rounds and verification." },
		],
		tools: [
			{
				href: "/hash-generator",
				name: "Hash Generator",
				desc: "Compute MD5, SHA-1, SHA-256, and SHA-512 and compare digests.",
				tags: "hash sha md5 sha256 checksum validate",
			},
			{
				href: "/bcrypt-generator",
				name: "Bcrypt Generator",
				desc: "Generate and verify Bcrypt hashes with custom salt rounds.",
				tags: "bcrypt hash password salt rounds",
			},
			{
				href: "/random-string",
				name: "Random String",
				desc: "Generate random strings with custom length and character sets.",
				tags: "random string password token key generate acak",
			},
			{
				href: "/uuid-generator",
				name: "UUID Generator",
				desc: "Generate RFC 4122 version 4 identifiers.",
				tags: "uuid guid v4 unique identifier",
			},
		],
	},
	{
		id: "qr",
		slug: "/qr",
		code: "QR",
		label: "QR & Barcode",
		hubLabel: "All QR & Barcode tools",
		blurb: "Create and read scannable codes.",
		seoTitle: "Free QR Code & Barcode Tools — Generate, Scan & Export",
		seoDescription: "Create QR codes as PNG, scan QR codes from an image or live camera, and generate CODE128, EAN, and UPC barcodes as PNG or SVG right in your browser.",
		seoKeywords: "qr code tools, qr code generator, qr code reader, scan qr online, camera qr scanner, barcode generator, code128 generator, ean barcode, upc barcode, free qr tools",
		faq: [
			{ q: "Can QR Code Reader scan directly from a webcam or phone camera?", a: "Yes. You can either upload an image containing a QR code or use live camera scanning inside the browser." },
			{ q: "Which barcode symbologies are supported?", a: "Barcode Generator creates CODE128, EAN, and UPC barcodes exportable as PNG or SVG." },
		],
		tools: [
			{
				href: "/qr-generator",
				name: "QR Code Generator",
				desc: "Generate a QR code from text or a URL and download PNG.",
				tags: "qr code generate url text download",
			},
			{
				href: "/qr-reader",
				name: "QR Code Reader",
				desc: "Scan QR codes from an image or a live camera.",
				tags: "qr code scan read decode camera upload",
			},
			{
				href: "/barcode-generator",
				name: "Barcode Generator",
				desc: "Generate CODE128, EAN, and UPC barcodes as PNG or SVG.",
				tags: "barcode code128 ean upc generate",
			},
		],
	},
];

export const pdfCategory = categories.find((category) => category.id === "pdf")!;

export const totalTools = categories.reduce((sum, category) => sum + category.tools.length, 0);

export function searchText(category: ToolCategory, tool: Tool): string {
	const groupLabel = tool.group ? pdfGroups.find((group) => group.id === tool.group)?.label ?? "" : "";
	return [tool.name, tool.desc, tool.tags, category.label, category.code, groupLabel]
		.join(" ")
		.toLowerCase();
}

export function toolsByPdfGroup(groupId: PdfGroupId): Tool[] {
	return pdfCategory.tools.filter((tool) => tool.group === groupId);
}

export function isToolActive(pathname: string, href: string): boolean {
	const clean = pathname.replace(/\/+$/, "") || "/";
	return clean === href;
}

export function getCategoryById(id: string): ToolCategory {
	const match = categories.find((category) => category.id === id);
	if (!match) throw new Error(`Unknown tool category: ${id}`);
	return match;
}
