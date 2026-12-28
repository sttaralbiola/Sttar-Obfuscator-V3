"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createServer } = require("./server");

const token = "test-only-token-with-at-least-32-characters";

async function withServer(run) {
  const server = createServer({ accessToken: token });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try {
    await run("http://127.0.0.1:" + address.port);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test("health endpoint reports configured access without exposing the token", async () => {
  await withServer(async base => {
    const response = await fetch(base + "/health");
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.accessConfigured, true);
    assert.equal("token" in body, false);
  });
});

test("token verification distinguishes missing and invalid credentials", async () => {
  await withServer(async base => {
    const missing = await fetch(base + "/api/verify");
    assert.equal(missing.status, 401);

    const invalid = await fetch(base + "/api/verify", {
      headers: { "Authorization": "Bearer " + "x".repeat(40) },
    });
    assert.equal(invalid.status, 403);

    const valid = await fetch(base + "/api/verify", {
      headers: { "Authorization": "Bearer " + token },
    });
    assert.equal(valid.status, 200);
    assert.equal((await valid.json()).authenticated, true);
  });
});

test("accepts the configured 12-character token", async () => {
  const shortToken = "sttaralbiola";
  const server = createServer({ accessToken: shortToken });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try {
    const response = await fetch("http://127.0.0.1:" + address.port + "/api/verify", {
      headers: { "Authorization": "Bearer " + shortToken },
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).authenticated, true);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test("publishing and reading require the bearer token", async () => {
  await withServer(async base => {
    const denied = await fetch(base + "/api/publish", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: "print('hello')",
    });
    assert.equal(denied.status, 401);

    const published = await fetch(base + "/api/publish", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + token,
        "Content-Type": "text/plain; charset=utf-8",
      },
      body: "print('hello')",
    });
    assert.equal(published.status, 200);
    assert.equal((await published.json()).ok, true);

    const fetched = await fetch(base + "/obfuscated.lua", {
      headers: { "Authorization": "Bearer " + token },
    });
    assert.equal(fetched.status, 200);
    assert.equal(await fetched.text(), "print('hello')");
  });
});

test("query-string tokens are not accepted", async () => {
  await withServer(async base => {
    const response = await fetch(base + "/obfuscated.lua?token=" + encodeURIComponent(token));
    assert.equal(response.status, 401);
  });
});

test("output endpoint returns 404 until the first publish", async () => {
  await withServer(async base => {
    const response = await fetch(base + "/obfuscated.lua", {
      headers: { "Authorization": "Bearer " + token },
    });
    assert.equal(response.status, 404);
  });
});
