export interface QrContent {
  type: string;
  fields: [string, string][];
  maskedRaw?: string;
  action?: { label: string; href: string };
}

function decode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function unescapeField(value: string) {
  return value.replace(/\\(.)/g, (_, char) => char);
}

export function parseQrContent(raw: string): QrContent {
  const text = raw.trim();
  const fallback: QrContent = { type: "Text", fields: [["Text", raw]] };
  if (/^https?:\/\/[^\s\\]+$/i.test(text)) {
    try {
      const url = new URL(text);
      if (!url.username && !url.password)
        return {
          type: "URL",
          fields: [["URL", text]],
          action: { label: "Open link", href: url.href },
        };
    } catch {
      return fallback;
    }
  }
  if (/^WIFI:/i.test(text)) {
    const wifiField = /(?:^|;)([A-Z]+):((?:\\.|[^;\\])*)/gi;
    const prefix = raw.indexOf(text) + 5;
    const payload = raw.slice(prefix);
    const entries = Object.fromEntries(
      Array.from(text.slice(5).matchAll(wifiField), (m) => [
        m[1].toUpperCase(),
        unescapeField(m[2]),
      ]),
    );
    if (entries.S) {
      const fields: QrContent["fields"] = [
        ["Network", entries.S],
        ["Security", entries.T === "nopass" ? "Open" : entries.T || "Unknown"],
      ];
      if (entries.P) fields.push(["Password", entries.P]);
      if (entries.H === "true") fields.push(["Hidden", "Yes"]);
      const maskedRaw =
        raw.slice(0, prefix) +
        payload.replace(wifiField, (field, key, value) =>
          key.toUpperCase() === "P" && value
            ? field.slice(0, -value.length) + "••••••••"
            : field,
        );
      return { type: "Wi-Fi", fields, maskedRaw };
    }
  }
  if (/^BEGIN:VCARD\r?\n/i.test(text) && /\r?\nEND:VCARD$/i.test(text)) {
    const fields: QrContent["fields"] = [];
    const labels: Record<string, string> = {
      FN: "Name",
      TEL: "Phone",
      EMAIL: "Email",
      ORG: "Organization",
    };
    for (const line of text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/)) {
      const match = line.match(
        /^(?:item\d+\.)?(FN|TEL|EMAIL|ORG)(?:;[^:]*)?:(.+)$/i,
      );
      if (match)
        fields.push([labels[match[1].toUpperCase()], unescapeField(match[2])]);
    }
    if (fields.length) return { type: "Contact", fields };
  }
  const mail = text.match(/^mailto:([^?]+)(?:\?(.*))?$/i);
  if (mail) {
    const address = decode(mail[1]);
    if (!/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(address)) return fallback;
    const fields: QrContent["fields"] = [["Recipient", address]];
    const query = new URLSearchParams(mail[2]);
    let href = "mailto:" + address;
    const subject = query.get("subject")?.replace(/[\r\n]/g, " ");
    const body = query.get("body");
    if (subject) {
      fields.push(["Subject", subject]);
      href += "?subject=" + encodeURIComponent(subject);
    }
    if (body) {
      fields.push(["Message", body]);
      href += (subject ? "&" : "?") + "body=" + encodeURIComponent(body);
    }
    return { type: "Email", fields, action: { label: "Compose email", href } };
  }
  const phone = text.match(/^(tel|sms|smsto):(\+?\d[\d ().-]*)(.*)$/is);
  if (phone) {
    const number = phone[2].replace(/[ ().-]/g, "");
    if (phone[1].toLowerCase() === "tel") {
      if (phone[3]) return fallback;
      return {
        type: "Phone",
        fields: [["Phone", phone[2]]],
        action: { label: "Call", href: "tel:" + number },
      };
    }
    if (phone[3] && !/^[:?]/.test(phone[3])) return fallback;
    const body = phone[3].startsWith(":")
      ? phone[3].slice(1)
      : new URLSearchParams(phone[3]).get("body");
    const fields: QrContent["fields"] = [["Recipient", phone[2]]];
    if (body) fields.push(["Message", body]);
    return {
      type: "SMS",
      fields,
      action: {
        label: "Compose SMS",
        href:
          "sms:" + number + (body ? "?body=" + encodeURIComponent(body) : ""),
      },
    };
  }
  const geo = text.match(
    /^geo:([+-]?\d+(?:\.\d+)?),([+-]?\d+(?:\.\d+)?)(?:\?.*)?$/i,
  );
  if (
    geo &&
    Math.abs(Number(geo[1])) <= 90 &&
    Math.abs(Number(geo[2])) <= 180
  ) {
    return {
      type: "Location",
      fields: [
        ["Latitude", geo[1]],
        ["Longitude", geo[2]],
      ],
      action: {
        label: "Open map",
        href:
          "https://www.openstreetmap.org/?mlat=" + geo[1] + "&mlon=" + geo[2],
      },
    };
  }
  return fallback;
}
