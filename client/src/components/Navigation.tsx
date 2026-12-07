import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { ChevronDown, ChevronRight, Stethoscope, DollarSign, ShieldCheck, HeartPulse, BookOpen, Scale, HelpCircle, Activity, Search } from "lucide-react";
import { Fragment, useState, useEffect, useRef, type MouseEvent as ReactMouseEvent } from "react";
import { motion, AnimatePresence, useReducedMotion, type Transition } from "framer-motion";
import { trackConversionEvent } from "@/lib/analytics";
import { getBreadcrumbs } from "@shared/breadcrumbs";
import { oralHealthHubArticlesAnchorEvent, oralHealthHubArticlesHref } from "@shared/oralHealthHub";
import { brand } from "@shared/facts";
import { getJourneyHomeHref } from "@/lib/usSiteContext";

// Mega-menu category structure - scalable for future hubs
const megaMenuCategories = [
  {
    title: "Understand Your Mouth",
    icon: Stethoscope,
    color: "text-rose-500",
    bgColor: "bg-rose-50",
    items: [
      { label: "Conditions Guide", href: "/oral-health-hub/conditions/", description: "Common dental problems explained" },
      { label: "Symptoms Guide", href: "/oral-health-hub/symptoms/", description: "What your symptoms mean" },
      { label: "Life Stages", href: "/life-stages/", description: "Dental care by age group" },
      { label: "Symptom Checker", href: "/symptom-quiz/", description: "Free quiz to organize symptoms" },
    ],
  },
  {
    title: "Treatment & Cost",
    icon: DollarSign,
    color: "text-emerald-500",
    bgColor: "bg-emerald-50",
    items: [
      { label: "Treatment Guides", href: "/treatments/", description: "What to expect from procedures" },
      { label: "Dental Costs", href: "/dental-costs/", description: "Know what procedures really cost" },
      { label: "Comparison Guides", href: "/comparisons/", description: "Side-by-side decision guides" },
    ],
  },
  {
    title: "Stay Healthy",
    icon: ShieldCheck,
    color: "text-sky-500",
    bgColor: "bg-sky-50",
    items: [
      { label: "Prevention Hub", href: "/oral-health-hub/prevention/", description: "Protect your teeth daily" },
      { label: "Lifestyle & Oral Health", href: "/lifestyle/", description: "How daily habits affect your teeth" },
      { label: "Dental Guides", href: "/guides/", description: "Step-by-step oral health guides" },
      { label: "Blog", href: oralHealthHubArticlesHref, description: "Expert dental health articles" },
    ],
  },
  {
    title: "Get Help",
    icon: HeartPulse,
    color: "text-amber-500",
    bgColor: "bg-amber-50",
    items: [
      { label: "Dental Emergencies", href: "/dental-emergencies/", description: "What to do right now" },
      { label: "Affordability Guide", href: "/oral-health-hub/affordability/", description: "Save on dental care costs" },
      { label: "Second Opinion Hub", href: "/oral-health-hub/second-opinion/", description: "Learn when another dentist's opinion may help" },
      { label: "FAQs", href: "/faqs/", description: "Common questions answered" },
    ],
  },
];

// Flatten all resource items for active state checking
const allResourceItems = megaMenuCategories.flatMap(cat => cat.items);
const DESKTOP_ORAL_HEALTH_MENU_ID = "desktop-oral-health-menu";
const MOBILE_NAV_MENU_ID = "mobile-navigation-menu";
const MOBILE_ORAL_HEALTH_MENU_ID = "mobile-oral-health-menu";
const ORAL_HEALTH_HUB_PATH = "/oral-health-hub/";

