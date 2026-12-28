const assert = require("node:assert/strict");
const Crustfuscate = require("../crustfuscator_vm_system/crustfuscate.js");

// Exercise a realistic large token/AST workload without relying on a specific user script.
const statement = "print(1234567890)\\n";
const source = statement.repeat(Math.ceil((300 * 1024) / statement.length));

assert.ok(Buffer.byteLength(source) >= 300 * 1024);
const output = Crustfuscate.build(source, {
  profile: "compact",
  seed: 824731,
  scrambleOpcodes: true,
});

assert.ok(output.length > 0, "large source should produce output");
assert.doesNotMatch(output, /^--/, "generated output should not include a banner comment");
console.log("large-source regression passed:", Buffer.byteLength(source), "input bytes");
