import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { settingsFrom } from "../src/config.ts";

const real = {
  SUTNA_ORIGIN: "https://sutna.example/",
  SUTNA_TENANT: "11111111-2222-4333-8444-555555555555",
  SUTNA_CLIENT: "c",
  SUTNA_SECRET: "s",
  SUTNA_DOMAINS: "sut.edu.eg, std.sut.edu.eg",
};

test("a whole set of settings is read", () => {
  expect(settingsFrom(real)).toMatchObject({
    SUTNA_ORIGIN: "https://sutna.example",
    SUTNA_DOMAINS: ["sut.edu.eg", "std.sut.edu.eg"],
    SUTNA_DEMO: false,
    PORT: 8080,
  });
});

test("a secret may be a file", () => {
  const file = join(mkdtempSync(join(tmpdir(), "sutna-")), "secret");
  writeFileSync(file, "from a file\n");
  expect(settingsFrom({ ...real, SUTNA_SECRET: undefined, SUTNA_SECRET_FILE: file }).SUTNA_SECRET).toBe("from a file");
});

test("what is left empty was not given", () => {
  const empty = { SUTNA_TENANT: "", SUTNA_CLIENT: "", SUTNA_SECRET: "", SUTNA_PUSH_PUBLIC: "", DATABASE_URL: "" };
  expect(settingsFrom({ ...empty, SUTNA_DEMO: "true" }).DATABASE_URL).toBeUndefined();
  expect(() => settingsFrom(empty)).toThrow(/Nobody could sign in/);
});

test("settings that would leave the door open, or shut to everyone, do not start", () => {
  expect(() => settingsFrom({})).toThrow(/Nobody could sign in/);
  expect(() => settingsFrom({ ...real, SUTNA_SECRET: "" })).toThrow();
  expect(() => settingsFrom({ ...real, SUTNA_DEMO: "true" })).toThrow(/cannot stand beside/);
  expect(() => settingsFrom({ ...real, SUTNA_DOMAINS: "" })).toThrow(/SUTNA_DOMAINS/);
  expect(() => settingsFrom({ ...real, SUTNA_ORIGIN: "http://sutna.example" })).toThrow(/https/);
  expect(settingsFrom({ SUTNA_DEMO: "true" }).SUTNA_DEMO).toBe(true);
});
