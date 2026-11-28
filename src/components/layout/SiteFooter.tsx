import { FOOTER_BUSINESS_LINE } from "@/lib/businessInfo";
import { openCookieSettings } from "@/lib/consent";
import { useState } from "react";
import { SGMonogram } from "@/components/brand/SGMonogram";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { paymentMethods } from "@/components/layout/PaymentIcons";
import { subscribeToNewsletter } from "@/lib/klaviyo";
import { useI18n } from "@/i18n/I18nProvider";
import { ContactLine } from "@/components/product/AskUs";
import { trackSiteEvent } from "@/lib/siteAnalytics";

const FooterNewsletter = () => {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const result = await subscribeToNewsletter(email, "SenseGlow footer");
    setLoading(false);
    if (result.ok === true) {
      setSuccess(true);
      setEmail("");
      return;
    }
    toast.error(result.message);
  };

  if (success) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm text-foreground/70">
          <Check className="h-4 w-4 text-accent-ink" />
           {t("Je staat op de lijst.")}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <p className="text-sm text-foreground/75">
        Blijf op de hoogte door middel van onze nieuwsbrief.
      </p>
      <Input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="jouw@email.nl"
        required
        disabled={loading}
        aria-label="E-mailadres"
        className="h-11 rounded-sm"
      />
      <Button
        type="submit"
        disabled={loading}
        className="w-full h-11 rounded-sm bg-primary text-primary-foreground hover:bg-primary/90 text-[11px] uppercase tracking-[0.2em] font-medium transition-all duration-500"
      >
        {loading ? "Bezig..." : "Houd me op de hoogte"}
      </Button>
      <p className="text-[11px] text-foreground/75 leading-relaxed">
        Geen spam. Uitschrijven kan altijd. Liever mailen?{" "}
        <a href="mailto:support@senseglow.shop" onClick={() => void trackSiteEvent("contact_click")} className="inline-flex min-h-11 items-center text-accent-ink hover:underline">
          support@senseglow.shop
        </a>
      </p>
    </form>
  );
};

const linkClass =
  "inline-flex min-h-11 items-center text-foreground/75 hover:text-accent-ink transition-colors duration-500";

export const SiteFooter = () => {
  const { localizePath } = useI18n();
  return (
    <footer className="bg-background text-foreground border-t border-foreground/6">
      <div className="container py-20">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-4 gap-12 mb-16">
            <div>
              <h3 className="text-[11px] uppercase tracking-[0.25em] font-medium mb-6 text-foreground/70">Klantenservice</h3>
              <ul className="space-y-0 text-sm">
                <li><Link to={localizePath("/contact")} onClick={() => void trackSiteEvent("contact_click")} className={linkClass}>Contact</Link></li>
                <li><Link to={localizePath("/verzending")} className={linkClass}>Verzending</Link></li>
                <li><Link to={localizePath("/retourneren")} onClick={() => void trackSiteEvent("returns_info_click")} className={linkClass}>Retourneren</Link></li>
                <li><Link to={localizePath("/volg-je-bestelling")} className={linkClass}>Waar is mijn pakket? →</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="text-[11px] uppercase tracking-[0.25em] font-medium mb-6 text-foreground/70">Over ons</h3>
              <ul className="space-y-0 text-sm">
                <li><Link to={localizePath("/waarom-senseglow")} className={linkClass}>Waarom SenseGlow</Link></li>
                <li><Link to={localizePath("/over")} className={linkClass}>Over SenseGlow</Link></li>
                <li><Link to={localizePath("/duurzaamheid")} className={linkClass}>Duurzaamheid</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="text-[11px] uppercase tracking-[0.25em] font-medium mb-6 text-foreground/70">Juridisch</h3>
              <ul className="space-y-0 text-sm">
                <li><Link to={localizePath("/privacy")} className={linkClass}>Privacybeleid</Link></li>
                <li><Link to={localizePath("/voorwaarden")} className={linkClass}>Algemene voorwaarden</Link></li>
                <li><button type="button" onClick={openCookieSettings} className={linkClass}>Cookie-instellingen</button></li>
              </ul>
            </div>
            <div>
              <h3 className="text-[11px] uppercase tracking-[0.25em] font-medium mb-6 text-foreground/70">Blijf op de hoogte</h3>
              <FooterNewsletter />
            </div>
          </div>

          <div className="pt-10 border-t border-foreground/10">
            <p className="flex items-center justify-center gap-2 text-xs uppercase tracking-[0.22em] text-primary font-semibold text-center mb-7">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              Veilig betalen met
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 md:gap-4">
              {paymentMethods.map(({ name, Icon }) => (
                <Icon key={name} className="h-8 md:h-9 w-auto text-primary/80 transition-colors duration-300 hover:text-accent-ink" />
              ))}
            </div>
          </div>

          <div className="flex justify-center pt-10 mt-10 border-t border-foreground/6">
            <SGMonogram className="h-10 w-auto" />
          </div>

          <address className="not-italic space-y-1 text-sm text-foreground/80 pt-10 mt-10 border-t border-foreground/6">
            <ContactLine />
            <p>{FOOTER_BUSINESS_LINE}</p>
          </address>

          <div className="text-[11px] text-foreground/75 pt-10 mt-10 border-t border-foreground/6">
            <p>© 2026 Jayden Ecom (SenseGlow™). Alle rechten voorbehouden.</p>
          </div>
        </div>
      </div>
    </footer>
  );
};
