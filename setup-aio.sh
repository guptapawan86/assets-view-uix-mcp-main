#!/bin/bash

echo "🚀 Setting up Adobe AIO CLI for AEM Assets View Extensions..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    exit 1
fi

# Install Adobe AIO CLI globally
echo "📦 Installing Adobe AIO CLI..."
npm install -g @adobe/aio-cli

# Verify installation
if ! command -v aio &> /dev/null; then
    echo "❌ Adobe AIO CLI installation failed"
    exit 1
fi

echo "✅ Adobe AIO CLI installed successfully"
aio --version

# Check authentication status
echo ""
echo "🔐 Checking Adobe authentication..."
if aio auth list | grep -q "adobe-cli"; then
    echo "✅ Already logged in to Adobe"
else
    echo "❌ Not logged in to Adobe"
    echo "Please run: aio auth login"
    echo ""
    echo "After logging in, you may also need to set up your default workspace:"
    echo "1. List available workspaces: aio app list"
    echo "2. Set default workspace: aio app use <workspace-id>"
fi

# Check for existing projects/workspaces
echo ""
echo "📋 Checking Adobe projects and workspaces..."
if aio app list 2>/dev/null | grep -q "Workspace"; then
    echo "✅ Adobe projects/workspaces found"
    echo ""
    echo "Available workspaces:"
    aio app list 2>/dev/null || echo "Run 'aio app list' after logging in to see workspaces"
else
    echo "⚠️  No Adobe workspaces found or not logged in"
    echo ""
    echo "To set up your Adobe workspace:"
    echo "1. Login: aio auth login"
    echo "2. Visit Adobe Developer Console: https://developer.adobe.com/console"
    echo "3. Create or select a project"
    echo "4. Add 'UI Extensibility' service to your project"
    echo "5. List workspaces: aio app list"
    echo "6. Set default workspace: aio app use <workspace-id>"
fi

echo ""
echo "🎯 Setup complete! Next steps:"
echo "1. If not logged in: aio auth login"
echo "2. Set default workspace: aio app use <workspace-id>"
echo "3. Test MCP server: npm run dev"
echo ""
echo "📚 Documentation:"
echo "- AIO CLI: https://developer.adobe.com/runtime/docs/guides/tools/cli_install/"
echo "- AEM Assets View Extensions: https://developer.adobe.com/uix/docs/services/aem-assets-view/" 