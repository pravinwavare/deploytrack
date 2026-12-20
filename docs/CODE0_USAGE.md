# Code0 AI Development Experience

## Activity 1: Understanding Existing Project Architecture

**Objective:** Understand the existing DeployTrack MERN application before making modifications.

**Tool:** Code0 VS Code Extension.

**How Code0 helped:**

I used Code0 to inspect my existing MERN-stack application. It analyzed the frontend structure, backend architecture, database models, authentication workflow, API routes and MongoDB integration.

It also identified potential security weaknesses, architectural improvements and testing gaps.

**Independent Verification:**

I reviewed the identified architecture against the existing project files and examined the reported API routes, models, controllers and authentication middleware.

The reported verification results included:
- Backend tests: 10/10 passed.
- Frontend production build: Passed.
- ESLint: Passed.

I will independently rerun these checks before final submission.

**Outcome:**

I gained a better understanding of the existing application architecture and identified areas requiring improvement before submission.

### Activity 2: Backend Security and Validation Audit

**Objective:** Review DeployTrack's backend for security vulnerabilities, weak validation, and potential cross-user data access.

**AI Tool:** Code0 (VS Code extension)

**Task performed:**
Used Code0 to conduct a read-only security review of the existing Express.js and MongoDB backend.

The review covered:
- JWT authentication and verification.
- Password hashing and validation.
- Login and registration security.
- User ownership enforcement.
- Joi request validation.
- Pagination and query parameter validation.
- MongoDB query safety.
- Centralized error handling.
- CORS configuration.
- Environment variable security.

**Key findings:**
1. Authentication routes lacked rate limiting.
2. JWT verification needed explicit algorithm, issuer, and audience restrictions.
3. JWT secret strength was not validated at startup.
4. Service deletion needed an additional owner condition when deleting associated deployments.
5. Pagination and query parameters needed stricter validation.
6. Unexpected server errors could expose internal error messages.
7. Password policy could be strengthened.
8. Production CORS and environment configuration needed additional validation.

**Independent verification and understanding:**

Reviewed the findings against the existing backend architecture, particularly authentication middleware, controllers, validators, and error-handling middleware.

The audit found that normal service and deployment controller operations already enforce user ownership. No direct cross-user read, update, or delete bypass was identified in the reviewed controller paths. However, live MongoDB integration tests are still needed to verify ownership behavior beyond mocked tests.

**Outcome:**

Identified and prioritized backend security improvements. Prepared a staged implementation plan focusing first on authentication security, followed by data ownership, request validation, and API hardening.

**Status:** Audit completed. Implementation and regression testing pending.

### Activity 3: Authentication Security Implementation

**Objective:** Implement the authentication security improvements identified during Activity 2.

**AI Tool:** Code0 (VS Code extension)

**Task performed:**

Used Code0 to implement the approved backend authentication improvements.

**Changes implemented:**

1. Added login rate limiting: 5 attempts per 15 minutes.
2. Added registration rate limiting: 15 attempts per hour.
3. Configured JWT signing and verification with HS256, issuer, and audience restrictions.
4. Added JWT secret strength validation requiring at least 32 bytes.
5. Updated login responses to use generic invalid-credential messages.
6. Strengthened registration password validation to 8–72 characters.
7. Added automated tests for the new security behavior.

**Files modified:**

- `server/middleware/rateLimit.js`
- `server/config/jwt.js`
- `server/routes/authRoutes.js`
- `server/controllers/authController.js`
- `server/middleware/auth.js`
- `server/server.js`
- `server/validators/authValidator.js`
- `server/tests/app.test.js`

**Independent verification:**

Executed the backend Jest test suite.

**Result:** 1 test suite passed, with 15 tests successful.

The JWT secret validation function was tested directly; a separate server-process startup test with an invalid environment variable was not performed.

**Known limitation:**

The rate limiter uses in-memory process-local storage. Rate-limit state is not shared between multiple application instances.

**Outcome:**

Successfully implemented the first stage of backend authentication hardening and verified the changes using automated tests.

**Status:** Implemented; automated tests passed.