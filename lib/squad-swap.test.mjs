import { parseJumperList, swapInterchange } from "./squad-swap.js";
import assert from "node:assert";

let pass = 0;
const ok = (m) => { pass++; console.log("  ok -", m); };

const pl = (id, name, jumperNumber, status = "DEFAULT") => ({ id, name, status, jumperNumber });
const pos = (id, code, value) => ({ id, name: code, code, display: code, group: "G", value });

const squad = () => ({
  squad: {
    positions: [
      pos(1, "LBP", pl(1021409, "Matilda Dyke", 16)),
      pos(3, "", {}),
      pos(4, "LHB", pl(1033877, "Nalu Brothwell", 11)),
      pos(5, "CHB", pl(1031378, "Holly Ridewood", 10)),
      pos(6, "RHB", pl(1010264, "Alexandra Morcom", 25)),
    ],
    substitute: { min: "0", max: "0", values: [] },
    interchange: {
      min: "5",
      max: "5",
      values: [
        pl(1009857, "Georgia Clarke", 17),
        pl(1010279, "Bess Keaney", 12, "IN"),
        pl(1025587, "Madison Ibrahim", 34, "IN"),
        pl(1005361, "Daria Bannister", 3, "IN"),
        pl(1025565, "Grace Belloni", 7),
      ],
    },
    emergency: { min: "3", max: "3", values: [pl(1021412, "Maggie MacLachlan", 21, "OUT")] },
  },
});

assert.deepEqual(parseJumperList("3-10-11-12-34"), [3, 10, 11, 12, 34]);
assert.deepEqual(parseJumperList(" 3, 10 11 "), [3, 10, 11]);
assert.throws(() => parseJumperList("3-3"), /Duplicate/);
assert.throws(() => parseJumperList("3-x"), /not a jumper/);
ok("parses jumper lists");

const input = squad();
const { data, swaps, after } = swapInterchange(input, "3-10-11-12-34");
const bench = data.squad.interchange.values;
const field = data.squad.positions;
assert.deepEqual(after, [11, 12, 34, 3, 10], "bench slot order preserved");
assert.equal(field[2].value.jumperNumber, 7, "LHB gets Belloni");
assert.equal(field[3].value.jumperNumber, 17, "CHB gets Clarke");
assert.equal(bench[0].name, "Nalu Brothwell");
assert.equal(bench[4].name, "Holly Ridewood");
assert.deepEqual(field[1].value, {}, "empty slot untouched");
assert.equal(swaps.length, 2);
ok("matches the expected swap for 3-10-11-12-34");

assert.equal(input.squad.interchange.values[0].jumperNumber, 17, "input not mutated");
ok("does not mutate input");

assert.equal(swapInterchange(squad(), "17-12-34-3-7").swaps.length, 0);
ok("same set in any order → no swaps");

assert.throws(() => swapInterchange(squad(), "3-10-11-12"), /5 player/);
assert.throws(() => swapInterchange(squad(), "3-10-11-12-99"), /#99 is not on the field/);
assert.throws(() => swapInterchange(squad(), "3-10-11-12-21"), /#21 is not on the field/);
ok("rejects wrong count and unknown/non-field jumpers");

console.log(`\n${pass} checks passed`);
