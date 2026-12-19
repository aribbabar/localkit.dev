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

Select **Copy** to copy the current password, or **Regenerate** to create another one. The eye button hides or reveals the password without changing it. You can still copy it while hidden.

Choose a length from 4 to 128 with the slider or number field. Each password includes at least one character of every selected type. At least one type must stay selected. **Exclude similar characters** removes `I`, `l`, `1`, `O`, `0`, `o` and `|`.

Changing the length or character options generates a new password immediately.

## How it works

The generator uses [Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues) in your browser. It discards random bytes that would favor some characters and retries any password missing a selected character type.

The strength indicator estimates the number of possible passwords under your settings. “Very strong” starts at 80 bits of estimated entropy.

## Privacy

The browser remembers length, character options and whether to hide the result. LocalKit never saves generated passwords. Reloading the page creates a new one. When you copy a password, your device’s clipboard settings apply.
