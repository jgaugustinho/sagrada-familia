<template>
  <div class="flex flex-col">
    <h1 class="sr-only">Sagrada Família — Artigos Religiosos Católicos</h1>

    <HeroSlider />
    <TrustBar />
    <BestSellersSection />
    <CategoryExploreSection />
    <SeasonalShowcaseSection />
    <SpecialOffersSection />
    <FeaturedIconSliderSection />
    <DevotionExploreSection />
    <NewArrivalsSection />
    <DevotionScenariosSection />
    <CustomerTestimonialsSection />
    <DailyLiturgySection />
  </div>
</template>

<script setup lang="ts">
  import HeroSlider from '@/components/home/HeroSlider.vue';
  import TrustBar from '@/components/home/TrustBar.vue';
  import BestSellersSection from '@/components/home/BestSellersSection.vue';
  import CategoryExploreSection from '@/components/home/CategoryExploreSection.vue';
  import SeasonalShowcaseSection from '@/components/home/SeasonalShowcaseSection.vue';
  import SpecialOffersSection from '@/components/home/SpecialOffersSection.vue';
  import FeaturedIconSliderSection from '@/components/home/FeaturedIconSliderSection.vue';
  import DevotionExploreSection from '@/components/home/DevotionExploreSection.vue';
  import NewArrivalsSection from '@/components/home/NewArrivalsSection.vue';
  import DevotionScenariosSection from '@/components/home/DevotionScenariosSection.vue';
  import CustomerTestimonialsSection from '@/components/home/CustomerTestimonialsSection.vue';
  import DailyLiturgySection from '@/components/home/DailyLiturgySection.vue';

  useHead( { title: '' } );
</script>
