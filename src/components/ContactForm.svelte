<script lang="ts">
import { HONEYPOT_FIELD } from '@/types/contact-form';
import { useTranslations } from '@/utils/i18n';
import { phoneRegex } from '@/utils/validation';

interface Props {
	lang: 'en' | 'de';
	privacyUrl: string;
}

let { lang, privacyUrl }: Props = $props();

const ui = {
	de: {
		errors: {
			email: 'Bitte gebe eine gültige E-Mail-Adresse an, damit ich antworten kann.',
			message:
				'Ich brauche eine möglichst erklärende Nachricht von dir, damit ich auch konkret darauf eingehen kann. Diese sollte mindestens 30, aber nicht viel mehr als 10.000 Zeichen, haben.',
			name: 'Bitte gebe einen Namen an, unter dem ich dich ansprechen kann.',
			phone: 'Bitte gebe eine gültige Telefonnummer an oder lassen dieses Feld leer.',
			privacy: 'Du musst die Datenschutzrichtlinie akzeptieren',
		},
		labels: {
			email: 'Deine E-Mail',
			message: 'Deine Nachricht',
			name: 'Dein Name',
			phone: 'Deine Telefonnummer (optional)',
			privacy: {
				'1': 'Ich erkläre mich mit der Verarbeitung meiner Daten einverstanden, die in Übereinstimmung mit der ',
				'2': 'Datenschutzrichtlinie',
				'3': ' verarbeitet werden.',
			},
		},
		privacyDialog: {
			content: {
				'1': 'Wenn Du die im Kontaktformular eingegebenen Daten durch Klick auf den Button "In Kontakt treten" übersendest, erklärst Du dich damit einverstanden, dass ich Deine Angaben für die Beantwortung Deiner Anfrage bzw. Kontaktaufnahme verwende.',
				'2': 'Eine Weitergabe an Dritte findet grundsätzlich nicht statt, es sei denn geltende Datenschutzvorschriften rechtfertigen eine Übertragung oder ich dazu gesetzlich verpflichtet bin.',
				'3': {
					'1': 'Du kannst Deine erteilte Einwilligung jederzeit mit Wirkung für die Zukunft widerrufen. Im Falle des Widerrufs werden Deine Daten umgehend gelöscht. Deine Daten werden ansonsten ebenfalls gelöscht, wenn ich Deine Anfrage bearbeitet habe oder der Zweck der Speicherung entfallen ist. Du kannst Dich jederzeit über die Deiner Person gespeicherten Daten informieren. Weitere Informationen zum Datenschutz finden Du auch in der ',
					'2': 'Datenschutzrichtlinie',
					'3': ' dieser Webseite.',
				},
			},
			header: 'Bestimmungen zur Nutzung Deiner Daten',
		},
		submitError: 'Fehler - Erneut versuchen',
		submitSending: 'Wird gesendet...',
		submitSent: 'Gesendet!',
		submitText: 'Kontakt aufnehmen',
	},
	en: {
		errors: {
			email: 'Please provide a valid email address so that I can reply.',
			message:
				'I need as much information as possible from you so that I can respond in detail. Your message should be at least 30 characters long, but not much more than 10,000 characters.',
			name: 'Please provide a name that I can use to address you.',
			phone: 'Please enter a valid phone number or leave this field blank.',
			privacy: 'You must accept the privacy policy.',
		},
		labels: {
			email: 'Your E-Mail',
			message: 'Your Message',
			name: 'Your Name',
			phone: 'Your Phone (optional)',
			privacy: {
				'1': 'I expressly agree to the use of my data in accordance with the ',
				'2': 'privacy policy',
				'3': '.',
			},
		},
		privacyDialog: {
			content: {
				'1': 'By clicking on the "Contact us" button and submitting the data entered in the contact form, you agree that I may use your details to respond to your inquiry or to contact you.',
				'2': 'Information will not be passed on to third parties unless applicable data protection regulations justify such a transfer or I am legally obliged to do so.',
				'3': {
					'1': 'You can revoke your consent at any time with future effect. In the event of revocation, your data will be deleted immediately. Your data will also be deleted once I have processed your request or the purpose for storing it no longer applies. You can request information about the data stored about you at any time. Further information on data protection can also be found in the',
					'2': 'privacy policy',
					'3': 'on this website.',
				},
			},
			header: 'Provisions regarding the use of your data',
		},
		submitError: 'Error - Try again',
		submitSending: 'Sending...',
		submitSent: 'Sent!',
		submitText: 'Get in touch',
	},
};

