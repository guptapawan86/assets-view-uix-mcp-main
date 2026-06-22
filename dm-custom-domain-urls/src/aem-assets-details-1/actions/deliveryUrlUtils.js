/**
 * Server-side delivery URL helpers (kept in sync with web-src utils).
 */

const DELIVERY_HOST_SUFFIX = '.adobeaemcloud.com';

function buildDeliveryHost(deliveryBucket) {
  return `https://${deliveryBucket}${DELIVERY_HOST_SUFFIX}`;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toSeoName(assetPath, assetName) {
  if (assetName && typeof assetName === 'string') {
    return assetName;
  }
  if (!assetPath || typeof assetPath !== 'string') {
    return 'asset';
  }
  const segment = assetPath.split('/').pop() || 'asset';
  return segment.replace(/[^a-zA-Z0-9._-]/g, '-');
}

function rewriteToDeliveryDomain(dmUrl, deliveryBucket, deliveryDomain) {
  if (!dmUrl || !deliveryDomain) {
    return dmUrl;
  }
  const normalizedDomain = deliveryDomain.replace(/\/$/, '');
  if (deliveryBucket) {
    const bucketPattern = new RegExp(`^https://${escapeRegex(deliveryBucket)}${escapeRegex(DELIVERY_HOST_SUFFIX)}`);
    if (bucketPattern.test(dmUrl)) {
      return dmUrl.replace(bucketPattern, normalizedDomain);
    }
  }
  return dmUrl.replace(/^https:\/\/delivery-[^.]+\.adobeaemcloud\.com/i, normalizedDomain);
}

function inferFormat(seoName, metadata = {}) {
  if (metadata.format) {
    return String(metadata.format).toLowerCase();
  }
  const match = seoName?.match(/\.([a-z0-9]+)$/i);
  return match ? match[1].toLowerCase() : 'jpg';
}

function withDeliveryUrl(item, deliveryBucket, deliveryDomain) {
  return {
    ...item,
    deliveryUrl: rewriteToDeliveryDomain(item.dmUrl, deliveryBucket, deliveryDomain)
  };
}

function buildBaseRendition({ assetId, seoName, deliveryBucket, deliveryDomain, metadata }) {
  const host = buildDeliveryHost(deliveryBucket);
  const encodedAssetId = encodeURIComponent(assetId);
  const safeSeo = encodeURIComponent(seoName || 'asset');
  const format = inferFormat(seoName, metadata);
  const isPdf = format === 'pdf';
  const dmUrl = isPdf
    ? `${host}/adobe/assets/${encodedAssetId}/original/as/${safeSeo}`
    : `${host}/adobe/assets/${encodedAssetId}`;

  return withDeliveryUrl({
    id: 'base',
    name: 'Base Rendition',
    description: isPdf ? 'PDF' : 'Default optimized delivery',
    format,
    dmUrl
  }, deliveryBucket, deliveryDomain);
}

function buildPresetRendition({ assetId, seoName, presetName, deliveryBucket, deliveryDomain, metadata }) {
  const host = buildDeliveryHost(deliveryBucket);
  const encodedAssetId = encodeURIComponent(assetId);
  const safeSeo = encodeURIComponent(seoName || 'asset');
  const format = inferFormat(seoName, metadata);
  const dmUrl = `${host}/adobe/assets/${encodedAssetId}/as/${safeSeo}.${format}?preset=${encodeURIComponent(presetName)}`;

  return withDeliveryUrl({
    id: `preset-${presetName}`,
    name: presetName,
    description: 'Image preset',
    presetName,
    format,
    dmUrl
  }, deliveryBucket, deliveryDomain);
}

function buildNamedRendition({ assetId, seoName, renditionName, deliveryBucket, deliveryDomain, metadata }) {
  const host = buildDeliveryHost(deliveryBucket);
  const encodedAssetId = encodeURIComponent(assetId);
  const safeSeo = encodeURIComponent(seoName || 'asset');
  const dmUrl = `${host}/adobe/assets/${encodedAssetId}/renditions/${encodeURIComponent(renditionName)}/as/${safeSeo}`;

  return withDeliveryUrl({
    id: `rendition-${renditionName}`,
    name: renditionName,
    description: 'Named rendition',
    format: metadata?.format,
    width: metadata?.width,
    height: metadata?.height,
    dmUrl
  }, deliveryBucket, deliveryDomain);
}

function extractHref(item) {
  return item.href || item.url || item.link?.href || item._links?.self?.href || null;
}

function mapDeliveryRenditions({ rawItems, assetId, seoName, deliveryBucket, deliveryDomain }) {
  const seen = new Set();
  const renditions = [];

  for (const item of rawItems) {
    const name = item.name || item.id || item.renditionName || item.presetName;
    if (!name || seen.has(name)) {
      continue;
    }
    seen.add(name);

    const href = extractHref(item);
    const metadata = {
      format: item.format || item.outputFormat,
      width: item.width,
      height: item.height,
      colorSpace: item.colorSpace || item.colorspace
    };

    let mapped;
    if (href) {
      mapped = withDeliveryUrl({
        id: `href-${name}`,
        name,
        description: item.description || 'Delivery rendition',
        format: metadata.format,
        width: metadata.width,
        height: metadata.height,
        dmUrl: href
      }, deliveryBucket, deliveryDomain);
    } else if (item.presetName || item.type === 'preset' || String(name).startsWith('DM')) {
      mapped = buildPresetRendition({
        assetId,
        seoName,
        presetName: item.presetName || name,
        deliveryBucket,
        deliveryDomain,
        metadata
      });
    } else {
      mapped = buildNamedRendition({
        assetId,
        seoName,
        renditionName: name,
        deliveryBucket,
        deliveryDomain,
        metadata
      });
    }

    renditions.push(mapped);
  }

  return renditions;
}

module.exports = {
  buildDeliveryHost,
  toSeoName,
  rewriteToDeliveryDomain,
  buildBaseRendition,
  buildPresetRendition,
  buildNamedRendition,
  mapDeliveryRenditions
};
