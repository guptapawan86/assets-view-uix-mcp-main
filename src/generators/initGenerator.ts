/**
 * Init Generator - Creates boilerplate AEM extension project structure
 * This generates only the scaffolding without feature-specific customizations
 */

export interface InitOptions {
  extensionType: 'browse' | 'details';
  extensionName: string;
  outputDirectory?: string;
  /** When set, use this path as project root instead of outputDirectory/extensionName (e.g. when target dir is empty) */
  projectPathOverride?: string;
}

export interface InitResult {
  success: boolean;
  projectPath: string;
  files: Record<string, string>;
  structure: {
    type: 'browse' | 'details';
    extensionDir: string;
    webSrcDir: string;
    actionsDir: string;
  };
  nextStep: string;
  error?: string;
}

export function initExtension(options: InitOptions): InitResult {
  const { extensionType, extensionName, outputDirectory = '.', projectPathOverride } = options;
  
  const projectPath = projectPathOverride ?? `${outputDirectory}/${extensionName}`.replace(/\/+/g, '/').replace(/^\.\//, '');
  const extensionDir = `src/aem-assets-${extensionType}-1`;
  const webSrcDir = `${extensionDir}/web-src`;
  const actionsDir = `${extensionDir}/actions`;
  
  const files: Record<string, string> = {};
  
  // Root level configuration files
  files['package.json'] = generatePackageJson(extensionName);
  files['app.config.yaml'] = generateAppConfig(extensionType);
  files[`${extensionDir}/ext.config.yaml`] = generateExtConfig(extensionType);
  files['extension-manifest.json'] = generateExtensionManifest(extensionName, extensionType);
  files['.eslintrc.js'] = generateEslintConfig();
  files['jest.setup.js'] = generateJestSetup();
  files['AGENTS.md'] = generateAgentsMd();
  
  // Web source boilerplate
  files[`${webSrcDir}/index.html`] = generateIndexHtml(extensionName);
  files[`${webSrcDir}/src/index.js`] = generateIndexJs();
  files[`${webSrcDir}/src/index.css`] = generateIndexCss();
  files[`${webSrcDir}/src/config.json`] = generateConfigJson(extensionType);
  files[`${webSrcDir}/src/components/App.js`] = generateAppComponent(extensionType);
  files[`${webSrcDir}/src/components/ExtensionRegistration.js`] = generateExtensionRegistration(extensionType, extensionName);
  files[`${webSrcDir}/src/components/Constants.js`] = generateConstants(extensionType);
  
  // Generate components - ActionModal is common to both (modals from side panel, action bar, header menu)
  files[`${webSrcDir}/src/components/ActionModal.js`] = generateActionModal(extensionName);
  if (extensionType === 'details') {
    files[`${webSrcDir}/src/components/SidePanel.js`] = generateSidePanel(extensionName);
  }
  
  // Actions boilerplate
  files[`${actionsDir}/utils.js`] = generateUtilsFile();
  files[`${actionsDir}/generic/index.js`] = generateGenericAction(extensionName);
  
  // Hooks
  files['hooks/post-deploy.js'] = generatePostDeployHook(extensionName);
  
  return {
    success: true,
    projectPath,
    files,
    structure: {
      type: extensionType,
      extensionDir,
      webSrcDir,
      actionsDir
    },
    nextStep: `Project initialized at ${projectPath}. Apply customization using the AEM assets extension skill (skills/aem-assets-extension/SKILL.md), then call build_extension to build and test.`
  };
}

// ============================================================================
// File Generators - Boilerplate Only
// ============================================================================

function generatePackageJson(extensionName: string): string {
  return JSON.stringify({
    name: extensionName,
    version: '1.0.0',
    description: `AEM Assets View Extension - ${extensionName}`,
    author: '',
    license: 'Apache-2.0',
    scripts: {
      test: 'jest --passWithNoTests --testPathIgnorePatterns web-src',
      dev: 'aio app dev',
      build: 'aio app build',
      deploy: 'aio app deploy',
      undeploy: 'aio app undeploy'
    },
    dependencies: {
      '@adobe/aio-sdk': '^5.0.0',
      '@adobe/uix-guest': '^1.0.0',
      '@adobe/react-spectrum': '^3.0.0',
      'chalk': '^4.0.0',
      'js-yaml': '^4.0.0',
      'react': '^18.0.0',
      'react-dom': '^18.0.0',
      'react-router-dom': '^6.0.0',
      'react-error-boundary': '^4.0.0'
    },
    devDependencies: {
      '@adobe/eslint-config-aio-lib-config': '^3.0.0',
      'eslint': '^8.0.0',
      'jest': '^29.0.0'
    },
    engines: {
      node: '^18 || ^20'
    }
  }, null, 2);
}

function generateAppConfig(extensionType: string): string {
  return `extensions:
  aem/assets/${extensionType}/1:
    $include: src/aem-assets-${extensionType}-1/ext.config.yaml
`;
}

function generateExtConfig(extensionType: string): string {
  return `$schema: https://unpkg.com/@adobe/aio-schemas@latest/schemas/aio.schema.json
actions: actions
web: web-src
runtimeManifest:
  packages:
    aem-assets-${extensionType}-1:
      license: Apache-2.0
      actions:
        generic:
          function: actions/generic/index.js
          web: 'yes'
          runtime: 'nodejs:18'
          inputs:
            LOG_LEVEL: debug
          annotations:
            require-adobe-auth: false
            final: true
operations:
  view:
    - type: web
      impl: index.html
hooks:
  post-deploy: hooks/post-deploy.js
`;
}

function generateExtensionManifest(extensionName: string, extensionType: string): string {
  return JSON.stringify({
    name: extensionName,
    id: `aem-assets-${extensionType}-1`,
    description: `AEM Assets View Extension - ${extensionName}`,
    version: '1.0.0',
    engines: {
      'aio-cli': '>=10.0.0'
    },
    keywords: ['aem', 'assets', 'extension', 'uix'],
    author: '',
    license: 'Apache-2.0',
    extensionPoints: [`aem/assets/${extensionType}/1`]
  }, null, 2);
}

function generateEslintConfig(): string {
  return `module.exports = {
  root: true,
  extends: ['@adobe/eslint-config-aio-lib-config'],
  env: {
    node: true,
    es2020: true,
    browser: true
  },
  parserOptions: {
    ecmaVersion: 2020,
    sourceType: 'module',
    ecmaFeatures: {
      jsx: true
    }
  }
};
`;
}

function generateJestSetup(): string {
  return `// Jest setup file
global.console = {
  ...console,
};
`;
}

function generateAgentsMd(): string {
  return `# AEM Assets View Extension — Agent Guidelines

Instructions for AI agents when working in this AEM Assets View extension project.

## MCP Workflow

- Use the **AEM Assets View Extension Generator** MCP tools for extension development.
- **Follow the \`nextStep\` hint** returned in tool results to continue the workflow.
- Recommended flow: \`init_extension\` → customize via Agent Skill (\`skills/aem-assets-extension/SKILL.md\`) → \`build_extension\` → \`analyze_extension\` (if debugging).

## Building & Running

- **Use the \`build_extension\` MCP tool** to build and run this extension.
- **Do not use \`npm run dev\` or \`npm run build\` directly.** The Adobe I/O CLI is required for correct integration.
- \`aio app dev\` — Local development (actions run in simulator).
- \`aio app run\` — Deploy actions to Adobe I/O Runtime and test with live endpoints.
- \`aio app deploy\` — Full deployment.

## Project Structure

- \`src/aem-assets-*-1/web-src/\` — React front-end (Spectrum UI, UIX Guest).
- \`src/aem-assets-*-1/actions/\` — Adobe I/O Runtime actions.
- \`app.config.yaml\`, \`ext.config.yaml\` — Extension configuration.
`;
}

function generateIndexHtml(extensionName: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${extensionName}</title>
</head>
<body>
<noscript>You need to enable JavaScript to run this app.</noscript>
<div id="root"></div>
<script src="./src/index.js" async type="module"></script>
</body>
</html>`;
}

function generateIndexJs(): string {
  return `import React from 'react';
import ReactDOM from 'react-dom';
import App from './components/App.js';
import './index.css';

ReactDOM.render(
    <App />,
    document.getElementById('root')
);
`;
}

function generateIndexCss(): string {
  return `html, body {
  margin: 0;
}
`;
}

function generateConfigJson(extensionType: string): string {
  return JSON.stringify({
    [`aem-assets-${extensionType}-1/generic`]: `https://localhost:9080/api/v1/web/aem-assets-${extensionType}-1/generic`
  }, null, 2);
}

