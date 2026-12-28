const assert = require("node:assert/strict");
require("../crustfuscator_vm_system/deobfuscator.js");

const tool = global.CrustfuscateDeobfuscator;
assert.ok(tool && typeof tool.deobfuscate === "function", "deobfuscator API is registered");

const decoded = tool.deobfuscate(String.raw`local text = "A" .. "\066" .. "C"
local word = string.char(72, 105)`);
assert.match(decoded.code, /"ABC"/, "literal concatenations and decimal escapes fold");
assert.match(decoded.code, /"Hi"/, "constant string.char calls fold");
assert.equal(decoded.stats.stringCharCalls, 1);
assert.equal(decoded.stats.literalConcats, 2);

const keywords = tool.deobfuscate('local text = "end function then else"');
assert.match(keywords.code, /"end function then else"/, "keyword-looking string contents remain strings");

const numbers = tool.deobfuscate("local n = 1..2");
assert.match(numbers.code, /1 \.\. 2/, "number tokens do not consume concatenation operators");

const repeatLoop = tool.deobfuscate("repeat local x = 1 until x == 1");
assert.match(repeatLoop.code, /repeat[\s\S]*until x == 1/, "repeat/until formatting remains paired");

assert.throws(() => tool.deobfuscate(""), /Paste Lua source/i);
assert.throws(() => tool.deobfuscate("x".repeat(2 * 1024 * 1024 + 1)), /2 MB/i);

console.log("deobfuscator tests passed");
