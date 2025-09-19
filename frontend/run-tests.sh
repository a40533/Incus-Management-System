#!/bin/bash

echo "🧪 Running Frontend Tests..."
echo "================================"

# Install dependencies if not already installed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    yarn install
fi

# Run tests with coverage
echo "🚀 Running tests with coverage..."
yarn test:coverage

echo ""
echo "✅ Tests completed!"
echo "📊 Coverage report generated in coverage/ directory"
echo "🔍 Open coverage/lcov-report/index.html to view detailed coverage"
