# BUG-006: Signing in with a password to a Google-only account says "Invalid email or password"

| | |
|---|---|
| **Severity** | Low |
| **Priority** | P3 |
| **Component** | Web app: `LoginPage.jsx` |
| **Environment** | Commit `21bc9f2`, Chromium 158 (Playwright 1.63), Linux, local stack |
| **Found by** | TC-MAN-01, step 4 (manual) |
| **Status** | Open |

## Summary

A farmer who signed up with Google and later tries their email and a
password is told "Invalid email or password". They are likely to try
password after password, then reset it, when all they need is the Google
button. The API sends the right explanation, but the web page replaces it
with the generic message.

## Steps to reproduce

1. Create an account with **Sign in with Google**.
2. Sign out.
3. On `/login`, enter the same email and any password, and select **Sign in**.

## Expected result

"This account uses Google sign-in. Use the Google button, or reset your
password to set one." This is the API's message.

## Actual result

"Invalid email or password. Please try again."

## Evidence

The API's answer:

```http
POST /api/auth/login
{"email":"google.only.probe@example.com","password":"Anything#1"}

401 Unauthorized
{"message":"This account uses Google sign-in. Use the Google button, or reset your password to set one."}
```

The page, checked with Playwright against the same account:

```
UI shows: Invalid email or password. Please try again.
```

To reproduce without a Google account, the test account was created directly
in the test database (`password` NULL, `auth_provider` 'GOOGLE') and deleted
afterwards.

## Cause

`LoginPage.jsx`: `catch { setError('Invalid email or password. Please try again.') }`
ignores the response, the same pattern as BUG-004.

## Suggested fix

Show `err.response.data.message` when the API sends one, and fall back to
the generic text otherwise. This exposes nothing new: the API already
returns this message to anyone who calls it, and a comment in
`UserService.login` records that this was a deliberate choice. Every other
failure is still "Invalid email or password".

## Note

By the same code path, accounts created with WSO2 sign-in get the same
generic message instead of "This account uses WSO2 sign-in…".
