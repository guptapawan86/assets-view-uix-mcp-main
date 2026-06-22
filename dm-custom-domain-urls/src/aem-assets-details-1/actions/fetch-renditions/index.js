const { errorResponse, getBearerToken, checkMissingRequestInputs } = require('../utils');
const {
  buildDeliveryHost,
  toSeoName,
  mapDeliveryRenditions,
  buildBaseRendition
} = require('../deliveryUrlUtils');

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

async function fetchJson(url, token) {
  const headers = { Accept: 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(`Delivery API ${response.status} for ${url}`);
  }
  return response.json();
}

async function main(params) {
  try {
    const missing = checkMissingRequestInputs(params, ['assetId']);
    if (missing) {
      return errorResponse(400, missing);
    }

    const deliveryBucket = params.DELIVERY_BUCKET || process.env.DELIVERY_BUCKET;
    const deliveryDomain = params.DELIVERY_DOMAIN || process.env.DELIVERY_DOMAIN;
    const { assetId, assetPath } = params;

    if (!deliveryBucket || !deliveryDomain) {
      return errorResponse(500, 'DELIVERY_BUCKET and DELIVERY_DOMAIN must be configured');
    }

    const host = buildDeliveryHost(deliveryBucket);
    const encodedAssetId = encodeURIComponent(assetId);
    const seoName = toSeoName(assetPath);

    let token;
    try {
      token = getBearerToken(params);
    } catch (tokenError) {
      token = null;
    }

    let metadata = {};
    try {
      metadata = await fetchJson(`${host}/adobe/assets/${encodedAssetId}/metadata`, token);
      metadata = metadata.value || metadata;
    } catch (metadataError) {
      console.warn('metadata fetch failed:', metadataError.message);
    }

    const renditions = [buildBaseRendition({
      assetId,
      seoName,
      deliveryBucket,
      deliveryDomain,
      metadata
    })];

    try {
      const payload = await fetchJson(`${host}/adobe/assets/${encodedAssetId}/renditions`, token);
      renditions.push(...mapDeliveryRenditions({
        rawItems: normalizeRenditionList(payload),
        assetId,
        seoName,
        deliveryBucket,
        deliveryDomain
      }));
    } catch (renditionsError) {
      console.warn('renditions fetch failed:', renditionsError.message);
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
      statusCode: 200,
      body: {
        seoName,
        deliveryDomain,
        deliveryBucket,
        openApiUrl: `${deliveryDomain.replace(/\/$/, '')}/adobe/assets/${encodedAssetId}`,
        renditions: unique
      }
    };
  } catch (error) {
    console.error('fetch-renditions error:', error);
    return errorResponse(500, `Failed to fetch renditions: ${error.message}`);
  }
}

exports.main = main;