function generateAppComponent(extensionType: string): string {
  const routes = extensionType === 'details'
    ? `          <Route path="panel" element={<SidePanel />} />
          <Route path="modal" element={<ActionModal />} />`
    : `          <Route path="modal" element={<ActionModal />} />`;

  const imports = extensionType === 'details'
    ? `import SidePanel from './SidePanel';
import ActionModal from './ActionModal';`
    : `import ActionModal from './ActionModal';`;

  return `import React from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import ExtensionRegistration from './ExtensionRegistration';
${imports}

function App() {
  return (
    <Router>
      <ErrorBoundary onError={onError} FallbackComponent={fallbackComponent}>
        <Routes>
          <Route index element={<ExtensionRegistration />} />
          <Route path="index.html" element={<ExtensionRegistration />} />
${routes}
          {/* Additional routes for modals/panels */}
        </Routes>
      </ErrorBoundary>
    </Router>
  );

  function onError(e, componentStack) {
    console.error('Extension error:', e, componentStack);
  }

  function fallbackComponent({ componentStack, error }) {
    return (
      <React.Fragment>
        <h1 style={{ textAlign: 'center', marginTop: '20px' }}>
          Extension rendering error
        </h1>
        <pre>{componentStack + '\\n' + error.message}</pre>
      </React.Fragment>
    );
  }
}

export default App;
`;
}

