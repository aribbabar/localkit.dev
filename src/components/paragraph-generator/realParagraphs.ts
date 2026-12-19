import { faker } from "@faker-js/faker/locale/en";
import type {
  ParagraphGeneratorPreferences,
  ParagraphTone,
} from "./preferences";

const subjects = {
  business: [
    "Customer research",
    "Partner outreach",
    "Budget planning",
    "Staff training",
    "Store operations",
    "Hiring",
    "Supplier relations",
    "Regional sales",
    "Delivery planning",
    "Account reviews",
    "Market research",
    "Customer support",
  ],
  product: [
    "Saved searches",
    "Team folders",
    "Shared notes",
    "Project templates",
    "Calendar reminders",
    "Custom labels",
    "Offline maps",
    "Reading lists",
    "Quick replies",
    "Price alerts",
    "Activity reports",
    "Photo albums",
  ],
  technical: [
    "Search service",
    "Build pipeline",
    "Image cache",
    "Database replica",
    "API gateway",
    "Backup job",
    "File server",
    "Message queue",
    "Test runner",
    "Metrics collector",
    "Import worker",
    "Web server",
  ],
  everyday: [
    "A day at the lake",
    "A walk through town",
    "A weekend trip",
    "A picnic in the park",
    "A morning at the market",
    "A day at the beach",
    "A visit to the museum",
    "A bike ride",
    "An afternoon by the river",
    "A train ride",
    "A trip to the gardens",
    "A day at the fair",
  ],
};

function passage(tone: ParagraphTone, subject: string) {
  const name = faker.person.firstName();
  const city = faker.location.city();
  const count = faker.number.int({ min: 3, max: 18 });
  const topic = subject.startsWith("API ") ? subject : subject.toLowerCase();
  const day = faker.helpers.arrayElement([
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
  ]);
  switch (tone) {
    case "business":
      return {
        openings: [
          `The ${city} office has a new plan for ${topic}.`,
          `On ${day}, ${name} led a meeting about ${topic}.`,
          `The board approved a new budget for ${topic} last week.`,
          `This quarter, the team in ${city} is focusing on ${topic}.`,
        ],
        details: [
          `${count} people volunteered to try the new approach.`,
          `A small group will review the results next ${day}.`,
          `The first round of feedback came from the ${city} office.`,
          `${name} will share a progress report at the end of the month.`,
          `The next workshop will take place in ${city}.`,
          `${name} is collecting questions from new hires.`,
          "A short survey will help us decide where to focus next.",
          "The proposal fits within the current budget.",
          "Several teams asked for more time to gather feedback.",
          "Managers can follow progress in the weekly report.",
          "The next step is to agree on a timeline.",
          "The pilot will run for six weeks before the team decides whether to expand it.",
        ],
      };
    case "product":
      return {
        openings: [
          `${subject} are now available on mobile devices.`,
          `We invited ${count} customers to try ${topic} before launch.`,
          `Customers can now organize ${topic} by date.`,
          `The latest update makes ${topic} easier to find.`,
        ],
        details: [
          `During testing, ${name} suggested adding a keyboard shortcut.`,
          `The team plans to release a short tutorial on ${day}.`,
          `We collected feedback from ${count} teams during the pilot.`,
          `The design team tested the layout with users in ${city}.`,
          `${name} recorded a walkthrough for new customers.`,
          "A short example appears the first time you open the panel.",
          "You can pin the feature to the top of your workspace.",
          "The mobile layout puts common actions within reach of your thumb.",
          "Changes sync across devices as soon as you reconnect.",
          "Open the settings panel to adjust the defaults.",
          "Early testers asked for a simpler way to share their work.",
          "The new design leaves more room for longer titles.",
        ],
      };
    case "technical":
      return {
        openings: [
          `The ${topic} went offline for ${count} minutes on ${day}.`,
          `${name} deployed a new version of the ${topic} on ${day}.`,
          `We recorded a spike in traffic to the ${topic} last night.`,
          `Our latest load test exposed a bottleneck in the ${topic}.`,
        ],
        details: [
          `The team reviewed ${count} hours of logs to trace the change.`,
          `${name} added a regression test to the nightly build.`,
          `The next maintenance window opens on ${day} at midnight.`,
          `The fix reduced average wait times by ${count} percent.`,
          `${name} documented the change in the release notes.`,
          "A background process now checks for stalled requests.",
          "A new dashboard tracks response times across regions.",
          "The staging environment now matches the production configuration.",
          "Engineers can roll back the release without interrupting active sessions.",
          "The latest patch limits retries during periods of heavy traffic.",
          "Memory usage stayed within the expected range.",
          "A second round of tests will cover slower connections.",
        ],
      };
    case "everyday":
      return {
        openings: [
          `${name} and I left ${city} just after breakfast.`,
          `We had been planning ${topic} for weeks.`,
          `For my birthday, I asked for ${topic}.`,
          `Last ${day}, ${name} picked me up for ${topic}.`,
        ],
        details: [
          `${name} packed sandwiches and a thermos of coffee.`,
          `It took us ${count} minutes to find a place to sit.`,
          `We spotted a friend from ${city} in the crowd.`,
          `We walked for ${count} minutes before stopping for a snack.`,
          `${name} pointed out a pair of hawks circling overhead.`,
          "I left my sunglasses at home again.",
          "The sky cleared just in time for lunch.",
          "A light breeze kept us cool through the afternoon.",
          "We took turns with the camera.",
          "Someone nearby was playing an old song on a guitar.",
          "I bought a postcard for my sister.",
          "We found a quiet spot to watch the clouds drift by.",
        ],
      };
  }
}

export function generateRealParagraphs({
  tone,
  paragraphCount,
  sentencesPerParagraph,
  includeHeadings,
}: ParagraphGeneratorPreferences) {
  // Rotate through sentence patterns across the whole passage.
  let openingsOrder: number[] = [];
  let detailsOrder: number[] = [];
  let nextDetail = 0;
  return faker.helpers
    .shuffle(subjects[tone])
    .slice(0, paragraphCount)
    .map((subject, index) => {
      const { openings, details } = passage(tone, subject);
      if (index === 0) {
        openingsOrder = faker.helpers.shuffle([...openings.keys()]);
        detailsOrder = faker.helpers.shuffle([...details.keys()]);
      }
      const sentences = [openings[openingsOrder[index % openingsOrder.length]]];
      while (sentences.length < sentencesPerParagraph) {
        sentences.push(
          details[detailsOrder[nextDetail++ % detailsOrder.length]],
        );
      }
      return (includeHeadings ? subject + "\n" : "") + sentences.join(" ");
    });
}
