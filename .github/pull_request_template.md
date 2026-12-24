## Summary
<!-- Briefly describe what this PR changes and why. -->

Closes #

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Refactor / cleanup
- [ ] Native Android module (`modules/focus-guard`)
- [ ] CI / build / release workflow

## Edition Impact
- [ ] **FocusFlow Lite** (`sse.world.focusflow.lite`)
- [ ] **FocusFlow Full** (`sse.world.focusflow.full`)
- [ ] Shared (JS/TS, locales, docs, or tooling)

## Verification Checklist
- [ ] `npm run typecheck` passes cleanly
- [ ] If locales changed, ran `npm run locales`
- [ ] **Lite isolation verified:** No `AccessibilityService`, `BIND_ACCESSIBILITY_SERVICE`, or `ff_web_guard` code/resources leaked into `src/main` or `src/lite`
- [ ] Tested on an Android device (or via `workflow_dispatch` APK build)
- [ ] No secrets, keystores, or personal tokens committed

## Screenshots / Notes
<!-- Add screenshots, APK size impact, or migration notes if applicable. -->
