import { ProfileField, ProfileForm } from '../models/profile.model';

/**
 * Immediate feedback only, mirroring the API's codes (research R12). The API is the authority: its field
 * errors are always shown after a save attempt.
 */
export const PROFILE_LIMITS = {
  clinicName: 100,
  city: 100,
  address: 300,
  urgentMessage: 1000,
  link: 2000,
} as const;

const SEPARATORS = /[\s\-().]/g;
const E164 = /^\+[1-9]\d{7,14}$/;
const EMERGENCY = /^\d{2,6}$/;

export function normalisePhone(value: string): string {
  return value.replace(SEPARATORS, '');
}

export function isPhone(value: string): boolean {
  return E164.test(normalisePhone(value));
}

export function isEmergencyNumber(value: string): boolean {
  return EMERGENCY.test(value.trim());
}

/** null when valid, else the API's error code. */
export function linkError(value: string): 'Link.Invalid' | 'Link.NotHttps' | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return 'Link.Invalid';
  }
  if (!url.host) {
    return 'Link.Invalid';
  }
  return url.protocol === 'https:' ? null : 'Link.NotHttps';
}

export function isValidLink(value: string): boolean {
  return value.trim() !== '' && linkError(value) === null;
}

function text(value: string, max: number): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Field.Required';
  }
  return trimmed.length > max ? 'Field.TooLong' : null;
}

function optional(value: string, check: (v: string) => string | null): string | null {
  return value.trim() ? check(value) : null;
}

function phone(value: string): string | null {
  if (!value.trim()) {
    return 'Field.Required';
  }
  return isPhone(value) ? null : 'Phone.Invalid';
}

function link(value: string): string | null {
  return value.trim().length > PROFILE_LIMITS.link ? 'Field.TooLong' : linkError(value);
}

/** Field → error code for the current form values (empty when everything looks valid). */
export function checkProfile(form: ProfileForm): Partial<Record<ProfileField, string>> {
  const errors: Partial<Record<ProfileField, string | null>> = {
    clinicName: text(form.clinicName, PROFILE_LIMITS.clinicName),
    city: text(form.city, PROFILE_LIMITS.city),
    address: text(form.address, PROFILE_LIMITS.address),
    mapLink: optional(form.mapLink, link),
    receptionPhone: phone(form.receptionPhone),
    secondPhone: optional(form.secondPhone, phone),
    emergencyNumber: !form.emergencyNumber.trim()
      ? 'Field.Required'
      : isEmergencyNumber(form.emergencyNumber)
        ? null
        : 'EmergencyNumber.Invalid',
    urgentMessage: text(form.urgentMessage, PROFILE_LIMITS.urgentMessage),
    privacyNoticeLink: optional(form.privacyNoticeLink, link),
  };
  return Object.fromEntries(Object.entries(errors).filter(([, code]) => code !== null)) as Partial<
    Record<ProfileField, string>
  >;
}

/** `+380XXXXXXXXX` → `+380 XX XXX XX XX`; other numbers unchanged (research R5). */
export function formatPhone(value: string): string {
  const e164 = normalisePhone(value);
  const ua = /^\+380(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(e164);
  return ua ? `+380 ${ua[1]} ${ua[2]} ${ua[3]} ${ua[4]}` : value.trim();
}
