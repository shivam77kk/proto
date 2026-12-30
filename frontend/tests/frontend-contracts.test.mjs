import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  CONTAINER_STATUSES,
  USER_ROLES,
  SHIPPING_COMPANY_STATUSES,
  CHA_QUICK_COMMENTS,
  formatStatusLabel,
  formatRoleLabel,
} from "../src/constants/domainConstants.js";
import { getDelayInfo } from "../src/lib/delay.js";
import {
  splitPortLabel,
  getPortFlag,
  getSafeExternalUrl,
  formatDateTime,
  formatShortDate,
  safeDecodePathParam,
  toSafeIsoString,
} from "../src/lib/formatters.js";
import { buildQueryString } from "../src/lib/apiClient.js";

test("domainConstants exposes clean enums and human display labels", () => {
  assert.deepEqual(CONTAINER_STATUSES, [
    "YetToStart",
    "InTransit",
    "Arrived",
    "Delivered",
    "Archived",
  ]);
  assert.deepEqual(USER_ROLES, ["Admin", "OperationManager"]);
  assert.deepEqual(SHIPPING_COMPANY_STATUSES, ["Active", "Inactive"]);
  assert.equal(formatStatusLabel("YetToStart"), "Yet To Start");
  assert.equal(formatStatusLabel("InTransit"), "In Transit");
  assert.equal(formatRoleLabel("OperationManager"), "Operation Manager");
  assert.ok(CHA_QUICK_COMMENTS.every((c) => c.label && c.text));
});

test("delay utility computes accurate aging buckets using live reference time", () => {
  const refMs = Date.parse("2026-12-21T06:00:00.000Z");

  assert.equal(
    getDelayInfo({ status: "InTransit", eta: "2026-12-24T06:00:00.000Z" }, refMs).bucket,
    "On Schedule"
  );
  assert.equal(
    getDelayInfo({ status: "InTransit", eta: "2026-12-19T06:00:00.000Z" }, refMs).bucket,
    "1–2 Days Delay"
  );
  assert.equal(
    getDelayInfo({ status: "InTransit", eta: "2026-12-17T06:00:00.000Z" }, refMs).bucket,
    "3–5 Days Delay"
  );
  assert.equal(
    getDelayInfo({ status: "Arrived", eta: "2026-12-13T06:00:00.000Z" }, refMs).bucket,
    "6–10 Days Delay"
  );
  assert.equal(
    getDelayInfo({ status: "Arrived", eta: "2026-12-09T06:00:00.000Z" }, refMs).bucket,
    "10+ Days Critical"
  );
  assert.equal(
    getDelayInfo({ status: "Delivered", eta: "2026-12-01T06:00:00.000Z" }, refMs).bucket,
    "Completed"
  );
  assert.equal(
    getDelayInfo({ status: "InTransit", eta: "invalid-date" }, refMs).bucket,
    "On Schedule"
  );
});

test("formatter and query helpers handle edge cases safely", () => {
  assert.deepEqual(splitPortLabel("INNSA - Nhava Sheva (JNPT)"), {
    code: "INNSA",
    name: "Nhava Sheva (JNPT)",
  });
  assert.equal(getPortFlag("INNSA"), "🇮🇳");
  assert.equal(getPortFlag("ITGOA"), "🇮🇹");
  assert.equal(getPortFlag("Delivery"), "⚓"); // Regression guard: never maps Delivery -> DE flag
  assert.equal(formatDateTime(""), "—");
  assert.equal(formatDateTime("not-a-date"), "—");
  assert.equal(formatShortDate(""), "—");
  assert.equal(buildQueryString({ a: "1", b: "", c: null }), "?a=1");
  assert.equal(buildQueryString({}), "");
  assert.equal(getSafeExternalUrl("https://www.maersk.com/tracking"), "https://www.maersk.com/tracking");
  assert.equal(getSafeExternalUrl("javascript:alert(1)"), "");
  assert.equal(getSafeExternalUrl("data:text/html,hi"), "");
  assert.equal(getSafeExternalUrl("ftp://carrier.example"), "");
  assert.equal(getSafeExternalUrl("https://user:pass@carrier.example"), "");
  assert.equal(safeDecodePathParam("%E0%A4%A"), "%E0%A4%A");
  assert.equal(safeDecodePathParam("TRIU%20123"), "TRIU 123");
  assert.equal(toSafeIsoString(""), "");
  assert.equal(toSafeIsoString("not-a-valid-date"), null);
  assert.equal(toSafeIsoString("2026-12-25T10:30:00.000Z"), "2026-12-25T10:30:00.000Z");
});

test("frontend/src contains zero mock/seed files, zero browser token storage, and zero leaked developer jargon", () => {
  assert.equal(fs.existsSync(path.resolve("src/data/seedData.js")), false);
  assert.equal(fs.existsSync(path.resolve("src/lib/chaOperations.js")), false);
  assert.equal(fs.existsSync(path.resolve("src/lib/authSession.js")), false);

  const forbiddenCode = [
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /demo-unsigned/,
    /clearport_cha_prototype/,
    /BASE_TIME_MS/,
    /loginWithRoleDemo/,
    /resetDemoData/,
  ];

  const forbiddenUiCopy = [
    /\barpit\b/i,
    /\bmysql\b/i,
    /httprequest/i,
    /jsonformat/i,
    /audit governance/i,
    /audit columns/i,
    /foreign key/i,
    /bool \/ bit/i,
    /\btree view\b/i,
    /\bai rpa\b/i,
    /containertracking/i,
    /httponly cookie/i,
    />\s*ItemName\s*<|&amp;\s*ItemName|placeholder="[^"]*ItemName/i,
  ];

  const walk = (dir, checks) => {
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (fs.statSync(full).isDirectory()) walk(full, checks);
      else if (full.endsWith(".js") || full.endsWith(".mjs")) {
        const content = fs.readFileSync(full, "utf8");
        for (const rx of checks) {
          assert.equal(rx.test(content), false, `Forbidden pattern ${rx} found in ${full}`);
        }
      }
    }
  };

  walk(path.resolve("src"), forbiddenCode);
  walk(path.resolve("src/app"), forbiddenUiCopy);
  walk(path.resolve("src/components"), forbiddenUiCopy);

  // Public registration must never expose Admin self-registration or invite-code fields
  const registerSource = fs.readFileSync(path.resolve("src/app/register/page.js"), "utf8");
  assert.equal(/adminInviteCode/.test(registerSource), false);
  assert.equal(/id:\s*"Admin"/.test(registerSource), false);
});