const t = $derived(useTranslations(ui, lang));

// Form field values
let name = $state('');
let email = $state('');
let phone = $state('');
let message = $state('');
let privacy = $state(false);
// Hidden honeypot input: only bots fill it.
let honeypot = $state('');

// Signed timestamp from the server, the proof of how long the form has been open.
let formToken: string | null = null;
let tokenRequest: Promise<void> | null = null;

// Error messages
let errors = $state<Record<string, string | null>>({
	email: null,
	message: null,
	name: null,
	phone: null,
	privacy: null,
});

// Touched fields (for showing errors on blur)
let touched = $state<Record<string, boolean>>({
	email: false,
	message: false,
	name: false,
	phone: false,
	privacy: false,
});

// Submit button state
type SubmitStatus = 'idle' | 'sending' | 'sent' | 'error';
let submitStatus = $state<SubmitStatus>('idle');
let submitText = $derived.by(() => {
	switch (submitStatus) {
		case 'sending': {
			return t('submitSending');
		}
		case 'sent': {
			return t('submitSent');
		}
		case 'error': {
			return t('submitError');
		}
		default: {
			return t('submitText');
		}
	}
});
let isSubmitting = $state(false);

// Privacy modal reference
let privacyModal: HTMLDialogElement | undefined = $state();

// Derived: is submit disabled
let isSubmitDisabled = $derived(!privacy || isSubmitting);

const NAME_MIN_LENGTH = 3;
const NAME_MAX_LENGTH = 128;
const MESSAGE_MIN_LENGTH = 30;
const MESSAGE_MAX_LENGTH = 10_000;
const STATUS_RESET_DELAY_MS = 3000;

// Validation rules
const validators = {
	email: (value: string) => {
		const msg = t('errors.email');
		if (!value.trim()) return msg;
		const emailRegex = /^\w+(?:[.-]?\w+)*@\w+(?:[.-]?\w+)*(?:\.\w{2,8})+$/u;
		if (!emailRegex.test(value)) return msg;
		return null;
	},
	message: (value: string) => {
		const msg = t('errors.message');
		if (!value.trim()) return msg;
		if (value.trim().length < MESSAGE_MIN_LENGTH || value.trim().length >= MESSAGE_MAX_LENGTH) return msg;
		return null;
	},
	name: (value: string) => {
		const msg = t('errors.name');
		if (!value.trim()) return msg;
		if (value.trim().length < NAME_MIN_LENGTH || value.trim().length >= NAME_MAX_LENGTH) return msg;
		return null;
	},
	phone: (value: string) => {
		const msg = t('errors.phone');
		if (!value.trim()) return null; // Optional field
		if (!phoneRegex.test(value)) return msg;
		return null;
	},
	privacy: (checked: boolean) => {
		if (!checked) return t('errors.privacy');
		return null;
	},
};

function validateField(fieldName: keyof typeof validators): boolean {
	const values: Record<string, string | boolean> = {
		email,
		message,
		name,
		phone,
		privacy,
	};
	const value = values[fieldName];
	const validator = validators[fieldName];

	const error =
		fieldName === 'privacy'
			? (validator as (checked: boolean) => string | null)(value as boolean)
			: (validator as (value: string) => string | null)(value as string);

	errors[fieldName] = error;
	return !error;
}

