import GreenBasketHero from './components/GreenBasketHero';
import OfferRibbonSlider from './components/OfferRibbonSlider';
import HomeCatalogSections from './components/HomeCatalogSections';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#FFFDF5]">
      <GreenBasketHero imageSrc="/assets/veggies.png" />
      <OfferRibbonSlider />
      <HomeCatalogSections />
    </main>
  );
}