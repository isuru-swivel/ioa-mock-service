import { tokenizeJson } from "./json-tokens.js";
import assert from "node:assert";

let pass = 0;
const ok = (m) => { pass++; console.log("  ok -", m); };

const sample = JSON.stringify(
  { id: 12, name: "Say \"hi\" 42", ratio: -1.5e3, live: true, off: false, note: null, list: [0, "x"], empty: {} },
  null,
  2
);
const tokens = tokenizeJson(sample);

assert.equal(tokens.map((t) => t.text).join(""), sample);
ok("tokens reproduce the input exactly");

const of = (type) => tokens.filter((t) => t.type === type).map((t) => t.text);
assert.deepEqual(of("key"), ['"id"', '"name"', '"ratio"', '"live"', '"off"', '"note"', '"list"', '"empty"']);
assert.deepEqual(of("string"), ['"Say \\"hi\\" 42"', '"x"']);
assert.deepEqual(of("number"), ["12", "-1500", "0"]);
assert.deepEqual(of("boolean"), ["true", "false"]);
assert.deepEqual(of("null"), ["null"]);
ok("classifies keys, strings (with escapes and digits), numbers, booleans, null");

assert.deepEqual(tokenizeJson(""), []);
ok("empty input");

console.log(`\n${pass} checks passed`);
