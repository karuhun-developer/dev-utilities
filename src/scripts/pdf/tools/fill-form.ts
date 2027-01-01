import {
	PDFCheckBox,
	PDFDocument,
	PDFDropdown,
	PDFOptionList,
	PDFRadioGroup,
	PDFTextField,
} from "@cantoo/pdf-lib";
import { baseName, errorMessage, formatBytes, pdfBlob, savePdf } from "../../../lib/pdf/engine";
import { isPdfFile, makeResult, releaseResult, registerTool, type ResultFile } from "../runtime";

type FormFieldType = "text" | "checkbox" | "select" | "radio" | "multiselect";

export interface FormFieldState {
	name: string;
	rawName: string;
	type: FormFieldType;
	value: string;
	checked: boolean;
	selected: string[];
	options: string[];
	multiline: boolean;
	maxLength: number | null;
	readOnly: boolean;
	required: boolean;
}

function friendlyLabel(name: string): string {
	const tail = name.split(".").pop() ?? name;
	const cleaned = tail
		.replace(/\[\d+\]/g, "")
		.replace(/[_-]+/g, " ")
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.replace(/\s+/g, " ")
		.trim();
	if (!cleaned) return name;
	return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function describeFields(doc: PDFDocument): { fields: FormFieldState[]; skipped: number; note: string } {
	const form = doc.getForm();
	const hasXfa = form.hasXFA();
	const fields: FormFieldState[] = [];
	let skipped = 0;

	for (const field of form.getFields()) {
		const rawName = field.getName();
		const base = {
			name: rawName,
			rawName,
			value: "",
			checked: false,
			selected: [] as string[],
			options: [] as string[],
			multiline: false,
			maxLength: null as number | null,
			readOnly: field.isReadOnly(),
			required: field.isRequired(),
		};

		if (field instanceof PDFTextField) {
			fields.push({
				...base,
				type: "text",
				value: field.getText() ?? "",
				multiline: field.isMultiline(),
				maxLength: field.getMaxLength() ?? null,
			});
		} else if (field instanceof PDFCheckBox) {
			fields.push({ ...base, type: "checkbox", checked: field.isChecked() });
		} else if (field instanceof PDFDropdown) {
			fields.push({
				...base,
				type: "select",
				options: field.getOptions(),
				value: field.getSelected()[0] ?? "",
			});
		} else if (field instanceof PDFRadioGroup) {
			fields.push({
				...base,
				type: "radio",
				options: field.getOptions(),
				value: field.getSelected() ?? "",
			});
		} else if (field instanceof PDFOptionList) {
			fields.push({
				...base,
				type: field.isMultiselect() ? "multiselect" : "select",
				options: field.getOptions(),
				selected: field.getSelected(),
			});
		} else {
			skipped += 1;
		}
	}

	let note = "";
	if (hasXfa && fields.length === 0) {
		note = "This PDF uses an XFA form. XFA forms cannot be filled in the browser; only standard PDF form fields are supported.";
	} else if (hasXfa) {
		note = "This PDF includes an XFA layer. Filling the standard fields removes the XFA layer from the output.";
	} else if (fields.length === 0) {
		note = "No fillable form fields were found. Scanned forms and PDFs with only signature or button fields cannot be filled here.";
	}

	return { fields, skipped, note };
}

export function registerFillPdfFormTool(): void {
	registerTool("fillPdfFormTool", () => ({
		file: null as File | null,
		pageCount: 0,
		loading: false,
		isDragging: false,
		processing: false,
		fields: [] as FormFieldState[],
		skipped: 0,
		formNote: "",
		flatten: false,
		error: "",
		status: "",
		result: null as ResultFile | null,
		resultSummary: "",

		get canFill() {
			return (
				Boolean(this.file) &&
				!this.loading &&
				!this.processing &&
				this.pageCount > 0 &&
				this.fields.length > 0 &&
				this.fields.some((field: FormFieldState) => !field.readOnly)
			);
		},

		get fieldCountLabel() {
			const total = this.fields.length;
			const base = `${total} ${total === 1 ? "field" : "fields"}`;
			return this.skipped > 0 ? `${base}, ${this.skipped} skipped` : base;
		},

		formatSize: formatBytes,

		labelFor(name: string) {
			return friendlyLabel(name);
		},

		clearResult() {
			if (this.result) releaseResult(this.result);
			this.result = null;
			this.resultSummary = "";
			this.status = "";
		},

		resetFields() {
			this.fields = [];
			this.skipped = 0;
			this.formNote = "";
		},

		toggleOption(field: FormFieldState, option: string, checked: boolean) {
			const next = new Set(field.selected);
			if (checked) next.add(option);
			else next.delete(option);
			field.selected = field.options.filter((item) => next.has(item));
			this.clearResult();
		},

		onFieldInput() {
			this.clearResult();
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
				this.error = "Choose a PDF file with a form to fill.";
				return;
			}
			this.clearResult();
			this.resetFields();
			this.file = chosen;
			this.pageCount = 0;
			this.loading = true;
			try {
				const bytes = new Uint8Array(await chosen.arrayBuffer());
				const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, preserveXFA: true });
				if (doc.isEncrypted) {
					this.file = null;
					this.error = "This PDF is password protected. Unlock it first, then fill the form.";
					return;
				}
				this.pageCount = doc.getPageCount();
				const described = describeFields(doc);
				this.fields = described.fields;
				this.skipped = described.skipped;
				this.formNote = described.note;
			} catch {
				this.file = null;
				this.resetFields();
				this.error = `"${chosen.name}" could not be read. It may be damaged or password protected. Unlock it first, then try again.`;
			} finally {
				this.loading = false;
			}
		},

		removeFile() {
			if (this.processing) return;
			this.clearResult();
			this.resetFields();
			this.file = null;
			this.pageCount = 0;
			this.flatten = false;
			this.error = "";
		},

		async fill() {
			if (!this.file || !this.canFill) return;
			this.processing = true;
			this.error = "";
			this.clearResult();
			this.status = "Updating the form fields";

			try {
				const bytes = new Uint8Array(await this.file.arrayBuffer());
				const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
				if (doc.isEncrypted) {
					throw new Error("This PDF is password protected. Unlock it first, then fill the form.");
				}
				const form = doc.getForm();
				let filled = 0;
				const writable = this.fields.filter((field: FormFieldState) => !field.readOnly);

				for (const state of writable) {
					const field = form.getFieldMaybe(state.name);
					if (!field) continue;
					const hasValue =
						state.type === "checkbox"
							? state.checked
							: state.type === "multiselect"
								? state.selected.length > 0
								: state.value.trim().length > 0;
					if (hasValue) filled += 1;

					if (state.type === "text" && field instanceof PDFTextField) {
						const text = state.maxLength ? state.value.slice(0, state.maxLength) : state.value;
						field.setText(text);
					} else if (state.type === "checkbox" && field instanceof PDFCheckBox) {
						if (state.checked) field.check();
						else field.uncheck();
					} else if (state.type === "select" && field instanceof PDFDropdown) {
						const options = field.getOptions();
						if (state.value && options.includes(state.value)) field.select(state.value);
						else field.clear();
					} else if (state.type === "select" && field instanceof PDFOptionList) {
						const options = field.getOptions();
						if (state.value && options.includes(state.value)) {
							field.clear();
							field.select(state.value);
						} else {
							field.clear();
						}
					} else if (state.type === "radio" && field instanceof PDFRadioGroup) {
						const options = field.getOptions();
						if (state.value && options.includes(state.value)) field.select(state.value);
						else field.clear();
					} else if (state.type === "multiselect" && field instanceof PDFOptionList) {
						const options = field.getOptions();
						const selected = state.selected.filter((value) => options.includes(value));
						field.clear();
						if (selected.length > 0) field.select(selected);
					}
				}

				if (this.flatten) {
					this.status = "Flattening the filled fields";
					form.flatten();
				}

				this.status = "Saving the filled PDF";
				const output = await savePdf(doc);
				const name = `${baseName(this.file.name)}-filled.pdf`;
				this.result = makeResult(name, pdfBlob(output));
				const flattenLine = this.flatten
					? "Fields were flattened into the page content, so they can no longer be edited."
					: "Fields remain editable in the output PDF.";
				this.resultSummary = `${filled} of ${writable.length} fields filled. ${flattenLine}`;
			} catch (error) {
				const raw = errorMessage(error, "The form could not be filled.");
				if (/winansi|cannot encode|character.*cannot be encoded/i.test(raw)) {
					this.error = "Some values use characters outside the Latin character set, which the default form font cannot draw. Remove those characters and try again.";
				} else {
					this.error = raw;
				}
			} finally {
				this.status = "";
				this.processing = false;
			}
		},
	}));
}
