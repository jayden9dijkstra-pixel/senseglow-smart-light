import { Button } from "@/components/ui/button";
import { SHORT_RETURN_TEXT } from "@/lib/purchaseTrust";

interface FinalProductCTAProps {
  headline?: string;
  subtext?: string;
  ctaLabel?: string;
}

export const FinalProductCTA = ({
  headline = "Ontdek SenseGlow™",
  subtext = `Gratis verzending NL/BE • ${SHORT_RETURN_TEXT}`,
  ctaLabel = "Bekijk SenseGlow",
}: FinalProductCTAProps) => {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section className="w-full overflow-hidden bg-background py-16 md:py-24 lg:py-32 animate-fade-in">
      <div className="mx-auto max-w-7xl px-6 md:px-8">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground leading-tight">
            {headline}
          </h2>
          
          <p className="text-xl text-muted-foreground">{subtext}</p>
          
          <Button
            onClick={scrollToTop}
            size="lg"
            className="text-xl px-16 py-8 h-auto rounded-sm font-semibold bg-cta text-cta-foreground hover:bg-cta-hover focus-visible:ring-cta transition-all duration-500"
          >
            {ctaLabel}
          </Button>

          <div className="flex items-center justify-center gap-8 pt-8 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="text-accent-ink text-xl">✓</span>
              <span>Veilig betalen</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-accent-ink text-xl">✓</span>
              <span>{SHORT_RETURN_TEXT}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-accent-ink text-xl">✓</span>
              <span>Nederlandse klantenservice</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
