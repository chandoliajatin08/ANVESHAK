# Checking the mobile navigation drawer

Use a browser with native dialog support and a viewport narrower than 1024 CSS pixels.

1. Focus **Open navigation menu** and press Enter. Focus should move to **Close navigation menu**. Press Tab and Shift+Tab. The dashboard behind the drawer should stay inactive.
2. At 480 × 250, scroll down inside the drawer. **Settings** should be fully visible. Choose it, then reopen the menu and check that **Settings** is the current page.
3. Press Escape. Focus should return to the menu button. Check the close button and a click outside the panel too.
4. Resize to desktop width with the drawer open. The desktop sidebar should be usable immediately.

The same scroll gesture at 480 × 250 previously left Settings clipped.

| Before | After |
| --- | --- |
| ![Settings clipped below the viewport](navigation-before.png) | ![Settings visible after scrolling](navigation-after.png) |
