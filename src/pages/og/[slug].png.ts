import type { APIRoute, GetStaticPaths } from "astro";
import type { ReactNode } from "react";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";

const accentColors: Record<string, string> = {
  purple: "#a78bfa",
  blue: "#60a5fa",
  red: "#f87171",
  cyan: "#22d3ee",
  indigo: "#818cf8",
  teal: "#2dd4bf",
};

import { socialCards as tools } from "../../data/tools";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
export const getStaticPaths: GetStaticPaths = () => {
  return tools.map((tool) => ({
    params: { slug: tool.slug },
    props: tool,
  }));
};

const fontData = readFileSync(
  createRequire(import.meta.url).resolve(
    "@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff",
  ),
);
export const GET: APIRoute = async ({ props }) => {
  const { title, description, accent, category } =
    props as (typeof tools)[number];
  const color = accentColors[accent] || accentColors.indigo;

  const svg = await satori(
    {
      type: "div",
      props: {
        style: {
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "60px 70px",
          background:
            "linear-gradient(145deg, #0f0f14 0%, #13131a 50%, #0f0f14 100%)",
          fontFamily: "Space Grotesk",
        },
        children: [
          // Top accent bar
          {
            type: "div",
            props: {
              style: {
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: "4px",
                background: `linear-gradient(90deg, ${color}, transparent)`,
              },
            },
          },
          // Top row: logo + category
          {
            type: "div",
            props: {
              style: {
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              },
              children: [
                {
                  type: "div",
                  props: {
                    style: {
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                    },
                    children: [
                      {
                        type: "div",
                        props: {
                          style: {
                            width: "36px",
                            height: "36px",
                            borderRadius: "8px",
                            background: color,
                            opacity: 0.9,
                          },
                        },
                      },
                      {
                        type: "div",
                        props: {
                          style: {
                            fontSize: "24px",
                            fontWeight: 600,
                            color: "#a1a1aa",
                          },
                          children: "LocalKit",
                        },
                      },
                    ],
                  },
                },
                {
                  type: "div",
                  props: {
                    style: {
                      fontSize: "16px",
                      fontWeight: 600,
                      color: color,
                      border: `1px solid ${color}33`,
                      padding: "6px 16px",
                      borderRadius: "20px",
                      background: `${color}11`,
                    },
                    children: category,
                  },
                },
              ],
            },
          },
          // Main content
          {
            type: "div",
            props: {
              style: {
                display: "flex",
                flexDirection: "column",
                gap: "20px",
              },
              children: [
                {
                  type: "div",
                  props: {
                    style: {
                      fontSize: "56px",
                      fontWeight: 700,
                      color: "#fafafa",
                      lineHeight: 1.15,
                    },
                    children: title,
                  },
                },
                {
                  type: "div",
                  props: {
                    style: {
                      fontSize: "22px",
                      fontWeight: 600,
                      color: "#71717a",
                      lineHeight: 1.5,
                    },
                    children: description,
                  },
                },
              ],
            },
          },
          // Bottom: tagline
          {
            type: "div",
            props: {
              style: {
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              },
              children: [
                {
                  type: "div",
                  props: {
                    style: {
                      fontSize: "16px",
                      color: "#52525b",
                      fontWeight: 600,
                    },
                    children:
                      "localkit.dev — Private, local, open-source tools",
                  },
                },
                {
                  type: "div",
                  props: {
                    style: {
                      fontSize: "14px",
                      color: "#3f3f46",
                      fontWeight: 600,
                    },
                    children: "Free & Open Source",
                  },
                },
              ],
            },
          },
        ],
      },
    } as unknown as ReactNode,
    {
      width: 1200,
      height: 630,
      fonts: [
        {
          name: "Space Grotesk",
          data: fontData,
          weight: 600,
          style: "normal" as const,
        },
      ],
    },
  );

  const resvg = new Resvg(svg, {
    fitTo: { mode: "width" as const, value: 1200 },
  });

  return new Response(new Uint8Array(resvg.render().asPng()), {
    headers: { "Content-Type": "image/png" },
  });
};
