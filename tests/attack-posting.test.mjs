import assert from "node:assert/strict";
import test from "node:test";
import { AttackReviewManager as Reviews } from "../scripts/hardwipe-attacks.js";

function fixture(t) {
  const post = Promise.withResolvers();
  const links = [];
  const card = {
    id: "qa", async setFlag(_scope, key, value) {
      if (key === "attackReview") this.state = value;
      if (key === "attackReview.reviewMessageId") {
        this.state.reviewMessageId = value;
        links.push(value);
      }
    },
    getFlag() { return this.state; }
  };
  const target = { actor: {}, document: { uuid: "Token.test" } };
  const flow = {
    chatCard: card, actor: {}, activity: { attack: {}, hasDamage: true },
    targets: new Set([target]), hitTargets: new Set(), hitTargetsEC: new Set(), attackTotal: 15,
    async displayDamageRolls() { this.displayed = true; }
  };
  globalThis.game = {
    user: { id: "player" }, users: { activeGM: { id: "gm" } }, settings: { get: () => true },
    messages: new Map([[card.id, card]]), i18n: { localize: key => key }
  };
  globalThis.ui = { notifications: { error() {} } };
  globalThis.foundry = { utils: { deepClone: structuredClone } };
  Reviews._socket = { executeAsGM: () => post.promise };
  t.after(() => {
    Reviews._pending.clear();
    Reviews._socket = null;
    delete globalThis.game;
    delete globalThis.ui;
    delete globalThis.foundry;
  });
  return { flow, card, post, links };
}

test("staging requires a reachable GM and a fresh targeted workflow", t => {
  const { flow } = fixture(t);
  assert.equal(Reviews._canBatch(flow), true);
  game.users.activeGM = null;
  assert.equal(Reviews._canBatch(flow), false);
  game.user.isGM = true;
  assert.equal(Reviews._canBatch(flow), true);
  flow.targets.clear();
  assert.equal(Reviews._canBatch(flow), false);
});

test("untargeted automatic attacks can share one card without opening a review", t => {
  const { flow } = fixture(t);
  game.users.activeGM = null;
  assert.equal(Reviews._canStageWeapon(flow), false);
  flow.targets.clear();
  assert.equal(Reviews._canStageWeapon(flow), true);
  assert.equal(Reviews.isReviewedWorkflow(flow), false);
  for (const opt of [{ hardwipeDirectWall: {} }, { workflowOptions: { hardwipeDirectWall: true } },
    { hardwipeAttack: {} }, { aborted: true }, { rollOptions: { rollToggle: true } }, { activity: {} }]) {
    assert.equal(Reviews._canStageWeapon({ ...flow, ...opt }), false);
  }
});

test("an unpublished weapon posts only after its actual combined card is saved", async t => {
  const { flow, card, post, links } = fixture(t);
  game.messages.clear();
  const saved = Promise.withResolvers();
  let flags, posted = false;
  Reviews._socket.executeAsGM = () => { posted = true; return post.promise; };
  flow.unpublishedCard = flow.chatCard = { id: card.id };
  flow.batchingAttackCard = true;
  flow.queueAttackCardFlags = (_scope, data) => { flags = data; return saved.promise; };
  flow.displayDamageRolls = async () => {
    assert.equal(posted, false);
    card.state = flags.attackReview;
    game.messages.set(card.id, card);
    flow.chatCard = card;
    delete flow.unpublishedCard;
    saved.resolve();
  };
  await Reviews._onHitsChecked(flow);
  const hold = Reviews._holdForDamage(flow);
  post.resolve("private");
  await Reviews._pending.get(card.id).posting;
  assert.equal(posted, true);
  assert.deepEqual(links, ["private"]);
  Reviews._resolveLocal(card.id, {}, flow.hardwipeAttack.key);
  await hold;
  assert.equal(card.state.status, "resolved");
});

test("a reroll waiting for publication writes to the newly stored weapon", async t => {
  const { flow, card, post } = fixture(t);
  game.messages.clear();
  const saved = Promise.withResolvers();
  flow.unpublishedCard = flow.chatCard = { id: card.id };
  flow.queueAttackCardFlags = () => saved.promise;
  await Reviews._onHitsChecked(flow);
  flow.attackTotal++;
  await Reviews._onHitsChecked(flow);
  flow.chatCard = card;
  delete flow.unpublishedCard;
  game.messages.set(card.id, card);
  saved.resolve();
  post.resolve("rerolled");
  await Reviews._pending.get(card.id).posting;
  assert.equal(card.state.reviewMessageId, "rerolled");
  assert.equal(card.state.attackKey, flow.hardwipeAttack.key);
});