function generateExtensionRegistration(extensionType: string, extensionName: string): string {
  // Convert kebab-case to Title Case for display
  const displayName = extensionName
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  if (extensionType === 'browse') {
    return generateBrowseExtensionRegistration(extensionName, displayName);
  } else {
    return generateDetailsExtensionRegistration(extensionName, displayName);
  }
}

function generateBrowseExtensionRegistration(extensionName: string, displayName: string): string {
  return `import React from 'react';
import { Text } from '@adobe/react-spectrum';
import { register } from '@adobe/uix-guest';
import { extensionId } from './Constants';

/**
 * Extension Registration - Browse View
 * 
 * This file registers the extension with AEM Assets View Browse pages.
 * Extension Point: aem/assets/browse/1
 * 
 * Available Namespaces:
 * - actionBar: Add custom actions to the action bar (appears when assets are selected)
 * - quickActions: Customize the "More actions" menu for individual assets
 * - headerMenu: Add custom buttons to the top-right header menu
 * 
 * Reference: https://developer.adobe.com/uix/docs/services/aem-assets-view/api/browse-view/
 */
function ExtensionRegistration() {
  const init = async () => {
    const guestConnection = await register({
      id: extensionId,
      methods: {
        // ===================================================================
        // ACTION BAR NAMESPACE
        // ===================================================================
        // The action bar appears when one or more assets are selected
        actionBar: {
          /**
           * Returns custom actions to add to the action bar
           * @param {Object} context - Browsing context (assets, collections, search, etc.)
           * @param {Object} resourceSelection - Selected assets and their properties
           * @returns {Array} Array of custom action descriptors
           */
          async getActions({ context, resourceSelection }) {
            return [
              {
                id: '${extensionName}-action',
                label: '${displayName}',
                icon: 'OpenIn',
                onClick: () => {
                  // Open modal dialog with selected resources
                  guestConnection.host.modal.openDialog({
                    title: '${displayName}',
                    contentUrl: '#modal',
                    type: 'modal',
                    size: 'L',
                    payload: resourceSelection.resources
                  });
                }
              }
            ];
          },

          /**
           * Returns array of built-in action IDs to hide based on context/selection
           * @param {Object} context - Browsing context
           * @param {Object} resourceSelection - Selected assets
           * @returns {Array} Array of action IDs to hide
           * 
           * Available action IDs to hide:
           * - "edit", "openInExpress", "reprocess", "copy", "move", "rename"
           * - "bulkRename", "managePermissions", "delete", "publish", "download", "share"
           */
          async getHiddenBuiltInActions({ context, resourceSelection }) {
            // Example: return ['delete', 'rename'];
            return [];
          },

          /**
           * Override built-in action behavior
           * @param {string} actionId - The action being invoked
           * @param {Object} context - Browsing context
           * @param {Object} resourceSelection - Selected assets
           * @returns {boolean} true to prevent default handler, false to allow it
           */
          async overrideBuiltInAction({ actionId, context, resourceSelection }) {
            // Example: Show custom confirmation dialog before delete
            // if (actionId === 'delete') {
            //   const confirmed = await showCustomConfirmation();
            //   return !confirmed; // Return true to block, false to proceed
            // }
            return false;
          }
        },

        // ===================================================================
        // QUICK ACTIONS NAMESPACE
        // ===================================================================
        // Quick actions appear in the "More actions" menu next to each asset
        quickActions: {
          /**
           * Returns array of built-in quick action IDs to hide
           * @param {Object} context - Browsing context
           * @param {Object} resource - The asset
           * @returns {Array} Array of action IDs to hide
           */
          async getHiddenBuiltInActions({ context, resource }) {
            // Example: return ['delete'];
            return [];
          },

          /**
           * Override built-in quick action behavior
           * @param {string} actionId - The action being invoked
           * @param {Object} context - Browsing context
           * @param {Object} resource - The asset
           * @returns {boolean} true to prevent default handler, false to allow it
           */
          async overrideBuiltInAction({ actionId, context, resource }) {
            return false;
          }
        },

        // ===================================================================
        // HEADER MENU NAMESPACE
        // ===================================================================
        // Header menu buttons appear at the top-right of browse screens
        headerMenu: {
          /**
           * Returns array of custom button descriptors for the header menu.
           * @param {string} context - Browsing context (assets, collections, search, trash, recent)
           * @param {Object} resource - Current location. Undefined for trash/search/recent.
           *   For "assets" context: { id: string, path: string }
           * @returns {Array} Array of button descriptors: { id, icon, label, variant?, onClick }
           */
          getButtons({ context, resource }) {
            return [
              {
                id: '${extensionName}-header-action',
                icon: 'Form',
                label: '${displayName}',
                variant: 'primary',
                onClick: async () => {
                  // Implement header menu action, e.g. open modal
                  guestConnection.host.modal.openDialog({
                    title: '${displayName}',
                    contentUrl: '#modal',
                    type: 'modal',
                    size: 'M'
                  });
                }
              }
            ];
          },

          /**
           * Returns array of built-in header button IDs to hide.
           * Called when browse location changes.
           * @param {string} context - Browsing context
           * @param {Object} resource - Current location (id, path)
           * @returns {Array} Array of button IDs to hide, or empty array
           */
          getHiddenButtonIds({ context, resource }) {
            // Example: return ['createFolder', 'upload'];
            return [];
          },

          /**
           * Override built-in header button behavior. Return true to handle and skip built-in; false to use built-in.
           * @param {string} buttonId - ID of the clicked button
           * @param {string} context - Browsing context
           * @param {Object} resource - Current location
           * @returns {boolean} true = skip built-in handler, false = use built-in handler
           */
          overrideButton({ buttonId, context, resource }) {
            // Example: custom behavior for specific button
            // if (buttonId === 'upload') {
            //   guestConnection.host.modal.openDialog({ ... });
            //   return true;
            // }
            return false;
          }
        }
      }
    });

    return guestConnection;
  };

  init().catch(console.error);

  return <Text>IFrame for integration with Host (AEM)...</Text>;
}

export default ExtensionRegistration;
`;
}

