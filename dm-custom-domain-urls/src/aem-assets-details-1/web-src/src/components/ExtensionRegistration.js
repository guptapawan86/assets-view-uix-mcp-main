import React from 'react';
import {
  extensionId,
  DELIVERY_BUCKET,
  DELIVERY_DOMAIN,
  DEFAULT_IMAGE_PRESETS
} from './Constants';
import { buildBaseRendition, buildPresetRendition, toSeoName } from '../utils/deliveryUrlUtils';
import { copyToClipboard } from '../utils/copyToClipboard';
import { registerOnce } from '../utils/guestConnection';

let guestConnection;

const PANEL_CONTENT_URL = 'index.html#/panel';
const COPY_URL_MODAL = 'index.html#/copy-url';

function getPrimaryDeliveryUrl(resource) {
  return buildBaseRendition({
    assetId: resource.id,
    seoName: toSeoName(resource.path),
    deliveryBucket: DELIVERY_BUCKET,
    deliveryDomain: DELIVERY_DOMAIN
  }).deliveryUrl;
}

function getDeliveryUrlForPreset(resource, presetName) {
  return buildPresetRendition({
    assetId: resource.id,
    seoName: toSeoName(resource.path),
    presetName,
    deliveryBucket: DELIVERY_BUCKET,
    deliveryDomain: DELIVERY_DOMAIN
  }).deliveryUrl;
}

async function copyDeliveryUrl(resource, presetName) {
  const url = presetName
    ? getDeliveryUrlForPreset(resource, presetName)
    : getPrimaryDeliveryUrl(resource);

  try {
    await copyToClipboard(url);
    guestConnection?.host?.toast?.display({
      variant: 'positive',
      message: 'URL copied to clipboard'
    });
    return;
  } catch (err) {
    console.warn('Clipboard copy failed, opening modal', err);
  }

  guestConnection?.host?.modal?.openDialog({
    title: 'Delivery URL',
    contentUrl: COPY_URL_MODAL,
    payload: { url }
  });
}

function ExtensionRegistration() {
  const init = async () => {
    guestConnection = await registerOnce(extensionId, {
      detailSidePanel: {
        getHiddenBuiltInPanels() {
          return ['dynamicmedia'];
        },

        getPanels() {
          return [
            {
              id: 'dm-delivery-panel',
              tooltip: 'Dynamic Media',
              title: 'Dynamic Media',
              icon: 'Image',
              contentUrl: PANEL_CONTENT_URL,
              reloadOnThemeChange: true
            }
          ];
        }
      },

      headerMenu: {
        async getButtons({ context, resource }) {
          if (context !== 'details' || !resource?.id) {
            return [];
          }

          return [
            {
              id: 'copy-delivery-url',
              label: 'Copy URL',
              icon: 'Link',
              variant: 'secondary',
              onClick: async ({ resource: currentResource }) => {
                try {
                  await copyDeliveryUrl(currentResource);
                } catch (err) {
                  guestConnection?.host?.toast?.display({
                    variant: 'negative',
                    message: `Could not prepare delivery URL: ${err.message}`
                  });
                }
              }
            },
            {
              id: 'copy-delivery-thumbnail',
              label: 'Copy Thumbnail',
              icon: 'Image',
              variant: 'secondary',
              onClick: async ({ resource: currentResource }) => {
                try {
                  await copyDeliveryUrl(currentResource, DEFAULT_IMAGE_PRESETS[0]);
                } catch (err) {
                  guestConnection?.host?.toast?.display({
                    variant: 'negative',
                    message: `Could not prepare delivery URL: ${err.message}`
                  });
                }
              }
            }
          ];
        }
      }
    });
  };

  init().catch((err) => {
    console.error('Extension registration failed', err.message);
  });

  return null;
}

export default ExtensionRegistration;
