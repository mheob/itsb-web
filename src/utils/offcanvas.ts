const OFFCANVAS_CLASS = 'offcanvas';

/**
 * Whether the off-canvas navigation is open.
 *
 * @returns `true` while the body carries the `offcanvas` class.
 */
export function isOffcanvasOpen(): boolean {
	return document.body.classList.contains(OFFCANVAS_CLASS);
}

/**
 * Opens or closes the off-canvas navigation and keeps `aria-expanded` of the toggle button in step.
 * When the navigation closes while focus is inside it, focus moves to the toggle so it is not lost.
 *
 * @param open - `true` to open, `false` to close.
 */
export function setOffcanvas(open: boolean): void {
	const toggle = document.querySelector<HTMLElement>('.nav-toggle');
	const sidebar = document.querySelector<HTMLElement>('#sidebar');

	document.body.classList.toggle(OFFCANVAS_CLASS, open);
	toggle?.setAttribute('aria-expanded', String(open));

	if (!open && sidebar?.contains(document.activeElement) === true) {
		toggle?.focus();
	}
}