function validateForm(): boolean {
	const fields = ['name', 'email', 'phone', 'message', 'privacy'] as const;
	let isValid = true;

	for (const field of fields) {
		touched[field] = true;
		if (!validateField(field)) {
			isValid = false;
		}
	}

	return isValid;
}

function handleBlur(fieldName: keyof typeof validators): void {
	touched[fieldName] = true;
	validateField(fieldName);
}

function handleInput(fieldName: keyof typeof validators): void {
	if (touched[fieldName] && errors[fieldName]) {
		validateField(fieldName);
	}
}

function openPrivacyModal(): void {
	privacyModal?.showModal();
}

function handleModalClick(e: MouseEvent): void {
	if (e.target === privacyModal) {
		privacyModal?.close();
	}
}

function resetForm(): void {
	name = '';
	email = '';
	phone = '';
	message = '';
	privacy = false;
	errors = {
		email: null,
		message: null,
		name: null,
		phone: null,
		privacy: null,
	};
	touched = {
		email: false,
		message: false,
		name: false,
		phone: false,
		privacy: false,
	};
}

function showStatusBriefly(status: 'sent' | 'error'): void {
	submitStatus = status;
	setTimeout(() => {
		submitStatus = 'idle';
	}, STATUS_RESET_DELAY_MS);
}

// Fetches a fresh token. The server signs the time, so a script cannot claim to have waited.
async function loadFormToken(): Promise<void> {
	try {
		const response = await fetch('/api/contact');
		if (!response.ok) {
			throw new Error('Could not get a form token');
		}
		formToken = ((await response.json()) as { token: string }).token;
	} finally {
		tokenRequest = null;
	}
}

// Fetches the token unless a request is already running.
function requestFormToken(): Promise<void> {
	tokenRequest ??= loadFormToken();
	return tokenRequest;
}

// Fetches a token ahead of the next submit. A failure is handled again on submit.
async function prefetchFormToken(): Promise<void> {
	try {
		await requestFormToken();
	} catch {
		formToken = null;
	}
}

// The timer starts once the visitor first touches the form.
async function handleFocusIn(): Promise<void> {
	if (formToken === null) {
		await prefetchFormToken();
	}
}

function buildFormData(token: string): FormData {
	const formData = new FormData();
	formData.append(HONEYPOT_FIELD, honeypot);
	formData.append('formToken', token);
	formData.append('name', name);
	formData.append('email', email);
	formData.append('phone', phone);
	formData.append('message', message);
	return formData;
}

async function postForm(): Promise<Response> {
	if (formToken === null) {
		await requestFormToken();
	}

	const body = buildFormData(formToken ?? '');
	// A token is good for one try: the next submit has to wait out the minimum time again.
	formToken = null;

	return fetch('/api/contact', {
		body,
		method: 'POST',
	});
}

// Error body of /api/contact; `issues` has the shape of Zod's `treeifyError`.
interface ErrorResponse {
	issues?: { properties?: Record<string, unknown> };
}

// Marks the fields the server rejected with their localized message and returns whether there were any.
function showServerErrors({ issues }: ErrorResponse): boolean {
	const fields = Object.keys(issues?.properties ?? {}).filter(
		(field): field is keyof typeof validators => field in validators,
	);
	for (const field of fields) {
		errors[field] = t(`errors.${field}`);
		touched[field] = true;
	}
	return fields.length > 0;
}

async function handleResponse(response: Response): Promise<void> {
	if (response.ok) {
		resetForm();
		showStatusBriefly('sent');
		return;
	}

	const result = (await response.json()) as ErrorResponse;
	if (showServerErrors(result)) {
		submitStatus = 'idle';
	} else {
		showStatusBriefly('error');
	}
}

