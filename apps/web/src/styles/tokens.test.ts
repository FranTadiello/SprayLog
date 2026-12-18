import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// vitest runs with the package (apps/web) as cwd, both via the workspace script and from the repo root.
const srcDir = join(process.cwd(), "src");

function collectCss(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) Object.assign(out, collectCss(full));
    else if (entry.name.endsWith(".css"))
      out["/src/" + relative(srcDir, full).replaceAll("\\", "/")] = readFileSync(full, "utf8");
  }
  return out;
}

const sources = collectCss(srcDir);

const tokensCss = sources["/src/styles/tokens.css"] ?? "";

/** Returns the declaration body of the first rule whose selector matches `selector` exactly. */
function blockOf(css: string, selector: RegExp): string {
  const match = css.replace(/\/\*[\s\S]*?\*\//g, "").match(new RegExp(`${selector.source}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`block ${selector} not found`);
  return match[1] ?? "";
}

const definedNames = (block: string) => [...block.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map((m) => m[1]!);

const rootNames = definedNames(blockOf(tokensCss, /:root(?!\[)/));
const contrastNames = definedNames(blockOf(tokensCss, /:root\[data-theme="contrast"\]/));

const consumers = Object.entries(sources).filter(([path]) => path !== "/src/styles/tokens.css");

describe("design token contract", () => {
  it("found the stylesheets", () => {
    expect(tokensCss.length).toBeGreaterThan(0);
    expect(rootNames.length).toBeGreaterThan(30);
    expect(consumers.some(([p]) => p.endsWith("base.css"))).toBe(true);
    expect(consumers.filter(([p]) => p.endsWith(".module.css")).length).toBeGreaterThan(0);
  });

  it("has no duplicate token names in a block", () => {
    expect(new Set(rootNames).size).toBe(rootNames.length);
    expect(new Set(contrastNames).size).toBe(contrastNames.length);
  });

  it("the contrast theme only overrides tokens that exist in the default theme", () => {
    const missing = contrastNames.filter((n) => !rootNames.includes(n));
    expect(missing).toEqual([]);
  });

  it("the contrast theme overrides the key colors and borders", () => {
    for (const name of ["--color-text-primary", "--color-bg-page", "--color-border-default", "--border-default"]) {
      expect(contrastNames).toContain(name);
    }
  });

  it("every var(--x) used by components and base.css is defined on :root", () => {
    const undefinedUses: string[] = [];
    for (const [path, css] of consumers) {
      for (const m of css.matchAll(/var\(\s*(--[a-z0-9-]+)/gi)) {
        // Allow component-local custom properties declared in the same file.
        const local = new RegExp(`${m[1]}\\s*:`).test(css);
        if (!rootNames.includes(m[1]!) && !local) undefinedUses.push(`${path}: ${m[1]}`);
      }
    }
    expect(undefinedUses).toEqual([]);
  });

  it("only the contrast block, never components, hard-codes a theme selector", () => {
    for (const [path, css] of consumers) {
      expect(css, path).not.toMatch(/data-theme/);
    }
  });
});
