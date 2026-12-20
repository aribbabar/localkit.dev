export function profileSample() {
  const rows = Array.from({ length: 1200 }, (_, i) => {
    const x = ((i * 137) % 1201) / 1201;
    return [
      "AC-" + (10000 + i),
      i % 7 === 0
        ? ""
        : Math.round(
            12 +
              85 *
                (x + ((i * 71) % 1193) / 1193 + ((i * 43) % 1187) / 1187) **
                  1.5,
          ),
      ["Pro", "Team", "Pro", "Free", "Pro", "Team", "Free"][i % 7],
      i % 13 === 0
        ? ""
        : ["London", "Berlin", "Austin", "Lagos", "Madrid"][i % 5],
      1 + Math.floor(49 * x * x * x),
      i % 11 === 0 ? "" : 1 + Math.floor(90 * (1 - x) ** 2),
      i % 5 !== 0,
      "2026-0" + ((i % 9) + 1) + "-" + String((i % 28) + 1).padStart(2, "0"),
    ].join(",");
  });
  return [
    "Customer ID,Monthly spend,Plan,City,Seats,Days inactive,Active,Signup date",
    ...rows,
    ...rows.slice(0, 24),
  ].join("\n");
}
