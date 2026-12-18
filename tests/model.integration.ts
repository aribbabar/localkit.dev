import { it, expect } from "vitest";
import { detectEntities, type EntityType } from "../src/lib/redactor";
it("should detect entities using the transformers engine", async () => {
  // Running transformers might take longer and require downloading models
  // We will test it on a shorter text snippet to save time.
  const snippet =
    "My name is John Doe and I live in New York. You can reach me at john.doe@example.com.";
  const entityTypes: EntityType[] = ["name", "location", "email"];

  const entities = await detectEntities(snippet, {
    engine: "transformers",
    entityTypes,
    style: "placeholder",
  });

  for (const entity of entities)
    expect(snippet.slice(entity.start, entity.end)).toBe(entity.text);
  expect(Array.isArray(entities)).toBe(true);

  const typesFound = entities.map((e) => e.type);
  expect(typesFound).toContain("name");
  expect(typesFound).toContain("location");
  expect(typesFound).toContain("email");

  const names = entities.filter((e) => e.type === "name").map((e) => e.text);
  expect(names).toContain("John Doe");

  const locations = entities
    .filter((e) => e.type === "location")
    .map((e) => e.text);
  expect(locations).toContain("New York");
}, 120000);
