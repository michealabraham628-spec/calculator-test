import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADSTERRA_UNITS,
  DESKTOP_AD_MIN_WIDTH,
  cleanupAdsterraBanner,
  getAdUnitForViewportWidth,
  mountAdsterraBanner,
  shouldDisplayAds,
  type AdsterraWindowOptions,
} from './adsterra';

test('selects desktop 728x90 banner for desktop widths and mobile 320x50 for smaller widths', () => {
  const desktop = getAdUnitForViewportWidth(1440);
  assert.equal(desktop.variant, 'desktop');
  assert.equal(desktop.key, 'c69fdc66786e49addf9dc3759d96de8b');
  assert.equal(desktop.width, 728);
  assert.equal(desktop.height, 90);
  assert.equal(desktop.src, 'https://bauval.org/22/c69fdc66786e49addf9dc3759d96de8b');

  const threshold = getAdUnitForViewportWidth(DESKTOP_AD_MIN_WIDTH);
  assert.equal(threshold.variant, 'desktop');

  const tabletNarrow = getAdUnitForViewportWidth(768);
  assert.equal(tabletNarrow.variant, 'mobile');

  const mobile = getAdUnitForViewportWidth(390);
  assert.equal(mobile.variant, 'mobile');
  assert.equal(mobile.key, '364edb20df21bdc440166f357d96de8b');
  assert.equal(mobile.width, 320);
  assert.equal(mobile.height, 50);
  assert.equal(mobile.src, 'https://bauval.org/22/364edb20df21bdc440166f357d96de8b');
});

test('fails closed during loading, errors, or pending Paystack verification', () => {
  assert.equal(
    shouldDisplayAds({
      entitlementStatus: 'loading',
      adEligible: true,
      plan: 'free',
      hasPendingPaymentVerification: false,
    }),
    false
  );

  assert.equal(
    shouldDisplayAds({
      entitlementStatus: 'error',
      adEligible: true,
      plan: 'free',
      hasPendingPaymentVerification: false,
    }),
    false
  );

  assert.equal(
    shouldDisplayAds({
      entitlementStatus: 'verified',
      adEligible: true,
      plan: 'free',
      hasPendingPaymentVerification: true,
    }),
    false
  );

  assert.equal(
    shouldDisplayAds({
      entitlementStatus: 'verified',
      adEligible: false,
      plan: 'free',
      hasPendingPaymentVerification: false,
    }),
    false
  );
});

test('never displays ads to Pro or Business subscribers and allows verified Free/Guest', () => {
  assert.equal(
    shouldDisplayAds({
      entitlementStatus: 'verified',
      adEligible: true,
      plan: 'free',
      hasPendingPaymentVerification: false,
    }),
    true
  );

  assert.equal(
    shouldDisplayAds({
      entitlementStatus: 'verified',
      adEligible: true,
      plan: 'pro',
      hasPendingPaymentVerification: false,
    }),
    false
  );

  assert.equal(
    shouldDisplayAds({
      entitlementStatus: 'verified',
      adEligible: false,
      plan: 'business',
      hasPendingPaymentVerification: false,
    }),
    false
  );
});

test('enforces dashboard verification before showing ads on dashboard', () => {
  assert.equal(
    shouldDisplayAds({
      entitlementStatus: 'verified',
      adEligible: true,
      plan: 'free',
      hasPendingPaymentVerification: false,
      requireDashboardVerification: true,
      dashboardLoading: true,
      dashboardLoaded: false,
      dashboardPlan: null,
    }),
    false
  );

  assert.equal(
    shouldDisplayAds({
      entitlementStatus: 'verified',
      adEligible: true,
      plan: 'free',
      hasPendingPaymentVerification: false,
      requireDashboardVerification: true,
      dashboardLoading: false,
      dashboardLoaded: true,
      dashboardPlan: 'pro',
    }),
    false
  );

  assert.equal(
    shouldDisplayAds({
      entitlementStatus: 'verified',
      adEligible: true,
      plan: 'free',
      hasPendingPaymentVerification: false,
      requireDashboardVerification: true,
      dashboardLoading: false,
      dashboardLoaded: true,
      dashboardPlan: 'free',
    }),
    true
  );
});

