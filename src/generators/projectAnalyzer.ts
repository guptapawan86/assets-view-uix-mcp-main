/**
 * Project Analyzer - Analyzes existing AEM extension projects
 * Provides debugging context, identifies issues, and suggests fixes
 */

import * as fs from 'fs';
import * as path from 'path';

export interface AnalyzeOptions {
  projectPath: string;
  issue?: string;
}

export interface ProjectStructure {
  type: 'browse' | 'details' | 'unknown';
  extensionDir: string;
  components: string[];
  actions: string[];
  hasModal: boolean;
  configFiles: string[];
}

export interface ApiCall {
  action: string;
  file: string;
  endpoint?: string;
  method?: string;
}

export interface AnalyzeResult {
  success: boolean;
  projectPath: string;
  structure: ProjectStructure;
  apiCalls: ApiCall[];
  fileContents: Record<string, string>;
  potentialIssues: string[];
  suggestedFixes: string[];
  nextStep: string;
  error?: string;
}

export async function analyzeExtension(options: AnalyzeOptions): Promise<AnalyzeResult> {
  const { projectPath, issue } = options;

  try {
    // Check if project exists
    if (!fs.existsSync(projectPath)) {
      return {
        success: false,
        projectPath,
        structure: getEmptyStructure(),
        apiCalls: [],
        fileContents: {},
        potentialIssues: [`Project directory not found: ${projectPath}`],
        suggestedFixes: ['Verify the project path is correct', 'Run init_extension first if project does not exist'],
        nextStep: 'Verify project path or create new project with init_extension',
        error: 'Project not found'
      };
    }

    // Detect extension type
    const structure = await detectProjectStructure(projectPath);
    
    // Read key files
    const fileContents = await readKeyFiles(projectPath, structure);
    
    // Detect API calls
    const apiCalls = detectApiCalls(fileContents);
    
    // Analyze for potential issues
    const potentialIssues = analyzeForIssues(fileContents, structure, issue);
    
    // Generate fix suggestions
    const suggestedFixes = generateFixSuggestions(potentialIssues, issue);

    return {
      success: true,
      projectPath,
      structure,
      apiCalls,
      fileContents,
      potentialIssues,
      suggestedFixes,
      nextStep: potentialIssues.length > 0 
        ? `Apply fix using the AEM extension skill: ${potentialIssues[0]}`
        : 'Project looks healthy. Call build_extension to test.'
    };

  } catch (error) {
    return {
      success: false,
      projectPath,
      structure: getEmptyStructure(),
      apiCalls: [],
      fileContents: {},
      potentialIssues: [`Analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`],
      suggestedFixes: [],
      nextStep: 'Check project structure and try again',
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

function getEmptyStructure(): ProjectStructure {
  return {
    type: 'unknown',
    extensionDir: '',
    components: [],
    actions: [],
    hasModal: false,
    configFiles: []
  };
}

async function detectProjectStructure(projectPath: string): Promise<ProjectStructure> {
  const structure: ProjectStructure = {
    type: 'unknown',
    extensionDir: '',
    components: [],
    actions: [],
    hasModal: false,
    configFiles: []
  };

  // Check for extension type
  const browsePath = path.join(projectPath, 'src/aem-assets-browse-1');
  const detailsPath = path.join(projectPath, 'src/aem-assets-details-1');

  if (fs.existsSync(browsePath)) {
    structure.type = 'browse';
    structure.extensionDir = 'src/aem-assets-browse-1';
  } else if (fs.existsSync(detailsPath)) {
    structure.type = 'details';
    structure.extensionDir = 'src/aem-assets-details-1';
  }

  // Find components
  const componentsDir = path.join(projectPath, structure.extensionDir, 'web-src/src/components');
  if (fs.existsSync(componentsDir)) {
    const files = fs.readdirSync(componentsDir);
    structure.components = files.filter(f => f.endsWith('.js') || f.endsWith('.jsx'));
    structure.hasModal = files.some(f => f.toLowerCase().includes('modal'));
  }

  // Find actions
  const actionsDir = path.join(projectPath, structure.extensionDir, 'actions');
  if (fs.existsSync(actionsDir)) {
    const entries = fs.readdirSync(actionsDir, { withFileTypes: true });
    structure.actions = entries
      .filter(e => e.isDirectory())
      .map(e => e.name);
    
    // Also include utils.js if it exists
    if (entries.some(e => e.name === 'utils.js')) {
      structure.actions.push('utils');
    }
  }

  // Find config files
  const configFiles = ['package.json', 'app.config.yaml', 'ext.config.yaml', 'extension-manifest.json'];
  for (const configFile of configFiles) {
    const configPath = path.join(projectPath, configFile);
    const extConfigPath = path.join(projectPath, structure.extensionDir, configFile);
    
    if (fs.existsSync(configPath)) {
      structure.configFiles.push(configFile);
    } else if (fs.existsSync(extConfigPath)) {
      structure.configFiles.push(`${structure.extensionDir}/${configFile}`);
    }
  }

  return structure;
}

async function readKeyFiles(projectPath: string, structure: ProjectStructure): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  
  const keyPaths = [
    'package.json',
    `${structure.extensionDir}/ext.config.yaml`,
    `${structure.extensionDir}/web-src/src/components/ExtensionRegistration.js`,
    `${structure.extensionDir}/web-src/src/components/App.js`,
    `${structure.extensionDir}/actions/utils.js`
  ];

  // Add modal files if they exist
  if (structure.hasModal) {
    const modalFiles = structure.components.filter(c => c.toLowerCase().includes('modal'));
    for (const modalFile of modalFiles) {
      keyPaths.push(`${structure.extensionDir}/web-src/src/components/${modalFile}`);
    }
  }

  // Add action files
  for (const action of structure.actions) {
    if (action !== 'utils') {
      keyPaths.push(`${structure.extensionDir}/actions/${action}/index.js`);
    }
  }

  // Read each file
  for (const relativePath of keyPaths) {
    const fullPath = path.join(projectPath, relativePath);
    try {
      if (fs.existsSync(fullPath)) {
        files[relativePath] = fs.readFileSync(fullPath, 'utf-8');
      }
    } catch (error) {
      // Skip files that can't be read
    }
  }

  return files;
}

function detectApiCalls(fileContents: Record<string, string>): ApiCall[] {
  const apiCalls: ApiCall[] = [];
  
  for (const [filePath, content] of Object.entries(fileContents)) {
    // Look for fetch calls
    const fetchMatches = content.matchAll(/fetch\s*\(\s*[`'"](.*?)[`'"]/g);
    for (const match of fetchMatches) {
      apiCalls.push({
        action: 'fetch',
        file: filePath,
        endpoint: match[1],
        method: content.includes("method: 'POST'") || content.includes('method: "POST"') ? 'POST' : 'GET'
      });
    }

    // Look for action URL references
    const actionMatches = content.matchAll(/config\[['"]([^'"]+)['"]\]/g);
    for (const match of actionMatches) {
      apiCalls.push({
        action: match[1],
        file: filePath
      });
    }

    // Look for AEM API endpoints
    const aemApiMatches = content.matchAll(/\/adobe\/assets\/([^'"`,\s]+)/g);
    for (const match of aemApiMatches) {
      apiCalls.push({
        action: 'AEM API',
        file: filePath,
        endpoint: `/adobe/assets/${match[1]}`
      });
    }
  }

  return apiCalls;
}

function analyzeForIssues(
  fileContents: Record<string, string>, 
  structure: ProjectStructure,
  reportedIssue?: string
): string[] {
  const issues: string[] = [];

  // Check for common problems
  for (const [filePath, content] of Object.entries(fileContents)) {
    // Direct AEM API calls from browser (CORS issue)
    if (filePath.includes('components/') && content.includes('fetch(') && content.includes('/adobe/assets/')) {
      issues.push(`CORS risk: Direct AEM API call in ${filePath}. Use I/O Actions instead.`);
    }

    // Missing error handling
    if (content.includes('fetch(') && !content.includes('catch') && !content.includes('try')) {
      issues.push(`Missing error handling for fetch call in ${filePath}`);
    }

    // Hardcoded URLs
    if (content.includes('localhost') || content.includes('http://') && !content.includes('https://')) {
      issues.push(`Hardcoded URL detected in ${filePath}`);
    }

    // Missing auth token
    if (content.includes('fetch(') && !content.includes('Authorization') && !content.includes('Bearer')) {
      if (filePath.includes('actions/')) {
        issues.push(`Missing Authorization header in action ${filePath}`);
      }
    }

    // Empty getActions
    if (filePath.includes('ExtensionRegistration') && content.includes('return [];') && content.includes('getActions')) {
      issues.push('ExtensionRegistration.getActions returns empty array - no buttons will appear');
    }
  }

  // Structure issues
  if (structure.type === 'unknown') {
    issues.push('Could not detect extension type (browse or details)');
  }

  if (structure.components.length === 0) {
    issues.push('No React components found in project');
  }

  if (structure.actions.length === 0) {
    issues.push('No I/O Actions found - API calls may fail due to CORS');
  }

  // Check for reported issue keywords
  if (reportedIssue) {
    const issueLower = reportedIssue.toLowerCase();
    
    if (issueLower.includes('modal') && !structure.hasModal) {
      issues.push('Issue mentions modal but no modal component found');
    }
    
    if (issueLower.includes('data') || issueLower.includes('metadata')) {
      issues.push('Data/metadata issue reported - check API response parsing');
    }
    
    if (issueLower.includes('button') || issueLower.includes('action')) {
      issues.push('Button/action issue reported - check ExtensionRegistration.getActions');
    }

    if (issueLower.includes('cors')) {
      issues.push('CORS issue reported - ensure all AEM API calls go through I/O Actions');
    }
  }

  return issues;
}

function generateFixSuggestions(issues: string[], reportedIssue?: string): string[] {
  const suggestions: string[] = [];

  for (const issue of issues) {
    if (issue.includes('CORS')) {
      suggestions.push('Move AEM API calls to an I/O Action and call the action from the browser');
    }
    if (issue.includes('error handling')) {
      suggestions.push('Wrap fetch calls in try/catch and handle errors gracefully');
    }
    if (issue.includes('Authorization')) {
      suggestions.push('Add Authorization header with Bearer token from guestConnection.host.auth.getIMSInfo()');
    }
    if (issue.includes('empty array')) {
      suggestions.push('Add button configurations to getActions() return array');
    }
    if (issue.includes('modal') && issue.includes('not found')) {
      suggestions.push('Create a modal component and add route in App.js');
    }
    if (issue.includes('Data/metadata')) {
      suggestions.push('Check that API response structure matches expected format. Log response to debug.');
    }
  }

  // Generic suggestions
  if (suggestions.length === 0 && reportedIssue) {
    suggestions.push('Add console.log statements to trace data flow');
    suggestions.push('Check browser developer tools for network errors');
    suggestions.push('Verify config.json has correct action URLs — run aio app dev (local) or aio app deploy (cloud) to populate URLs');
  }

  return suggestions;
}

/**
 * Get a summary of the project for display
 */
export function getProjectSummary(result: AnalyzeResult): string {
  const { structure, apiCalls, potentialIssues, suggestedFixes } = result;
  
  let summary = `## Project Analysis: ${result.projectPath}\n\n`;
  
  summary += `### Structure\n`;
  summary += `- **Type**: ${structure.type}\n`;
  summary += `- **Components**: ${structure.components.join(', ') || 'None'}\n`;
  summary += `- **Actions**: ${structure.actions.join(', ') || 'None'}\n`;
  summary += `- **Has Modal**: ${structure.hasModal ? 'Yes' : 'No'}\n\n`;
  
  if (apiCalls.length > 0) {
    summary += `### API Calls Detected\n`;
    for (const call of apiCalls) {
      summary += `- ${call.action}${call.endpoint ? `: ${call.endpoint}` : ''} (${call.file})\n`;
    }
    summary += '\n';
  }
  
  if (potentialIssues.length > 0) {
    summary += `### Potential Issues\n`;
    for (const issue of potentialIssues) {
      summary += `- ⚠️ ${issue}\n`;
    }
    summary += '\n';
  }
  
  if (suggestedFixes.length > 0) {
    summary += `### Suggested Fixes\n`;
    for (const fix of suggestedFixes) {
      summary += `- 💡 ${fix}\n`;
    }
    summary += '\n';
  }
  
  summary += `### Next Step\n${result.nextStep}\n`;
  
  return summary;
}