test("a cancelled or missing creation cannot approve damage or leave a waiter", async t => {
  const { flow, card } = fixture(t);
  game.messages.clear();
  flow.unpublishedCard = card;
  flow.flushAttackCard = async () => { flow.chatCard = undefined; delete flow.unpublishedCard; };
  await Reviews._onHitsChecked(flow);
  await Reviews._pending.get(card.id).posting;
  assert.equal(Reviews._pending.size, 0);
  assert.equal(flow.aborted, true);
  assert.equal(flow.hitTargets.size, 0);
  assert.equal(card.state, undefined);
});

test("abandoning an in-flight weapon cannot write to a late card", async t => {
  const { flow, card } = fixture(t);
  game.messages.clear();
  flow.unpublishedCard = card;
  const saved = Promise.withResolvers();
  flow.flushAttackCard = () => saved.promise;
  await Reviews._onHitsChecked(flow);
  const { posting } = Reviews._pending.get(card.id);
  Reviews._abandon(card.id);
  game.messages.set(card.id, card);
  saved.resolve();
  await posting;
  assert.equal(card.state, undefined);
  assert.equal(flow.aborted, true);
});

test("a durable pending preview can precede review delivery but failure aborts application", async t => {
  const { flow, post } = fixture(t);
  await Reviews._onHitsChecked(flow);
  const hold = Reviews._holdForDamage(flow);
  assert.equal(flow.hitTargets.size, 1);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(flow.displayed, true);
  assert.equal(flow.chatCard.state.status, "pending");
  post.resolve(null);
  await hold;
  assert.equal(flow.aborted, true);
  assert.equal(flow.chatCard.state.status, "pending");
  assert.equal(flow.hitTargets.size, 0);
});

test("late review completion cannot overwrite a reroll or approve its damage", async t => {
  const { flow, post, links, card } = fixture(t);
  await Reviews._onHitsChecked(flow);
  const oldKey = flow.hardwipeAttack.key;
  flow.attackTotal++;
  Reviews._socket.executeAsGM = async () => "new";
  const reroll = Reviews._onHitsChecked(flow);
  post.resolve("old");
  await reroll;
  await Reviews._pending.get(card.id).posting;
  assert.deepEqual(links, ["new"]);
  assert.equal(Reviews._resolveLocal(card.id, {}, oldKey), null);
  assert.equal(Reviews._pending.get(card.id).settled, false);
});

test("a deleted card cannot be relinked by an in-flight approval", async t => {
  const { flow, card, post, links } = fixture(t);
  await Reviews._onHitsChecked(flow);
  const pending = Reviews._pending.get(card.id);
  Reviews._abandon(card.id);
  post.resolve("late");
  await pending.posting;
  assert.deepEqual(links, []);
  assert.equal(flow.aborted, true);
});

