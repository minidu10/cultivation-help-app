# Bug reports

| ID | Title | Severity | Priority | Found by | Status |
|---|---|---|---|---|---|
| [BUG-001](BUG-001-harvest-before-planting.md) | A harvest can be recorded with a date before the crop was planted | Medium | P2 | TC-HAR-04 | Open |
| [BUG-002](BUG-002-empty-crop-shown-as-profit.md) | A crop with nothing recorded is labelled "Profit" on the dashboard | Low | P3 | TC-DASH-04 | Open |
| [BUG-003](BUG-003-form-controls-without-names.md) | Form controls on the crop and settings pages have no accessible name, and two toggles cannot be used with a keyboard | Medium | P2 | TC-A11Y-03, TC-A11Y-04 | Open |
| [BUG-004](BUG-004-crop-form-hides-reason.md) | The Add Crop form hides why a crop was refused | Medium | P2 | TC-CROP-06 | Open |
| [BUG-005](BUG-005-text-contrast.md) | Small grey text and the "Loss" badge are below the WCAG AA contrast minimum | Low | P3 | TC-A11Y-05 | Open |
| [BUG-006](BUG-006-google-account-password-sign-in.md) | Signing in with a password to a Google-only account says "Invalid email or password" | Low | P3 | TC-MAN-01 (manual) | Open |

Severity and priority are defined in the [test plan](../test-plan.md#8-defect-management).

When a bug is fixed, its test marked `test.fail()` starts reporting
"expected to fail, but passed". Remove the `test.fail()` line, check the
test passes, and set the status here to Fixed with the commit.

---

## Template

```markdown
# BUG-000: <what is wrong, in one line>

| | |
|---|---|
| **Severity** | Critical / High / Medium / Low |
| **Priority** | P1 / P2 / P3 |
| **Component** | Web app / API / both |
| **Environment** | Commit, browser, OS |
| **Found by** | Test case ID |
| **Status** | Open |

## Summary
One or two sentences: what happens and why it matters.

## Steps to reproduce
1. …
2. …

## Expected result
## Actual result
## Evidence
Request and response, screenshot, or failing test output.

## Cause (if known)
## Suggested fix
```
