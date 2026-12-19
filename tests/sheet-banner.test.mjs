import test from "node:test";
import assert from "node:assert/strict";
import { customBannerCss } from "../scripts/hardwipe-sheet.js";

test("Custom D&D 5e's banner image reaches the Hardwipe character sheet", () => {
  assert.equal(customBannerCss(""), "");
  assert.equal(customBannerCss(null), "");
  const css = customBannerCss("Portraits/city.jpg");
  assert.match(css, /body\.theme-dark \.dnd5e2\.sheet\.actor\.character \{[^}]*--dnd5e-character-background-image: url\("\/Portraits\/city\.jpg"\)/);
  assert.match(css, /body\.theme-light[^}]*--dnd5e-character-header-image: url\("\/Portraits\/city\.jpg"\)/);
  assert.match(customBannerCss("/a.png"), /url\("\/a\.png"\)/);
  assert.match(customBannerCss("https://example.com/a.png"), /url\("https:\/\/example\.com\/a\.png"\)/);
  assert.doesNotMatch(customBannerCss('x"); } body { display: none; } ("'), /url\("[^"]*"[^)]/);
});
