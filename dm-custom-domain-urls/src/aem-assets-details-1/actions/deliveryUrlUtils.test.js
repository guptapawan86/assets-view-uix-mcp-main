const {
  toSeoName,
  rewriteToDeliveryDomain,
  buildPresetRendition,
  buildBaseRendition
} = require('./deliveryUrlUtils');

describe('deliveryUrlUtils', () => {
  const deliveryBucket = 'delivery-p12345-e67890';
  const deliveryDomain = 'https://www.example.com';
  const assetId = 'urn:aaid:aem:abc123';

  test('toSeoName uses filename from asset path', () => {
    expect(toSeoName('/content/dam/demo/hero-banner.jpg')).toBe('hero-banner.jpg');
  });

  test('rewriteToDeliveryDomain replaces delivery host', () => {
    const dmUrl = `https://${deliveryBucket}.adobeaemcloud.com/adobe/assets/${assetId}`;
    expect(rewriteToDeliveryDomain(dmUrl, deliveryBucket, deliveryDomain))
      .toBe(`https://www.example.com/adobe/assets/${assetId}`);
  });

  test('buildPresetRendition uses delivery domain and preset query', () => {
    const rendition = buildPresetRendition({
      assetId,
      seoName: 'hero-banner.jpg',
      presetName: 'DMImagePresetThumbnail',
      deliveryBucket,
      deliveryDomain
    });

    expect(rendition.deliveryUrl).toContain('https://www.example.com/adobe/assets/');
    expect(rendition.deliveryUrl).toContain('preset=DMImagePresetThumbnail');
  });

  test('buildBaseRendition uses original path for pdf assets', () => {
    const rendition = buildBaseRendition({
      assetId,
      seoName: 'terms.pdf',
      deliveryBucket,
      deliveryDomain,
      metadata: { format: 'pdf' }
    });

    expect(rendition.deliveryUrl).toContain('/original/as/terms.pdf');
    expect(rendition.deliveryUrl).toContain('https://www.example.com');
  });
});
