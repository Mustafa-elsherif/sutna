import { settingsFrom } from "./config.ts";
import { start } from "./start.ts";

try {
  const settings = settingsFrom(process.env);
  const { server, stop } = await start(settings);
  server.listen(settings.PORT, () =>
    console.log(
      JSON.stringify({ at: new Date().toISOString(), say: "open", origin: settings.SUTNA_ORIGIN, port: settings.PORT }),
    ),
  );
  for (const signal of ["SIGTERM", "SIGINT"] as const) {
    process.once(signal, () => {
      // Those who are being answered get ten seconds.
      setTimeout(() => process.exit(1), 10_000).unref();
      void stop().then(() => process.exit(0));
    });
  }
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
