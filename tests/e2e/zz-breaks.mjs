// Applies one bug at a time to a throwaway copy, runs the tests that should reject it, restores it.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const run = (files, name) => {
  const out = spawnSync("node", ["node_modules/vitest/vitest.mjs", "run", ...files, ...(name ? ["-t", name] : [])], { encoding: "utf8", env: Object.fromEntries(Object.entries({ ...process.env, CI: "1" }).filter(([k]) => !/^(VITEST|PLAYWRIGHT|PW_|TEST_|INFINITARY_)/.test(k))), timeout: 400_000 });
  const text = (out.stdout + out.stderr).replace(/\x1b\[[0-9;]*m/g, "");
  return { ok: out.status === 0, lines: text.split("\n").filter((l) => /^\s*(Tests|FAIL|×)|AssertionError|Error: /.test(l.trim())).slice(0, 12), text };
};
const S = "src/core/secrets/", RULE = S + "give.places.rule.test.ts", PL = S + "give.places.test.ts", AX = "src/core/axi/secretAskStatus.test.ts", GA = "src/core/integrations/providers/mcp/givenApps.test.ts", CU = "src/core/pi/customApiKeys.test.ts", TO = "src/core/pi/secretTools.test.ts", WK = "src/core/orchestrator/wakes.words.crewmate.test.ts";
const breaks = [
  ["rule: the target is not compared again", S + "give.ts", "const stands = placeStands(target);", "const stands = () => true;", [RULE]],
  ["rule: the asker hears the value", S + "give.ts", "kept.ended = { ...kept.named, state: ENDED[receipt.state] };", "kept.ended = { ...kept.named, secret: `invented-${kept.named.secret}`, state: ENDED[receipt.state] };", [RULE]],
  ["rule: a key goes to another header", "src/core/usageReport/usageConnection.ts", "            name: field,\n            value: value.toString", "            name: \"x-other-key\",\n            value: value.toString", [RULE]],
  ["place: the press keeps the key without trying it (search)", "src/core/search/searchKeys.ts", 'if (!tried.searched) throw new Error("The service did not take the key.");', "", [PL], "web-search"],
  ["place: the replaced copy is not forgotten (search)", "src/core/search/searchKeys.ts", "if (replaced) await deps.keys.forgetHidden(replaced).catch(() => false);\n        },\n      };", "},\n      };", [PL], "web-search"],
  ["place: an app's secret is not marked raw", "src/core/integrations/providers/mcp/ownAppPlace.ts", ", rawKey: true as const }", " }", [PL], "mcp-app"],
  ["place: an app given before its sign-in is not marked raw", "src/core/integrations/providers/mcp/givenApps.ts", "ownApp: true,\n    rawKey: true,", "ownApp: true,", [PL], "mcp-app"],
  ["place: an unread name is ignored", S + "keyPlaces.ts", "if (unread !== undefined) return refusedAt(found, `it has no ${unread}`);", "", [PL], "naming where"],
  ["given apps: never swept by age", "src/core/integrations/providers/mcp/givenApps.ts", "now - app.givenAt > UNUSED_MS ||", "", [GA]],
  ["given apps: a used one stays", "src/core/integrations/providers/mcp/givenApps.ts", "if (left.length < this.all().length) this.write(left);", "", [GA]],
  ["given apps: the earlier secret stays", "src/core/integrations/providers/mcp/givenApps.ts", "if (before) await this.keys()?.forgetHidden(before.clientKey);", "", [GA]],
  ["given apps: an unreadable file is written over", "src/core/integrations/providers/mcp/givenApps.ts", 'return (error as NodeJS.ErrnoException).code === "ENOENT" ? [] : undefined;', "return [];", [GA]],
  ["command: --to takes text only", "src/core/axi/secretsCommands.ts", 'to = mapping(String(args.flags["--to"]), "with");', 'to = mapping(String(args.flags["--to"]));', [AX], "another key field"],
  ["command: a setting named twice passes", "src/core/axi/secretsCommands.ts", "if (strings.length !== stringsIn(parsed)) invalid();", "void strings;", [AX], "another key field"],
  ["older home: a place is sent anyway", "src/core/helper/secretUses.ts", '"place" in copied.to && !takesPlaces', "false", [AX], "carries the same ask"],
  ["tool: with is dropped", "src/core/pi/secretTools.ts", '"field", "with"]', '"field"]', [TO], "another key field"],
  ["wake: a service's give reads as a program's", "src/core/orchestrator/deliveryWakes.ts", "if (ended.place) {", "if (false as boolean) {", [WK], "secrets-give-ended"],
  ["custom API: the removed connection's copy stays", "src/core/pi/customApiAccounts.ts", "for (const ref of refsOf(live?.stored.kept)) this.keptValues?.forget(ref);", "", [CU], "forgets its copy"],
  ["owner: an ask with no settings carries empty ones", "src/core/secrets/give.ts", "...(Object.keys(settings).length === 0 ? {} : { with: settings }),", "with: settings,", [CU], "saved custom API"],
  ["custom API: a new key waits for the old one", "src/core/pi/customApiAccounts.ts", "if (key || header) await this.unlock(live);", "void [key, header]; await this.unlock(live);", [CU], "while Secrets cannot open"],
  ["custom API: stated limits are dropped", "src/core/pi/customApiKeys.ts", "models: models.map((id) => ({ id, ...limits })),", "models: models.map((id) => ({ id, context: 0, output: 0 })),", [CU], "token limits"],
];
const whole = run([RULE, PL, AX, GA, CU, TO, WK, "src/core/axi/secretsCommands.test.ts"]);
console.log(`${whole.ok ? "PASS" : "FAIL"} · unbroken\n${whole.lines.join("\n")}`);
if (!whole.ok) console.log(whole.text.slice(-6000));
if (!whole.ok) process.exit(1);
const only = process.argv[2];
for (const [label, file, from, to, tests, name] of breaks) {
  if (from === null || (only && !label.includes(only))) continue;
  const before = readFileSync(file, "utf8");
  if (before.split(from).length !== 2) { console.log(`SKIP ${label}: ${before.split(from).length - 1} matches`); continue; }
  writeFileSync(file, before.replace(from, () => to));
  try { const r = run(tests, name); console.log(`${r.ok ? "NOT CAUGHT" : /Tests\s+.*\d+ failed/.test(r.text) ? "caught" : "DID NOT RUN"} · ${label}\n${r.lines.join("\n")}\n`); }
  finally { writeFileSync(file, before); }
}
