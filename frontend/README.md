# API Subscription Manager - Frontend

## Testing

This project uses Jest and React Testing Library for comprehensive frontend testing. The tests are organized into the following categories:

- **Component Tests**: Tests for individual React components
- **Integration Tests**: Tests for component interactions and user workflows
- **Hook Tests**: Tests for custom React hooks
- **Utility Tests**: Tests for helper functions and utilities

### Running Tests

To run all tests:

```bash
npm test
```

To run tests in watch mode (for development):

```bash
npm run test:watch
```

To generate test coverage report:

```bash
npm run test:coverage
```

### Test Structure

- `src/components/**/__tests__/`: Component tests organized by feature
- `src/hooks/__tests__/`: Custom hook tests
- `src/lib/__tests__/`: Utility and API function tests
- `src/contexts/__tests__/`: Context provider tests

### Test Coverage

The test suite provides comprehensive coverage of:

#### Authentication Components
- **LoginForm**: Email validation, company domain validation, form submission, error handling, loading states
- **SignupForm**: Registration validation, password strength, confirmation matching, error handling
- **ProtectedRoute**: Role-based access control, authentication state handling, redirects

#### Subscription Management Components
- **APISubscriptionForm**: Form validation, data submission, field interactions, error handling
- **SubscriptionList**: Data display, filtering, sorting, search, bulk actions, responsive design
- **APIKeyManager**: Secure key display, role-based visibility, access logging

#### Dashboard Components
- **CostOverviewWidget**: Cost metrics display, trend indicators, data formatting, refresh functionality
- **UpcomingRenewalsWidget**: Renewal tracking, urgency indicators, calendar view, bulk actions

#### Analytics Components
- **CostAnalyticsDashboard**: Cost breakdowns, trend analysis, forecasting, export functionality
- **CostChart**: Chart rendering, data visualization, interactive features
- **CostComparison**: Period comparisons, growth metrics, budget tracking

#### Admin Components
- **UserManagement**: User CRUD operations, role management, invitation system, bulk actions
- **AuditLogViewer**: Activity tracking, filtering, search, export functionality
- **UserInvitations**: Invitation management, email validation, status tracking

### Testing Patterns

#### Component Testing
- Render components with required props
- Test user interactions with fireEvent
- Assert DOM changes with screen queries
- Mock external dependencies and API calls

#### Form Testing
- Validate input fields and validation rules
- Test form submission with valid/invalid data
- Check error message display
- Verify loading and success states

#### Integration Testing
- Test complete user workflows
- Verify component interactions
- Check navigation and routing
- Test data flow between components

#### Accessibility Testing
- Verify ARIA labels and roles
- Test keyboard navigation
- Check screen reader compatibility
- Validate focus management

### Mocking Strategy

#### External Dependencies
- Next.js router and navigation hooks
- API calls with fetch mocking
- Authentication context and hooks
- Chart libraries and visualizations

#### Environment Setup
- Jest configuration for Next.js
- Testing Library setup with custom matchers
- Mock implementations for browser APIs
- Test data factories and fixtures

### Best Practices

#### Test Organization
- Group related tests in describe blocks
- Use descriptive test names
- Follow AAA pattern (Arrange, Act, Assert)
- Clean up after each test with beforeEach/afterEach

#### Assertions
- Use semantic queries (getByRole, getByLabelText)
- Prefer user-centric testing approaches
- Test behavior over implementation details
- Verify accessibility and usability

#### Performance
- Mock heavy dependencies
- Use shallow rendering when appropriate
- Optimize test data setup
- Parallel test execution

### Coverage Goals

The test suite aims to maintain:
- **90%+ line coverage** for critical components
- **100% coverage** for authentication and security features
- **85%+ coverage** for business logic and data handling
- **80%+ coverage** for UI components and interactions

### Continuous Integration

Tests are configured to run automatically on:
- Pull request creation and updates
- Main branch commits
- Release builds
- Scheduled nightly runs

### Debugging Tests

For debugging failing tests:

```bash
# Run specific test file
npm test -- LoginForm.test.tsx

# Run tests with verbose output
npm test -- --verbose

# Debug with Node.js debugger
node --inspect-brk node_modules/.bin/jest --runInBand

# Run tests with coverage for specific files
npm test -- --coverage --collectCoverageFrom="src/components/auth/**"
```

### Test Data Management

- Use factories for consistent test data
- Mock API responses with realistic data
- Isolate tests with proper cleanup
- Use test-specific environment variables