export default function Navigation() {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showStickyCta, setShowStickyCta] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [mobileOralHealthOpen, setMobileOralHealthOpen] = useState(false);
  const [mobileExpandedCategory, setMobileExpandedCategory] = useState<string | null>(null);
  const megaMenuRef = useRef<HTMLDivElement>(null);
  const megaMenuTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const desktopOralHealthButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [location] = useLocation();
  const homeHref = getJourneyHomeHref();

  const navTransition: Transition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.6, ease: [0.16, 1, 0.3, 1] };
  const disclosureTransition: Transition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.2, ease: "easeOut" };
  const mobileMenuTransition: Transition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.5, ease: [0.22, 1, 0.36, 1] };
  const mobileItemTransition: Transition = shouldReduceMotion ? { duration: 0 } : { duration: 0.4 };

  // Handle scroll effect
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
      setShowStickyCta(window.scrollY > 600);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close mega menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (megaMenuRef.current && !megaMenuRef.current.contains(e.target as Node)) {
        setMegaMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setIsOpen(false);
    setMegaMenuOpen(false);
    setMobileOralHealthOpen(false);
    setMobileExpandedCategory(null);
  }, [location]);

  useEffect(() => {
    if (!megaMenuOpen && !isOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;

      if (megaMenuOpen) {
        event.preventDefault();
        setMegaMenuOpen(false);
        desktopOralHealthButtonRef.current?.focus();
        return;
      }

      event.preventDefault();
      setIsOpen(false);
      setMobileOralHealthOpen(false);
      setMobileExpandedCategory(null);
      mobileMenuButtonRef.current?.focus();
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, megaMenuOpen]);

  const navItems = [
    { label: "Home", href: homeHref },
    { label: "How It Works", href: "/how-it-works/" },
    { label: "Features", href: "/features/" },
    { label: "Pricing", href: "/pricing/" },
    { label: "Employers", href: "/employers/" },
    { label: "Team", href: "/team/" },
  ];

  const isActive = (href: string) => {
    if (href === "/") return location === "/";
    return location.startsWith(href);
  };

  const isOralHealthActive = location.startsWith(ORAL_HEALTH_HUB_PATH) || allResourceItems.some(item => isActive(item.href));
  const breadcrumbItems = location === ORAL_HEALTH_HUB_PATH || location === "/oral-health-hub"
    ? []
    : getBreadcrumbs(location);

  const handleMegaMenuEnter = () => {
    if (megaMenuTimeoutRef.current) {
      clearTimeout(megaMenuTimeoutRef.current);
      megaMenuTimeoutRef.current = null;
    }
    setMegaMenuOpen(true);
  };

  const handleMegaMenuLeave = () => {
    megaMenuTimeoutRef.current = setTimeout(() => {
      setMegaMenuOpen(false);
    }, 200);
  };

  const handleArticleAnchorNavigation = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (window.location.pathname !== ORAL_HEALTH_HUB_PATH && window.location.pathname !== "/oral-health-hub") return;

    event.preventDefault();
    if (window.location.hash !== "#articles") {
      window.history.pushState(null, "", oralHealthHubArticlesHref);
    }
    window.dispatchEvent(new Event(oralHealthHubArticlesAnchorEvent));
  };

  return (
    <>
      <motion.nav
        initial={shouldReduceMotion ? undefined : { y: -100 }}
        animate={{ y: 0 }}
        transition={navTransition}
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
          scrolled || isOpen
            ? "bg-white/95 backdrop-blur-xl border-b border-stone-200/50 py-2 shadow-sm"
            : "bg-white/80 backdrop-blur-lg py-4 border-b border-transparent"
        }`}
      >
        <div className="container flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          <Link href={homeHref} className="flex flex-none flex-col items-center gap-1 group z-50 relative">
            <img
              src="/images/logo.png"
              alt="DentaSmart Logo"
              className="h-8 md:h-10 w-auto transition-transform duration-300 group-hover:scale-105"
            />
            <p className={`whitespace-nowrap text-[10px] md:text-xs font-medium tracking-wide transition-colors duration-300 ${
              scrolled || isOpen ? "text-teal-700" : "text-teal-800"
            }`}>
              {brand.tagline}
            </p>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden xl:flex flex-none items-center gap-5">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap text-[15px] font-medium tracking-wide transition-all duration-300 relative group ${
                  isActive(item.href)
                    ? "text-teal-900"
                    : (scrolled ? "text-teal-600 hover:text-teal-800" : "text-teal-700 hover:text-teal-900")
                }`}
              >
                {item.label}
                <span className={`absolute -bottom-1 left-0 w-full h-px bg-teal-900 origin-left transition-transform duration-300 ${
                  isActive(item.href) ? "scale-x-100" : "scale-x-0 group-hover:scale-x-50"
                }`} />
              </Link>
            ))}

            {/* Oral Health destination with a separate resource disclosure */}
            <div
              ref={megaMenuRef}
              className="relative flex items-center"
              onMouseEnter={handleMegaMenuEnter}
              onMouseLeave={handleMegaMenuLeave}
            >
              <Link
                href={ORAL_HEALTH_HUB_PATH}
                aria-current={isOralHealthActive ? "page" : undefined}
                className={`text-[15px] font-medium tracking-wide transition-all duration-300 relative group whitespace-nowrap ${
                  isOralHealthActive
                    ? "text-teal-900"
                    : (scrolled ? "text-teal-600 hover:text-teal-800" : "text-teal-700 hover:text-teal-900")
                }`}
              >
                Oral Health Hub
                <span className={`absolute -bottom-1 left-0 w-full h-px bg-teal-900 origin-left transition-transform duration-300 ${
                  isOralHealthActive ? "scale-x-100" : "scale-x-0 group-hover:scale-x-50"
                }`} />
              </Link>
              <button
                ref={desktopOralHealthButtonRef}
                type="button"
                onClick={() => setMegaMenuOpen(!megaMenuOpen)}
                aria-expanded={megaMenuOpen}
                aria-controls={DESKTOP_ORAL_HEALTH_MENU_ID}
                aria-label={megaMenuOpen ? "Hide Oral Health resources" : "Show Oral Health resources"}
                className={`ml-0.5 inline-flex min-h-8 min-w-8 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 cursor-pointer ${
                  isOralHealthActive ? "text-teal-900" : (scrolled ? "text-teal-600 hover:text-teal-800" : "text-teal-700 hover:text-teal-900")
                }`}
              >
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${megaMenuOpen ? "rotate-180" : ""}`} />
              </button>

              {/* Mega Menu Panel */}
              <AnimatePresence>
                {megaMenuOpen && (
                  <motion.div
                    id={DESKTOP_ORAL_HEALTH_MENU_ID}
                    initial={shouldReduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.98 }}
                    transition={disclosureTransition}
                    className="absolute top-full mt-3 right-0 w-[680px] bg-white rounded-2xl shadow-2xl border border-stone-200/60 overflow-hidden z-50"
                  >
                    {/* Header */}
                    <div className="px-6 pt-5 pb-3 border-b border-stone-100">
                      <h3 className="text-sm font-semibold text-stone-400 uppercase tracking-wider">Oral Health Resources</h3>
                    </div>

                    {/* Categories Grid */}
                    <div className="grid grid-cols-2 gap-0 p-4">
                      {megaMenuCategories.map((category) => {
                        const Icon = category.icon;
                        return (
                          <div key={category.title} className="p-3">
                            {/* Category Header */}
                            <div className="flex items-center gap-2.5 mb-3">
                              <div className={`w-8 h-8 rounded-lg ${category.bgColor} flex items-center justify-center`}>
                                <Icon className={`w-4 h-4 ${category.color}`} />
                              </div>
                              <span className="text-sm font-semibold text-stone-800">{category.title}</span>
                            </div>

                            {/* Category Items */}
                            <div className="space-y-0.5 ml-[42px]">
                              {category.items.map((item) => (
                                <Link
                                  key={item.href}
                                  href={item.href}
                                  onClick={(event) => {
                                    setMegaMenuOpen(false);
                                    if (item.href === oralHealthHubArticlesHref) handleArticleAnchorNavigation(event);
                                  }}
                                  className={`block px-3 py-2 rounded-lg transition-all duration-150 group/item ${
                                    isActive(item.href)
                                      ? "bg-primary/8"
                                      : "hover:bg-stone-50"
                                  }`}
                                >
                                  <div className={`text-sm font-medium transition-colors ${
                                    isActive(item.href) ? "text-primary" : "text-stone-700 group-hover/item:text-stone-900"
                                  }`}>
                                    {item.label}
                                  </div>
                                  <div className="text-xs text-stone-400 mt-0.5 leading-snug">{item.description}</div>
                                </Link>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Footer CTA */}
                    <div className="px-6 py-4 bg-gradient-to-r from-primary/5 to-teal-50 border-t border-stone-100 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-stone-700">Not sure where to start?</p>
                        <p className="text-xs text-stone-500">Try the free symptom quiz</p>
                      </div>
                      <Link href="/symptom-quiz/" onClick={() => setMegaMenuOpen(false)}>
                        <Button
                          size="sm"
                          className="bg-action hover:bg-action-hover text-action-foreground rounded-full px-5 text-xs font-medium cursor-pointer"
                        >
                          Check Symptoms
                          <ChevronRight className="w-3.5 h-3.5 ml-1" />
                        </Button>
                      </Link>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Desktop CTA */}
          <div className="hidden xl:flex flex-none items-center gap-3">
            <Button
              size="sm"
              variant="outline"
              className="border-primary text-primary hover:bg-primary/5 rounded-full px-6 py-5 text-sm font-medium transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 cursor-pointer"
              onClick={() => {
                window.location.href = 'https://subscription.dentasmart.ai/login';
              }}
            >
              Login
            </Button>
            <Button
              size="sm"
              className="bg-action hover:bg-action-hover text-action-foreground rounded-full px-6 py-5 text-sm font-medium transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 cursor-pointer"
              onClick={() => {
                if (location === '/') {
                  trackConversionEvent("cta_click", {
                    cta_id: "header_free_quick_check",
                    surface: "header",
                    intent: "quick_check",
                    destination_type: "internal_route",
                    destination_path: "/#download-cta",
                  });
                  const element = document.getElementById('download-cta');
                  if (element) {
                    element.scrollIntoView({ behavior: 'smooth' });
                  }
                } else {
                  trackConversionEvent("download_hub_open", {
                    cta_id: "header_free_quick_check",
                    surface: "header",
                    intent: "quick_check",
                    destination_type: "internal_route",
                    destination_path: "/download/",
                  });
                  window.location.href = '/download/';
                }
              }}
            >
              Free Quick Check
            </Button>
          </div>

          {/* Sticky CTA - appears after scrolling */}
          <AnimatePresence>
            {showStickyCta && !isOpen && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="hidden xl:flex items-center gap-3 absolute right-4 top-full mt-2 bg-primary/95 backdrop-blur-sm text-white rounded-full px-5 py-2.5 shadow-lg"
              >
                <span className="text-sm font-medium">Start with a Free Quick Check</span>
                <Button
                  size="sm"
                  className="bg-white text-primary hover:bg-white/90 rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer h-auto"
                  onClick={() => {
                    trackConversionEvent("download_hub_open", {
                      cta_id: "header_sticky_free_quick_check",
                      surface: "sticky",
                      intent: "quick_check",
                      destination_type: "internal_route",
                      destination_path: "/download/",
                    });
                    window.location.href = "/download/";
                  }}
                >
                  Start Free Quick Check
                </Button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Mobile Menu Button */}
          <button
            ref={mobileMenuButtonRef}
            className={`xl:hidden min-h-11 min-w-11 p-2 z-50 relative transition-colors duration-300 ${scrolled || isOpen ? "text-teal-900" : "text-teal-900"}`}
            onClick={() => setIsOpen(!isOpen)}
            aria-label="Toggle menu"
            aria-expanded={isOpen}
            aria-controls={MOBILE_NAV_MENU_ID}
          >
            <div className="w-6 h-6 flex flex-col justify-center items-center gap-1.5">
              <motion.span
                animate={{ rotate: isOpen ? 45 : 0, y: isOpen ? 6 : 0 }}
                className="w-6 h-0.5 bg-current block transition-transform"
              />
              <motion.span
                animate={{ opacity: isOpen ? 0 : 1 }}
                className="w-6 h-0.5 bg-current block transition-opacity"
              />
              <motion.span
                animate={{ rotate: isOpen ? -45 : 0, y: isOpen ? -6 : 0 }}
                className="w-6 h-0.5 bg-current block transition-transform"
              />
            </div>
          </button>
        </div>
      </motion.nav>

      {!isOpen && breadcrumbItems.length > 0 && (
        <div className="absolute left-0 right-0 top-20 z-40 px-4 md:top-24 pointer-events-none">
          <Breadcrumb className="container max-w-7xl pointer-events-auto">
            <BreadcrumbList className="w-fit max-w-full rounded-full bg-white/95 px-3 py-2 shadow-sm ring-1 ring-stone-200/80 backdrop-blur-sm">
              {breadcrumbItems.map((item, index) => (
                <Fragment key={item.url}>
                  <BreadcrumbItem className="min-w-0">
                    {index === breadcrumbItems.length - 1 ? (
                      <BreadcrumbPage className="max-w-[12rem] truncate sm:max-w-[20rem]">{item.name}</BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink asChild className="whitespace-nowrap text-teal-800 hover:text-teal-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 rounded-sm">
                        <Link href={item.url === "/" ? homeHref : item.url}>{item.name}</Link>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                  {index < breadcrumbItems.length - 1 && <BreadcrumbSeparator />}
                </Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      )}

      {/* Full Screen Mobile Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id={MOBILE_NAV_MENU_ID}
            initial={shouldReduceMotion ? undefined : { opacity: 0, clipPath: "circle(0% at 100% 0%)" }}
            animate={{ opacity: 1, clipPath: "circle(150% at 100% 0%)" }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, clipPath: "circle(0% at 100% 0%)" }}
            transition={mobileMenuTransition}
            className="fixed inset-0 z-40 bg-background flex flex-col pt-24 px-6 pb-8 xl:hidden"
          >
            <div className="flex flex-col gap-3 flex-1 overflow-y-auto">
              {navItems.map((item, idx) => (
                <motion.div
                  key={item.href}
                  initial={shouldReduceMotion ? undefined : { opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={shouldReduceMotion ? mobileItemTransition : { delay: 0.1 + idx * 0.05, ...mobileItemTransition }}
                >
                  <Link
                    href={item.href}
                    className={`text-2xl font-light tracking-tight block py-2 ${
                      isActive(item.href) ? "text-primary font-medium" : "text-muted-foreground"
                    }`}
                    onClick={() => setIsOpen(false)}
                  >
                    {item.label}
                  </Link>
                </motion.div>
              ))}

              {/* Mobile Oral Health destination with a grouped resource accordion */}
              <motion.div
                initial={shouldReduceMotion ? undefined : { opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={shouldReduceMotion ? mobileItemTransition : { delay: 0.1 + navItems.length * 0.05, ...mobileItemTransition }}
                className="border-t border-stone-200 pt-3 mt-1"
              >
                <div className="flex items-center gap-1">
                  <Link
                    href={ORAL_HEALTH_HUB_PATH}
                    aria-current={isOralHealthActive ? "page" : undefined}
                    className={`flex-1 text-2xl font-light tracking-tight py-2 ${
                      isOralHealthActive ? "text-primary font-medium" : "text-muted-foreground"
                    }`}
                    onClick={() => setIsOpen(false)}
                  >
                    Oral Health Hub
                  </Link>
                  <button
                    type="button"
                    onClick={() => setMobileOralHealthOpen(!mobileOralHealthOpen)}
                    aria-expanded={mobileOralHealthOpen}
                    aria-controls={MOBILE_ORAL_HEALTH_MENU_ID}
                    aria-label={mobileOralHealthOpen ? "Hide Oral Health resources" : "Show Oral Health resources"}
                    className={`min-h-11 min-w-11 inline-flex items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 cursor-pointer ${
                      isOralHealthActive ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${mobileOralHealthOpen ? "rotate-180" : ""}`} />
                  </button>
                </div>

                <AnimatePresence>
                  {mobileOralHealthOpen && (
                    <motion.div
                      id={MOBILE_ORAL_HEALTH_MENU_ID}
                      initial={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
                      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      <div className="pl-2 space-y-1 pb-2">
                        {megaMenuCategories.map((category) => {
                          const Icon = category.icon;
                          const isCategoryOpen = mobileExpandedCategory === category.title;
                          const hasCategoryActive = category.items.some(item => isActive(item.href));

                          return (
                            <div key={category.title}>
                              <button
                                onClick={() => setMobileExpandedCategory(isCategoryOpen ? null : category.title)}
                                aria-expanded={isCategoryOpen}
                                aria-controls={`mobile-learn-category-${category.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                                className={`flex items-center gap-3 w-full text-left py-2.5 px-3 rounded-xl transition-colors cursor-pointer ${
                                  isCategoryOpen || hasCategoryActive ? "bg-stone-50" : ""
                                }`}
                              >
                                <div className={`w-7 h-7 rounded-lg ${category.bgColor} flex items-center justify-center flex-shrink-0`}>
                                  <Icon className={`w-3.5 h-3.5 ${category.color}`} />
                                </div>
                                <span className={`text-base font-medium flex-1 ${
                                  hasCategoryActive ? "text-primary" : "text-stone-700"
                                }`}>
                                  {category.title}
                                </span>
                                <ChevronDown className={`w-4 h-4 text-stone-400 transition-transform duration-200 ${
                                  isCategoryOpen ? "rotate-180" : ""
                                }`} />
                              </button>

                              <AnimatePresence>
                                {isCategoryOpen && (
                                  <motion.div
                                    id={`mobile-learn-category-${category.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                                    initial={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
                                    transition={disclosureTransition}
                                    className="overflow-hidden"
                                  >
                                    <div className="pl-12 space-y-0.5 pb-2">
                                      {category.items.map((item) => (
                                        <Link
                                          key={item.href}
                                          href={item.href}
                                          className={`block py-2 text-base font-light ${
                                            isActive(item.href) ? "text-primary font-medium" : "text-stone-600"
                                          }`}
                                          onClick={(event) => {
                                            setIsOpen(false);
                                            setMobileOralHealthOpen(false);
                                            setMobileExpandedCategory(null);
                                            if (item.href === oralHealthHubArticlesHref) handleArticleAnchorNavigation(event);
                                          }}
                                        >
                                          {item.label}
                                        </Link>
                                      ))}
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </div>

            <motion.div
              initial={shouldReduceMotion ? undefined : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={shouldReduceMotion ? mobileItemTransition : { delay: 0.5, ...mobileItemTransition }}
              className="mt-auto pt-6 border-t border-stone-200 space-y-3"
            >
              <Button
                variant="outline"
                className="w-full border-primary text-primary hover:bg-primary/5 rounded-full py-6 text-lg font-medium cursor-pointer"
                onClick={() => {
                  setIsOpen(false);
                  window.location.href = 'https://subscription.dentasmart.ai/login';
                }}
              >
                Login
              </Button>
              <Button
                className="w-full bg-action text-action-foreground rounded-full py-6 text-lg font-medium hover:bg-action-hover cursor-pointer"
                onClick={() => {
                  setIsOpen(false);
                if (location === '/') {
                  trackConversionEvent("cta_click", {
                    cta_id: "mobile_header_free_quick_check",
                    surface: "header",
                    intent: "quick_check",
                    destination_type: "internal_route",
                    destination_path: "/#download-cta",
                  });
                  const element = document.getElementById('download-cta');
                    if (element) {
                      element.scrollIntoView({ behavior: 'smooth' });
                    }
                } else {
                  trackConversionEvent("download_hub_open", {
                    cta_id: "mobile_header_free_quick_check",
                    surface: "header",
                    intent: "quick_check",
                    destination_type: "internal_route",
                    destination_path: "/download/",
                  });
                  window.location.href = '/download/';
                  }
                }}
              >
                Free Quick Check
              </Button>
              <p className="text-center text-stone-400 text-sm mt-6 font-light">
                © 2025 DentaSmart. All rights reserved.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