function generateDetailsExtensionRegistration(extensionName: string, displayName: string): string {
  return `import React from 'react';
import { Text } from '@adobe/react-spectrum';
import { register } from '@adobe/uix-guest';
import { extensionId } from './Constants';

/**
 * Extension Registration - Details View
 * 
 * This file registers the extension with AEM Assets View Details page.
 * Extension Point: aem/assets/details/1
 * 
 * Available Namespaces:
 * - detailSidePanel: Add custom side panels to the details view rail
 * - headerMenu: Add custom buttons to the header menu (coming soon)
 * 
 * Reference: https://developer.adobe.com/uix/docs/services/aem-assets-view/api/details-view/
 */
function ExtensionRegistration() {
  const init = async () => {
    const guestConnection = await register({
      id: extensionId,
      methods: {
        // ===================================================================
        // DETAIL SIDE PANEL NAMESPACE
        // ===================================================================
        // Side panels appear in the right rail of the details view
        detailSidePanel: {
          /**
           * Returns array of custom side panels to add to the details view
           * @returns {Array} Array of panel configuration objects
           * 
           * Panel properties:
           * - id: Unique panel identifier
           * - tooltip: Icon tooltip text
           * - title: Panel title (shown in header)
           * - icon: React-Spectrum workflow icon name
           * - contentUrl: Relative URL to panel content (e.g., '/#panel-route')
           * - reloadOnThemeChange: Whether to reload panel when theme changes
           * 
           * The host application manages:
           * - Panel toggling and deep linking
           * - Panel header rendering
           * - Auto-hiding when asset changes
           */
          getPanels() {
            return [
              {
                id: '${extensionName}-panel',
                tooltip: '${displayName}',
                title: '${displayName}',
                icon: 'OpenIn',
                contentUrl: '/#panel',
                reloadOnThemeChange: true
              }
            ];
          }
        },

        // ===================================================================
        // HEADER MENU NAMESPACE
        // ===================================================================
        // Header menu buttons for details view (coming soon)
        headerMenu: {
          /**
           * Returns array of custom buttons to add to the header menu
           * @param {Object} resource - Current asset being viewed
           * @returns {Array} Array of button configuration objects
           * 
           * AI ASSISTANT: This namespace is coming soon for details view.
           * Implementation will be the same as browse view headerMenu.
           * 
           * Button properties:
           * - id: Unique button identifier
           * - label: Button text
           * - icon: React-Spectrum workflow icon name
           * - variant: 'primary', 'secondary', 'accent', 'cta' (default: 'primary')
           * - onClick: Click handler function
           */
          async getButtons({ resource }) {
            // AI ASSISTANT: Implement custom header menu buttons here when available
            // Example use cases:
            // - Asset-specific actions that don't fit in side panels
            // - Quick access to related tools or views
            // - Export or integration buttons
            return [];
          }
        }
      }
    });

    return guestConnection;
  };

  init().catch(console.error);

  return <Text>IFrame for integration with Host (AEM)...</Text>;
}

export default ExtensionRegistration;
`;
}

