import { readFileSync } from "node:fs";
import vm from "node:vm";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  catalog13,
  commands13,
  compact,
  destinationFor,
  navGroup,
  pinned13,
  quick13,
  titles13,
  toolbar13,
} from "./src/nav.ts";
const tr = (a, b) => a;
const names = {
  ...titles13(tr),
  log: "История",
  media: "Медиа",
  tools: "Инструменты",
  settings: "Настройки",
  journal: "Блокнот",
  solar: "Солнечная система",
  downloads: "Загрузки",
  stars: "Закладки",
  translate: "Перевод",
  welcome: "Знакомство",
  diagnostics: "Диагностика",
  pdf: "Чтение PDF",
  import7: "Перенос данных",
};
test("Menu has eight shortcuts and each discoverable action belongs to one category", () => {
  const keys = commands13(names, "", false);
  assert.equal(quick13.length, 8);
  assert(quick13.every((k) => keys.includes(k)));
  const groups = catalog13(keys, tr);
  assert.equal(groups.length, 7);
  assert.deepEqual(groups.flatMap((g) => g.ids).sort(), keys.slice().sort());
  assert.equal(keys.length, 62);
  for (const key of ["flow36","tools35","apps35","files32","actions31","universe30","clipboard30","timeline30"]) assert(keys.includes(key));
  const privateKeys = commands13(names, "", true);
  for (const key of ["flow36","tools35","apps35","files32","universe30","clipboard30","timeline30"]) assert(!privateKeys.includes(key));
  assert.ok(keys.includes("trails24"));
  for (const key of [
    "phantom",
    "control",
    "ultimate",
    "clean",
    "changes",
    "boost",
  ])
    assert(!keys.includes(key));
});
test("Search prefers the exact action and retains previous names", () => {
  const cases = {
    tabs: "tabs",
    media: "media",
    Вкладки: "tabs",
    "All tabs": "tabs",
    "VANTA Infinity": "infinity",
    "Phantom · Spectre": "command",
    "VANTA Ultimate": "settings",
    clean: "library",
    "VANTA Clean": "tabs",
    "VANTA Drop": "connect",
    "VANTA Rewind": "replay",
    "VANTA Lens": "capture",
    "VANTA Audio": "sound",
    "VANTA Split":"split",
    "VANTA Profiles":"settings",
    "VANTA Boost": "gaming",
    "Лаборатория производительности": "performance",
    "studio 3.0": "gallery",
    "Tab Universe": "universe30",
    "Машина времени": "timeline30",
    "Буфер обмена": "clipboard30",
    "Argus": "performance",
    "HyperGlass": "configure",
    "prisma": "downloads",
    "проводник": "files32",
    "Screenshot Studio": "capture",
    Ctrl: "",
    "Время на сайтах": "pulse",
    "VANTA Hub": "hub",
  };
  for (const [q, target] of Object.entries(cases))
    assert.equal(commands13(names, q, false)[0] || "", target, q);
  assert.equal(destinationFor("control"), "command");
  assert.equal(destinationFor("boost"), "gaming");
  assert.equal(destinationFor("journal"), "journal");
});
test("Private navigation does not advertise stored history or recent tabs", () => {
  for (const key of ["log", "offline", "rewind", "pulse"]) {
    assert(!commands13(names, "", true).includes(key));
    assert(!commands13(names, names[key], true).includes(key));
    assert(!navGroup("library", true).includes(key));
    assert(!navGroup("tabs", true).includes(key));
  }
});
test("Toolbar keeps command access and respects migrated order, visibility and disabled actions", () => {
  assert.deepEqual(pinned13(null), compact.pinned);
  assert.deepEqual(
    pinned13({
      toolbar: ["boost", "tabs", "downloads", "command"],
      hidden: ["downloads"],
    }),
    ["boost", "tabs"],
  );
  assert.deepEqual(
    pinned13({
      pinned: ["media", "media", "settings", "command", "unknown", 42],
    }),
    ["media", "settings"],
  );
  assert.deepEqual(pinned13({ pinned: [] }), []);
  assert.equal(toolbar13(compact.pinned, [], "ru", "ru", false).length, 5);
  assert.deepEqual(toolbar13([], [], "en", "de", true), [
    "translate",
    "media",
    "command",
  ]);
  assert.deepEqual(toolbar13(["media"], ["translate"], "en", "de", true), [
    "media",
    "command",
  ]);
  for (const id of commands13(names, "", false))
    assert.deepEqual(pinned13({ pinned: [id] }), [id]);
});
test("Peek waits for a trusted Shift transition and translation uses only a short language tag", () => {
  const events = {},
    messages = [];
  const ctx = {
    document: { documentElement: { lang: "fr-CA" } },
    navigator: {},
    ipc: { postMessage: (value) => messages.push(value) },
    addEventListener: (key, handler) => {
      events[key] = handler;
    },
  };
  ctx.top = ctx.window = ctx;
  vm.runInNewContext(readFileSync("src/activity.js", "utf8"), ctx);
  events.keydown({ key: "Shift", isTrusted: false });
  events.keydown({ key: "Shift", isTrusted: true, repeat: true });
  events.keydown({ key: "x", isTrusted: true });
  assert.deepEqual(messages, []);
  events.keydown({ key: "Shift", isTrusted: true });
  events.DOMContentLoaded();
  ctx.document.documentElement.lang = "invalid";
  events.DOMContentLoaded();
  assert.deepEqual(messages, ["peek-shift", "lang:fr"]);
});
