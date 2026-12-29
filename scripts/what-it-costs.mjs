// Which project spent what, from Cloudflare's own usage records (2026-12-29, the
// author: "how do we know which machine that is, considering we have at least 4
// projects?"). The invoice adds every project together; this does not. It only
// reads. The log is public, so a project outside this repository and Aldershot
// is printed as "another project" and a number, never by name.

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, SINCE, UNTIL } = process.env;
const api = "https://api.cloudflare.com/client/v4";
const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
const day = (d) => d.toISOString().slice(0, 10);
const until = UNTIL || day(new Date());
const since = SINCE || day(new Date(Date.now() - 30 * 86_400_000));

const others = new Map();
const called = (name) => {
  const known = /canopticon|aldershot/i.exec(name)?.[0]?.toLowerCase();
  if (known) return name.toLowerCase();
  if (!others.has(name)) others.set(name, `another project ${others.size + 1}`);
  return others.get(name);
};

async function ask(query, variables = {}) {
  const r = await fetch(`${api}/graphql`, {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json();
  if (j.errors?.length) throw new Error(j.errors.map((e) => e.message.slice(0, 200)).join("; "));
  return j.data;
}

/** The fields one type has, so a query is only written with ones that exist. */
async function fields(type) {
  const d = await ask(
    "query($n: String!) { __type(name: $n) { fields { name type { name ofType { name ofType { name ofType { name } } } } } } }",
    { n: type },
  );
  return new Map(
    (d.__type?.fields ?? []).map((f) => {
      let t = f.type;
      while (t && !t.name) t = t.ofType;
      return [f.name, t?.name];
    }),
  );
}

async function rows(set, dims, sums) {
  const d = await ask(
    `query($a: String!, $s: Date!, $u: Date!) { viewer { accounts(filter: {accountTag: $a}) {
      ${set}(limit: 5000, filter: {date_geq: $s, date_leq: $u}) { dimensions { ${dims.join(" ")} } ${sums} } } } }`,
    { a: account, s: since, u: until },
  );
  return d.viewer.accounts[0][set];
}

const say = async (title, work) => {
  console.log(`\n${title}`);
  try {
    await work();
  } catch (e) {
    console.log(`  not answered: ${String(e.message).replaceAll(account, "(account)")}`);
  }
};

console.log(`${since} to ${until}`);

await say("Machines, hours awake and hours of work", async () => {
  const list = await fetch(`${api}/accounts/${account}/containers/applications`, { headers }).then(
    (r) => r.json(),
  );
  if (!Array.isArray(list.result))
    console.log(`  names not given: ${JSON.stringify(list.errors ?? list).slice(0, 200)}`);
  const apps = new Map((list.result ?? []).map((a) => [a.id, a]));
  const by = new Map();
  for (const r of await rows(
    "containersUsageAdaptiveGroups",
    ["applicationId", "date"],
    "sum { cpuTimeSec allocatedMemory allocatedDisk }",
  )) {
    const id = r.dimensions.applicationId;
    const t = by.get(id) ?? { mem: 0, disk: 0, cpu: 0, days: new Map() };
    t.mem += r.sum.allocatedMemory;
    t.disk += r.sum.allocatedDisk;
    t.cpu += r.sum.cpuTimeSec;
    t.days.set(r.dimensions.date, r.sum.allocatedMemory);
    by.set(id, t);
  }
  for (const [id, t] of [...by].sort((a, b) => b[1].mem - a[1].mem)) {
    const gib = apps.get(id)?.configuration?.memory_mib / 1024 || 12;
    const gibs = t.mem / 2 ** 30;
    const h = (m) => Math.round((m / 2 ** 30 / gib / 3600) * 10) / 10;
    console.log(
      `  ${called(apps.get(id)?.name ?? id)}: ${gib} GiB, ${h(t.mem)} h awake, ${(t.cpu / 3600).toFixed(1)} processor hours, about $${(gibs * 0.0000025).toFixed(2)} of memory`,
    );
    console.log(
      `    ${[...t.days]
        .sort()
        .map(([d, m]) => `${d.slice(5)} ${h(m)}`)
        .join(", ")}`,
    );
  }
});

await say("Workers AI, neurons by model", async () => {
  const account_ = await fields("account");
  const set = [...account_.keys()].find((k) => /^aiInference.*Groups$/.test(k));
  const type = account_.get(set);
  const f = await fields(type);
  const dims = await fields(f.get("dimensions"));
  const sum = await fields(f.get("sum"));
  const neurons = [...sum.keys()].filter((k) => /neuron/i.test(k));
  const by = ["modelId", "scriptName", "scriptTag"].filter((k) => dims.has(k));
  console.log(`  can be split by: ${[...dims.keys()].filter((k) => !/date/i.test(k)).join(", ")}`);
  const tot = new Map();
  for (const r of await rows(set, [...by, "date"], `count sum { ${neurons.join(" ")} }`)) {
    const k = by
      .map((b) => (b === "modelId" ? r.dimensions[b] : called(String(r.dimensions[b]))))
      .join(" ");
    const t = tot.get(k) ?? { n: 0, c: 0, days: new Map() };
    t.n += r.sum[neurons[0]];
    t.c += r.count;
    t.days.set(r.dimensions.date, (t.days.get(r.dimensions.date) ?? 0) + r.sum[neurons[0]]);
    tot.set(k, t);
  }
  for (const [k, t] of [...tot].sort((a, b) => b[1].n - a[1].n)) {
    console.log(
      `  ${k}: ${Math.round(t.n)} neurons ($${((t.n * 0.011) / 1000).toFixed(2)}), ${t.c} calls`,
    );
    console.log(
      `    ${[...t.days]
        .sort()
        .map(([d, n]) => `${d.slice(5)} ${Math.round(n)}`)
        .join(", ")}`,
    );
  }
});

await say("Files kept in R2, by bucket", async () => {
  const d = await ask(
    `query($a: String!, $s: Date!, $u: Date!) { viewer { accounts(filter: {accountTag: $a}) {
      r2StorageAdaptiveGroups(limit: 5000, filter: {date_geq: $s, date_leq: $u}, orderBy: [date_DESC]) {
        dimensions { bucketName date } max { payloadSize objectCount } } } } }`,
    { a: account, s: since, u: until },
  );
  const by = new Map();
  for (const r of d.viewer.accounts[0].r2StorageAdaptiveGroups) {
    const k = r.dimensions.bucketName;
    if (!by.has(k)) by.set(k, { now: r.max, first: r.max });
    by.get(k).first = r.max;
  }
  for (const [k, v] of [...by].sort((a, b) => b[1].now.payloadSize - a[1].now.payloadSize))
    console.log(
      `  ${called(k)}: ${(v.now.payloadSize / 1e9).toFixed(1)} GB in ${v.now.objectCount} files (${(v.first.payloadSize / 1e9).toFixed(1)} GB at the start)`,
    );
});

await say("Workers, processor time by project", async () => {
  const by = new Map();
  for (const r of await rows(
    "workersInvocationsAdaptive",
    ["scriptName"],
    "sum { requests cpuTimeUs }",
  )) {
    const t = by.get(r.dimensions.scriptName) ?? { r: 0, c: 0 };
    t.r += r.sum.requests;
    t.c += r.sum.cpuTimeUs;
    by.set(r.dimensions.scriptName, t);
  }
  for (const [k, v] of [...by].sort((a, b) => b[1].c - a[1].c).slice(0, 12))
    console.log(`  ${called(k)}: ${Math.round(v.c / 1e6)} s, ${v.r} requests`);
});

await say("Now", async () => {
  const d = await ask(
    `query($a: String!) { viewer { accounts(filter: {accountTag: $a}) {
      s: workersInvocationsScheduled(limit: 1000, filter: {scriptName: "canopticon-api", datetime_geq: "2026-12-29T14:00:00Z", datetime_lt: "2026-12-29T23:00:00Z"}) { cron cpuTimeUs datetime status }
      w: workersInvocationsAdaptive(limit: 5000, filter: {scriptName: "canopticon-api", datetime_geq: "2026-12-29T14:00:00Z", datetime_lt: "2026-12-29T23:00:00Z"}) { dimensions { datetimeFifteenMinutes status } sum { requests cpuTimeUs } quantiles { cpuTimeP50 cpuTimeP90 cpuTimeP99 } } } } }`,
    { a: account },
  );
  const a = d.viewer.accounts[0];
  const c = a.s.map((x) => ({ ...x, m: Number(x.datetime.slice(14, 16)) }));
  for (const [n, f] of [["on the half hour", (x) => x.m % 30 === 0], ["other minutes", (x) => x.m % 30 !== 0]]) {
    const v = c.filter(f).map((x) => x.cpuTimeUs / 1000).sort((p, q) => p - q);
    console.log(`  ${n}: ${v.length} runs, ${Math.round(v.reduce((p, q) => p + q, 0) / 1000)}s in all, middle ${v[v.length >> 1]?.toFixed(0)} ms, top ${v.at(-1)?.toFixed(0)} ms`);
  }
  for (const x of a.w.sort((p, q) => (p.dimensions.datetimeFifteenMinutes < q.dimensions.datetimeFifteenMinutes ? -1 : 1)))
    console.log(`  ${x.dimensions.datetimeFifteenMinutes.slice(5, 16)} ${x.dimensions.status} ${x.sum.requests} ${Math.round(x.sum.cpuTimeUs / 1e6)}s p50 ${Math.round(x.quantiles.cpuTimeP50 / 1000)} p90 ${Math.round(x.quantiles.cpuTimeP90 / 1000)} p99 ${Math.round(x.quantiles.cpuTimeP99 / 1000)} ms`);
});