test('mounts Adsterra script once without duplicates and cleans up completely on upgrade/unmount', () => {
  interface MockElement {
    dataset: Record<string, string>;
    children: MockElement[];
    attributes: Record<string, string>;
    parentNode: MockElement | null;
    async?: boolean;
    src?: string;
    innerHTML: string;
    setAttribute(name: string, value: string): void;
    appendChild(child: MockElement): void;
    removeChild(child: MockElement): void;
    querySelector(selector: string): MockElement | null;
  }

  const allScripts: MockElement[] = [];

  function createMockEl(): MockElement {
    const el: MockElement = {
      dataset: {},
      children: [],
      attributes: {},
      parentNode: null,
      innerHTML: '',
      setAttribute(name: string, value: string) {
        this.attributes[name] = value;
      },
      appendChild(child: MockElement) {
        child.parentNode = this;
        this.children.push(child);
        if (child.attributes['data-adsterra-key']) {
          allScripts.push(child);
        }
      },
      removeChild(child: MockElement) {
        this.children = this.children.filter((c) => c !== child);
        child.parentNode = null;
        const idx = allScripts.indexOf(child);
        if (idx >= 0) allScripts.splice(idx, 1);
      },
      querySelector(selector: string) {
        const match = selector.match(/data-adsterra-key="([^"]+)"/);
        if (!match) return null;
        return this.children.find((c) => c.attributes['data-adsterra-key'] === match[1]) ?? null;
      },
    };
    return el;
  }

  const container = createMockEl();
  const mockDoc = {
    createElement: () => createMockEl(),
    querySelectorAll: () => [...allScripts],
  } as unknown as Document;
  const mockWin: { atOptions?: AdsterraWindowOptions } = {};

  const firstMount = mountAdsterraBanner(
    container as unknown as HTMLElement,
    ADSTERRA_UNITS.desktop,
    mockDoc,
    mockWin
  );
  assert.equal(firstMount, true);
  assert.equal(allScripts.length, 1);
  assert.equal(allScripts[0].src, ADSTERRA_UNITS.desktop.src);
  assert.equal(allScripts[0].attributes['data-cfasync'], 'false');
  assert.deepEqual(mockWin.atOptions, {
    key: ADSTERRA_UNITS.desktop.key,
    format: 'iframe',
    height: 90,
    width: 728,
    params: {},
  });

  // Re-mounting the same unit in the same container must not duplicate the script
  const secondMount = mountAdsterraBanner(
    container as unknown as HTMLElement,
    ADSTERRA_UNITS.desktop,
    mockDoc,
    mockWin
  );
  assert.equal(secondMount, false);
  assert.equal(allScripts.length, 1);

  // Switching to mobile replaces rather than duplicating
  const mobileMount = mountAdsterraBanner(
    container as unknown as HTMLElement,
    ADSTERRA_UNITS.mobile,
    mockDoc,
    mockWin
  );
  assert.equal(mobileMount, true);
  assert.equal(allScripts.length, 1);
  assert.equal(allScripts[0].src, ADSTERRA_UNITS.mobile.src);

  const unrelatedExternalScript = createMockEl();
  unrelatedExternalScript.src = 'https://example.com/third-party.js';
  unrelatedExternalScript.setAttribute('data-external-service', 'true');
  const headMock = createMockEl();
  headMock.appendChild(unrelatedExternalScript);

  // Cleanup removes script, dataset key, and window.atOptions without touching unrelated scripts
  cleanupAdsterraBanner(container as unknown as HTMLElement, mockDoc, mockWin);
  assert.equal(allScripts.length, 0);
  assert.equal(container.dataset.adsterraKey, undefined);
  assert.equal('atOptions' in mockWin, false);
  assert.equal(headMock.children.length, 1);
  assert.equal(headMock.children[0].src, 'https://example.com/third-party.js');
});
