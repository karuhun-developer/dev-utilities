export interface DecodedImage {
	source: CanvasImageSource;
	width: number;
	height: number;
	close: () => void;
}

export async function decodeImage(blob: Blob): Promise<DecodedImage> {
	if (typeof createImageBitmap === "function") {
		try {
			const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
			return {
				source: bitmap,
				width: bitmap.width,
				height: bitmap.height,
				close: () => bitmap.close(),
			};
		} catch {
			try {
				const bitmap = await createImageBitmap(blob);
				return {
					source: bitmap,
					width: bitmap.width,
					height: bitmap.height,
					close: () => bitmap.close(),
				};
			} catch {
				// Fall through to the image element path.
			}
		}
	}

	const url = URL.createObjectURL(blob);
	const image = new Image();
	image.decoding = "async";
	image.src = url;
	try {
		await image.decode();
		return {
			source: image,
			width: image.naturalWidth,
			height: image.naturalHeight,
			close: () => URL.revokeObjectURL(url),
		};
	} catch {
		URL.revokeObjectURL(url);
		throw new Error("This image could not be decoded by your browser. Try converting it to JPEG or PNG first.");
	}
}

export async function measureImage(blob: Blob): Promise<{ width: number; height: number }> {
	const decoded = await decodeImage(blob);
	const size = { width: decoded.width, height: decoded.height };
	decoded.close();
	return size;
}

export function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) => {
				if (blob) resolve(blob);
				else reject(new Error("The image could not be encoded. Try a smaller image or another format."));
			},
			mime,
			quality,
		);
	});
}

export interface NormalizedImage {
	blob: Blob;
	width: number;
	height: number;
	mime: "image/png" | "image/jpeg";
}

export async function normalizeImage(file: File): Promise<NormalizedImage> {
	const decoded = await decodeImage(file);
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, decoded.width);
	canvas.height = Math.max(1, decoded.height);
	const context = canvas.getContext("2d");
	if (!context) {
		decoded.close();
		throw new Error("Your browser could not create a canvas to read this image.");
	}

	const originalType = file.type.toLowerCase();
	const keepAlpha = originalType === "image/png" || originalType === "image/webp" || originalType === "image/gif";
	const mime: "image/png" | "image/jpeg" = keepAlpha ? "image/png" : "image/jpeg";
	if (!keepAlpha) {
		context.fillStyle = "#ffffff";
		context.fillRect(0, 0, canvas.width, canvas.height);
	}
	context.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
	const width = canvas.width;
	const height = canvas.height;
	decoded.close();

	const blob = await canvasToBlob(canvas, mime, mime === "image/jpeg" ? 0.9 : undefined);
	canvas.width = 0;
	canvas.height = 0;
	return { blob, width, height, mime };
}
