/** `GET /api/v1/knowledge/profile` (contracts/knowledge-api.md). */
export interface ClinicProfile {
  readonly clinicName: string;
  readonly city: string | null;
  readonly address: string | null;
  readonly mapLink: string | null;
  readonly receptionPhone: string | null;
  readonly secondPhone: string | null;
  readonly emergencyNumber: string | null;
  readonly urgentMessage: string | null;
  readonly privacyNoticeLink: string | null;
  readonly version: string | null;
  readonly updatedOnUtc: string | null;
}

/** The editable fields, as strings for the form. */
export interface ProfileForm {
  clinicName: string;
  city: string;
  address: string;
  mapLink: string;
  receptionPhone: string;
  secondPhone: string;
  emergencyNumber: string;
  urgentMessage: string;
  privacyNoticeLink: string;
}

export type ProfileField = keyof ProfileForm;

export const PROFILE_FIELDS: readonly ProfileField[] = [
  'clinicName',
  'city',
  'address',
  'mapLink',
  'receptionPhone',
  'secondPhone',
  'emergencyNumber',
  'urgentMessage',
  'privacyNoticeLink',
];

export function toProfileForm(profile: ClinicProfile): ProfileForm {
  return {
    clinicName: profile.clinicName,
    city: profile.city ?? '',
    address: profile.address ?? '',
    mapLink: profile.mapLink ?? '',
    receptionPhone: profile.receptionPhone ?? '',
    secondPhone: profile.secondPhone ?? '',
    emergencyNumber: profile.emergencyNumber ?? '',
    urgentMessage: profile.urgentMessage ?? '',
    privacyNoticeLink: profile.privacyNoticeLink ?? '',
  };
}