test("approval before the link is durable keeps the workflow blocked until both writes finish", async t => {
  const { flow, card, post } = fixture(t);
  const saved = Promise.withResolvers(), linked = Promise.withResolvers();
  const write = card.setFlag.bind(card);
  card.setFlag = async (scope, key, value) => {
    if (key === "attackReview") await saved.promise;
    if (key === "attackReview.reviewMessageId") await linked.promise;
    return write(scope, key, value);
  };
  await Reviews._onHitsChecked(flow);
  const hold = Reviews._holdForDamage(flow);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(flow.displayed, undefined);
  saved.resolve();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(flow.displayed, true);
  post.resolve("review");
  assert.equal(Reviews._resolveLocal(card.id, { "Token.test": "miss" }, flow.hardwipeAttack.key), true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(card.state.status, "pending");
  assert.equal(flow.hitTargets.size, 1);
  linked.resolve();
  await hold;
  assert.equal(card.state.status, "resolved");
  assert.equal(flow.hitTargets.size, 0);
  assert.equal(Reviews._pending.size, 0);
});

test("a failed stale save never releases a reroll waiting on its own review", async t => {
  const { flow, card, post } = fixture(t);
  const first = Promise.withResolvers();
  const write = card.setFlag.bind(card);
  card.setFlag = (...args) => { card.setFlag = write; return first.promise; };
  await Reviews._onHitsChecked(flow);
  let released = false;
  const hold = Reviews._holdForDamage(flow).then(() => { released = true; });
  flow.attackTotal++;
  await Reviews._onHitsChecked(flow);
  first.reject(new Error("old"));
  post.resolve("fresh");
  await Reviews._pending.get(card.id).posting;
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(released, false);
  assert.equal(card.state.reviewMessageId, "fresh");
  Reviews._resolveLocal(card.id, {}, flow.hardwipeAttack.key);
  await hold;
  assert.equal(card.state.status, "resolved");
});

test("replacing a workflow on the same card aborts the old one and creates its own waiter", async t => {
  const { flow, card, post } = fixture(t);
  await Reviews._onHitsChecked(flow);
  const hold = Reviews._holdForDamage(flow);
  const next = { ...flow, attackTotal: 18, hitTargets: new Set() };
  await Reviews._onHitsChecked(next);
  await hold;
  assert.equal(flow.aborted, true);
  assert.equal(Reviews._pending.get(card.id).workflow, next);
  post.resolve("new");
  await Reviews._pending.get(card.id).posting;
  assert.equal(card.state.status, "pending");
  assert.equal(next.aborted, undefined);
});

test("a cached Midi card must not be used to verify persisted review state", async t => {
  const { flow, card, post } = fixture(t);
  flow.chatCard = { ...card, getFlag: () => undefined };
  await Reviews._onHitsChecked(flow);
  const hold = Reviews._holdForDamage(flow);
  post.resolve("linked");
  await Reviews._pending.get(card.id).posting;
  assert.equal(card.state.reviewMessageId, "linked");
  Reviews._resolveLocal(card.id, {}, flow.hardwipeAttack.key);
  await hold;
  assert.equal(card.state.status, "resolved");
  assert.equal(flow.aborted, undefined);
});

test("a silently dropped review link cannot release an early GM decision", async t => {
  const { flow, card, post } = fixture(t);
  const write = card.setFlag.bind(card);
  t.mock.method(console, "warn", () => {});
  card.setFlag = async (...args) => args[1] === "attackReview.reviewMessageId" ? undefined : write(...args);
  await Reviews._onHitsChecked(flow);
  await Reviews._pending.get(card.id).saved;
  const hold = Reviews._holdForDamage(flow);
  Reviews._resolveLocal(card.id, {}, flow.hardwipeAttack.key);
  post.resolve("missing");
  await hold;
  assert.equal(flow.aborted, true);
  assert.equal(flow.hitTargets.size, 0);
  assert.equal(card.state.status, "pending");
});

test("no active GM stops the workflow before preview", async t => {
  const { flow, card } = fixture(t);
  game.users.activeGM = null;
  await Reviews._onHitsChecked(flow);
  await Reviews._holdForDamage(flow);
  assert.equal(flow.aborted, true);
  assert.equal(flow.displayed, undefined);
  assert.equal(Reviews._pending.has(card.id), false);
});

test("a combined card saves pending status with damage before posting the private review", async t => {
  const { flow, card, post } = fixture(t);
  const commit = Promise.withResolvers();
  let flags, requested = false;
  Reviews._socket.executeAsGM = () => { requested = true; return post.promise; };
  flow.batchingAttackCard = true;
  flow.queueAttackCardFlags = (_scope, data) => { flags = data; return commit.promise; };
  flow.displayDamageRolls = async () => {
    assert.equal(requested, false);
    assert.equal(flags.attackReview.status, "pending");
    card.state = flags.attackReview;
    commit.resolve();
  };
  await Reviews._onHitsChecked(flow);
  const hold = Reviews._holdForDamage(flow);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requested, true);
  post.resolve("linked");
  await Reviews._pending.get(card.id).posting;
  assert.equal(card.state.status, "pending");
  Reviews._resolveLocal(card.id, {}, flow.hardwipeAttack.key);
  await hold;
  assert.equal(card.state.status, "resolved");
});

test("a timer flush in flight must finish before a separate damage update", async t => {
  const { flow, card, post } = fixture(t);
  const commit = Promise.withResolvers();
  let flags;
  flow.queueAttackCardFlags = (_scope, data) => { flags = data; return commit.promise; };
  await Reviews._onHitsChecked(flow);
  flow.batchingAttackCard = false;
  const hold = Reviews._holdForDamage(flow);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(flow.displayed, undefined);
  card.state = flags.attackReview;
  commit.resolve();
  post.resolve("linked");
  await Reviews._pending.get(card.id).posting;
  assert.equal(flow.displayed, true);
  Reviews._resolveLocal(card.id, {}, flow.hardwipeAttack.key);
  await hold;
  assert.equal(card.state.status, "resolved");
});