function generateConstants(extensionType: string): string {
  return `export const extensionId = 'aem-assets-${extensionType}-1';
`;
}

function generateUtilsFile(): string {
  return `/**
 * Utility functions for Adobe I/O Actions
 */

function errorResponse(statusCode, message) {
  return {
    statusCode,
    body: { error: message }
  };
}

function getBearerToken(params) {
  const authHeader = params.__ow_headers?.authorization || params.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }
  throw new Error('Missing or invalid authorization header');
}

function checkMissingRequestInputs(params, requiredParams) {
  const missing = requiredParams.filter(param => !params[param]);
  if (missing.length > 0) {
    return \`Missing required parameters: \${missing.join(', ')}\`;
  }
  return null;
}

function stringParameters(params) {
  const stringParams = {};
  for (const [key, value] of Object.entries(params)) {
    stringParams[key] = String(value);
  }
  return stringParams;
}

module.exports = {
  errorResponse,
  getBearerToken,
  checkMissingRequestInputs,
  stringParameters
};
`;
}

function generateGenericAction(extensionName: string): string {
  return `const { errorResponse, getBearerToken, checkMissingRequestInputs } = require('../utils');

/**
 * Generic Action - Boilerplate
 * 
 * This action serves as a template for AEM API calls.
 * Customize using the AEM extension Agent Skill (skills/aem-assets-extension/SKILL.md).
 * 
 * Assets Author API Reference:
 * https://developer.adobe.com/experience-manager/assets-author-api-docs/
 */
async function main(params) {
  console.log('${extensionName} action called with params:', JSON.stringify(params, null, 2));

  try {
    // Uncomment and customize for authenticated requests:
    // const token = getBearerToken(params);
    // const { host, assetPath } = params;
    // 
    // const response = await fetch(\`\${host}/adobe/assets/...\`, {
    //   method: 'GET',
    //   headers: {
    //     'Authorization': \`Bearer \${token}\`,
    //     'Content-Type': 'application/json',
    //     'X-Api-Key': 'aem-assets-frontend-1'
    //   }
    // });

    return {
      statusCode: 200,
      body: {
        message: 'Action executed successfully',
        extension: '${extensionName}',
        timestamp: new Date().toISOString()
      }
    };

  } catch (error) {
    console.error('Action error:', error);
    return errorResponse(500, \`Action failed: \${error.message}\`);
  }
}

exports.main = main;
`;
}

