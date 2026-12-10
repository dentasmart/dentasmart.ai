import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "wouter";
import { describe, expect, it, vi } from "vitest";
import { US_PAGES, US_BENEFITS_LOGIN_URL } from "../shared/usBenefits";
import { US_PAGE_CONTENT } from "../shared/usPageContent";
import UsExperience from "../client/src/pages/us/UsExperience";
vi.mock("./blogDb", () => ({ listBlogPosts: vi.fn().mockResolvedValue({ posts: [], total: 0 }) }));
import { resolveSSRContent } from "./ssrContent";

const links = (html: string) => [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(([, href, body]) => ({ href, text: body.replace(/<[^>]*>/g, "").trim() }));
const render = (path: string) => renderToStaticMarkup(createElement(Router, { ssrPath: path }, createElement(UsExperience)));

describe("pricing-first Benefits Plan acquisition and app-only provider lookup", () => {
  it.each(US_PAGES)("keeps $path acquisition consistent in the actual component and SSR", async page => {
    const fallback = (await resolveSSRContent(page.path))!.html;
    for (const html of [render(page.path), fallback]) {
      const all = links(html);
      const acquisition = all.filter(link => link.text === "Explore Dental Benefits Plan");
      if (US_PAGE_CONTENT[page.path].primaryHref === "/us/pricing/" || page.path === "/us/find-a-dentist" || page.path === "/us/download") expect(acquisition.length).toBeGreaterThan(0);
      expect(acquisition.every(link => link.href === "/us/pricing/")).toBe(true);
      const purchase = all.filter(link => link.href === US_BENEFITS_LOGIN_URL);
      if (page.path === "/us/pricing") {
        expect(purchase.length).toBeGreaterThan(0);
        expect(purchase.every(link => link.text === "Buy Benefits Plan")).toBe(true);
      } else {
        expect(purchase).toHaveLength(0);
        expect(all.some(link => /^(Buy Benefits Plan|Continue to login|Choose Benefits Plan options)$/.test(link.text))).toBe(false);
      }
    }
  });
  it.each(["/us/find-a-dentist", "/us/pricing"])("directs participating-dentist lookup from %s to both app stores", async path => {
    for (const html of [render(path), (await resolveSSRContent(path))!.html]) {
      expect(links(html)).toContainEqual({ href: "/us/download/#app-stores", text: "Download app to find a participating dentist" });
      expect(html).toContain("app only");
      expect(html).toContain("iOS or Android");
      expect(html).toContain("before booking");
      expect(html).not.toContain("Ask DentaSmart about participation");
    }
    expect(US_PAGE_CONTENT["/us/find-a-dentist"].steps).toHaveLength(3);
    expect(US_PAGE_CONTENT["/us/find-a-dentist"].primaryHref).toBe("/us/download/#app-stores");
  });
  it("preserves actual store links and does not confuse downloading with enrollment", () => {
    const html = render("/us/download");
    expect(html).toContain("apps.apple.com");
    expect(html).toContain("play.google.com");
    expect(html).toContain("Downloading the app does not enroll you");
    expect(render("/us/pricing")).toContain("/pricing/?plan=family#complete-care");
  });
});
