interface Tool {
  slug: string;
  title: string;
  description: string;
  category: "image" | "video" | "document" | "security" | "tool";
  icon: string;
  accentColor: string;
  socialDescription?: string;
  socialTitle?: string;
  socialCategory?: string;
  socialAccent?: string;
}
const catalog: Tool[] = [
  {
    title: "Image Collage Maker",
    description:
      "Auto-arrange multiple images into one balanced collage with divider edits and local export.",
    icon: "SquaresFour",
    accentColor: "purple",
    category: "image",
    slug: "image-collage-maker",
  },
  {
    title: "Image Converter",
    description:
      "Batch convert images between PNG, JPG, GIF, BMP, TIFF, and more formats.",
    icon: "Image",
    accentColor: "purple",
    category: "image",
    slug: "image-converter",
  },
  {
    title: "Video Converter",
    description:
      "Batch convert videos between MP4, WebM, AVI, MKV, MOV, and more using FFmpeg.",
    icon: "VideoCamera",
    accentColor: "blue",
    category: "video",
    slug: "video-converter",
  },
  {
    title: "PDF Tools",
    description:
      "Merge, split, compress, extract pages, and convert PDFs to images or text.",
    icon: "FilePdf",
    accentColor: "red",
    category: "document",
    slug: "pdf-tools",
  },
  {
    title: "Info Redactor",
    description:
      "Securely redact sensitive data from documents or images before sharing.",
    icon: "ShieldCheck",
    accentColor: "indigo",
    category: "security",
    slug: "info-redactor",
  },
  {
    title: "Path Converter",
    description:
      "Convert file paths between forward slashes and backslashes instantly.",
    icon: "ArrowsLeftRight",
    accentColor: "teal",
    category: "tool",
    slug: "path-converter",
  },
  {
    title: "Title Formatter",
    description:
      "Format titles as title case, sentence case, uppercase, lowercase, alt case, or toggle case.",
    icon: "TextT",
    accentColor: "teal",
    category: "tool",
    slug: "title-formatter",
    socialDescription: "Change title capitalization and format text locally.",
    socialCategory: "Text",
  },
  {
    title: "Pay Calculator",
    description:
      "Convert hourly and annual pay, compare two offers, and save your schedule assumptions locally.",
    icon: "Calculator",
    accentColor: "teal",
    category: "tool",
    slug: "pay-calculator",
    socialDescription:
      "Convert hourly and annual pay, compare two compensation scenarios, and save your schedule assumptions locally.",
  },
  {
    title: "LLM Cost Calculator",
    description:
      "Estimate LLM token spend, edit model pricing, and save custom models locally.",
    icon: "Calculator",
    accentColor: "teal",
    category: "tool",
    slug: "llm-cost-calculator",
    socialDescription:
      "Compare API prices and estimate costs from input and output tokens.",
    socialCategory: "Developer",
  },
  {
    title: "QR Code Generator",
    description:
      "Create styled QR codes with colors, logos, saved preferences, and browser-only downloads.",
    icon: "QrCode",
    accentColor: "teal",
    category: "tool",
    slug: "qr-code-generator",
    socialDescription: "Create and customize QR codes in your browser.",
    socialCategory: "Tools",
  },
  {
    title: "SVG Viewer",
    description:
      "Preview SVG code with live rendering, animation playback, zoom, and background modes.",
    icon: "Eye",
    accentColor: "cyan",
    category: "image",
    slug: "svg-viewer",
  },
  {
    title: "SVG Optimizer",
    description:
      "Optimize SVG files with svgtidy to strip redundant markup, metadata, and hidden nodes.",
    icon: "ArrowsInSimple",
    accentColor: "cyan",
    category: "image",
    slug: "svg-optimizer",
  },
  {
    title: "Code Formatter",
    description:
      "Format and beautify 25+ languages — JS, TS, HTML, CSS, C/C++, Java, C#, and more.",
    icon: "Code",
    accentColor: "teal",
    category: "tool",
    slug: "code-formatter",
  },
  {
    title: "Image Metadata",
    description:
      "View, edit, and strip EXIF, GPS, IPTC, and XMP metadata from images.",
    icon: "FileMagnifyingGlass",
    accentColor: "purple",
    category: "image",
    slug: "image-metadata",
  },
  {
    title: "Markdown Preview",
    description: "Real-time Markdown render and preview with full GFM support.",
    icon: "BookOpen",
    accentColor: "cyan",
    category: "document",
    slug: "markdown-preview",
  },
  {
    title: "Paragraph Generator",
    description:
      "Generate lorem ipsum or realistic fake paragraphs with saved local preferences.",
    icon: "Paragraph",
    accentColor: "cyan",
    category: "document",
    slug: "paragraph-generator",
    socialDescription:
      "Generate placeholder paragraphs for layouts and drafts.",
    socialCategory: "Text",
    socialAccent: "teal",
  },
  {
    title: "Password Generator",
    description:
      "Generate strong, random passwords with customizable length and character options.",
    icon: "Key",
    accentColor: "indigo",
    category: "security",
    slug: "password-generator",
  },
  {
    title: "HTML to Markdown",
    description:
      "Convert HTML to clean Markdown with stripping options and GFM support.",
    icon: "FileCode",
    accentColor: "orange",
    category: "document",
    slug: "html-to-markdown",
    socialAccent: "cyan",
  },
  {
    title: "Image to SVG",
    description:
      "Convert raster images to scalable SVG vector graphics with Potrace, entirely in your browser.",
    icon: "Sparkle",
    accentColor: "purple",
    category: "image",
    slug: "image-to-svg",
  },
];

export const tools = catalog.map((tool) => ({
  ...tool,
  href: `/tools/${tool.slug}/`,
}));
export const socialCards = [
  {
    slug: "localkit",
    title: "LocalKit",
    description:
      "Convert files, format code and calculate costs privately in your browser.",
    category: "Browser tools",
    accent: "teal",
  },
  ...tools.map((tool) => ({
    slug: tool.slug,
    title: tool.socialTitle ?? tool.title,
    description: tool.socialDescription ?? tool.description,
    accent: tool.socialAccent ?? tool.accentColor,
    category:
      tool.socialCategory ??
      tool.category[0].toUpperCase() + tool.category.slice(1),
  })),
];
