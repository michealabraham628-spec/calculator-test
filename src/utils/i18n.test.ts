import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_OPTIONS,
  TRANSLATIONS,
  formatMessage,
  getLanguageOption,
  resolveLanguage,
} from './i18n';

function collectLeafStrings(obj: unknown, prefix = ''): Array<{ path: string; value: string }> {
  if (typeof obj === 'string') {
    return [{ path: prefix, value: obj }];
  }
  if (Array.isArray(obj)) {
    return obj.flatMap((item, idx) => collectLeafStrings(item, `${prefix}[${idx}]`));
  }
  if (obj && typeof obj === 'object') {
    return Object.entries(obj).flatMap(([key, value]) =>
      collectLeafStrings(value, prefix ? `${prefix}.${key}` : key)
    );
  }
  return [];
}

test('includes all 7 required languages with exact 3-letter abbreviations', () => {
  assert.equal(DEFAULT_LANGUAGE, 'en');
  assert.equal(LANGUAGE_OPTIONS.length, 7);
  assert.deepEqual(
    LANGUAGE_OPTIONS.map((opt) => opt.abbr),
    ['ENG', 'SWA', 'FRA', 'ESP', 'ARA', 'POR', 'DEU']
  );
  assert.deepEqual(
    LANGUAGE_OPTIONS.map((opt) => opt.code),
    ['en', 'sw', 'fr', 'es', 'ar', 'pt', 'de']
  );
});

test('marks Arabic as RTL and all other 6 languages as LTR', () => {
  for (const opt of LANGUAGE_OPTIONS) {
    if (opt.code === 'ar') {
      assert.equal(opt.dir, 'rtl');
    } else {
      assert.equal(opt.dir, 'ltr');
    }
  }
  assert.equal(getLanguageOption('ar').dir, 'rtl');
  assert.equal(getLanguageOption('en').dir, 'ltr');
});

test('resolveLanguage handles codes, abbreviations, and unknown values safely', () => {
  assert.equal(resolveLanguage('sw'), 'sw');
  assert.equal(resolveLanguage('ARA'), 'ar');
  assert.equal(resolveLanguage('deu'), 'de');
  assert.equal(resolveLanguage('unknown'), 'en');
  assert.equal(resolveLanguage(null), 'en');
});

test('every translation key in English is present and non-empty across all 7 languages', () => {
  const enLeaves = collectLeafStrings(TRANSLATIONS.en);
  assert.ok(enLeaves.length > 100, 'Expected comprehensive translation dictionary');

  for (const opt of LANGUAGE_OPTIONS) {
    const langLeaves = collectLeafStrings(TRANSLATIONS[opt.code]);
    const langMap = new Map(langLeaves.map((entry) => [entry.path, entry.value]));

    for (const enLeaf of enLeaves) {
      assert.ok(
        langMap.has(enLeaf.path),
        `Missing key "${enLeaf.path}" in language "${opt.code}"`
      );
      const translated = langMap.get(enLeaf.path)!;
      assert.ok(
        translated.trim().length > 0,
        `Empty string for key "${enLeaf.path}" in language "${opt.code}"`
      );
    }
  }
});

test('all non-English languages genuinely translate core navigation and hero headings', () => {
  const enNav = TRANSLATIONS.en.nav;
  const enHero = TRANSLATIONS.en.hero;
  for (const opt of LANGUAGE_OPTIONS) {
    if (opt.code === 'en') continue;
    const dict = TRANSLATIONS[opt.code];
    assert.notEqual(dict.nav.signIn, enNav.signIn, `signIn untranslated in ${opt.code}`);
    assert.notEqual(dict.nav.home, enNav.home, `home untranslated in ${opt.code}`);
    assert.notEqual(dict.nav.lightMode, enNav.lightMode, `lightMode untranslated in ${opt.code}`);
    assert.notEqual(
      dict.hero.exploreCalculators,
      enHero.exploreCalculators,
      `exploreCalculators untranslated in ${opt.code}`
    );
  }
});

test('formatMessage interpolates variables accurately', () => {
  assert.equal(
    formatMessage('Subscribe to Pro ({price}/mo)', { price: '₦2,000' }),
    'Subscribe to Pro (₦2,000/mo)'
  );
  assert.equal(
    formatMessage('{count} of {limit} saved', { count: 10, limit: 10 }),
    '10 of 10 saved'
  );
});
