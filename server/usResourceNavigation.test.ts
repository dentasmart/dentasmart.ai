import { describe, expect, it, vi } from "vitest";
import { installPrivateResourceNavigation, needsPrivateDocumentBoundary } from "../client/src/lib/privateResourceNavigation";
import { injectMetaTags } from "./metaTags";

function environment(path = "/pricing/") {
  const location = { href: `https://dentasmart.ai${path}`, pathname: path, origin: "https://dentasmart.ai", assign:vi.fn(),replace:vi.fn() };
  const history = { pushState:vi.fn(),replaceState:vi.fn() };
  const listeners = new Map<string, (event: unknown) => void>();
  const doc = {addEventListener:vi.fn((type, fn)=>listeners.set(type,fn)),removeEventListener:vi.fn()};
  return {view:{location,history} as unknown as Window,doc:doc as unknown as Document,location,history,listeners};
}
describe("private resource full-document navigation", () => {
  it.each(["/us/resources/","/us/treatment-plan-review/","/us/","/us/compare-dental-costs/","/guides/how-to-read-dental-treatment-plan/","/dental-costs/dental-crown-cost/","/dental-costs/root-canal-cost/","/dental-costs/dental-implant-cost/","/dental-costs/dentures-cost/"])("prevents history mutation before entering %s",path=>{
    const e=environment(); const push=e.history.pushState; installPrivateResourceNavigation(e.view,e.doc);
    e.view.history.pushState({},"",path);
    expect(push).not.toHaveBeenCalled();expect(e.location.assign).toHaveBeenCalledWith(`https://dentasmart.ai${path}`);
  });
  it("replaces document rather than mutating sensitive SPA path",()=>{
    const e=environment();const original=e.history.replaceState;installPrivateResourceNavigation(e.view,e.doc);
    e.view.history.replaceState({},"","/us/resources/");expect(original).not.toHaveBeenCalled();expect(e.location.replace).toHaveBeenCalledOnce();
  });
  it("preserves unrelated navigation and same-path fragment changes",()=>{
    const e=environment();const push=e.history.pushState;const dispose=installPrivateResourceNavigation(e.view,e.doc);
    e.view.history.pushState({},"","/team/");expect(push).toHaveBeenCalledOnce();expect(e.location.assign).not.toHaveBeenCalled();
    expect(needsPrivateDocumentBoundary("/us/pricing/","/team/")).toBe(false);
    expect(needsPrivateDocumentBoundary("/us/resources/","/us/resources/")).toBe(false);
    dispose();expect(e.view.history.pushState).toBe(push);
  });
  it("captures a resource click before Wouter can mutate history",()=>{
    const e=environment();installPrivateResourceNavigation(e.view,e.doc);
    const anchor={href:"https://dentasmart.ai/us/resources/",target:"",hasAttribute:()=>false};
    const event={button:0,defaultPrevented:false,target:{closest:()=>anchor},preventDefault:vi.fn(),stopImmediatePropagation:vi.fn()};
    e.listeners.get("click")!(event);expect(event.preventDefault).toHaveBeenCalledOnce();expect(event.stopImmediatePropagation).toHaveBeenCalledOnce();expect(e.location.assign).toHaveBeenCalledWith(anchor.href);
  });
  it("keeps modified clicks and independent new tabs native",()=>{
    const e=environment();installPrivateResourceNavigation(e.view,e.doc);
    const event={button:0,ctrlKey:true,preventDefault:vi.fn()};e.listeners.get("click")!(event);expect(event.preventDefault).not.toHaveBeenCalled();expect(e.location.assign).not.toHaveBeenCalled();
  });
  it("isolates leaving private resources and suppresses their referrers",()=>{
    const e=environment("/us/resources/");const original=e.history.pushState;installPrivateResourceNavigation(e.view,e.doc);
    e.view.history.pushState({},"","/download/");expect(original).not.toHaveBeenCalled();expect(e.location.assign).toHaveBeenCalledOnce();
    const html=injectMetaTags('<head><title>__PAGE_TITLE__</title></head>',{title:"Resources",description:"A resource",canonical:"https://dentasmart.ai/us/resources/"});
    expect(html).toContain('name="referrer" content="no-referrer"');
    const normal=injectMetaTags('<head><title>__PAGE_TITLE__</title></head>',{title:"Team",description:"Team",canonical:"https://dentasmart.ai/team/"});expect(normal).not.toContain('name="referrer"');
  });
});
