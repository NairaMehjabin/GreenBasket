import GreenBasketHero from './components/GreenBasketHero';
import OfferRibbonSlider from './components/OfferRibbonSlider';
import HomeCatalogSections from './components/HomeCatalogSections';
import HomeExtraSections from './components/HomeExtraSections';
import StickerStudio from './components/StickerStudio'

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#FFFDF5]">
      <GreenBasketHero imageSrc="/assets/veggies.png" />
      <OfferRibbonSlider />
      <HomeCatalogSections />
      <StickerStudio/>
      <HomeExtraSections />
    </main>
  );
}