const assert = require("node:assert/strict");
const Crustfuscate = require("../crustfuscator_vm_system/crustfuscate.js");

const source = [
  "local ok = (function() return true end)()",
  "if not ok then (nil)() end",
  "local result = (function() return { value = 42 } end)().value",
  'local text = ("abcdef"):sub(2, 4)',
  "print(result, text)",
].join("\n");

for (const profile of ["compact", "balanced", "max"]) {
  const output = Crustfuscate.build(source, {
    profile,
    seed: 123,
    scrambleOpcodes: true,
  });
  assert.doesNotMatch(output, /^--/, profile + " output should not include a banner comment");
  assert.ok(output.length > source.length, profile + " output should be generated");
}

console.log("parenthesized expression tests passed");