function generatePostDeployHook(_extensionName: string): string {
  return `/*
Copyright 2024 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0
Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

const chalk = require('chalk');
const fs = require('fs');
const yaml = require('js-yaml');

module.exports = (config) => {
  try {
    // read the app.config.yaml file to get the extension points
    const yamlFile = fs.readFileSync(\`\${config.root}/app.config.yaml\`, 'utf8');
    const yamlData = yaml.load(yamlFile);
    const { extensions } = yamlData;

    // For now we are ok just to read the first extension point to build the preview link
    const extension = Object.keys(extensions)[0];
    const previewData = {
      extensionPoint: extension,
      url: config.project.workspace.app_url,
    };

    // build the preview URL
    const base64EncodedData = Buffer.from(JSON.stringify(previewData)).toString('base64');
    console.log(chalk.magenta(chalk.bold('For a developer preview of your UI extension in the AEM Assets View environment, follow the URL:')));

    // check if the environment is stage, if so, we need to add the -stage suffix to the URL
    const env = process.env.AIO_CLI_ENV === 'stage' ? '-stage' : '';
    console.log(chalk.magenta(chalk.bold(\`  -> https://experience\${env}.adobe.com/aem/extension-manager/preview/\${base64EncodedData}\`)));
  } catch (error) {
    // if something went wrong, we do nothing, and just don't display the URL
  }
};
`;
}

