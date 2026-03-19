# Code Style Guide

This guide defines coding standards, formatting conventions, and best practices for the partnership project.

## TypeScript/JavaScript

### Naming Conventions

| Type | Convention | Example |
|------|-----------|---------|
| Variables | camelCase | `const userName = "John"` |
| Constants | UPPER_SNAKE_CASE | `const MAX_RETRIES = 3` |
| Functions | camelCase | `function getUserData()` |
| Classes | PascalCase | `class UserService` |
| Interfaces | PascalCase | `interface IUserProfile` |
| Files (components) | PascalCase | `UserCard.tsx` |
| Files (utils/services) | camelCase | `authService.ts` |
| Private methods | camelCase with `#` or `_` prefix | `#privateMethod()` or `_internalHelper()` |

### File Organization

```
src/
├── components/          # React components
│   ├── ui/             # Reusable UI components
│   ├── layout/         # Layout components
│   └── features/       # Feature-specific components
├── hooks/              # Custom React hooks
├── services/           # Business logic, API calls
├── utils/              # Utility functions
├── types/              # TypeScript type definitions
├── contexts/           # React Context providers
└── constants/          # App-wide constants
```

### TypeScript Rules

1. **Always use TypeScript** - No `any` types without explicit `// @ts-ignore` comment
   ```typescript
   // GOOD
   function processUser(user: User): void {
     // ...
   }

   // BAD
   function processUser(user: any) {
     // ...
   }
   ```

2. **Define interfaces for objects**
   ```typescript
   interface UserProfile {
     id: string;
     name: string;
     email: string;
   }
   ```

3. **Use strict null checks** - Handle `null` and `undefined` explicitly
   ```typescript
   const user: User | null = await fetchUser();
   if (user) {
     console.log(user.name);
   }
   ```

4. **Use const for imports and declarations**
   ```typescript
   const { useState } = require('react');  // or import
   const MAX_USERS = 100;
   ```

### Formatting Standards

- **Indentation**: 2 spaces (configured in `.editorconfig`)
- **Line length**: Max 100 characters
- **Semicolons**: Required at end of statements
- **Quotes**: Double quotes for strings, backticks for templates
- **Trailing commas**: Use in multi-line objects/arrays

```typescript
// GOOD
const user = {
  id: "123",
  name: "John",
  email: "john@example.com", // trailing comma
};

const names = [
  "Alice",
  "Bob",
  "Charlie", // trailing comma
];

// BAD - no trailing comma
const user = {
  id: "123",
  name: "John"
};
```

### Function Best Practices

1. **Keep functions small** - Max 50 lines per function
2. **Single responsibility** - One task per function
3. **Clear naming** - Function names should describe what they do
   ```typescript
   // GOOD
   function validateEmailFormat(email: string): boolean {
     return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
   }

   // BAD
   function check(e: string): boolean {
     return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
   }
   ```

### React Components

1. **Functional components only** - No class components
   ```typescript
   export const UserCard: React.FC<UserCardProps> = ({ user }) => {
     return <div>{user.name}</div>;
   };
   ```

2. **Props interface for each component**
   ```typescript
   interface UserCardProps {
     user: User;
     onClick?: (id: string) => void;
   }
   ```

3. **Use hooks for state** - `useState`, `useEffect`, `useContext`
4. **Memoize when needed** - Use `React.memo` for expensive renders
5. **Keep JSX clean** - Extract complex logic into separate functions/components

### Error Handling

```typescript
// GOOD - Explicit error handling
try {
  const user = await fetchUser(id);
  return user;
} catch (error) {
  if (error instanceof NotFoundError) {
    throw new Error(`User ${id} not found`);
  }
  throw error;
}

// BAD - Silent failures
try {
  const user = await fetchUser(id);
} catch (error) {
  // ignored
}
```

### Comments and Documentation

- **Use comments sparingly** - Code should be self-documenting
- **Document "why"** not "what"
- **Comment complex logic only**

```typescript
// GOOD - Explains intent
// Cache users for 5 minutes to reduce DB load during peak hours
const CACHE_TTL = 5 * 60 * 1000;

// BAD - States the obvious
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes in milliseconds
```

## CSS/Styling

### Tailwind CSS

- Use Tailwind utility classes in `.tsx` files
- Keep className strings readable
- Break long class lists into multiple lines

```tsx
<div className="flex flex-col gap-4 p-6 bg-white rounded-lg shadow-md">
  <h1 className="text-2xl font-bold text-gray-900">Title</h1>
  <p className="text-gray-600 leading-relaxed">Content</p>
</div>
```

### SCSS (if used)

- Use SCSS for component-specific styles
- Prefix class names with component name
- Keep nesting shallow (max 2 levels)

```scss
.UserCard {
  display: flex;
  gap: 1rem;

  .header {
    font-weight: bold;
  }
}
```

## API/Backend Standards

### Request/Response Format

All API responses should follow this format:

```typescript
interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: string | null;
  timestamp: string;
  metadata?: {
    page?: number;
    total?: number;
    limit?: number;
  };
}
```

Example:
```json
{
  "success": true,
  "data": { "id": "123", "name": "John" },
  "error": null,
  "timestamp": "2026-03-19T10:30:00Z",
  "metadata": { "page": 1, "total": 100, "limit": 10 }
}
```

### Endpoint Naming

- Use RESTful conventions
- Plural nouns for collections
- Use HTTP methods correctly

```
GET    /api/users           # List users
POST   /api/users           # Create user
GET    /api/users/{id}      # Get user
PUT    /api/users/{id}      # Update user
DELETE /api/users/{id}      # Delete user
```

## Import Statements

```typescript
// 1. External libraries
import React, { useState } from 'react';
import axios from 'axios';

// 2. Internal absolute imports
import { UserService } from '@/services/userService';
import { IUserProfile } from '@/types/user';

// 3. Relative imports
import { validateEmail } from '../utils/validation';

// 4. Styles (if needed)
import styles from './UserCard.module.css';
```

## Linting & Formatting

- **ESLint** - For code quality
- **Prettier** - For automatic formatting
- **TypeScript** - For type checking

Before committing:
```bash
npm run lint        # Check for issues
npm run format      # Auto-format code
npm run type-check  # TypeScript validation
```

## Git Commits & Messages

Follow conventional commit format (see [STYLE_GUIDE.md](./README.md#git-workflow)):

```
feat: add user authentication
fix: resolve email validation bug
docs: update API documentation
refactor: simplify user service
test: add tests for auth module
```

## Performance Checklist

- [ ] No console.log in production code
- [ ] No hardcoded values (use constants)
- [ ] No memory leaks (cleanup in useEffect)
- [ ] No unnecessary re-renders (use React.memo)
- [ ] Lazy load heavy components
- [ ] Optimize images and assets

## Testing Standards

See [README.md](./README.md) for full testing requirements.

Quick summary:
- Aim for 80%+ test coverage
- Unit tests for utilities and services
- Integration tests for API endpoints
- E2E tests for critical user flows

## When in Doubt

1. **Readability first** - Code is read more than written
2. **Keep it simple** - Avoid over-engineering
3. **Check existing code** - Follow patterns already in the codebase
4. **Ask your partner** - Use WORKING.md or quick conversation
