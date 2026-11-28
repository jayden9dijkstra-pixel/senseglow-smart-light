
import storytellingAsset from "@/assets/ambient-storytelling.jpg.asset.json";
import { SHORT_RETURN_TEXT } from "@/lib/purchaseTrust";

export const StorytellingSection = () => {
  return (
    <section className="w-full bg-background-secondary py-16 md:py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-6 md:px-8">
        <div>
          <div className="grid md:grid-cols-2 gap-16 md:gap-24 items-center">
            {/* Image - Left side */}
            <div className="relative animate-fade-in-slow">
              <div className="aspect-square overflow-hidden rounded-sm">
                <img
                  src={storytellingAsset.url}
                  alt="SenseGlow lichtbalk onder keukenkasten"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Content - Right side */}
            <div className="space-y-8 md:text-right animate-fade-in-slow">
              <p className="text-[11px] uppercase tracking-[0.3em] text-foreground/75 font-medium">
                Achter SenseGlow
              </p>

              <h2 className="text-2xl md:text-3xl lg:text-[2.5rem] font-bold text-foreground leading-tight">
                Een huis hoort veilig en warm te voelen
              </h2>

              <div className="space-y-5 text-base leading-relaxed text-foreground/75">
                <p>
                  Niet pas nadat je een installateur hebt gebeld. Niet pas na een aannemer of een wand opengebroken voor bekabeling. SenseGlow is gestart vanuit één observatie: de slimste verlichting die online verkocht wordt, komt te zelden in Nederlandse huizen terecht. Te ingewikkeld, slecht vertaald, of gewoon niet gemaakt voor de markt hier.
                </p>
                <p>
                  Onze rol is niet uitvinden. Onze rol is selecteren. We kiezen lampen die in een Nederlands huis werken: zonder elektricien, zonder app-instellingen, zonder gedoe. Vier producten, elk voor een ander probleem of moment. Geen catalogus van tweehonderd verschillende modellen waar je in verdwaalt.
                </p>
                <p className="text-foreground font-medium">
                  Vanuit Friesland brengen we ze naar jou, met Nederlandse klantenservice en {SHORT_RETURN_TEXT}. Veiligheid en sfeer in één lamp. Dat is alles wat we doen.
                </p>
                <p className="text-sm text-foreground/75 italic pt-2">
                  J. Dijkstra, Jayden Ecom
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