function generateActionModal(extensionName: string): string {
  // Convert kebab-case to Title Case for display
  const displayName = extensionName
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return `import React, { useState, useEffect } from 'react';
import { attach } from '@adobe/uix-guest';
import {
  Provider,
  defaultTheme,
  Text,
  Heading,
  ButtonGroup,
  Button,
  View,
  ListView,
  Item,
  ProgressCircle,
  Divider
} from '@adobe/react-spectrum';

import { extensionId } from './Constants';
import actions from '../config.json';

/**
 * Action Modal Component - Browse View
 * 
 * This modal is opened when the user clicks the "${displayName}" button in the action bar.
 * It displays selected resources and calls the generic Adobe I/O action.
 * 
 * Modal API Reference: https://developer.adobe.com/uix/docs/services/aem-assets-view/api/commons/#modal-api
 */
export default function ActionModal() {
  const [guestConnection, setGuestConnection] = useState(null);
  const [colorScheme, setColorScheme] = useState('light');
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionResponse, setActionResponse] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        // Attach to the host application
        const connection = await attach({ id: extensionId });
        setGuestConnection(connection);

        // Get theme info
        const { colorScheme } = await connection.host.theme.getThemeInfo();
        setColorScheme(colorScheme);

        // Get the payload (selected resources) from the modal
        const payload = await connection.host.modal.getPayload();
        setResources(payload || []);

        // Call the generic Adobe I/O action
        // When action has require-adobe-auth: true, add: Authorization: \`Bearer \${accessToken}\`, 'x-gw-ims-org-id': imsOrg
        const actionUrl = actions['aem-assets-browse-1/generic'];
        if (actionUrl) {
          try {
            const response = await fetch(actionUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                resources: payload,
                extensionName: '${extensionName}'
              })
            });
            const data = await response.json();
            setActionResponse(data);
          } catch (fetchError) {
            console.error('Action call failed:', fetchError);
            setError('Action call failed: ' + fetchError.message);
          }
        }
      } catch (err) {
        console.error('Modal initialization error:', err);
        setError('Failed to initialize modal: ' + err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function displayToast(variant, message) {
    if (guestConnection) {
      guestConnection.host.toast.display({ variant, message });
    }
  }

  function closeModal() {
    if (guestConnection) {
      guestConnection.host.modal.closeDialog();
    }
  }

  if (loading) {
    return (
      <Provider theme={defaultTheme} colorScheme={colorScheme}>
        <View padding="size-400" height="100%">
          <View UNSAFE_style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
            <ProgressCircle aria-label="Loading..." isIndeterminate />
          </View>
        </View>
      </Provider>
    );
  }

  return (
    <Provider theme={defaultTheme} colorScheme={colorScheme}>
      <View padding="size-400">
        <Heading level={2}>${displayName}</Heading>
        
        <Divider marginY="size-200" />

        {error && (
          <View marginBottom="size-200" backgroundColor="negative" padding="size-100" borderRadius="regular">
            <Text>{error}</Text>
          </View>
        )}

        <View marginBottom="size-200">
          <Text><strong>Selected Assets ({resources.length}):</strong></Text>
          {resources.length > 0 ? (
            <ListView aria-label="Selected assets" marginTop="size-100" maxHeight="size-2400">
              {resources.map((asset, index) => (
                <Item key={asset.id || index}>
                  <Text>{asset.path || asset.id || 'Unknown asset'}</Text>
                </Item>
              ))}
            </ListView>
          ) : (
            <Text marginTop="size-100">No assets selected.</Text>
          )}
        </View>

        <Divider marginY="size-200" />

        {actionResponse && (
          <View marginBottom="size-200">
            <Text><strong>Action Response:</strong></Text>
            <View 
              marginTop="size-100" 
              padding="size-100" 
              backgroundColor="gray-100" 
              borderRadius="regular"
              UNSAFE_style={{ fontFamily: 'monospace', fontSize: '12px', whiteSpace: 'pre-wrap' }}
            >
              <Text>{JSON.stringify(actionResponse, null, 2)}</Text>
            </View>
          </View>
        )}

        <View marginTop="size-300">
          <ButtonGroup>
            <Button 
              variant="accent" 
              onPress={() => displayToast('positive', 'Action completed successfully!')}
            >
              Show Toast
            </Button>
            <Button variant="secondary" onPress={closeModal}>
              Close
            </Button>
          </ButtonGroup>
        </View>
      </View>
    </Provider>
  );
}
`;
}

