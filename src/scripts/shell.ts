const NAV_SCROLL_KEY = "karuhun-sidebar-scroll";
const NAV_GROUPS_KEY = "karuhun-nav-groups";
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

function isSearching(): boolean {
	const input = document.getElementById("tool-search") as HTMLInputElement | null;
	return Boolean(input && input.value.trim().length > 0);
}

function readSavedScroll(): number | null {
	try {
		const raw = sessionStorage.getItem(NAV_SCROLL_KEY);
		if (raw === null) return null;
		const value = Number(raw);
		return Number.isFinite(value) && value >= 0 ? value : null;
	} catch {
		return null;
	}
}

function ensureActiveVisible(nav: HTMLElement, forceIfMissing: boolean): void {
	const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
	if (!active || nav.clientHeight <= 0) return;

	const navRect = nav.getBoundingClientRect();
	const activeRect = active.getBoundingClientRect();
	const outOfView =
		activeRect.top < navRect.top + 8 ||
		activeRect.bottom > navRect.bottom - 8;

	if (forceIfMissing || outOfView) {
		const target =
			nav.scrollTop +
			(activeRect.top - navRect.top) -
			nav.clientHeight / 2 +
			activeRect.height / 2;
		nav.scrollTop = Math.max(0, target);
	}
}

function initSidebarScroll(): void {
	const nav = document.querySelector<HTMLElement>(".sidebar-nav");
	if (!nav) return;

	const groups = Array.from(nav.querySelectorAll<HTMLDetailsElement>("[data-nav-group]"));
	let suppressSave = false;
	let userScrolled = false;

	const saveScroll = () => {
		if (suppressSave || isSearching()) return;
		try {
			sessionStorage.setItem(NAV_SCROLL_KEY, String(Math.round(nav.scrollTop)));
		} catch {
			// Ignore unavailable session storage.
		}
	};

	const saveGroups = () => {
		if (suppressSave || isSearching()) return;
		const state: Record<string, boolean> = {};
		for (const group of groups) {
			const id = group.dataset.navGroup;
			if (id) state[id] = group.open;
		}
		try {
			sessionStorage.setItem(NAV_GROUPS_KEY, JSON.stringify(state));
		} catch {
			// Ignore unavailable session storage.
		}
	};

	const applySavedState = () => {
		suppressSave = true;
		const savedScroll = readSavedScroll();
		if (savedScroll !== null) {
			nav.scrollTop = savedScroll;
		}
		ensureActiveVisible(nav, savedScroll === null);
		suppressSave = false;
	};

	if (!(window as { __karuhunNavRestored?: boolean }).__karuhunNavRestored) {
		applySavedState();
	} else {
		requestAnimationFrame(() => {
			if (!userScrolled && !isSearching()) {
				const savedScroll = readSavedScroll();
				if (savedScroll !== null && Math.abs(nav.scrollTop - savedScroll) > 4) {
					applySavedState();
				}
			}
		});
	}

	nav.addEventListener("scroll", () => {
		userScrolled = true;
		saveScroll();
	}, { passive: true });

	nav.addEventListener("click", (event) => {
		const target = event.target as HTMLElement | null;
		if (target?.closest("a")) {
			saveScroll();
			saveGroups();
		}
	});

	for (const group of groups) {
		group.addEventListener("toggle", () => {
			saveGroups();
		});
	}

	window.addEventListener("pagehide", () => {
		saveScroll();
		saveGroups();
	});
	window.addEventListener("beforeunload", () => {
		saveScroll();
		saveGroups();
	});
	document.addEventListener("visibilitychange", () => {
		if (document.visibilityState === "hidden") {
			saveScroll();
			saveGroups();
		}
	});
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

function initCommandPalette(): void {
	const dialog = document.getElementById("cmdk-dialog") as HTMLDialogElement | null;
	const trigger = document.getElementById("cmdk-trigger");
	const closeBtn = document.getElementById("cmdk-close");
	const input = document.getElementById("cmdk-input") as HTMLInputElement | null;
	const empty = document.getElementById("cmdk-empty");
	const status = document.getElementById("cmdk-status");
	if (!dialog || !input) return;

	const items = Array.from(dialog.querySelectorAll<HTMLAnchorElement>("[data-cmdk-item]"));
	let activeIndex = 0;
	let lastFocused: HTMLElement | null = null;

	const getVisible = () => items.filter((item) => !item.hidden);

	const setActive = (index: number) => {
		const visible = getVisible();
		items.forEach((item) => item.classList.remove("is-active"));
		if (visible.length === 0) {
			activeIndex = 0;
			return;
		}
		activeIndex = (index + visible.length) % visible.length;
		const current = visible[activeIndex];
		current.classList.add("is-active");
		current.scrollIntoView({ block: "nearest" });
	};

	const filter = () => {
		const tokens = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
		let count = 0;
		for (const item of items) {
			const haystack = (item.dataset.search ?? "").toLowerCase();
			const match = tokens.length === 0 || tokens.every((token) => haystack.includes(token));
			item.hidden = !match;
			if (match) count += 1;
		}
		if (empty) empty.hidden = count > 0;
		if (status) status.textContent = `${count} ${count === 1 ? "tool" : "tools"}`;
		setActive(0);
	};

	const open = () => {
		if (dialog.open) return;
		lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		input.value = "";
		filter();
		dialog.showModal();
		requestAnimationFrame(() => input.focus());
	};

	const close = () => {
		if (dialog.open) dialog.close();
	};

	dialog.addEventListener("close", () => {
		if (lastFocused) lastFocused.focus();
	});

	dialog.addEventListener("click", (event) => {
		if (event.target === dialog) close();
	});

	trigger?.addEventListener("click", open);
	closeBtn?.addEventListener("click", close);

	// Update Mac shortcut hints if appropriate.
	if (/Mac|iPhone|iPad|iPod/i.test(navigator.platform || "")) {
		document.querySelectorAll("#cmdk-trigger kbd, [data-open-cmdk] kbd").forEach((el) => {
			el.textContent = "⌘K";
		});
	}

	input.addEventListener("input", filter);
	input.addEventListener("keydown", (event) => {
		if (event.key === "Escape") {
			event.preventDefault();
			close();
		} else if (event.key === "ArrowDown") {
			event.preventDefault();
			setActive(activeIndex + 1);
		} else if (event.key === "ArrowUp") {
			event.preventDefault();
			setActive(activeIndex - 1);
		} else if (event.key === "Enter") {
			const visible = getVisible();
			const target = visible[activeIndex];
			if (target) {
				event.preventDefault();
				target.click();
			}
		}
	});

	items.forEach((item) => {
		item.addEventListener("pointerenter", () => {
			const idx = getVisible().indexOf(item);
			if (idx >= 0) setActive(idx);
		});
	});

	document.addEventListener("keydown", (event) => {
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
			event.preventDefault();
			if (dialog.open) close();
			else open();
			return;
		}
		if (event.key === "/" && !dialog.open) {
			const tag = (document.activeElement?.tagName || "").toLowerCase();
			if (["input", "textarea", "select"].includes(tag) || (document.activeElement as HTMLElement | null)?.isContentEditable) {
				return;
			}
			event.preventDefault();
			open();
		}
	});

	// Allow hero button / custom triggers to open the palette too.
	document.querySelectorAll("[data-open-cmdk]").forEach((btn) => {
		btn.addEventListener("click", open);
	});
}

function initSpotlight(): void {
	if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
	if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

	document.addEventListener("pointermove", (event) => {
		const card = (event.target as HTMLElement | null)?.closest<HTMLElement>(".spotlight-card");
		if (!card) return;
		const rect = card.getBoundingClientRect();
		card.style.setProperty("--mx", `${Math.round(event.clientX - rect.left)}px`);
		card.style.setProperty("--my", `${Math.round(event.clientY - rect.top)}px`);
	}, { passive: true });
}

export function initShell(): void {
	initThemeToggle();
	initSidebarScroll();
	initShellSearch();
	initCommandPalette();
	initSpotlight();
}
