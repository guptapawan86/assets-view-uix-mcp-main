import React, { useState, useEffect, useRef } from 'react';
import { attach } from '@adobe/uix-guest';
import {
  Provider,
  defaultTheme,
  Text,
  Heading,
  Button,
  View,
  ButtonGroup
} from '@adobe/react-spectrum';

import { extensionId } from './Constants';
import { copyToClipboard } from '../utils/copyToClipboard';

export default function CopyUrlModal() {
  const [guestConnection, setGuestConnection] = useState(null);
  const [colorScheme, setColorScheme] = useState('light');
  const [url, setUrl] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    (async () => {
      const connection = await attach({ id: extensionId });
      setGuestConnection(connection);

      const { colorScheme: theme } = await connection.host.theme.getThemeInfo();
      setColorScheme(theme);

      const payload = await connection.host.modal.getPayload();
      setUrl(payload?.url || '');
    })();
  }, []);

  useEffect(() => {
    if (url && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [url]);

  async function handleCopy() {
    try {
      await copyToClipboard(url);
      guestConnection?.host?.toast?.display({
        variant: 'positive',
        message: 'URL copied'
      });
      guestConnection?.host?.modal?.closeDialog();
    } catch (err) {
      guestConnection?.host?.toast?.display({
        variant: 'info',
        message: 'Select the URL and press Cmd+C / Ctrl+C'
      });
    }
  }

  return (
    <Provider theme={defaultTheme} colorScheme={colorScheme}>
      <View padding="size-400" width="size-6000">
        <Heading level={3}>Delivery URL</Heading>
        <Text marginBottom="size-200">Copy this URL for use on your delivery domain.</Text>
        <Text marginBottom="size-100">URL</Text>
        <input
          ref={inputRef}
          readOnly
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          style={{
            width: '100%',
            fontFamily: 'monospace',
            fontSize: '12px',
            padding: '8px',
            boxSizing: 'border-box'
          }}
        />
        <ButtonGroup marginTop="size-300">
          <Button variant="accent" onPress={handleCopy}>Copy URL</Button>
          <Button variant="secondary" onPress={() => guestConnection?.host?.modal?.closeDialog()}>
            Close
          </Button>
        </ButtonGroup>
      </View>
    </Provider>
  );
}