function generateSidePanel(extensionName: string): string {
  // Convert kebab-case to Title Case for display
  const displayName = extensionName
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return `import React, { useState, useEffect } from 'react';
import { attach } from '@adobe/uix-guest';
import {
  Provider,
  defaultTheme,
  Text,
  Heading,
  Button,
  View,
  Content,
  ProgressCircle,
  Divider
} from '@adobe/react-spectrum';

import { extensionId } from './Constants';
import actions from '../config.json';

/**
 * Side Panel Component - Details View
 * 
 * This panel appears in the side rail when the user clicks the "${displayName}" icon.
 * It displays information about the current asset and can call Adobe I/O actions.
 * 
 * The host application manages:
 * - Panel toggling and deep linking
 * - Panel header rendering
 * - Auto-hiding when asset changes
 * 
 * Details View API Reference: https://developer.adobe.com/uix/docs/services/aem-assets-view/api/details-view/
 */
export default function SidePanel() {
  const [guestConnection, setGuestConnection] = useState(null);
  const [colorScheme, setColorScheme] = useState('light');
  const [assetInfo, setAssetInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionResponse, setActionResponse] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        // Attach to the host application
        const connection = await attach({ id: extensionId });
        setGuestConnection(connection);

        // Get theme info
        const { colorScheme } = await connection.host.theme.getThemeInfo();
        setColorScheme(colorScheme);

        // Get current asset information
        const resourceInfo = await connection.host.details.getCurrentResourceInfo();
        setAssetInfo(resourceInfo);

        // Call the generic Adobe I/O action with asset info
        // When action has require-adobe-auth: true, add: Authorization: \`Bearer \${accessToken}\`, 'x-gw-ims-org-id': imsOrg
        const actionUrl = actions['aem-assets-details-1/generic'];
        if (actionUrl) {
          try {
            const response = await fetch(actionUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                asset: resourceInfo,
                extensionName: '${extensionName}'
              })
            });
            const data = await response.json();
            setActionResponse(data);
          } catch (fetchError) {
            console.error('Action call failed:', fetchError);
            setError('Action call failed: ' + fetchError.message);
          }
        }
      } catch (err) {
        console.error('Panel initialization error:', err);
        setError('Failed to initialize panel: ' + err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function displayToast(variant, message) {
    if (guestConnection) {
      guestConnection.host.toast.display({ variant, message });
    }
  }

  if (loading) {
    return (
      <Provider theme={defaultTheme} colorScheme={colorScheme}>
        <View padding="size-400" height="100%">
          <View UNSAFE_style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
            <ProgressCircle aria-label="Loading..." isIndeterminate />
          </View>
        </View>
      </Provider>
    );
  }

  return (
    <Provider theme={defaultTheme} colorScheme={colorScheme}>
      <View padding="size-400">
        <Content>
          <Heading level={3}>${displayName}</Heading>
          
          <Divider marginY="size-200" />

          {error && (
            <View marginBottom="size-200" backgroundColor="negative" padding="size-100" borderRadius="regular">
              <Text>{error}</Text>
            </View>
          )}

          {assetInfo && (
            <View marginBottom="size-200">
              <Text><strong>Current Asset:</strong></Text>
              <View 
                marginTop="size-100" 
                padding="size-100" 
                backgroundColor="gray-100" 
                borderRadius="regular"
              >
                <Text><strong>Path:</strong> {assetInfo.path}</Text>
                <Text><strong>ID:</strong> {assetInfo.id}</Text>
              </View>
            </View>
          )}

          <Divider marginY="size-200" />

          {actionResponse && (
            <View marginBottom="size-200">
              <Text><strong>Action Response:</strong></Text>
              <View 
                marginTop="size-100" 
                padding="size-100" 
                backgroundColor="gray-100" 
                borderRadius="regular"
                UNSAFE_style={{ fontFamily: 'monospace', fontSize: '12px', whiteSpace: 'pre-wrap' }}
              >
                <Text>{JSON.stringify(actionResponse, null, 2)}</Text>
              </View>
            </View>
          )}

          <View marginTop="size-300">
            <Button 
              variant="accent" 
              onPress={() => displayToast('positive', 'Panel action completed!')}
            >
              Show Toast
            </Button>
          </View>
        </Content>
      </View>
    </Provider>
  );
}
`;
}
