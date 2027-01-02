import { ProfileForm } from '../models/profile.model';
import {
  checkProfile,
  formatPhone,
  isEmergencyNumber,
  isPhone,
  isValidLink,
  linkError,
} from './profile';

const VALID: ProfileForm = {
  clinicName: 'Стоматологія Посмішка',
  city: 'Тернопіль',
  address: 'вул. Руська, 18',
  mapLink: 'https://maps.app.goo.gl/x',
  receptionPhone: '+380 352 52 14 70',
  secondPhone: '',
  emergencyNumber: '103',
  urgentMessage: 'Зателефонуйте нам.',
  privacyNoticeLink: '',
};

describe('profile validation', () => {
  it('accepts international phones with separators', () => {
    expect(isPhone('+380 (352) 52-14-70')).toBe(true);
    expect(isPhone('+48.22.123.45.67')).toBe(true);
  });

  it.each(['0352521470', '+0352521470', '+380 abc', '+1234567', '+1234567890123456'])(
    'rejects %s',
    (value) => expect(isPhone(value)).toBe(false),
  );

  it('accepts 2 to 6 digit emergency numbers', () => {
    expect(['103', '112', '10', '123456'].every(isEmergencyNumber)).toBe(true);
    expect(['1', '1234567', '1O3', '+103'].some(isEmergencyNumber)).toBe(false);
  });

  it('checks links like the API', () => {
    expect(linkError('https://x.ua/a')).toBeNull();
    expect(linkError('http://x.ua')).toBe('Link.NotHttps');
    expect(linkError('not a url')).toBe('Link.Invalid');
    expect(isValidLink('')).toBe(false);
  });

  it('finds no errors in a valid form', () => {
    expect(checkProfile(VALID)).toEqual({});
  });

  it('reports every invalid field with the API codes', () => {
    expect(
      checkProfile({
        clinicName: ' ',
        city: 'a'.repeat(101),
        address: '',
        mapLink: 'http://maps',
        receptionPhone: '0352 52',
        secondPhone: 'abc',
        emergencyNumber: '1',
        urgentMessage: 'a'.repeat(1001),
        privacyNoticeLink: 'privacy',
      }),
    ).toEqual({
      clinicName: 'Field.Required',
      city: 'Field.TooLong',
      address: 'Field.Required',
      mapLink: 'Link.NotHttps',
      receptionPhone: 'Phone.Invalid',
      secondPhone: 'Phone.Invalid',
      emergencyNumber: 'EmergencyNumber.Invalid',
      urgentMessage: 'Field.TooLong',
      privacyNoticeLink: 'Link.Invalid',
    });
  });

  it('formats Ukrainian numbers and leaves others as they are', () => {
    expect(formatPhone('+380352521470')).toBe('+380 35 252 14 70');
    expect(formatPhone('+48221234567')).toBe('+48221234567');
  });
});
