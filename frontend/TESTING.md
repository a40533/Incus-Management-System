# Frontend Testing Guide

## 🧪 **Testing Setup Complete!**

This document outlines the comprehensive testing infrastructure that has been set up for the Incus Management Frontend.

## 📦 **Testing Dependencies**

The following testing packages have been installed:

- **Vitest**: Fast unit test runner
- **React Testing Library**: Testing utilities for React components
- **@testing-library/jest-dom**: Custom Jest matchers for DOM testing
- **@testing-library/user-event**: User interaction simulation
- **jsdom**: DOM environment for Node.js testing

## 🚀 **Running Tests**

### **Available Test Commands**

```bash
# Run tests in watch mode (development)
yarn test

# Run tests with UI (interactive)
yarn test:ui

# Run tests once
yarn test:run

# Run tests with coverage report
yarn test:coverage
```

### **Quick Test Runner**

```bash
# Make the test runner executable
chmod +x run-tests.sh

# Run all tests with coverage
./run-tests.sh
```

## 🏗️ **Test Infrastructure**

### **1. Vitest Configuration (`vitest.config.js`)**
- Configured for React testing
- JSDOM environment for DOM simulation
- Coverage reporting enabled
- CSS and asset handling

### **2. Test Setup (`src/test/setup.js`)**
- Global test environment configuration
- Mock implementations for browser APIs
- DOM matchers setup
- Performance timing mocks

### **3. Test Utilities (`src/test/utils.jsx`)**
- Mock data for instances, events, and resource usage
- Helper functions for testing
- Custom render functions with Router context
- Mock implementations for common patterns

## 📋 **Test Coverage**

### **✅ Completed Tests**

#### **API Utilities (`src/utils/__tests__/axios.test.js`)**
- **Instance Management**: Create, read, update, delete operations
- **Instance Actions**: Start, stop, restart, resource updates
- **Custom Endpoints**: Search, user instances, events
- **Event & Resource Tracking**: Event fetching, resource usage
- **Legacy Functions**: Profile management, bulk operations
- **URL Encoding**: Special character handling
- **Parameter Validation**: Edge cases and error handling

#### **Component Tests (`src/components/__tests__/`)**
- **InstanceTable**: Rendering, user interactions, accessibility
- **CreateInstanceModal**: Form handling, validation, submission

### **🔧 Test Categories**

#### **Rendering Tests**
- Component structure and layout
- Data display and formatting
- Conditional rendering
- Empty states and error handling

#### **User Interaction Tests**
- Button clicks and form submissions
- Input validation and error handling
- Modal behavior and state management
- Search and filtering functionality

#### **Accessibility Tests**
- ARIA labels and roles
- Keyboard navigation
- Screen reader compatibility
- Semantic HTML structure

#### **Integration Tests**
- Store integration
- API call handling
- State management
- Error boundary testing

## 🎯 **Testing Patterns**

### **Component Testing**
```jsx
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

describe('ComponentName', () => {
  it('should render correctly', () => {
    render(<ComponentName />);
    expect(screen.getByText('Expected Text')).toBeInTheDocument();
  });
});
```

### **Store Testing**
```jsx
import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

describe('useStore', () => {
  it('should update state correctly', async () => {
    const { result } = renderHook(() => useStore());
    
    await act(async () => {
      await result.current.someAction();
    });
    
    expect(result.current.someValue).toBe(expectedValue);
  });
});
```

### **API Testing**
```jsx
import { describe, it, expect, vi } from 'vitest';

describe('API Functions', () => {
  it('should call correct endpoint', () => {
    const mockApi = vi.fn();
    someApiFunction();
    expect(mockApi).toHaveBeenCalledWith(expectedParams);
  });
});
```

## 🧹 **Mocking Strategy**

### **Store Mocking**
- Zustand stores are mocked for component testing
- API calls are intercepted and mocked
- State updates are simulated for testing

### **API Mocking**
- Axios calls are mocked with expected responses
- Error scenarios are tested with rejected promises
- Network conditions are simulated

### **Browser API Mocking**
- `localStorage` and `sessionStorage`
- `window.matchMedia` for responsive design
- `ResizeObserver` and `IntersectionObserver`
- Performance timing APIs

## 📊 **Coverage Goals**

### **Target Coverage**
- **Statements**: 90%+
- **Branches**: 85%+
- **Functions**: 90%+
- **Lines**: 90%+

### **Coverage Reports**
- HTML reports in `coverage/lcov-report/`
- Console output with summary
- Coverage badges for CI/CD

## 🚨 **Common Test Issues & Solutions**

### **1. Zustand Store Testing**
**Issue**: Store state not updating in tests
**Solution**: Use `renderHook` with `act` for async operations

### **2. Component Rendering**
**Issue**: Components not rendering in test environment
**Solution**: Ensure proper mocking of dependencies and context providers

### **3. User Interactions**
**Issue**: Click events not working
**Solution**: Use `userEvent.setup()` and proper async handling

### **4. API Mocking**
**Issue**: API calls not being intercepted
**Solution**: Mock at the module level, not function level

## 🔄 **Continuous Testing**

### **Pre-commit Hooks**
- Run tests before committing
- Ensure coverage thresholds are met
- Lint and format code

### **CI/CD Integration**
- Automated testing on pull requests
- Coverage reporting in merge requests
- Test failure blocking deployments

## 📚 **Testing Best Practices**

### **1. Test Organization**
- Group related tests in describe blocks
- Use descriptive test names
- Follow AAA pattern (Arrange, Act, Assert)

### **2. Mock Management**
- Clear mock setup and teardown
- Use beforeEach for common setup
- Avoid over-mocking

### **3. Assertion Quality**
- Test behavior, not implementation
- Use meaningful assertions
- Test edge cases and error conditions

### **4. Performance Testing**
- Test rendering performance
- Monitor memory usage
- Test with large datasets

## 🎉 **What's Working**

✅ **Test Infrastructure**: Fully configured and operational
✅ **API Testing**: Comprehensive endpoint coverage
✅ **Component Rendering**: Basic component tests passing
✅ **Mock System**: Robust mocking framework
✅ **Coverage Reporting**: Detailed coverage analysis
✅ **Test Utilities**: Helper functions and mock data

## 🚧 **Areas for Improvement**

🔄 **Store Testing**: Need to refine Zustand store testing patterns
🔄 **Integration Tests**: Add more end-to-end testing scenarios
🔄 **Performance Tests**: Add rendering performance benchmarks
🔄 **Visual Regression**: Add visual testing for UI components

## 🚀 **Next Steps**

1. **Run the test suite**: `yarn test:coverage`
2. **Review coverage reports**: Identify untested areas
3. **Add missing tests**: Focus on critical user paths
4. **Performance testing**: Add rendering benchmarks
5. **Visual testing**: Implement screenshot testing

## 📖 **Resources**

- [Vitest Documentation](https://vitest.dev/)
- [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/)
- [Jest DOM Matchers](https://github.com/testing-library/jest-dom)
- [Testing Best Practices](https://kentcdodds.com/blog/common-mistakes-with-react-testing-library)

---

**🎯 Goal**: Achieve 90%+ test coverage with comprehensive testing of all user interactions and edge cases.

**📅 Status**: Infrastructure complete, basic tests working, ready for comprehensive test development.
