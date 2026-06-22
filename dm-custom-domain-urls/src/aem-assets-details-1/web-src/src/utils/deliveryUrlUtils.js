const DELIVERY_HOST_SUFFIX = '.adobeaemcloud.com';

export function buildDeliveryHost(deliveryBucket) {
  return `https://${deliveryBucket}${DELIVERY_HOST_SUFFIX}`;
}

export function toSeoName(assetPath, assetName) {
  if (assetName && typeof assetName === 'string') {
    return assetName;
  }
  if (!assetPath || typeof assetPath !== 'string') {
    return 'asset';
  }
  const segment = assetPath.split('/').pop() || 'asset';
  return segment.replace(/[^a-zA-Z0-9._-]/g, '-');
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function rewriteToDeliveryDomain(dmUrl, deliveryBucket, deliveryDomain) {
  if (!dmUrl || typeof dmUrl !== 'string') {
    return dmUrl;
  }
  if (!deliveryDomain || typeof deliveryDomain !== 'string') {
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

function formatDescription(rendition) {
  const parts = [];
  if (rendition.width && rendition.height) {
    parts.push(`${rendition.width} x ${rendition.height} PX`);
  }
  if (rendition.format) {
    parts.push(String(rendition.format).toUpperCase());
  }
  if (rendition.colorSpace) {
    parts.push(String(rendition.colorSpace).toUpperCase());
  }
  if (rendition.sizeLabel) {
    parts.unshift(rendition.sizeLabel);
  }
  return parts.join(', ') || rendition.description || '';
}

function withDeliveryUrl(item, deliveryBucket, deliveryDomain) {
  return {
    ...item,
    deliveryUrl: rewriteToDeliveryDomain(item.dmUrl, deliveryBucket, deliveryDomain)
  };
}

export function buildBaseRendition({ assetId, seoName, deliveryBucket, deliveryDomain, metadata }) {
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
    description: isPdf ? `PDF${metadata?.sizeLabel ? `, ${metadata.sizeLabel}` : ''}` : 'Default optimized delivery',
    format,
    dmUrl
  }, deliveryBucket, deliveryDomain);
}

export function buildPresetRendition({ assetId, seoName, presetName, deliveryBucket, deliveryDomain, metadata }) {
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

export function buildNamedRendition({ assetId, seoName, renditionName, deliveryBucket, deliveryDomain, metadata }) {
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
  return item.href
    || item.url
    || item.link?.href
    || item._links?.self?.href
    || item._links?.content?.href
    || null;
}

function normalizeRenditionList(payload) {
  if (!payload) {
    return [];
  }
  if (Array.isArray(payload)) {
    return payload;
  }
  if (Array.isArray(payload.renditions)) {
    return payload.renditions;
  }
  if (Array.isArray(payload.children)) {
    return payload.children;
  }
  if (Array.isArray(payload.value)) {
    return payload.value;
  }
  if (Array.isArray(payload.value?.renditions)) {
    return payload.value.renditions;
  }
  return [];
}

export function mapDeliveryRenditions({
  rawItems,
  assetId,
  seoName,
  deliveryBucket,
  deliveryDomain
}) {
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
      colorSpace: item.colorSpace || item.colorspace,
      sizeLabel: item.sizeLabel || item.size
    };

    let mapped;
    if (href) {
      mapped = withDeliveryUrl({
        id: `href-${name}`,
        name,
        description: formatDescription({ ...metadata, description: item.description }),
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
      mapped.description = formatDescription({ ...mapped, ...metadata }) || mapped.description;
    } else {
      mapped = buildNamedRendition({
        assetId,
        seoName,
        renditionName: name,
        deliveryBucket,
        deliveryDomain,
        metadata
      });
      mapped.description = formatDescription({ ...mapped, ...metadata }) || mapped.description;
    }

    renditions.push(mapped);
  }

  return renditions;
}

export function buildFallbackRenditions({
  assetId,
  assetPath,
  deliveryBucket,
  deliveryDomain,
  presetNames = []
}) {
  const seoName = toSeoName(assetPath);
  const encodedAssetId = encodeURIComponent(assetId);
  const renditions = [
    buildBaseRendition({ assetId, seoName, deliveryBucket, deliveryDomain })
  ];

  for (const presetName of presetNames) {
    renditions.push(buildPresetRendition({
      assetId,
      seoName,
      presetName,
      deliveryBucket,
      deliveryDomain
    }));
  }

  return {
    seoName,
    openApiUrl: rewriteToDeliveryDomain(
      `${buildDeliveryHost(deliveryBucket)}/adobe/assets/${encodedAssetId}`,
      deliveryBucket,
      deliveryDomain
    ),
    renditions
  };
}

export async function loadRenditionsForAsset({
  assetId,
  assetPath,
  deliveryBucket,
  deliveryDomain,
  accessToken,
  presetNames = []
}) {
  try {
    return await fetchRenditionsForAsset({
      assetId,
      assetPath,
      deliveryBucket,
      deliveryDomain,
      accessToken
    });
  } catch (error) {
    console.warn('Delivery API unavailable, using fallback presets', error.message);
    return buildFallbackRenditions({
      assetId,
      assetPath,
      deliveryBucket,
      deliveryDomain,
      presetNames
    });
  }
}

export async function fetchRenditionsForAsset({
  assetId,
  assetPath,
  deliveryBucket,
  deliveryDomain,
  accessToken
}) {
  const seoName = toSeoName(assetPath);
  const host = buildDeliveryHost(deliveryBucket);
  const encodedAssetId = encodeURIComponent(assetId);
  const headers = { Accept: 'application/json' };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  let metadata = {};
  try {
    const metadataResponse = await fetch(`${host}/adobe/assets/${encodedAssetId}/metadata`, { headers });
    if (metadataResponse.ok) {
      const metadataPayload = await metadataResponse.json();
      metadata = metadataPayload.value || metadataPayload;
    }
  } catch (metadataError) {
    console.warn('Metadata fetch skipped', metadataError);
  }

  const renditions = [buildBaseRendition({ assetId, seoName, deliveryBucket, deliveryDomain, metadata })];

  try {
    const response = await fetch(`${host}/adobe/assets/${encodedAssetId}/renditions`, { headers });
    if (response.ok) {
      const payload = await response.json();
      renditions.push(...mapDeliveryRenditions({
        rawItems: normalizeRenditionList(payload),
        assetId,
        seoName,
        deliveryBucket,
        deliveryDomain
      }));
    }
  } catch (renditionsError) {
    console.warn('Renditions fetch skipped', renditionsError);
  }

  const unique = [];
  const ids = new Set();
  for (const item of renditions) {
    if (!ids.has(item.id)) {
      ids.add(item.id);
      unique.push(item);
    }
  }

  return {
    seoName,
    openApiUrl: rewriteToDeliveryDomain(`${host}/adobe/assets/${encodedAssetId}`, deliveryBucket, deliveryDomain),
    renditions: unique
  };
}
