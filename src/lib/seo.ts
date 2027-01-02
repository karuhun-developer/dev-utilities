import { categories, totalTools, type ToolCategory } from "../lib/tools";

const SITE = "https://utilities.karuhundeveloper.com";

export function absoluteUrl(path: string, site?: URL): string {
	const base = site ? site.href : SITE;
	return new URL(path, base).href;
}

export function buildHomeJsonLd(site?: URL): Record<string, unknown>[] {
	const homeUrl = absoluteUrl("/", site);
	return [
		{
			"@context": "https://schema.org",
			"@type": "Organization",
			name: "Karuhun Developer",
			url: "https://karuhundeveloper.com",
			sameAs: [
				"https://github.com/karuhun-developer/dev-utilities",
				"https://t.me/bayurifkialgh",
				"https://saweria.co/warukunai",
			],
		},
		{
			"@context": "https://schema.org",
			"@type": "WebSite",
			name: "Karuhun DevUtils",
			alternateName: "Karuhun Developer Utilities",
			url: homeUrl,
			description: `${totalTools} free browser-based utilities for PDF files, images, audio, video, text, data, security, QR codes, and barcodes. Processed locally with no uploads, no accounts, and no watermarks.`,
			publisher: {
				"@type": "Organization",
				name: "Karuhun Developer",
				url: "https://karuhundeveloper.com",
			},
		},
		{
			"@context": "https://schema.org",
			"@type": "SoftwareApplication",
			name: "Karuhun DevUtils",
			applicationCategory: "UtilitiesApplication",
			operatingSystem: "Any (web browser)",
			url: homeUrl,
			offers: {
				"@type": "Offer",
				price: "0",
				priceCurrency: "USD",
			},
			featureList: categories.map((category) => `${category.label} (${category.tools.length} tools)`),
			description:
				"Free, private, client-side alternative to upload-based PDF, image, audio/video, and developer utility websites.",
		},
		{
			"@context": "https://schema.org",
			"@type": "ItemList",
			name: "Karuhun DevUtils tool categories",
			numberOfItems: categories.length,
			itemListElement: categories.map((category, index) => ({
				"@type": "ListItem",
				position: index + 1,
				name: category.label,
				url: absoluteUrl(category.slug, site),
			})),
		},
	];
}

export function buildCategoryJsonLd(category: ToolCategory, site?: URL): Record<string, unknown>[] {
	const pageUrl = absoluteUrl(category.slug, site);
	const homeUrl = absoluteUrl("/", site);

	return [
		{
			"@context": "https://schema.org",
			"@type": "BreadcrumbList",
			itemListElement: [
				{
					"@type": "ListItem",
					position: 1,
					name: "Home",
					item: homeUrl,
				},
				{
					"@type": "ListItem",
					position: 2,
					name: category.label,
					item: pageUrl,
				},
			],
		},
		{
			"@context": "https://schema.org",
			"@type": "CollectionPage",
			name: category.seoTitle,
			description: category.seoDescription,
			url: pageUrl,
			isPartOf: {
				"@type": "WebSite",
				name: "Karuhun DevUtils",
				url: homeUrl,
			},
			mainEntity: {
				"@type": "ItemList",
				numberOfItems: category.tools.length,
				itemListElement: category.tools.map((tool, index) => ({
					"@type": "ListItem",
					position: index + 1,
					name: tool.name,
					description: tool.desc,
					url: absoluteUrl(tool.href, site),
				})),
			},
		},
		{
			"@context": "https://schema.org",
			"@type": "FAQPage",
			mainEntity: category.faq.map((entry) => ({
				"@type": "Question",
				name: entry.q,
				acceptedAnswer: {
					"@type": "Answer",
					text: entry.a,
				},
			})),
		},
	];
}
