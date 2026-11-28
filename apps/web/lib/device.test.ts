import { describe, expect, it } from 'vitest';
import { isLocaleHomePath, isPhoneUserAgent, resolveViewMode } from './device';

const UA = {
  androidPhone:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Mobile Safari/537.36',
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  wechatAndroid:
    'Mozilla/5.0 (Linux; Android 13; V2227A) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/111.0 Mobile Safari/537.36 MicroMessenger/8.0.47',
  ipad:
    'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  androidTablet:
    'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36',
  windows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
};

describe('mobile-first view selection', () => {
  it('treats phones (Android, iPhone, WeChat in-app browser) as phones', () => {
    expect(isPhoneUserAgent(UA.androidPhone)).toBe(true);
    expect(isPhoneUserAgent(UA.iphone)).toBe(true);
    expect(isPhoneUserAgent(UA.wechatAndroid)).toBe(true);
  });

  it('gives tablets and computers the information website', () => {
    for (const ua of [UA.ipad, UA.androidTablet, UA.windows, UA.mac, '', null, undefined]) {
      expect(isPhoneUserAgent(ua)).toBe(false);
    }
  });

  it('phones get the app view by default, computers the site', () => {
    expect(resolveViewMode({ userAgent: UA.androidPhone })).toBe('app');
    expect(resolveViewMode({ userAgent: UA.windows })).toBe('site');
  });

  it('an explicit choice wins: query first, then cookie', () => {
    expect(resolveViewMode({ userAgent: UA.androidPhone, queryValue: 'site' })).toBe('site');
    expect(resolveViewMode({ userAgent: UA.windows, cookieValue: 'app' })).toBe('app');
    expect(resolveViewMode({ userAgent: UA.windows, cookieValue: 'app', queryValue: 'site' })).toBe('site');
    expect(resolveViewMode({ userAgent: UA.androidPhone, cookieValue: 'bogus' })).toBe('app');
  });

  it('recognises only the locale home as the full-width information page', () => {
    expect(isLocaleHomePath('/fr')).toBe(true);
    expect(isLocaleHomePath('/en/')).toBe(true);
    expect(isLocaleHomePath('/fr/app')).toBe(false);
    expect(isLocaleHomePath('/fr/places/x')).toBe(false);
    expect(isLocaleHomePath(null)).toBe(false);
  });
});
