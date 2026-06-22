import React, { useState, useEffect } from 'react';
import {
  Provider,
  defaultTheme,
  Text,
  Heading,
  Button,
  View,
  Content,
  ProgressCircle,
  Divider,
  RadioGroup,
  Radio,
  ButtonGroup,
  Well
} from '@adobe/react-spectrum';

import {
  extensionId,
  DELIVERY_BUCKET,
  DELIVERY_DOMAIN,
  DEFAULT_IMAGE_PRESETS
} from './Constants';
import { loadRenditionsForAsset, buildFallbackRenditions } from '../utils/deliveryUrlUtils';
import { copyToClipboard } from '../utils/copyToClipboard';
import { attachWithRetry } from '../utils/guestConnection';
import actions from '../config.json';

export default function SidePanel() {
  const [guestConnection, setGuestConnection] = useState(null);
  const [colorScheme, setColorScheme] = useState('light');
  const [loading, setLoading] = useState(true);
  const [renditions, setRenditions] = useState([]);
  const [selectedId, setSelectedId] = useState('base');
  const [openApiUrl, setOpenApiUrl] = useState('');
  const [error, setError] = useState(null);
  const [usedFallback, setUsedFallback] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const connection = await attachWithRetry(extensionId);
        setGuestConnection(connection);

        const { colorScheme: theme } = await connection.host.theme.getThemeInfo();
        setColorScheme(theme);

        const resourceInfo = await connection.host.details.getCurrentResourceInfo();

        let accessToken;
        let imsOrg;
        try {
          ({ accessToken, imsOrg } = await connection.host.auth.getIMSInfo());
        } catch (authError) {
          accessToken = undefined;
          imsOrg = undefined;
        }

        let data;
        try {
          data = await loadRenditionsForAsset({
            assetId: resourceInfo.id,
            assetPath: resourceInfo.path,
            deliveryBucket: DELIVERY_BUCKET,
            deliveryDomain: DELIVERY_DOMAIN,
            accessToken,
            presetNames: DEFAULT_IMAGE_PRESETS
          });

          if (!data.renditions || data.renditions.length <= 1) {
            throw new Error('Using fallback preset list');
          }
        } catch (clientError) {
          const actionUrl = actions['aem-assets-details-1/fetch-renditions'];
          if (actionUrl && accessToken && imsOrg) {
            const response = await fetch(actionUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${accessToken}`,
                'x-gw-ims-org-id': imsOrg
              },
              body: JSON.stringify({
                assetId: resourceInfo.id,
                assetPath: resourceInfo.path
              })
            });
            const payload = await response.json();
            const body = payload.body ?? payload;
            if (response.ok && !body.error && body.renditions?.length) {
              data = body;
            } else {
              throw clientError;
            }
          } else {
            throw clientError;
          }
        }

        if (!data?.renditions?.length) {
          data = buildFallbackRenditions({
            assetId: resourceInfo.id,
            assetPath: resourceInfo.path,
            deliveryBucket: DELIVERY_BUCKET,
            deliveryDomain: DELIVERY_DOMAIN,
            presetNames: DEFAULT_IMAGE_PRESETS
          });
          setUsedFallback(true);
        }

        setRenditions(data.renditions);
        setOpenApiUrl(data.openApiUrl || '');
        setSelectedId(data.renditions[0]?.id || 'base');
      } catch (err) {
        console.error('Dynamic Media panel error', err);
        setError(err.message || 'Failed to connect to AEM Assets host');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const selected = renditions.find((item) => item.id === selectedId) || renditions[0];

  async function copyUrl(url, label) {
    try {
      await copyToClipboard(url);
      guestConnection?.host?.toast?.display({
        variant: 'positive',
        message: `Copied ${label}`
      });
    } catch (copyError) {
      guestConnection?.host?.modal?.openDialog({
        title: 'Delivery URL',
        contentUrl: 'index.html#/copy-url',
        payload: { url }
      });
    }
  }

  if (loading) {
    return (
      <Provider theme={defaultTheme} colorScheme={colorScheme}>
        <View padding="size-400" height="100%">
          <View UNSAFE_style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
            <ProgressCircle aria-label="Loading renditions" isIndeterminate />
          </View>
        </View>
      </Provider>
    );
  }

  if (error) {
    return (
      <Provider theme={defaultTheme} colorScheme={colorScheme}>
        <View padding="size-300">
          <Heading level={3}>Dynamic Media</Heading>
          <Well marginTop="size-200">
            <Text>Could not connect this panel to AEM Assets.</Text>
            <Text marginTop="size-100">{error}</Text>
            <Text marginTop="size-100">
              Use the header menu Copy URL action, or reload with ext=https://localhost:9080 before the # in the URL.
            </Text>
          </Well>
        </View>
      </Provider>
    );
  }

  return (
    <Provider theme={defaultTheme} colorScheme={colorScheme}>
      <View padding="size-300">
        <Content>
          <Heading level={3}>Dynamic Media</Heading>
          <Text>Delivery domain: {DELIVERY_DOMAIN}</Text>

          {usedFallback && (
            <Well marginY="size-100">
              <Text>Showing default preset list.</Text>
            </Well>
          )}

          {openApiUrl && (
            <Button
              variant="accent"
              marginY="size-200"
              onPress={() => window.open(openApiUrl, '_blank', 'noopener,noreferrer')}
            >
              OpenAPI
            </Button>
          )}

          <Divider marginY="size-200" />
          <Text><strong>Rendition</strong></Text>

          <RadioGroup
            marginTop="size-100"
            value={selectedId}
            onChange={setSelectedId}
            aria-label="Rendition"
          >
            {renditions.map((item) => (
              <Radio key={item.id} value={item.id}>
                <Text>{item.name}</Text>
                {item.description ? <Text slot="description">{item.description}</Text> : null}
              </Radio>
            ))}
          </RadioGroup>

          {selected && (
            <View
              marginTop="size-200"
              padding="size-100"
              backgroundColor="gray-100"
              borderRadius="regular"
              UNSAFE_style={{ fontFamily: 'monospace', fontSize: '11px', wordBreak: 'break-all' }}
            >
              <Text>{selected.deliveryUrl}</Text>
            </View>
          )}

          <ButtonGroup marginTop="size-300">
            <Button
              variant="primary"
              onPress={() => selected && copyUrl(selected.deliveryUrl, selected.name)}
              isDisabled={!selected}
            >
              Copy URL
            </Button>
            <Button
              variant="secondary"
              onPress={() => selected && window.open(selected.deliveryUrl, '_blank')}
              isDisabled={!selected}
            >
              Download Rendition
            </Button>
          </ButtonGroup>
        </Content>
      </View>
    </Provider>
  );
}
