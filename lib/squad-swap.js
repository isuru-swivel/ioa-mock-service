// Swap players between the field (positions) and the interchange bench so the
// bench ends up holding exactly the requested jumper numbers.
//
// Whole player objects are moved, so every untouched position and bench slot stays
// put and each player keeps its own status/ids.

export function parseJumperList(input) {
  const parts = String(input ?? "").split(/[\s,\-]+/).filter(Boolean);
  const nums = parts.map((p) => {
    if (!/^\d+$/.test(p)) throw new Error(`"${p}" is not a jumper number.`);
    return Number(p);
  });
  const dupes = nums.filter((n, i) => nums.indexOf(n) !== i);
  if (dupes.length) throw new Error(`Duplicate jumper number(s): ${[...new Set(dupes)].join(", ")}.`);
  return nums;
}

export function swapInterchange(data, wanted) {
  const clone = structuredClone(data);
  const squad = clone?.squad ?? clone;
  const positions = squad?.positions;
  const bench = squad?.interchange?.values;
  if (!Array.isArray(positions) || !Array.isArray(bench)) {
    throw new Error("JSON must contain squad.positions and squad.interchange.values.");
  }

  const target = Array.isArray(wanted) ? wanted : parseJumperList(wanted);
  if (target.length !== bench.length) {
    throw new Error(`Interchange has ${bench.length} player(s) but ${target.length} jumper number(s) were given.`);
  }

  const current = bench.map((p) => p?.jumperNumber);
  const outgoing = bench.map((_, i) => i).filter((i) => !target.includes(current[i]));
  const incoming = target
    .filter((n) => !current.includes(n))
    .map((n) => {
      const idx = positions.findIndex((pos) => pos?.value?.jumperNumber === n);
      if (idx === -1) throw new Error(`Jumper #${n} is not on the field.`);
      return idx;
    })
    .sort((a, b) => a - b);

  // Field players fill the vacated bench slots in position order; bench players
  // fill the vacated positions in ascending jumper-number order.
  const fieldPlayers = incoming.map((idx) => positions[idx].value);
  const benchPlayers = outgoing.map((idx) => bench[idx]).sort((a, b) => a.jumperNumber - b.jumperNumber);
  outgoing.forEach((benchIdx, i) => { bench[benchIdx] = fieldPlayers[i]; });

  const swaps = incoming.map((posIdx, i) => {
    const pos = positions[posIdx];
    const fromBench = benchPlayers[i];
    const fromField = fieldPlayers[i];
    pos.value = fromBench;
    return {
      position: pos.code || pos.name || `#${pos.id}`,
      toBench: { jumperNumber: fromField.jumperNumber, name: fromField.name },
      toField: { jumperNumber: fromBench.jumperNumber, name: fromBench.name },
    };
  });

  return { data: clone, swaps, before: current, after: bench.map((p) => p?.jumperNumber) };
}
