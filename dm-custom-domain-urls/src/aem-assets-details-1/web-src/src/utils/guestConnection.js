import { attach, register } from '@adobe/uix-guest';

const ATTACH_RETRIES = 3;
const ATTACH_RETRY_DELAY_MS = 2000;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function attachWithRetry(extensionId) {
  let lastError;

  for (let attempt = 1; attempt <= ATTACH_RETRIES; attempt += 1) {
    try {
      return await attach({ id: extensionId });
    } catch (error) {
      lastError = error;
      if (attempt < ATTACH_RETRIES) {
        await delay(ATTACH_RETRY_DELAY_MS);
      }
    }
  }

  throw lastError;
}

let registerPromise;

export async function registerOnce(extensionId, methods) {
  if (!registerPromise) {
    registerPromise = register({ id: extensionId, methods }).catch((error) => {
      registerPromise = null;
      throw error;
    });
  }

  return registerPromise;
}
