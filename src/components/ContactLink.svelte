<script lang="ts">
import type { Snippet } from 'svelte';
import type { HTMLAnchorAttributes } from 'svelte/elements';
import type { Protocol } from '@/types/url';
import { useTranslations } from '@/utils/i18n';

interface ContactLinkProps extends HTMLAnchorAttributes {
	protocol: Protocol;
	header?: {
		[index: string]: string | undefined;
		bcc?: string;
		body?: string;
		cc?: string;
		subject?: string;
		text?: string;
	};
	href: string;
	children?: Snippet;
	title: string;
	lang: 'en' | 'de';
}

let { children, header, href, lang, protocol, style, ...props }: ContactLinkProps = $props();

const ui = {
	de: {
		email: 'E-Mail-Adresse anzeigen',
		link: 'Link anzeigen',
		phone: 'Telefonnummer anzeigen',
	},
	en: {
		email: 'Show e-mail address',
		link: 'Show link',
		phone: 'Show phone number',
	},
};

const t = $derived(useTranslations(ui, lang));

function reverse(stringToReverse: string): string {
	return [...stringToReverse]
		.toReversed()
		.map((char) => {
			if (char === '(') return ')';
			if (char === ')') return '(';
			return char;
		})
		.join('');
}

function createContactLink(): string {
	const combinedHeader =
		(header &&
			Object.keys(header)
				.map((key) => `${key}=${encodeURIComponent(header[key] ?? '')}`)
				.join('&')) ||
		'';

	const link = protocol + href;

	if (protocol === 'mailto:') {
		return header ? `${link}?${combinedHeader}` : link;
	}

	if (protocol === 'tel:') {
		return link.replaceAll(/\s/gu, '');
	}

	return link;
}

let hasInteracted = $state(false);

const hrefText = $derived(href.slice(href.indexOf(':') + 1));

const handleInteraction = (): void => {
	hasInteracted = true;
};

const directionStyle = $derived(
	[style, `direction: ${children || hasInteracted ? 'ltr' : 'rtl'}`, 'unicode-bidi: bidi-override']
		.filter(Boolean)
		.join('; '),
);

const handleClick = (event: MouseEvent): void => {
	if (!hasInteracted) {
		event.preventDefault();
		hasInteracted = true;
	}
};

const handleKeyDown = (event: KeyboardEvent): void => {
	if (event.key === 'Enter' || event.key === ' ') {
		handleInteraction();
	}
};

const computedHref = $derived(hasInteracted ? createContactLink() : '#');
const computedRole = $derived(hasInteracted ? 'link' : 'button');
const displayText = $derived(hasInteracted ? hrefText : reverse(hrefText));

// Before the first interaction the link is a button that reveals the value. The text in the DOM is
// reversed (the style flips it on screen), so the name comes from a visually hidden label in reading
// order: it says what the button reveals and repeats the value as it looks on screen (WCAG 2.5.3).
const kind = $derived.by(() => {
	if (protocol === 'tel:') return 'phone';
	if (protocol === 'mailto:') return 'email';
	return 'link';
});
</script>

<a
	{...props}
	href={computedHref}
	onclick={handleClick}
	oncontextmenu={handleInteraction}
	onfocus={handleInteraction}
	onkeydown={handleKeyDown}
	onmouseover={handleInteraction}
	ontouchstart={handleInteraction}
	role={computedRole}
	style={directionStyle}
>
	{#if children}
		{@render children()}
	{:else if hasInteracted}
		{displayText}
	{:else}
		<span class="sr-only">{t(kind)}: {hrefText}</span>
		<span aria-hidden="true">{displayText}</span>
	{/if}
</a>
