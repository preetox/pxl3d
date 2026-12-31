import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import {
  createNewProject,
  migrateProjectData,
  packProjectArchive,
  unpackProjectArchive,
} from "./index.js";

describe("@pxl3d/project-format", () => {
  it("packs and unpacks a .pxl3d project archive preserving data and assets", () => {
    const proj = createNewProject("My Test Scene");
    proj.generation.mode = "galaxy";
    proj.appearance.particleSize = 4.2;
    const dummyImg = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

    const archive = packProjectArchive(proj, {
      sourceImageBytes: dummyImg,
      sourceImageExt: "png",
    });

    const unpacked = unpackProjectArchive(archive);
    expect(unpacked.manifest.format).toBe("pxl3d");
    expect(unpacked.project.name).toBe("My Test Scene");
    expect(unpacked.project.generation.mode).toBe("galaxy");
    expect(unpacked.project.appearance.particleSize).toBeCloseTo(4.2, 3);
    expect(Array.from(unpacked.assets.sourceImageBytes ?? [])).toEqual(Array.from(dummyImg));
    expect(unpacked.warnings).toHaveLength(0);
  });

  it("rejects empty or corrupted archives", () => {
    expect(() => unpackProjectArchive(new Uint8Array(0))).toThrow();
    expect(() => unpackProjectArchive(new Uint8Array([1, 2, 3, 4]))).toThrow();
  });

  it("rejects unsafe path-traversal entries in ZIP archives", () => {
    const badZip = zipSync({
      "../evil.json": strToU8("{}"),
      "manifest.json": strToU8(
        JSON.stringify({
          format: "pxl3d",
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }),
      ),
      "project.json": strToU8(JSON.stringify(createNewProject("Bad"))),
    });
    expect(() => unpackProjectArchive(badZip)).toThrow(/Unsafe archive path/);
  });

  it("rejects archives missing manifest.json or project.json", () => {
    const noManifest = zipSync({ "project.json": strToU8("{}") });
    expect(() => unpackProjectArchive(noManifest)).toThrow(/missing manifest\.json/);

    const noProject = zipSync({
      "manifest.json": strToU8(
        JSON.stringify({
          format: "pxl3d",
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }),
      ),
    });
    expect(() => unpackProjectArchive(noProject)).toThrow(/missing project\.json/);
  });

  it("warns when manifest references a missing source image", () => {
    const proj = createNewProject("Missing Img");
    const zip = zipSync({
      "manifest.json": strToU8(
        JSON.stringify({
          format: "pxl3d",
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          hasSourceImage: true,
        }),
      ),
      "project.json": strToU8(JSON.stringify(proj)),
    });
    const unpacked = unpackProjectArchive(zip);
    expect(unpacked.warnings.length).toBeGreaterThan(0);
  });

  it("migrates partial older projects and rejects unsupported future versions", () => {
    const migrated = migrateProjectData({ name: "Legacy Scene" }, 1);
    expect(migrated.name).toBe("Legacy Scene");
    expect(migrated.generation.mode).toBe("image");
    expect(migrated.effects.length).toBe(18);
    expect(() => migrateProjectData({}, 99)).toThrow(/newer than supported/);
  });
});
