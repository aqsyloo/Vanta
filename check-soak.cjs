const fs = require("fs"),
  http = require("http"),
  cp = require("child_process"),
  path = require("path");
function summarize(file) {
  const records = fs
    .readFileSync(file, "utf8")
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line));
  const target=records[0].targetMinutes||240;
  const end = records.at(-1),
    samples = records.filter(
      (r) =>
        r.hostAndTreeBytes?.slice(0, 2).filter((n) => Number(n) > 0).length ===
        2,
    );
  const median = (vals) =>
    vals.sort((a, b) => a - b)[Math.floor(vals.length / 2)];
  const mib = (n) => +(n / 1048576).toFixed(2);
  const stats = (index) => {
    const values = samples.map((r) => Number(r.hostAndTreeBytes[index]));
    if (!values.length) return null;
    // Ignore the first ten minutes when comparing the early and late windows.
    const first = median(target>=70?values.slice(10,40):values.slice(1,5)),
      last = median(values.slice(target>=70?-30:-4));
    return {
      peak: mib(Math.max(...values)),
      earlyMedian: first ? mib(first) : null,
      lateMedian: mib(last),
      delta: first ? mib(last - first) : null,
    };
  };
  const complete =
    end.code === 0 &&
    end.elapsed >= target*60000 &&
    end.ticks >= target*1.75 &&
    samples.length >= Math.floor(target*11/12);
  return {
    build: records[0].build,
    targetMinutes:target,
    complete,
    samples: samples.length,
    requests: end.ticks,
    minutes: Math.floor(
      (Date.parse(end.time) - Date.parse(records[0].time)) / 60000,
    ),
    hostMiB: stats(0),
    treeMiB: stats(1),
  };
}
if (process.argv[2]) {
  const summary = summarize(process.argv[2]);
  console.log(JSON.stringify(summary, null, 2));
  process.exit(summary.complete ? 0 : 1);
}
const targetMinutes=Number(process.env.VANTA_SOAK_MINUTES||240);
if(!Number.isInteger(targetMinutes)||targetMinutes<10||targetMinutes>1440)throw Error("Invalid test duration");
const root = fs.mkdtempSync(path.resolve("qa-soak-")),
  env = { ...process.env, LOCALAPPDATA: root };
const start = Date.now(),
  out = path.resolve("qa-phantom-soak-" + start + ".log");
console.log(out);
const log = (data) =>
  fs.appendFileSync(
    out,
    JSON.stringify({ time: new Date().toISOString(), ...data }) + "\n",
  );
for (const f of ["WebView2Loader.dll", "vanta.exe"])
  fs.copyFileSync(path.join(process.env.CARGO_TARGET_DIR || "target","release",f), path.join(root, f));
let ticks = 0,
  app,
  monitor;
const server = http
  .createServer((req, res) => {
    if (req.url === "/") ticks++;
    res.setHeader("Content-Type", "text/html");
    res.end(
      "<title>VANTA stability</title><p>Local stability test</p><script>setTimeout(()=>location.reload(),30000)</script>",
    );
  })
  .listen(0, "127.0.0.1", () => {
    let dir = path.join(root, "VantaBrowser");
    fs.mkdirSync(dir);
    fs.writeFileSync(
      path.join(dir, "library.json"),
      JSON.stringify({
        updates: false,
        auto: false,
        filters: false,
        lang: "en",
        seenBuild: fs.readFileSync("src/release.ts","utf8").match(/build = "([^"]+)"/)[1],
        onboard: true,
      }),
    );
    app = cp.spawn(
      path.join(root, "vanta.exe"),
      ["http://127.0.0.1:" + server.address().port + "/"],
      { windowsHide: true, env, cwd: root },
    );
    log({
      targetMinutes,
      pid: app.pid,
      root,
      build: require("crypto")
        .createHash("sha256")
        .update(fs.readFileSync(path.join(root, "vanta.exe")))
        .digest("hex"),
    });
    app.on("exit", (code) => {
      log({ code, ticks, elapsed: Date.now() - start });
      const summary = summarize(out);
      console.log(JSON.stringify(summary, null, 2));
      process.exit(summary.complete ? 0 : 1);
    });
    function poll() {
      let stop = Date.now() - start >= targetMinutes * 60 * 1000;
      const report = cp.spawnSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-Command",
          `$p=Get-Process -Id ${app.pid};if($p.Path -eq (Join-Path $env:LOCALAPPDATA 'vanta.exe')){$list=Get-CimInstance Win32_Process; $ids=@($p.Id);for($level=0;$level -lt 5;$level++){ $ids+=@($list | Where-Object {$_.ParentProcessId -in $ids -and $_.ProcessId -notin $ids}|ForEach-Object {$_.ProcessId}) };$p.PrivateMemorySize64;($list | Where-Object {$_.ProcessId -in $ids} |Measure-Object -Property PrivatePageCount -Sum).Sum;${stop ? "$p.CloseMainWindow()" : ""}}`,
        ],
        { env, windowsHide: true, timeout: 12000 },
      );
      log({
        ticks,
        hostAndTreeBytes: String(report.stdout).trim().split(/\s+/),
      });
      if (stop) {
        clearInterval(monitor);
        server.close();
        setTimeout(() => {
          if (app.exitCode === null) app.kill();
        }, 15000);
      }
    }
    setTimeout(poll, 7000);
    monitor = setInterval(poll, 60000);
  });
