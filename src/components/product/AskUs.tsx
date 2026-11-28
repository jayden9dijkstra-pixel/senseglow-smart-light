import { Mail } from "lucide-react";
import { BUSINESS_INFO } from "@/lib/businessInfo";
import { trackSiteEvent } from "@/lib/siteAnalytics";

export const ContactLine = () => (
  <p className="text-base text-foreground">Vragen? Mail <a href={`mailto:${BUSINESS_INFO.email}`} onClick={() => void trackSiteEvent("contact_click")} className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">{BUSINESS_INFO.email}</a> – we antwoorden binnen 1 werkdag.</p>
);

/** Klein blok 'Vragen? Mail ons' met het support-mailadres. */
export const AskUs = () => (
  <div className="flex items-start gap-3 rounded-2xl border border-foreground/10 p-4">
    <Mail className="mt-1 h-5 w-5 flex-none text-primary" aria-hidden />
    <ContactLine />
  </div>
);
