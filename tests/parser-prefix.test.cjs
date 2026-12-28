const assert = require("node:assert/strict");
const Crustfuscate = require("../crustfuscator_vm_system/crustfuscate.js");

const source = [
  "local ok = (function() return true end)()",
  "if not ok then (nil)() end",
  "local result = (function() return { value = 42 } end)().value",
  'local text = ("abcdef"):sub(2, 4)',
  "print(result, text)",
].join("\n  assert.doesNotMatch(output, /^--/);