async function handleSubmit(event: SubmitEvent): Promise<void> {
	event.preventDefault();

	if (!validateForm()) {
		return;
	}

	isSubmitting = true;
	submitStatus = 'sending';

	try {
		await handleResponse(await postForm());
	} catch {
		showStatusBriefly('error');
	} finally {
		isSubmitting = false;
		// Renew the spent token right away, so a retry after an error does not have to start the wait over.
		await prefetchFormToken();
	}
}
</script>

<form id="contact-form" onsubmit={handleSubmit} onfocusin={handleFocusIn}>
	<div class="hp" aria-hidden="true">
		<label>
			Leave this field empty
			<input
				type="text"
				name={HONEYPOT_FIELD}
				tabindex="-1"
				autocomplete="off"
				bind:value={honeypot}
			/>
		</label>
	</div>
	<label>
		<div class="sr-only">{t("labels.name")}</div>
		<input
			type="text"
			name="name"
			placeholder={t("labels.name")}
			bind:value={name}
			onblur={() => handleBlur("name")}
			oninput={() => handleInput("name")}
			class:error={touched.name && errors.name}
		/>
		{#if touched.name && errors.name}
			<p class="error-message">{errors.name}</p>
		{/if}
	</label>
	<label>
		<div class="sr-only">{t("labels.email")}</div>
		<input
			type="email"
			name="email"
			placeholder={t("labels.email")}
			bind:value={email}
			onblur={() => handleBlur("email")}
			oninput={() => handleInput("email")}
			class:error={touched.email && errors.email}
		/>
		{#if touched.email && errors.email}
			<p class="error-message">{errors.email}</p>
		{/if}
	</label>
	<label>
		<div class="sr-only">{t("labels.phone")}</div>
		<input
			type="tel"
			name="phone"
			placeholder={t("labels.phone")}
			bind:value={phone}
			onblur={() => handleBlur("phone")}
			oninput={() => handleInput("phone")}
			class:error={touched.phone && errors.phone}
		/>
		{#if touched.phone && errors.phone}
			<p class="error-message">{errors.phone}</p>
		{/if}
	</label>
	<label>
		<div class="sr-only">{t("labels.message")}</div>
		<textarea
			name="message"
			placeholder={t("labels.message")}
			rows="5"
			bind:value={message}
			onblur={() => handleBlur("message")}
			oninput={() => handleInput("message")}
			class:error={touched.message && errors.message}
		></textarea>
		{#if touched.message && errors.message}
			<p class="error-message">{errors.message}</p>
		{/if}
	</label>
	<label>
		<div class="switch">
			<input
				type="checkbox"
				id="privacy"
				name="privacy"
				bind:checked={privacy}
				onchange={() => handleBlur("privacy")}
			/>
			<span class="switch__text"
				>{t("labels.privacy.1")}<button
					class="anchor"
					type="button"
					onclick={openPrivacyModal}>{t("labels.privacy.2")}</button
				>{t("labels.privacy.3")}</span
			>
		</div>
		{#if touched.privacy && errors.privacy}
			<p class="error-message">{errors.privacy}</p>
		{/if}
		<dialog
			id="privacy-modal"
			bind:this={privacyModal}
			onclick={handleModalClick}
		>
			<header>
				<h2>{t("privacyDialog.header")}</h2>
			</header>
			<div class="modal-content">
				<p>{t("privacyDialog.content.1")}</p>
				<p>{t("privacyDialog.content.2")}</p>
				<p>
					{t("privacyDialog.content.3.1")}
					<a href={privacyUrl}>{t("privacyDialog.content.3.2")}</a>
					{t("privacyDialog.content.3.3")}
				</p>
			</div>
		</dialog>
	</label>
	<input
		class="btn btn-primary-outline self-end"
		type="submit"
		disabled={isSubmitDisabled}
		value={submitText}
	/>
</form>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		margin-top: 6rem;
		width: 100%;

		input[type="text"],
		input[type="email"],
		input[type="tel"],
		textarea {
			width: 100%;
			padding: 0.5rem 1.25rem;
			color: color-mix(in srgb, var(--white) 70%, transparent);
			font-weight: 400;
			font-size: 1rem;
			line-height: 1.4;
			background: transparent;
			background-image: none;
			border: 1px solid color-mix(in srgb, var(--black) 15%, transparent);
			border-bottom: 1px solid color-mix(in srgb, var(--white) 10%, transparent);
			border-radius: 0;
			box-shadow: none;
			transition: all ease-in-out var(--transition-duration-slow);
			appearance: none;

			&:active,
			&:focus {
				border: 1px solid color-mix(in srgb, var(--black) 10%, transparent);
				border-bottom: 2px solid var(--primary);
				outline: none;
				box-shadow: none;
			}

			&.error {
				border-bottom: 2px solid var(--danger);
			}
		}

		input[type="text"],
		input[type="email"],
		input[type="tel"] {
			height: 3rem;
		}

		textarea {
			height: 10rem;
		}

		.error-message {
			margin-top: 0.5rem;
			padding-left: 1.2rem;
			color: color-mix(in srgb, var(--danger) 75%, transparent);
			font-style: italic;
		}

		.switch {
			display: flex;
			flex-direction: column;
			text-align: center;

			@media (min-width: 700px) {
				flex-direction: row;
				text-align: inherit;
			}

			input[type="checkbox"] {
				--input-width: 2.2rem;
				--input-radius: calc(var(--input-width) / 2);
				--input-height: calc(var(--input-width) / 2);
				--input-light-dims: calc(var(--input-height) / 2.5);
				--input-bg-static: color-mix(in srgb, var(--white), var(--black) 70%);

				position: relative;
				display: block;
				width: var(--input-width);
				height: var(--input-height);
				margin: 0 auto 1rem;
				background-color: var(--input-bg-static);
				border-radius: var(--input-radius);
				outline: none;
				box-shadow: 0 0 0 3px
					color-mix(in srgb, var(--input-bg-static), var(--black) 35%);
				transition: background-color var(--transition-duration) ease;
				appearance: none;

				@media (min-width: 700px) {
					margin: 0.25rem 2rem 0;
				}

				&:before,
				&:after {
					position: absolute;
					display: block;
					border-radius: 100%;
					transition:
						background-color var(--transition-duration) ease,
						transform var(--transition-duration) ease;
					content: "";
				}

				&:before {
					width: calc(var(--input-width) / 2);
					height: var(--input-height);
					background-color: color-mix(
						in srgb,
						var(--background),
						var(--white) 5%
					);
				}

				&:checked {
					&:before {
						background-color: color-mix(
							in srgb,
							var(--primary),
							var(--black) 60%
						);
						transform: translateX(100%);
					}
				}
			}

			.switch__text {
				margin-bottom: 1rem;
			}
		}

		.hp {
			position: absolute;
			left: -10000px;
			width: 1px;
			height: 1px;
			overflow: hidden;
		}

		input[type="submit"] {
			display: block;
			width: 100%;
			cursor: pointer;

			@media (min-width: 500px) {
				width: auto;
				margin-left: auto;
			}

			&:disabled {
				color: color-mix(in srgb, var(--white) 30%, transparent);
				background-color: transparent;
				border: 1px solid color-mix(in srgb, var(--white) 30%, transparent);
				cursor: not-allowed;
			}
		}
	}

	dialog::backdrop {
		background: rgba(0, 0, 0, 0.5);
	}

	dialog {
		position: fixed;
		top: 20vh;
		left: calc(50% - 30rem);
		width: 60rem;
		background: var(--background);
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.26);

		header {
			padding: 1rem 0.5rem;
			background: var(--primary);

			h2 {
				margin: 0.5rem;
			}
		}

		.modal-content {
			max-height: 60vh;
			margin: 0.5rem;
			padding: 1rem 0.5rem;
			overflow-y: auto;
			color: var(--white);
		}
	}
</style>
