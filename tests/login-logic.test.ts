import assert from "node:assert/strict";
import test from "node:test";
import { afterLogin, ownsBrowser } from "../src/login-logic.ts";

const url = "https://auth.openai.com/oauth/authorize?state=first";
const ready = { ok: true, hasAccount: true, authorized: true, waitingForBrowser: false,
  authorizationUrl: "", message: "", keyStorage: "" };

test("return navigation only owns the exact Steam login route and request", () => {
  const page = { pathname: "/externalweb", state: { url } };
  assert.equal(ownsBrowser(page, url), true);
  assert.equal(ownsBrowser(page, url + "2"), false);
  assert.equal(ownsBrowser({ ...page, pathname: "/library" }, url), false);
  assert.equal(ownsBrowser(undefined, url), false);
});

test("only a successful account login without enrollment advances to controller", () => {
  const waiting = { ...ready, waitingForBrowser: true, authorizationUrl: url };
  const enroll = { ...ready, authorized: false, loginSucceeded: true };
  assert.equal(afterLogin(waiting, "account", url), "wait");
  assert.equal(afterLogin(waiting, "account", url + "2"), "obsolete");
  assert.equal(afterLogin(enroll, "account", url), "controller");
  assert.equal(afterLogin({ ...enroll, loginSucceeded: false }, "account", url), "return");
  assert.equal(afterLogin({ ...enroll, loginFailed: true }, "account", url), "return");
  assert.equal(afterLogin(enroll, "controller", url), "return");
  assert.equal(afterLogin(ready, "account", url), "return");
});
