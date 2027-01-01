const NAV_SCROLL_KEY = "karuhun-sidebar-scroll";
const THEME_KEY = "karuhun-theme";

function initThemeToggle(): void {
	const root = document.documentElement;
	const button = document.getElementById("theme-toggle");
	const media = window.matchMedia("(prefers-color-scheme: dark)");

	const apply = (theme: "light" | "dark") => {
		root.dataset.theme = theme;
		if (!button) return;
		const label = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
		button.setAttribute("aria-label", label);
		button.setAttribute("title", label);
	};

	apply(root.dataset.theme === "dark" ? "dark" : "light");
	if (!button) return;

	button.addEventListener("click", () => {
		const next = root.dataset.theme === "dark" ? "light" : "dark";
		try {
			localStorage.setItem(THEME_KEY, next);
		} catch {
			// Storage can be disabled; the toggle still works for this page.
		}
		apply(next);
	});

	media.addEventListener("change", (event) => {
		try {
			if (localStorage.getItem(THEME_KEY)) return;
		} catch {
			// Without storage, follow the system setting directly.
		}
		apply(event.matches ? "dark" : "light");
	});
}

function initSidebarScroll(): void {
	const nav = document.querySelector<HTMLElement>(".sidebar-nav");
	if (!nav) return;

	const save = () => {
		try {
			sessionStorage.setItem(NAV_SCROLL_KEY, String(nav.scrollTop));
		} catch {
			// Ignore unavailable session storage.
		}
	};

	try {
		const saved = sessionStorage.getItem(NAV_SCROLL_KEY);
		if (saved !== null) {
			const offset = Number(saved);
			if (Number.isFinite(offset) && offset > 0) {
				nav.scrollTop = offset;
				requestAnimationFrame(() => {
					nav.scrollTop = offset;
				});
			}
		}
	} catch {
		// Ignore unavailable session storage.
	}

	nav.addEventListener("scroll", save, { passive: true });
	window.addEventListener("pagehide", save);
}

function initShellSearch(): void {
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

export function initShell(): void {
	initThemeToggle();
	initSidebarScroll();
	initShellSearch();
}
