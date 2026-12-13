import '@testing-library/jest-dom'

// Allow React 19 async act() in tests (RTL v16+)
const g = globalThis as unknown as Record<string, unknown>
g.IS_REACT_ACT_ENVIRONMENT = true
