export function initShellSearch(): void {
	const input = document.getElementById("tool-search") as HTMLInputElement | null;
	if (!input) return;

	const groups = Array.from(document.querySelectorAll<HTMLDetailsElement>("[data-nav-group]"));
	const status = document.getElementById("nav-search-status");
	const empty = document.getElementById("nav-empty");

	const filter = () => {
		const query = input.value.trim().toLowerCase();
		const tokens = query.split(/\s+/).filter(Boolean);
		let total = 0;

		for (const group of groups) {
			let matches = 0;

			group.querySelectorAll<HTMLElement>("[data-tool-link]").forEach((link) => {
				const haystack = (link.dataset.search ?? "").toLowerCase();
				const isMatch = tokens.length === 0 || tokens.every((token) => haystack.includes(token));
				link.hidden = !isMatch;
				if (isMatch) matches += 1;
			});

			group.querySelectorAll<HTMLElement>("[data-nav-aux]").forEach((link) => {
				link.hidden = tokens.length > 0;
			});

			group.hidden = tokens.length > 0 && matches === 0;
			if (tokens.length > 0 && matches > 0) group.open = true;
			total += matches;
		}

		if (status) {
			status.textContent = tokens.length > 0
				? `${total} ${total === 1 ? "tool" : "tools"} found`
				: "";
		}

		if (empty) empty.hidden = tokens.length === 0 || total > 0;
	};

	input.addEventListener("input", filter);
	filter();
}
