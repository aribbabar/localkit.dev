---
title: "Password Generator"
description: "Choose a length and character set to generate a password in your browser."
tool: "password-generator"
accent: "indigo"
icon: "Key"
lastUpdated: 2026-03-10
order: 8
---

## Getting started

Set the length and choose which characters to allow. Copy the password or select **Regenerate** to get another one.

You can include uppercase letters, lowercase letters, digits and symbols. The strength indicator updates when you change the length or the character set.

## How it works

The generator combines the character sets you select. It calls `crypto.getRandomValues()` and uses the resulting numbers to pick characters from that pool. The strength indicator estimates entropy from the pool size and password length.

### Source files

```
src/pages/tools/password-generator.astro   → Page with SEO
src/components/password-generator/
  PasswordGeneratorApp.tsx                → Main React component (self-contained)
```

The component contains both the generator and the strength estimate.

## Privacy

LocalKit generates the password in this tab without saving or logging it. If you copy it, the password also goes to your clipboard.

## Technical details

- **RNG**: `crypto.getRandomValues()` (CSPRNG)
- **Character sets**: Uppercase (A-Z), lowercase (a-z), digits (0-9), symbols (!@#$%^&\*...)
- **Entropy calculation**: `log2(poolSize ^ length)` bits
- **Browser support**: All modern browsers (Web Crypto API is universally supported)

## FAQs

### Is `crypto.getRandomValues()` truly random?

The browser supplies cryptographically secure pseudorandom values through the Web Crypto API.

### What makes a password "strong"?

The indicator estimates how many bits of entropy the selected character pool and length provide. It shows “Very strong” at 80 bits or more.

### Should I use symbols in my passwords?

Symbols increase the character pool size, boosting entropy per character. However, some systems restrict which symbols are allowed. If a site rejects your password, try generating one without symbols or with a longer length to compensate.
