# BUG-005: Small grey text and the "Loss" badge are below the WCAG AA contrast minimum

| | |
|---|---|
| **Severity** | Low |
| **Priority** | P3 |
| **Component** | Web app: `index.css` (light theme) |
| **Environment** | Commit `21bc9f2`, Chromium 158 (Playwright 1.63), axe-core 4.14, light theme |
| **Found by** | TC-A11Y-05 (`qa/e2e/tests/a11y/accessibility.spec.ts`), plus scans of the signed-in pages |
| **Status** | Open |

## Summary

WCAG 2.1 AA (1.4.3) asks for a contrast of at least 4.5:1 for normal-size
text. Several pieces of small text fall just short. Most measure 4.48:1, so
the fix is a slightly darker shade. Farmers often read their phones outdoors
in bright sun, where low contrast matters most.

## Steps to reproduce

1. Open `/register` in the light theme.
2. Run an axe scan, or measure the colour of the line under the email field
   ("We will email a verification code…").

## Expected result

All normal-size text at 4.5:1 or more.

## Actual result

| Where | Text | Colours | Ratio |
|---|---|---|---|
| Register, AI advisor, Settings, crop page | Helper text in `--text-faint` | `#727970` on `#ffffff` | 4.48:1 |
| Crop page | "Manage status, AI insights, and reminders…" | `#727970` on `#f7fbf2` | 4.27:1 |
| Crop page | "Planted" status chip | `#3f6f8f` on `#e1eae6` | 4.40:1 |
| Dashboard | "Loss" badge | `#dc2626` on `#fae1e1` | 3.89:1 |

## Evidence

From TC-A11Y-05:

```
serious color-contrast: form > p
Element has insufficient color contrast of 4.48 (foreground color: #727970,
background color: #ffffff, font size: 9.0pt (12px)). Expected contrast ratio of 4.5:1
```

## Cause

`--text-faint: #727970` in the light theme (`index.css:63`). The badges mix
the accent colour at 14% into their background, which lowers the contrast
of the accent-coloured text on top.

## Suggested fix

Darken `--text-faint` in the light theme to about `#6b7269`: 4.96:1 on
white and 4.73:1 on the page background `#f7fbf2`. For `.badge-red`, use a
darker red for the text: `#b91c1c` gives 5.21:1 on the same background.
