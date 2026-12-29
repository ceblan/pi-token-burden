import { currentPromptSections, inRoam } from "./roam.js";

describe("inRoam()", () => {
  it("is true only inside the carlos.piext extension host", () => {
    expect(inRoam()).toBeFalsy();

    vi.stubEnv("PIEXT_AGENT_DIR", "/agent");
    expect(inRoam()).toBeTruthy();
  });
});

describe("currentPromptSections()", () => {
  it("lets a later system message replace a section or remove it", () => {
    const messages = [
      { role: "system", sections: { where: "old", skills: "a", machine: "m" } },
      { role: "user", content: "hi" },
      { role: "system", sections: { where: "new", skills: null } },
      { role: "system", content: "no sections" },
    ];

    expect(
      currentPromptSections({ buildSessionProjection: () => ({ messages }) })
    ).toStrictEqual({ where: "new", machine: "m" });
  });
});
