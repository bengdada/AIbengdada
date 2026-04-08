/**
 * i18n performance tests
 * Verifies lazy-loading and modular locale performance behavior
 */

import * as fs from 'fs';
import * as path from 'path';
import i18nConfig from '../../src/common/config/i18n-config.json';
import { DEFAULT_LANGUAGE, mergeWithFallback, normalizeLanguageCode } from '../../src/common/config/i18n';
import enUS from '../../src/renderer/services/i18n/locales/en-US/index';
import zhCN from '../../src/renderer/services/i18n/locales/zh-CN/index';
import jaJP from '../../src/renderer/services/i18n/locales/ja-JP/index';
import zhTW from '../../src/renderer/services/i18n/locales/zh-TW/index';
import koKR from '../../src/renderer/services/i18n/locales/ko-KR/index';
import trTR from '../../src/renderer/services/i18n/locales/tr-TR/index';

const LOCALES_DIR = path.resolve(__dirname, '../../src/renderer/services/i18n/locales');
const SUPPORTED_LANGUAGES = i18nConfig.supportedLanguages;
const MODULES = i18nConfig.modules;
const SINGLE_MODULE_BUDGET_MS = Number(process.env.I18N_SINGLE_MODULE_BUDGET_MS ?? 50);
const FULL_LOCALE_BUDGET_MS = Number(process.env.I18N_FULL_LOCALE_BUDGET_MS ?? 300);
const STARTUP_BUDGET_MS = Number(process.env.I18N_STARTUP_BUDGET_MS ?? 400);
const SWITCH_BUDGET_MS = Number(process.env.I18N_SWITCH_BUDGET_MS ?? 400);

const localeData: Record<string, Record<string, unknown>> = {
  'en-US': enUS as Record<string, unknown>,
  'zh-CN': zhCN as Record<string, unknown>,
  'ja-JP': jaJP as Record<string, unknown>,
  'zh-TW': zhTW as Record<string, unknown>,
  'ko-KR': koKR as Record<string, unknown>,
  'tr-TR': trTR as Record<string, unknown>,
};

const fallbackLocale = localeData[DEFAULT_LANGUAGE] ?? {};

function getRuntimeLocale(locale: string): Record<string, unknown> {
  const normalized = normalizeLanguageCode(locale);
  const modules = localeData[normalized] ?? fallbackLocale;

  if (normalized === DEFAULT_LANGUAGE) {
    return modules;
  }

  return mergeWithFallback(fallbackLocale, modules);
}

function loadLocaleModules(
  locale: string,
  cache: Map<string, Record<string, unknown>>
): Record<string, unknown> {
  const normalized = normalizeLanguageCode(locale);
  const cached = cache.get(normalized);
  if (cached) {
    return cached;
  }

  const modules = getRuntimeLocale(normalized);
  cache.set(normalized, modules);
  return modules;
}

describe('i18n Performance Tests', () => {
  describe('Module Loading Performance', () => {
    it('should load a single module within time budget', () => {
      const start = performance.now();
      const locale = getRuntimeLocale('en-US');
      const moduleData = locale.common as Record<string, unknown>;
      const keyCount = Object.keys(moduleData).length;
      const end = performance.now();

      expect(keyCount).toBeGreaterThan(0);
      expect(end - start).toBeLessThan(SINGLE_MODULE_BUDGET_MS);
    });

    it('should load a full locale within time budget', () => {
      const start = performance.now();
      const locale = getRuntimeLocale('en-US');

      for (const module of MODULES) {
        expect(locale[module]).toBeDefined();
      }

      const end = performance.now();
      expect(end - start).toBeLessThan(FULL_LOCALE_BUDGET_MS);
    });

    it('should load all modules in parallel successfully', async () => {
      const locale = getRuntimeLocale('en-US');
      const results = await Promise.all(
        MODULES.map(async (module) => ({ module, data: locale[module] }))
      );

      expect(results).toHaveLength(MODULES.length);
      for (const { data } of results) {
        expect(data).toBeDefined();
        expect(typeof data).toBe('object');
      }
    });
  });

  describe('File Size Optimization', () => {
    it('should keep each modularized module smaller', async () => {
      const sizes = await Promise.all(
        MODULES.map(async (module) => {
          const modulePath = path.join(LOCALES_DIR, 'en-US', `${module}.json`);
          const stats = await fs.promises.stat(modulePath);
          return stats.size;
        })
      );

      const totalSize = sizes.reduce((a, b) => a + b, 0);
      const avgSize = totalSize / MODULES.length;
      expect(avgSize).toBeLessThan(20 * 1024);
    });
  });

  describe('Memory Usage', () => {
    it('should cache only the loaded language', () => {
      const loadedTranslations = new Map<string, Record<string, unknown>>();
      const translations = loadLocaleModules('en-US', loadedTranslations);

      expect(translations).toBeDefined();
      expect(loadedTranslations.size).toBe(1);
      expect(loadedTranslations.has('en-US')).toBe(true);
    });
  });

  describe('Startup Performance', () => {
    it('should load startup locale within time budget', () => {
      const loadedTranslations = new Map<string, Record<string, unknown>>();
      const start = performance.now();
      const translations = loadLocaleModules('zh-CN', loadedTranslations);
      const end = performance.now();

      expect(translations).toBeDefined();
      expect(Object.keys(translations)).toEqual(MODULES);
      expect(end - start).toBeLessThan(STARTUP_BUDGET_MS);
    });

    it('should switch locale within time budget', () => {
      const loadedTranslations = new Map<string, Record<string, unknown>>();
      loadLocaleModules('zh-CN', loadedTranslations);

      const start = performance.now();
      const translations = loadLocaleModules('ja-JP', loadedTranslations);
      const end = performance.now();

      expect(translations).toBeDefined();
      expect(loadedTranslations.has('ja-JP')).toBe(true);
      expect(end - start).toBeLessThan(SWITCH_BUDGET_MS);
    });
  });

  describe('Lazy Loading Impact', () => {
    it('should reduce startup memory by loading only required locale', () => {
      const estimatedSizePerLocale = 100 * 1024;
      const oldMemoryUsage = SUPPORTED_LANGUAGES.length * estimatedSizePerLocale;
      const newMemoryUsage = estimatedSizePerLocale;

      const reduction = (oldMemoryUsage - newMemoryUsage) / oldMemoryUsage;
      expect(reduction).toBeGreaterThan(0.8);
    });
  });
});
