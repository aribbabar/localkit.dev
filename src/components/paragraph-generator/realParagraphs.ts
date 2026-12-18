import { faker } from "@faker-js/faker/locale/en";
import type {
  ParagraphGeneratorPreferences,
  ParagraphTone,
} from "./preferences";
function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function generateRealHeading(tone: ParagraphTone) {
  switch (tone) {
    case "business":
      return `${faker.company.name()} update`;
    case "product":
      return `${faker.commerce.productName()} brief`;
    case "technical":
      return `${faker.hacker.adjective()} ${faker.hacker.noun()} notes`;
    case "everyday":
      return `${faker.location.city()} notes`;
  }
}

function generateRealSentence(tone: ParagraphTone) {
  switch (tone) {
    case "business":
      return `${faker.person.jobTitle()}s at ${faker.company.name()} are reviewing ${faker.company.catchPhrase().toLowerCase()} while planning the next ${faker.commerce.department().toLowerCase()} milestone.`;
    case "product":
      return `The ${faker.commerce.productName()} gives teams a ${faker.commerce.productAdjective().toLowerCase()} way to manage ${faker.commerce.department().toLowerCase()} work without slowing down daily decisions.`;
    case "technical":
      return `${capitalize(faker.hacker.phrase())} The team is validating ${faker.system.commonFileName()} against a ${faker.hacker.adjective()} ${faker.hacker.noun()} before release.`;
    case "everyday":
      return `${faker.person.fullName()} met with a ${faker.person.jobTitle().toLowerCase()} in ${faker.location.city()} to talk through a practical plan for ${faker.commerce.product().toLowerCase()} improvements.`;
  }
}

export function generateRealParagraphs(
  preferences: ParagraphGeneratorPreferences,
) {
  if (preferences.useSeed) {
    faker.seed(preferences.seed);
  }

  return Array.from({ length: preferences.paragraphCount }, () => {
    const sentences = Array.from(
      { length: preferences.sentencesPerParagraph },
      () => generateRealSentence(preferences.tone),
    ).join(" ");

    if (!preferences.includeHeadings) return sentences;
    return `${generateRealHeading(preferences.tone)}\n${sentences}`;
  });
}
